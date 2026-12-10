/**
 * Referanslar haritasının zemini: Türkiye silüeti, eşit aralıklı noktalardan bir ızgara.
 *
 * Silüet Natural Earth 1:50m ülke sınırlarından (kamu malı, naturalearthdata.com) bir kez üretildi: her satırdaki
 * kara parçası tek bir yatay yol parçasıdır, noktaları `stroke-dasharray` çizer. Böylece DOM'da tek bir `<path>` durur.
 * Izdüşüm eşdikdörtgendir (enlem 39° için boylam sıkıştırılır); il ve ülke konumları aynı `projectToMap` ile yerleşir.
 */

const LNG_MIN = 25.5;
const LAT_MAX = 42.3;
const LNG_SCALE = Math.cos((39 * Math.PI) / 180);
const UNITS_PER_DEGREE = 64;

export const MAP_WIDTH = 970;
export const MAP_HEIGHT = 423;

/** Noktalar arası uzaklık (harita birimi). Yoldaki her parça bu aralıkla noktalanır. */
export const MAP_DOT_PITCH = 11;

export const MAP_DOT_PATH =
  'M82.5 16.5h0M60.5 27.5h55M368.5 27.5h110M49.5 38.5h77M346.5 38.5h143M60.5 49.5h66M324.5 49.5h198M852.5 49.5h0M60.5 60.5h88M302.5 60.5h231M786.5 60.5h77M49.5 71.5h154M236.5 71.5h0M302.5 71.5h264M764.5 71.5h121M49.5 82.5h66M159.5 82.5h451M665.5 82.5h33M742.5 82.5h143M38.5 93.5h55M192.5 93.5h704M38.5 104.5h44M192.5 104.5h704M60.5 115.5h0M115.5 115.5h0M170.5 115.5h726M38.5 126.5h858M16.5 137.5h0M38.5 137.5h858M38.5 148.5h902M38.5 159.5h913M38.5 170.5h902M71.5 181.5h858M60.5 192.5h858M71.5 203.5h847M71.5 214.5h847M71.5 225.5h858M49.5 236.5h0M71.5 236.5h858M49.5 247.5h0M82.5 247.5h847M49.5 258.5h880M71.5 269.5h858M93.5 280.5h836M93.5 291.5h847M93.5 302.5h847M93.5 313.5h858M104.5 324.5h715M841.5 324.5h0M907.5 324.5h0M940.5 324.5h11M93.5 335.5h649M137.5 346.5h374M533.5 346.5h88M643.5 346.5h77M104.5 357.5h0M159.5 357.5h88M302.5 357.5h143M478.5 357.5h22M533.5 357.5h11M577.5 357.5h22M665.5 357.5h33M181.5 368.5h66M324.5 368.5h99M533.5 368.5h11M192.5 379.5h55M335.5 379.5h88M522.5 379.5h22M203.5 390.5h11M346.5 390.5h55M522.5 390.5h11M522.5 401.5h11';

export type GeoPoint = { lat: number; lng: number };
export type MapPoint = { x: number; y: number };

/** Coğrafi konumu harita birimine çevirir. */
export function projectToMap({ lat, lng }: GeoPoint): MapPoint {
  return { x: (lng - LNG_MIN) * LNG_SCALE * UNITS_PER_DEGREE, y: (LAT_MAX - lat) * UNITS_PER_DEGREE };
}

/**
 * Silüetin çevresindeki boşluk: yurt dışı hatları ülkenin dışında, bu payın içinde biter. Dikey pay dar tutulur ki
 * harita ilk ekranda olabildiğince geniş çizilsin.
 */
const MAP_PAD_X = 44;
const MAP_PAD_Y = 20;
export const MAP_VIEWBOX = {
  x: -MAP_PAD_X,
  y: -MAP_PAD_Y,
  width: MAP_WIDTH + MAP_PAD_X * 2,
  height: MAP_HEIGHT + MAP_PAD_Y * 2,
};

export type MapEdge = 'left' | 'right' | 'top' | 'bottom';

/**
 * Haritanın dışında kalan bir noktaya giden hattı görünen alanın kenarında keser (yurt dışı projeler). Hat, kenardan
 * \`inset\` kadar içeride biter; etiketin hangi yana yaslanacağı için kesildiği kenar da döner.
 */
export function clipToMap(from: MapPoint, to: MapPoint, inset: number): { point: MapPoint; edge: MapEdge | null } {
  const left = MAP_VIEWBOX.x + inset;
  const right = MAP_VIEWBOX.x + MAP_VIEWBOX.width - inset;
  const top = MAP_VIEWBOX.y + inset;
  const bottom = MAP_VIEWBOX.y + MAP_VIEWBOX.height - inset;
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const candidates: { t: number; edge: MapEdge }[] = [
    { t: dx < 0 ? (left - from.x) / dx : Infinity, edge: 'left' },
    { t: dx > 0 ? (right - from.x) / dx : Infinity, edge: 'right' },
    { t: dy < 0 ? (top - from.y) / dy : Infinity, edge: 'top' },
    { t: dy > 0 ? (bottom - from.y) / dy : Infinity, edge: 'bottom' },
  ];
  const nearest = candidates.reduce((best, candidate) => (candidate.t < best.t ? candidate : best));
  if (nearest.t >= 1) return { point: to, edge: null };
  return { point: { x: from.x + dx * nearest.t, y: from.y + dy * nearest.t }, edge: nearest.edge };
}
