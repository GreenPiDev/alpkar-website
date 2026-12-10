import type { CSSProperties } from 'react';
import {
  ABROAD_COUNTRIES,
  type CountryKey,
  HEADQUARTERS,
  HEADQUARTERS_PROVINCE,
  PROVINCES,
  type ProvinceKey,
  REFERENCES_BY_REGION,
  type RegionKey,
} from '../../content/references';
import {
  clipToMap,
  MAP_DOT_PATH,
  MAP_DOT_PITCH,
  MAP_VIEWBOX,
  type MapEdge,
  type MapPoint,
  projectToMap,
} from '../../content/turkeyDotMap';

/**
 * Haritanın geometrisi (harita birimi): merkez ofis, il noktaları ve yurt dışı uçları. SVG çizimi ve imlece en yakın
 * bölgeyi bulan isabet testi aynı noktaları kullanır.
 */

// Yurt dışı hatları görünen alanın kenarından bu kadar içeride biter.
const ABROAD_INSET = 10;
// Hatlar kavislidir: il hatları hafif, yurt dışı hatları daha belirgin (aynı yöndeki il hatlarının üstüne binmez,
// sınır ötesi olduğu da okunur).
const PROVINCE_BEND = 0.12;
const ABROAD_BEND = 0.18;
// Bölge ışığının yarıçapı (harita birimi) referans sayısıyla büyür; iç halkadaki noktalar daha yoğun yanar.
const HALO_BASE = 16;
const HALO_GROWTH = 9;
const HALO_CORE = 0.55;
// İl noktasının yarıçapı referans sayısıyla büyür.
const NODE_BASE = 4.5;
const NODE_GROWTH = 2.2;

export const HQ_POINT = projectToMap(HEADQUARTERS);

export const VIEWBOX = `${MAP_VIEWBOX.x} ${MAP_VIEWBOX.y} ${MAP_VIEWBOX.width} ${MAP_VIEWBOX.height}`;
export const MAP_RATIO = MAP_VIEWBOX.width / MAP_VIEWBOX.height;

/** Görünen alandaki konumu, haritanın üstündeki HTML öğeleri (etiketler, düğmeler) için yüzdeye çevirir. */
export const toPercentStyle = ({ x, y }: MapPoint): CSSProperties =>
  ({
    '--x': `${((x - MAP_VIEWBOX.x) / MAP_VIEWBOX.width) * 100}%`,
    '--y': `${((y - MAP_VIEWBOX.y) / MAP_VIEWBOX.height) * 100}%`,
  }) as CSSProperties;

export const nodeRadius = (count: number) => NODE_BASE + NODE_GROWTH * Math.sqrt(count);

const countOf = (key: RegionKey) => REFERENCES_BY_REGION.get(key)?.length ?? 0;

/** Merkez ofisten uca giden kavisin denetim noktası. Kavis, yatay hatlarda kuzeye, dikey hatlarda batıya doğru şişer. */
function arcControl(from: MapPoint, to: MapPoint, bend: number): MapPoint {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const length = Math.hypot(dx, dy);
  let nx = dy / length;
  let ny = -dx / length;
  if (Math.abs(dx) >= Math.abs(dy) ? ny > 0 : nx > 0) {
    nx = -nx;
    ny = -ny;
  }
  return { x: (from.x + to.x) / 2 + nx * length * bend, y: (from.y + to.y) / 2 + ny * length * bend };
}

const arcPath = (from: MapPoint, control: MapPoint, to: MapPoint) =>
  `M${from.x} ${from.y}Q${control.x} ${control.y} ${to.x} ${to.y}`;

// Akım dalgası için hat bu uzunlukta (harita birimi) parçalara bölünür.
const PULSE_SEGMENT = 16;

/**
 * Kavisi kısa düz parçalara böler (merkezden uca sırayla). Parçaların opaklığı sırayla değişince hat boyunca bir
 * parlama ilerler; yalnızca opaklık kullanıldığı için parlama eğriyi birebir izler.
 */
function arcSegments(from: MapPoint, control: MapPoint, to: MapPoint): string[] {
  const at = (t: number) => ({
    x: (1 - t) ** 2 * from.x + 2 * (1 - t) * t * control.x + t ** 2 * to.x,
    y: (1 - t) ** 2 * from.y + 2 * (1 - t) * t * control.y + t ** 2 * to.y,
  });
  const count = Math.max(6, Math.round(Math.hypot(to.x - from.x, to.y - from.y) / PULSE_SEGMENT));
  return Array.from({ length: count }, (_, index) => {
    const a = at(index / count);
    const b = at((index + 1) / count);
    return `M${a.x.toFixed(1)} ${a.y.toFixed(1)}L${b.x.toFixed(1)} ${b.y.toFixed(1)}`;
  });
}

/** Ülke ızgarasının bütün noktaları (yol parçalarından çözülür). */
const GRID_DOTS: MapPoint[] = Array.from(MAP_DOT_PATH.matchAll(/M([\d.]+) ([\d.]+)h([\d.]+)/g)).flatMap(
  ([, x, y, length]) =>
    Array.from({ length: Math.round(Number(length) / MAP_DOT_PITCH) + 1 }, (_, index) => ({
      x: Number(x) + index * MAP_DOT_PITCH,
      y: Number(y),
    })),
);

const dotsPath = (dots: MapPoint[]) => dots.map(({ x, y }) => `M${x} ${y}h0`).join('');

/**
 * Bölge ışığı: ilin çevresindeki ızgara noktaları. Yalnızca karadaki noktalardan seçildiği için ışık kıyıyı izler,
 * denize taşmaz. İç halka (`core`) ve dış halka (`rim`) ayrı yollardır, dış halka soluk yanar.
 */
function haloPaths(center: MapPoint, count: number) {
  const radius = HALO_BASE + HALO_GROWTH * Math.sqrt(count);
  const core: MapPoint[] = [];
  const rim: MapPoint[] = [];
  for (const dot of GRID_DOTS) {
    const distance = Math.hypot(dot.x - center.x, dot.y - center.y);
    if (distance <= radius * HALO_CORE) core.push(dot);
    else if (distance <= radius) rim.push(dot);
  }
  return { core: dotsPath(core), rim: dotsPath(rim) };
}

export type ProvinceNode = {
  kind: 'province';
  key: ProvinceKey;
  point: MapPoint;
  count: number;
  /** Merkez ofisten ile giden hat ve akım dalgasının parçaları (Ankara'da yok). */
  path: string | null;
  segments: string[];
  halo: { core: string; rim: string };
};
export type AbroadNode = {
  kind: 'abroad';
  key: CountryKey;
  point: MapPoint;
  count: number;
  edge: MapEdge | null;
  path: string;
  segments: string[];
  /** Hattın uçtaki yönü (derece): yön oku bu açıyla döner. */
  angle: number;
};
export type MapNode = ProvinceNode | AbroadNode;

/** Referans bulunan iller. Ankara'nın noktası il merkezinde değil, hatların çıktığı merkez ofistedir. */
export const PROVINCE_NODES: ProvinceNode[] = (Object.keys(PROVINCES) as ProvinceKey[])
  .filter((key) => countOf(key) > 0)
  .map((key) => {
    const point = key === HEADQUARTERS_PROVINCE ? HQ_POINT : projectToMap(PROVINCES[key]);
    const count = countOf(key);
    if (key === HEADQUARTERS_PROVINCE) {
      return { kind: 'province', key, point, count, path: null, segments: [], halo: haloPaths(point, count) };
    }
    const control = arcControl(HQ_POINT, point, PROVINCE_BEND);
    return {
      kind: 'province',
      key,
      point,
      count,
      path: arcPath(HQ_POINT, control, point),
      segments: arcSegments(HQ_POINT, control, point),
      halo: haloPaths(point, count),
    };
  });

/** Yurt dışı uçları: hat ülkenin yönünde görünen alanın kenarında biter. */
export const ABROAD_NODES: AbroadNode[] = (Object.keys(ABROAD_COUNTRIES) as CountryKey[])
  .filter((key) => countOf(key) > 0)
  .map((key) => {
    const { point, edge } = clipToMap(HQ_POINT, projectToMap(ABROAD_COUNTRIES[key]), ABROAD_INSET);
    const control = arcControl(HQ_POINT, point, ABROAD_BEND);
    const angle = (Math.atan2(point.y - control.y, point.x - control.x) * 180) / Math.PI;
    return {
      kind: 'abroad',
      key,
      point,
      count: countOf(key),
      edge,
      path: arcPath(HQ_POINT, control, point),
      segments: arcSegments(HQ_POINT, control, point),
      angle,
    };
  });

export const MAP_NODES: MapNode[] = [...PROVINCE_NODES, ...ABROAD_NODES];

/** Etiket, hattın kesildiği kenara göre hizalanır: sağ kenarda sağa, sol kenarda sola yaslı, altta ve üstte noktanın yanında. */
export function edgeAlign(edge: MapEdge | null): 'start' | 'end' | 'center' {
  if (edge === 'right') return 'end';
  if (edge === 'left') return 'start';
  return 'center';
}
