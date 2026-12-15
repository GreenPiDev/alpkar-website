import * as THREE from 'three';
import { type Builder, hash3, type Paint, type PartOptions, type V3, vec } from './siteBuilder';
import { PALETTE as P } from './siteConfig';

/**
 * Endüstriyel ayrıntı parçaları: cıvata, kaldırma kulağı, menteşe, etiket, rakor, panjur… Hepsi küçük ve çoğu yalnızca
 * yakın planda okunur; çağıran bunları `Builder.detail` içine koyar, açılış bakışında çizilmezler. Ölçüler gerçek
 * ekipmandaki karşılıklarına yakındır (M16–M20 cıvata, 25 mm kulak sacı, 120 mm menteşe).
 */

type Axis = 'x' | 'y' | 'z';
const AXIS_ROTATION: Record<Axis, readonly [number, number, number]> = { x: [0, 0, 90], y: [0, 0, 0], z: [90, 0, 0] };

/** Cıvata başı: yüzeye oturan altıgen; eksen yüzün normali yönündedir. */
export function bolt(b: Builder, position: V3, axis: Axis = 'y', size = 0.022, paint: Paint = P.galvanized) {
  b.cylinder(size, size * 0.75, position, paint, { segments: 6, rotation: AXIS_ROTATION[axis] });
}

/** İki nokta arasında eşit aralıklı cıvata dizisi (uçlar dahil). */
export function boltRow(b: Builder, from: V3, to: V3, count: number, axis: Axis = 'y', size?: number, paint?: Paint) {
  const start = vec(from);
  const end = vec(to);
  for (let index = 0; index < count; index++) bolt(b, start.clone().lerp(end, count === 1 ? 0.5 : index / (count - 1)), axis, size, paint);
}

/** Yatay flanş çevresinde cıvatalar (kazan kapağı, kaide): merkez, üst yüzün yüksekliği, ölçüler ve aralık (m). */
export function boltFrame(b: Builder, center: V3, width: number, depth: number, spacing: number, size?: number, paint?: Paint) {
  const c = vec(center);
  const along = Math.max(2, Math.round(width / spacing) + 1);
  const across = Math.max(2, Math.round(depth / spacing) + 1);
  for (const z of [-depth / 2, depth / 2]) boltRow(b, [c.x - width / 2, c.y, c.z + z], [c.x + width / 2, c.y, c.z + z], along, 'y', size, paint);
  for (const x of [-width / 2, width / 2]) {
    const step = depth / (across - 1);
    // Köşeler yukarıda kondu, aradakiler.
    for (let index = 1; index < across - 1; index++) bolt(b, [c.x + x, c.y, c.z - depth / 2 + step * index], 'y', size, paint);
  }
}

/** Dairesel flanşta cıvatalar (buşing türeti, makara göbeği). Eksen dairenin normali. */
export function boltCircle(b: Builder, center: V3, radius: number, count: number, axis: Axis, size?: number, paint?: Paint) {
  const c = vec(center);
  for (let index = 0; index < count; index++) {
    const angle = (index / count) * Math.PI * 2;
    const u = Math.cos(angle) * radius;
    const v = Math.sin(angle) * radius;
    const point =
      axis === 'y' ? new THREE.Vector3(c.x + u, c.y, c.z + v) : axis === 'x' ? new THREE.Vector3(c.x, c.y + u, c.z + v) : new THREE.Vector3(c.x + u, c.y + v, c.z);
    bolt(b, point, axis, size, paint);
  }
}

/** Kaldırma kulağı: kapağa kaynaklı delikli sac (delik koyu); yaw kulağın düzleminin yönü (derece). */
export function liftingLug(b: Builder, position: V3, yaw: number, paint: Paint) {
  b.place(position, yaw, () => {
    b.box([0.14, 0.13, 0.025], [0, 0.065, 0], paint);
    b.box([0.1, 0.02, 0.05], [0, 0.01, 0], paint);
    b.cylinder(0.025, 0.03, [0, 0.08, 0], P.dark, { segments: 8, rotation: [90, 0, 0] });
  });
}

/** Mapa (pano tavanı): dik halka, altıgen gövde. */
export function liftingEye(b: Builder, position: V3, paint: Paint = P.galvanized) {
  const p = vec(position);
  b.cylinder(0.022, 0.03, [p.x, p.y + 0.015, p.z], paint, { segments: 6 });
  const ring = 6;
  for (let index = 0; index < ring; index++) {
    const a = (index / ring) * Math.PI * 2;
    const c = ((index + 1) / ring) * Math.PI * 2;
    b.rod([p.x + Math.cos(a) * 0.035, p.y + 0.07 + Math.sin(a) * 0.035, p.z], [p.x + Math.cos(c) * 0.035, p.y + 0.07 + Math.sin(c) * 0.035, p.z], 0.008, paint, {
      segments: 4,
    });
  }
}

/** Kapı menteşesi: dik silindir ve kanada bağlanan kısa kulak. Yüzey +z yönüne bakar. */
export function hinge(b: Builder, position: V3, height = 0.12, paint: Paint = P.dark) {
  const p = vec(position);
  b.cylinder(0.014, height, [p.x, p.y, p.z + 0.014], paint, { segments: 6 });
  b.box([0.05, height * 0.8, 0.008], [p.x + 0.025, p.y, p.z + 0.006], paint);
}

/** Kapı kolu ve kilit göbeği (yüzey +z). */
export function doorHandle(b: Builder, position: V3, paint: Paint = P.dark) {
  const p = vec(position);
  b.cylinder(0.022, 0.02, [p.x, p.y, p.z + 0.01], paint, { segments: 8, rotation: [90, 0, 0] });
  b.box([0.025, 0.14, 0.02], [p.x, p.y - 0.07, p.z + 0.025], paint);
}

/** Etiket levhası: ince metal levha, üzerinde koyu yazı satırları (okunmaz, yalnızca doku). Yüzey +z. */
export function nameplate(b: Builder, position: V3, width: number, height: number, paint: Paint = '#d9dcd8') {
  const p = vec(position);
  b.box([width, height, 0.004], [p.x, p.y, p.z + 0.002], paint, { finish: 'metal' });
  const lines = Math.max(2, Math.round(height / 0.03));
  for (let index = 0; index < lines; index++) {
    const lineWidth = width * (index === 0 ? 0.7 : 0.45 + hash3(p.x, p.y, index) * 0.4);
    const y = p.y + height / 2 - (height * (index + 0.8)) / (lines + 0.6);
    b.box([lineWidth, height * 0.06, 0.002], [p.x - (width - lineWidth) / 2 + width * 0.08, y, p.z + 0.005], P.dark);
  }
}

/** Kablo rakoru: alt sacdan inen kısa gövde ve altıgen somun; kabloyu tutar. Eksen aşağı. */
export function gland(b: Builder, position: V3, radius = 0.03) {
  const p = vec(position);
  b.cylinder(radius * 1.25, 0.025, [p.x, p.y - 0.012, p.z], P.galvanized, { segments: 6 });
  b.cylinder(radius, 0.06, [p.x, p.y - 0.055, p.z], P.galvanized, { segments: 8 });
}

/** Panjur: eğik lamel dizisi (yüzey +z), çerçeveli. */
export function louvre(b: Builder, center: V3, width: number, height: number, slats: number, paint: Paint = P.dark) {
  const c = vec(center);
  const pitch = height / slats;
  for (let index = 0; index < slats; index++) {
    b.box([width - 0.02, pitch * 0.9, 0.012], [c.x, c.y - height / 2 + pitch * (index + 0.5), c.z + 0.008], paint, { rotation: [-35, 0, 0] });
  }
  for (const x of [-width / 2, width / 2]) b.box([0.015, height, 0.02], [c.x + x, c.y, c.z + 0.01], paint);
}

/** Ankraj: taban plakası ve dört cıvata (direk, mesnet). Merkez zeminde. */
export function anchorPlate(b: Builder, position: V3, size: number, paint: Paint = P.galvanized) {
  const p = vec(position);
  b.box([size, 0.025, size], [p.x, p.y + 0.0125, p.z], paint);
  const inset = size / 2 - 0.045;
  for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const) {
    bolt(b, [p.x + sx * inset, p.y + 0.035, p.z + sz * inset], 'y', 0.018, paint);
    b.cylinder(0.009, 0.05, [p.x + sx * inset, p.y + 0.06, p.z + sz * inset], paint, { segments: 5 });
  }
}

/** Topraklama iletkeni: yassı bakır lama, noktalardan geçer (mesnetten zemine iner). */
export function earthStrap(b: Builder, points: readonly V3[]) {
  for (let index = 0; index < points.length - 1; index++) b.beam(points[index], points[index + 1], 0.03, P.copper, { depth: 0.006 });
}

/** Termometre, gösterge: yüzeye oturan yuvarlak kadran (beyaz yüz, koyu çerçeve). Eksen yüzün normali. */
export function dial(b: Builder, position: V3, radius: number, axis: Axis = 'z') {
  b.cylinder(radius, 0.04, position, P.dark, { segments: 12, rotation: AXIS_ROTATION[axis] });
  const p = vec(position);
  const offset = new THREE.Vector3(axis === 'x' ? 0.021 : 0, axis === 'y' ? 0.021 : 0, axis === 'z' ? 0.021 : 0);
  b.cylinder(radius * 0.82, 0.004, p.add(offset), '#e9e7e0', { segments: 12, rotation: AXIS_ROTATION[axis], finish: 'glass' });
}

/** Tekrarlanabilir küçük sapma: aynı nesneler kalıptan çıkmış gibi hizalı durmasın (derece ya da metre). */
export function jitter(x: number, z: number, amount: number, salt = 0) {
  return (hash3(x * 0.731 + salt, salt * 1.37, z * 0.913 - salt) - 0.5) * 2 * amount;
}

/**
 * Yan profilden gövde: xy düzlemindeki şekil z boyunca toplam `width` kalınlığında, z = `center` etrafında. bevel: kenar
 * pahı (m; dış hat taşmaz). Araç gövdesi, palet, kova gibi kutudan kurulamayacak silüetler için.
 */
export function extrude(b: Builder, shape: THREE.Shape, width: number, paint: Paint, options?: PartOptions & { bevel?: number; center?: number; curveSegments?: number }) {
  const bevel = Math.min(options?.bevel ?? 0, width * 0.3);
  const depth = Math.max(0.002, width - bevel * 2);
  const geometry = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: bevel > 0,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelOffset: -bevel,
    bevelSegments: 1,
    curveSegments: options?.curveSegments ?? 8,
  });
  b.geometry(geometry, new THREE.Matrix4().makeTranslation(0, 0, (options?.center ?? 0) - depth / 2), paint, options);
  geometry.dispose();
}

/** Noktalardan kapalı şekil (xy). */
export function polygon(points: readonly (readonly [number, number])[]) {
  const shape = new THREE.Shape();
  points.forEach(([x, y], index) => (index === 0 ? shape.moveTo(x, y) : shape.lineTo(x, y)));
  shape.closePath();
  return shape;
}
