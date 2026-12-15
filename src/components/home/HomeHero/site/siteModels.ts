import * as THREE from 'three';
import { EMISSIVE, KIOSK_LOAD_DROP, LAYOUT, PALETTE as P } from './siteConfig';
import type { Baker } from './siteLighting';
import { Builder, hash3, type Paint, type V3, vec } from './siteBuilder';
import { anchorPlate, bolt, boltCircle, boltFrame, dial, doorHandle, earthStrap, extrude, hinge, jitter, liftingLug, nameplate } from './siteParts';
import { buildKioskLoad } from './siteProducts';
import { buildVehicleBody } from './siteVehicleBody';

/**
 * Şantiyenin modelleri. Hepsi kodda, ilkel parçalardan (kutu, silindir, kiriş) kurulur; doku dosyası yoktur, rengi,
 * ışığı ve dipteki kirlenmesi köşe renginde pişer; yüzey lekesi, yansıma ve yakın plan kenar aşınması ekran kartında
 * hesaplanır (`siteSurface.ts`). Ölçüler gerçeğe yakın; ana kütleler sade, cıvata ve menteşe gibi küçük parçalar yalnızca
 * yakın planda çizilen ayrıntı katmanındadır (`Builder.detail`, `siteParts.ts`).
 * Hareketli parçalar `Kit.part` ile kendi pivotlarında kurulur, animasyonu `siteScene.ts` sürer.
 */

/** Bir model grubu: sabit gövde ve hareketli parçalar. */
export class Kit {
  readonly root = new THREE.Group();
  readonly builder: Builder;
  /** Hareketli parçalar. tag: parçanın kendi malzemesi (ör. vinçteki köşk, köşk grubunun malzemesiyle çizilir). */
  readonly parts: { pivot: THREE.Object3D; builder: Builder; tag?: string }[] = [];
  private readonly baker: Baker;

  constructor(baker: Baker) {
    this.baker = baker;
    this.builder = new Builder(baker);
  }

  /** Hareketli parça: pivot `parent` içinde verilen konum ve dönüşte; ışık bu duruşa göre pişer. */
  part(parent: THREE.Object3D, position: V3, rotation: readonly [number, number, number] = [0, 0, 0], tag?: string) {
    const pivot = new THREE.Object3D();
    pivot.position.copy(vec(position));
    pivot.rotation.set(...(rotation.map((value) => THREE.MathUtils.degToRad(value)) as [number, number, number]));
    parent.add(pivot);
    pivot.updateWorldMatrix(true, false);
    const builder = new Builder(this.baker, pivot.matrixWorld.clone());
    this.parts.push({ pivot, builder, tag });
    return { pivot, builder };
  }

  /** Alt çerçeve (konum ve y dönüşü), hareketli parçaları yerleştirmek için. */
  frame(position: V3, yawDegrees: number, parent: THREE.Object3D = this.root) {
    const group = new THREE.Group();
    group.position.copy(vec(position));
    group.rotation.y = THREE.MathUtils.degToRad(yawDegrees);
    parent.add(group);
    group.updateWorldMatrix(true, false);
    return group;
  }
}

export const CORNERS = [
  [-1, -1],
  [1, -1],
  [1, 1],
  [-1, 1],
] as const;

/** Kare kesitli, yukarı daralan kafes gövde: dikmeler, kuşaklar ve her yüzde çapraz (X) bağlar. */
export function latticeTower(
  b: Builder,
  base: V3,
  height: number,
  bottom: number,
  top: number,
  levels: number,
  leg: number,
  brace: number,
  paint: Paint,
) {
  const origin = vec(base);
  const ring = (level: number) => {
    const t = level / levels;
    const half = THREE.MathUtils.lerp(bottom, top, t);
    return CORNERS.map(([sx, sz]) => new THREE.Vector3(origin.x + sx * half, origin.y + height * t, origin.z + sz * half));
  };
  for (let level = 0; level < levels; level++) {
    const low = ring(level);
    const high = ring(level + 1);
    for (let corner = 0; corner < 4; corner++) {
      const next = (corner + 1) % 4;
      b.beam(low[corner], high[corner], leg, paint);
      b.beam(low[corner], high[next], brace, paint);
      b.beam(low[next], high[corner], brace, paint);
      b.beam(high[corner], high[next], brace, paint);
    }
  }
}

/** Yatay kafes kiriş (iki alt, bir ya da iki üst başlık), x boyunca. */
export function truss(b: Builder, from: number, to: number, y: number, height: number, width: number, panel: number, paint: Paint, chord = 0.12, web = 0.06, singleTop = false) {
  const count = Math.max(1, Math.round((to - from) / panel));
  const step = (to - from) / count;
  const tops = singleTop ? [0] : [-width, width];
  for (const z of [-width, width]) b.beam([from, y, z], [to, y, z], chord, paint);
  for (const z of tops) b.beam([from, y + height, z], [to, y + height, z], chord, paint);
  for (let index = 0; index <= count; index++) {
    const x = from + step * index;
    for (const z of [-width, width]) {
      const topZ = singleTop ? 0 : z;
      b.beam([x, y, z], [x, y + height, topZ], web, paint);
      if (index < count) b.beam([x, y, z], [x + step, y + height, topZ], web, paint);
    }
    b.beam([x, y, -width], [x, y, width], web, paint);
    if (!singleTop) b.beam([x, y + height, -width], [x, y + height, width], web, paint);
  }
}

/**
 * İzolatör: iki nokta arasında gövde, iki ucunda galvaniz bağlantı başlığı ve eğimli etekler (büyük ve küçük
 * etek sırayla, gerçek izolatördeki gibi). Etekler her zaman yukarı bakar (yağmur akar): alçak uç alta alınır.
 */
export function insulator(b: Builder, from: V3, to: V3, radius: number, sheds: number, paint: Paint = P.porcelain) {
  const start = vec(from);
  const end = vec(to);
  const [low, high] = start.y <= end.y ? [start, end] : [end, start];
  const direction = high.clone().sub(low);
  const length = direction.length();
  if (length < 1e-4) return;
  direction.normalize();
  const cap = Math.min(0.09, length * 0.07);
  b.rod(low, high, radius * 0.42, paint, { segments: 8 });
  b.rod(low, low.clone().addScaledVector(direction, cap), radius * 0.55, P.galvanized, { segments: 8 });
  b.rod(high.clone().addScaledVector(direction, -cap), high, radius * 0.55, P.galvanized, { segments: 8 });
  const pitch = (length - cap * 2) / sheds;
  const height = Math.min(pitch * 0.85, radius * 0.9);
  for (let index = 0; index < sheds; index++) {
    const center = low.clone().addScaledVector(direction, cap + pitch * (index + 0.5));
    const shedRadius = sheds > 3 && index % 2 === 1 ? radius * 0.8 : radius;
    b.shed(center.clone().addScaledVector(direction, -height / 2), center.clone().addScaledVector(direction, height / 2), shedRadius, paint);
  }
}

/** Enerji nakil direği: kafes gövde, "kedi başı" pencere ve üç fazın asılı izolatör zincirleri. */
export function buildPylon(b: Builder, position: V3, yaw = 0) {
  b.place(position, yaw, () => {
    for (const [sx, sz] of CORNERS) b.box([1.3, 0.4, 1.3], [sx * 3, 0.2, sz * 3], P.concrete);
    latticeTower(b, [0, 0.3, 0], 14.7, 3, 1, 7, 0.2, 0.08, P.galvanized);
    // Pencere: gövdenin tepesinden açılan iki bacak ve üstte travers.
    for (const side of [-1, 1]) {
      for (const sx of [-1, 1]) b.beam([sx * 1, 15, side * 1], [sx * 0.6, 21.5, side * 3], 0.16, P.galvanized);
      b.beam([-1, 15, side * 1], [0.6, 18.2, side * 2], 0.07, P.galvanized);
      b.beam([1, 15, side * 1], [-0.6, 18.2, side * 2], 0.07, P.galvanized);
      b.beam([-0.8, 18.2, side * 2], [0.8, 18.2, side * 2], 0.07, P.galvanized);
      b.beam([-0.6, 21.5, side * 3], [0.6, 21.5, side * 3], 0.07, P.galvanized);
      // Toprak teli tepeleri.
      b.beam([0, 22.6, side * 4.5], [0, 24.4, side * 4.5], 0.12, P.galvanized);
    }
    b.transform(new THREE.Matrix4().makeRotationY(Math.PI / 2), () => truss(b, -5.4, 5.4, 21.5, 1.1, 0.6, 1.35, P.galvanized, 0.14, 0.06));
    for (const z of [-4.5, 0, 4.5]) insulator(b, [0, 21.45, z], [0, 19.7, z], 0.2, 9);
    b.shadowBox([6, 15, 6], [0, 7.5, 0], 0.35, 0.5);
    b.shadowBox([1.4, 7, 10.6], [0, 18.5, 0], 0.3, 0);
  });
}

/** Direkteki iletken bağlantı noktaları (dünya koordinatı), fazların sırasıyla. */
export function pylonAttachments(position: V3) {
  const origin = vec(position);
  return [-4.5, 0, 4.5].map((z) => new THREE.Vector3(origin.x, 19.6, origin.z + z));
}

/** Şalt sahası portalı: iki kafes sütun, üstte kiriş ve hattın gergi izolatörleri. */
export function buildGantry(b: Builder) {
  const [gx, , gz] = LAYOUT.gantry;
  b.place([gx, 0, gz], 0, () => {
    for (const side of [-1, 1]) {
      b.box([1.4, 0.3, 1.4], [0, 0.15, side * 5.5], P.concrete);
      latticeTower(b, [0, 0.3, side * 5.5], 9.4, 0.55, 0.4, 5, 0.13, 0.06, P.galvanized);
    }
    b.transform(new THREE.Matrix4().makeRotationY(Math.PI / 2), () => truss(b, -6, 6, 9.7, 0.9, 0.4, 1.2, P.galvanized, 0.12, 0.05));
    for (const phase of LAYOUT.phaseZ) {
      const z = phase - gz;
      insulator(b, [-0.45, 10.1, z], [-2.3, 10.1, z], 0.18, 8);
    }
    b.shadowBox([1.1, 10, 1.1], [0, 5, -5.5], 0.4, 0.4);
    b.shadowBox([1.1, 10, 1.1], [0, 5, 5.5], 0.4, 0.4);
    b.shadowBox([0.9, 1, 12], [0, 10.2, 0], 0.5, 0);
  });
}

/** Teçhizat sırası (her faz için parafudr, ayırıcı, kesici) ve aralarındaki baralar. Uç noktaları döndürür. */
export function buildEquipment(b: Builder) {
  const [arresterX, disconnectorX, breakerX] = LAYOUT.equipmentX;
  const zs = LAYOUT.busZ;
  b.hitBox([10, 5.4, zs[2] - zs[0] + 2.4], [(arresterX + breakerX) / 2, 2.7, (zs[0] + zs[2]) / 2]);
  const terminals: { arrester: THREE.Vector3; disconnector: [THREE.Vector3, THREE.Vector3]; breaker: THREE.Vector3 }[] = [];
  for (const z of LAYOUT.busZ) {
    // Parafudr.
    b.box([0.3, 2.4, 0.3], [arresterX, 1.2, z], P.galvanized);
    b.box([0.5, 0.08, 0.5], [arresterX, 2.44, z], P.galvanized);
    insulator(b, [arresterX, 2.48, z], [arresterX, 4.1, z], 0.24, 7);
    b.box([0.16, 0.2, 0.16], [arresterX, 4.2, z], P.galvanized);
    // Ayırıcı: iki mesnet izolatörü ve kapalı bıçak.
    for (const dx of [-0.6, 0.6]) {
      b.box([0.26, 2.4, 0.26], [disconnectorX + dx, 1.2, z], P.galvanized);
      insulator(b, [disconnectorX + dx, 2.4, z], [disconnectorX + dx, 4, z], 0.22, 6);
    }
    b.beam([disconnectorX - 0.8, 2.4, z], [disconnectorX + 0.8, 2.4, z], 0.16, P.galvanized);
    b.beam([disconnectorX - 0.6, 4.12, z], [disconnectorX + 0.6, 4.12, z], 0.07, P.galvanized);
    // Kesici: mekanizma kutusu, porselen kolon, kesme başlığı.
    b.box([0.4, 2.2, 0.4], [breakerX, 1.1, z], P.galvanized);
    b.box([0.65, 0.7, 0.5], [breakerX, 2.55, z], P.steel);
    insulator(b, [breakerX, 2.9, z], [breakerX, 4.6, z], 0.3, 9);
    b.box([0.85, 0.32, 0.34], [breakerX, 4.76, z], P.galvanized);
    // Topraklama lamaları: parafudr ve kesici mesnetlerinden zemine.
    earthStrap(b, [[arresterX + 0.16, 2.3, z], [arresterX + 0.16, 0.04, z], [arresterX + 0.6, 0.02, z + 0.3]]);
    earthStrap(b, [[breakerX - 0.21, 1.9, z], [breakerX - 0.21, 0.04, z], [breakerX - 0.7, 0.02, z + 0.3]]);
    b.detail(() => {
      for (const [x, size] of [[arresterX, 0.5], [disconnectorX - 0.6, 0.46], [disconnectorX + 0.6, 0.46], [breakerX, 0.6]] as const) anchorPlate(b, [x, 0, z], size);
      // Parafudr sayacı (kadranlı kutu) ve kesici mekanizma dolabının kapağı.
      b.box([0.12, 0.17, 0.09], [arresterX + 0.2, 1.5, z], P.cabinetDark);
      dial(b, [arresterX + 0.265, 1.52, z], 0.04, 'x');
      hinge(b, [breakerX - 0.28, 2.55, z + 0.25], 0.5);
      doorHandle(b, [breakerX + 0.25, 2.62, z + 0.25]);
      nameplate(b, [breakerX, 2.8, z + 0.25], 0.18, 0.08);
    });
    b.shadowBox([2.6, 4.8, 0.5], [(arresterX + breakerX) / 2, 2.4, z], 0.45, 0.3);
    terminals.push({
      arrester: new THREE.Vector3(arresterX, 4.3, z),
      disconnector: [new THREE.Vector3(disconnectorX - 0.6, 4.15, z), new THREE.Vector3(disconnectorX + 0.6, 4.15, z)],
      breaker: new THREE.Vector3(breakerX, 4.95, z),
    });
  }
  // Ayırıcının ortak tahrik mili ve orta fazdaki kumanda mekanizması (kollu dolap).
  const driveX = disconnectorX + 0.78;
  b.rod([driveX, 2.28, zs[0]], [driveX, 2.28, zs[2]], 0.025, P.galvanized);
  b.rod([driveX, 2.28, zs[1]], [driveX, 1.25, zs[1]], 0.025, P.galvanized);
  b.box([0.3, 0.42, 0.22], [driveX, 1.0, zs[1] + 0.05], P.cabinet);
  b.box([0.04, 0.05, 0.3], [driveX + 0.17, 1.0, zs[1] + 0.05], P.dark);
  return terminals;
}

/** Güç trafosu: kazan, radyatörler, genleşme tankı ve YG/AG buşingleri. YG buşing uçlarını döndürür. */
export function buildTransformer(b: Builder) {
  const [tx, , tz] = LAYOUT.transformer;
  const bushings: THREE.Vector3[] = [];
  b.place([tx, 0, tz], 0, () => {
    b.box([6.4, 0.35, 5.4], [0, 0.175, 0], P.concrete);
    b.box([4.4, 3, 2.6], [0, 1.85, 0], P.transformer);
    b.box([4.6, 0.12, 2.8], [0, 3.41, 0], P.transformer);
    for (let index = 0; index < 5; index++) {
      for (const side of [-1, 1]) b.box([0.08, 2.9, 0.1], [-1.8 + index * 0.9, 1.85, side * 1.33], P.transformer);
    }
    // Radyatör petekleri, iki yanda.
    for (const side of [-1, 1]) {
      for (let index = 0; index < 7; index++) b.box([0.06, 2.3, 0.85], [-1.5 + index * 0.5, 1.95, side * 1.85], P.transformer);
      for (const y of [0.85, 3.05]) b.rod([-1.7, y, side * 1.5], [1.7, y, side * 1.5], 0.07, P.transformer);
    }
    // Genleşme tankı.
    b.cylinder(0.42, 2.4, [1.65, 4.3, 0], P.transformer, { rotation: [90, 0, 0], segments: 12 });
    for (const z of [-0.8, 0.8]) b.box([0.12, 0.6, 0.12], [1.65, 3.75, z], P.steelDark);
    // YG buşingleri.
    for (const offset of [-1, 0, 1]) {
      b.cylinder(0.22, 0.2, [-1.4, 3.57, offset], P.steelDark);
      insulator(b, [-1.4, 3.67, offset], [-1.4, 5.3, offset], 0.24, 8);
      b.cylinder(0.1, 0.25, [-1.4, 5.42, offset], P.galvanized);
      bushings.push(new THREE.Vector3(tx - 1.4, 5.55, tz + offset));
    }
    // AG buşingleri ve kablo kutusu.
    for (const offset of [-0.7, 0, 0.7]) insulator(b, [0.4, 3.47, offset], [0.4, 4.15, offset], 0.14, 3);
    b.box([0.6, 1.6, 2], [2.5, 1.4, 0], P.transformer);
    b.box([0.35, 1.2, 0.9], [-2.38, 1.6, 0.8], P.steel);
    b.box([0.04, 0.42, 0.42], [-2.22, 2.35, -0.6], '#f2c21b', { rotation: [45, 0, 0] });
    // Taban şasisi, topraklama lamaları, Buchholz rölesi ve genleşme tankına çıkan boru, basınç tahliye cihazı.
    b.box([4.5, 0.14, 2.7], [0, 0.42, 0], P.steelDark);
    for (const side of [-1, 1]) earthStrap(b, [[side * 2.21, 0.75, side * 1.1], [side * 2.21, 0.38, side * 1.1], [side * 2.9, 0.37, side * 1.4]]);
    b.rod([0.85, 3.47, 0.55], [1.18, 3.72, 0.55], 0.05, P.transformer, { segments: 8 });
    b.rod([1.18, 3.72, 0.55], [1.55, 3.92, 0.55], 0.05, P.transformer, { segments: 8 });
    b.box([0.24, 0.2, 0.18], [1.18, 3.72, 0.55], P.steelDark);
    b.cylinder(0.13, 0.14, [-0.5, 3.54, -0.85], P.steelDark, { segments: 10 });
    // Dar yüzde merdiven.
    for (const z of [-0.38, 0.06]) b.box([0.05, 2.9, 0.05], [-2.24, 1.95, z], P.galvanized);
    for (let rung = 0; rung < 9; rung++) b.rod([-2.24, 0.75 + rung * 0.32, -0.38], [-2.24, 0.75 + rung * 0.32, 0.06], 0.016, P.galvanized);
    b.detail(() => {
      boltFrame(b, [0, 3.48, 0], 4.5, 2.7, 0.32, 0.024, P.transformer);
      for (const [sx, sz] of CORNERS) liftingLug(b, [sx * 2.12, 3.47, sz * 1.22], sx * sz > 0 ? 45 : -45, P.transformer);
      for (const offset of [-1, 0, 1]) boltCircle(b, [-1.4, 3.68, offset], 0.17, 8, 'y', 0.016, P.steelDark);
      dial(b, [-2.205, 2.95, -0.15], 0.08, 'x');
      nameplate(b, [-2.0, 2.45, 1.32], 0.26, 0.18);
      // Kumanda dolabı: menteşeler, kol, etiket (yüzü -x yönünde).
      b.place([-2.555, 0, 0.8], -90, () => {
        hinge(b, [-0.4, 1.9, 0]);
        hinge(b, [-0.4, 1.3, 0]);
        doorHandle(b, [0.36, 1.65, 0]);
        nameplate(b, [0, 2.05, 0], 0.2, 0.07);
      });
    });
    b.shadowBox([4.6, 3.5, 4.8], [0, 1.75, 0]);
    b.shadowBox([0.9, 1, 2.4], [1.65, 4.2, 0], 1, 0);
    b.hitBox([6.4, 5.8, 5.4], [0, 2.9, 0]);
  });
  return bushings;
}

/** Kule vinç. Döner kısım, araba ve kanca ayrı pivotlarda; uyarı lambalarının yerlerini döndürür. */
export function buildCrane(kit: Kit) {
  const b = kit.builder;
  const position = vec(LAYOUT.crane);
  b.place(position, 0, () => {
    b.box([6, 1, 6], [0, 0.5, 0], P.concrete);
    for (const [sx, sz] of CORNERS) b.box([1.6, 0.9, 1.6], [sx * 2, 1.45, sz * 2], P.concreteDark);
    latticeTower(b, [0, 1, 0], 26, 0.8, 0.8, 13, 0.15, 0.07, P.craneYellow);
    b.shadowBox([1.7, 27, 1.7], [0, 13.5, 0], 0.4, 0.6);
    b.shadowBox([6, 1.9, 6], [0, 0.95, 0]);
  });

  const base = kit.frame(position, 0);
  const slew = kit.part(base, [0, 27, 0], [0, CRANE_REST_YAW, 0]);
  const s = slew.builder;
  s.box([2.2, 0.8, 2.2], [0, 0.4, 0], P.craneYellow);
  s.box([1.6, 1.8, 1.5], [0.9, 1.1, 1.55], P.craneCab);
  s.box([0.05, 0.8, 1.2], [1.72, 1.4, 1.55], EMISSIVE.window.color, { emissive: 0.9 });
  // Kule başı (apex) ve askı halatları.
  const apex: V3 = [0, 7.2, 0];
  for (const [sx, sz] of CORNERS) s.beam([sx * 0.8, 0.8, sz * 0.8], apex, 0.16, P.craneYellow);
  s.beam([-0.8, 3.8, 0], [0.8, 3.8, 0], 0.08, P.craneYellow);
  s.beam(apex, [22, 2.4, 0], 0.05, P.steelDark);
  s.beam(apex, [-10.5, 0.9, 0], 0.05, P.steelDark);
  // Ana kol (üçgen kesitli kafes) ve karşı kol.
  truss(s, 1.1, 32, 0.8, 1.6, 0.6, 2, P.craneYellow, 0.12, 0.05, true);
  for (const z of [-0.7, 0.7]) s.beam([-11, 0.8, z], [-1.1, 0.8, z], 0.16, P.craneYellow);
  for (let x = -11; x <= -1.1; x += 2.2) s.beam([x, 0.8, -0.7], [x, 0.8, 0.7], 0.08, P.craneYellow);
  for (const x of [-10, -7.8]) s.box([2, 2.2, 1.6], [x, -0.3, 0], P.concreteDark);
  s.box([9, 0.06, 1.2], [-5.6, 0.9, 0], P.steelDark);

  const trolley = kit.part(slew.pivot, [CRANE_REST.trolley, 0.55, 0]);
  trolley.builder.box([1.3, 0.4, 1.5], [0, 0, 0], P.steelDark);
  for (const x of [-0.4, 0.4]) trolley.builder.cylinder(0.14, 0.2, [x, -0.3, 0], P.dark, { rotation: [90, 0, 0] });

  const hook = kit.part(trolley.pivot, [0, -CRANE_REST.rope, 0]);
  const h = hook.builder;
  h.box([0.6, 0.8, 0.45], [0, 0, 0], P.craneYellow);
  h.box([0.12, 0.35, 0.12], [0, -0.55, 0], P.steelDark);
  // Askıdaki prefabrik köşk (sapanlarıyla): köşk grubunun parçası, onunla birlikte vurgulanır.
  const load = kit.part(hook.pivot, [0, 0, 0], [0, 0, 0], 'kiosks');
  buildKioskLoad(load.builder);

  return {
    slew: slew.pivot,
    trolley: trolley.pivot,
    hook: hook.pivot,
    lights: [
      { parent: slew.pivot, position: [32.2, 2.6, 0] as V3 },
      { parent: slew.pivot, position: [0, 7.5, 0] as V3 },
      { parent: slew.pivot, position: [-11, 1.2, 0] as V3 },
    ],
  };
}

/**
 * Prefabrik köşkün indirildiği temel (`LAYOUT.kiosks.plinth`): vincin oraya dönüşü (kol yönü, derece), arabanın
 * uzaklığı ve köşkün tabanı temelin üstüne değene kadar halat boyu. Kanca bloğu arabadan 0,55 + halat kadar aşağıda,
 * köşkün tabanı kancanın `KIOSK_LOAD_DROP` altında; temelin üstü 0,3 m.
 */
const CRANE_TARGET = (() => {
  const plinthX = LAYOUT.kiosks.plinth[0] - LAYOUT.crane[0];
  const plinthZ = LAYOUT.kiosks.plinth[2] - LAYOUT.crane[2];
  // Kolun yerel +x'i y dönüşüyle (cos θ, -sin θ) yönüne bakar.
  return { yaw: THREE.MathUtils.radToDeg(Math.atan2(-plinthZ, plinthX)), trolley: Math.hypot(plinthX, plinthZ) };
})();

/** Vincin dinlenme hâli: kol temelin 35° yanında, köşk yüksekte asılı. Kol yönü (derece), araba ve halat boyu. */
export const CRANE_REST_YAW = CRANE_TARGET.yaw + 35;
export const CRANE_REST = { trolley: CRANE_TARGET.trolley, rope: 9 };

/** Temelin üstü: dinlenme yönüne göre dönüş, araba ve halat boyu. */
export const CRANE_PLINTH = { slew: -35, trolley: CRANE_TARGET.trolley, rope: 27 + 0.55 - KIOSK_LOAD_DROP - 0.32 };

/** Kepçenin koyu parçaları (yürüyüş takımı, şasi), sarı gövdeden ayrışır. */
const EXCAVATOR_DARK = '#2c2d2f';
const CHROME_ROD = '#cdd1d4';

/**
 * Paletli ekskavatör (≈14 t). Yürüyüş takımı sabit: yuvarlak uçlu paletler, üst yüzde pabuçlar, dışta avare ve yürüyüş
 * dişlisi, alt makaralar, döner tabla. Üst yapı, bom, arm ve kova ayrı pivotlarda döner; üst yapıda arkası yuvarlak
 * karşı ağırlık, panjurlu motor kaputu, egzoz, korkuluk, camlı kabin. Hidrolik silindirler (bomda iki, armda bir,
 * kovada bir) iki parçadır: gövde bir uzva, piston kolu diğerine bağlı; her karede birbirine bakacak şekilde döner
 * (`aim`), uzuv açıldıkça piston kolu gövdeden çıkar.
 */
export function buildExcavator(kit: Kit) {
  const position = LAYOUT.excavator;
  const b = kit.builder;
  const track = new THREE.Shape();
  track.moveTo(-1.62, 0);
  track.lineTo(1.62, 0);
  track.absarc(1.62, 0.38, 0.38, -Math.PI / 2, Math.PI / 2, false);
  track.lineTo(-1.62, 0.76);
  track.absarc(-1.62, 0.38, 0.38, Math.PI / 2, Math.PI * 1.5, false);
  b.place(position, 0, () => {
    for (const side of [-1, 1]) {
      const z = side * 1.15;
      extrude(b, track, 0.6, '#2b2a28', { center: z, bevel: 0.03, finish: 'darkMetal', curveSegments: 8, grain: 1.3 });
      // Pabuçlar (üst yüzde), dış yüzde şasi sacı, avare ve dişli, makaralar.
      for (let index = 0; index < 16; index++) b.box([0.06, 0.045, 0.64], [-1.6 + index * 0.213, 0.775, z], '#3a3836', { finish: 'darkMetal', grain: 1.3 });
      b.box([2.7, 0.3, 0.04], [0, 0.4, side * 1.465], '#3d3c39', { finish: 'darkMetal', grain: 1.3 });
      for (const x of [-1.62, 1.62]) {
        b.cylinder(0.3, 0.05, [x, 0.38, side * 1.47], '#55585b', { rotation: [90, 0, 0], segments: 16, finish: 'metal' });
        b.cylinder(0.11, 0.08, [x, 0.38, side * 1.47], EXCAVATOR_DARK, { rotation: [90, 0, 0], segments: 8 });
      }
      for (const x of [-0.95, -0.32, 0.32, 0.95]) b.cylinder(0.1, 0.06, [x, 0.15, side * 1.47], '#4a4d50', { rotation: [90, 0, 0], segments: 10, finish: 'metal' });
      b.cylinder(0.08, 0.06, [0, 0.66, side * 1.47], '#4a4d50', { rotation: [90, 0, 0], segments: 10, finish: 'metal' });
    }
    // Alt şasi ve döner tabla.
    b.box([1.8, 0.4, 1.7], [0, 0.6, 0], EXCAVATOR_DARK);
    b.cylinder(0.9, 0.16, [0, 0.93, 0], P.steelDark, { segments: 22 });
    b.shadowBox([4.2, 2.8, 3], [0, 1.4, 0]);
  });

  const base = kit.frame(position, 0);
  const upper = kit.part(base, [0, 1.05, 0]);
  const u = upper.builder;
  // Şasi, motor bölmesi ve arkası yuvarlak karşı ağırlık.
  u.box([3.1, 0.18, 2.36], [-0.2, 0.09, 0], EXCAVATOR_DARK);
  u.box([1.5, 0.92, 2.3], [-0.9, 0.64, 0], P.excavator);
  const counterweight = new THREE.CylinderGeometry(1.15, 1.15, 0.86, 20, 1, false, Math.PI, Math.PI);
  u.geometry(counterweight, new THREE.Matrix4().makeTranslation(-1.15, 0.61, 0), P.excavator, { smoothness: 1 });
  counterweight.dispose();
  u.box([0.06, 0.12, 2.0], [-2.28, 0.4, 0], EXCAVATOR_DARK);
  u.box([1.4, 0.1, 2.16], [-0.95, 1.13, 0], P.excavator);
  for (const side of [-1, 1]) for (let slat = 0; slat < 5; slat++) u.box([0.55, 0.03, 0.02], [-0.75, 0.42 + slat * 0.09, side * 1.156], EXCAVATOR_DARK);
  // Sağ önde takım dolabı, egzoz, kaput üstünde korkuluk.
  u.box([0.9, 0.72, 0.62], [0.78, 0.54, -0.86], P.excavator);
  u.rod([-0.5, 1.15, -0.72], [-0.5, 1.72, -0.72], 0.05, EXCAVATOR_DARK, { segments: 8 });
  u.cylinder(0.065, 0.06, [-0.5, 1.74, -0.72], EXCAVATOR_DARK, { segments: 8 });
  for (const x of [-1.45, -0.75, -0.05]) u.rod([x, 1.18, -1.1], [x, 1.62, -1.1], 0.022, P.excavator);
  u.rod([-1.45, 1.62, -1.1], [-0.05, 1.62, -1.1], 0.022, P.excavator);
  // Kabin (sol ön): taban, camlı gövde, köşe dikmeleri, tavan; tavanda iş lambası.
  const cab = { x: 0.68, z: 0.66 };
  u.box([1.0, 0.3, 0.95], [cab.x, 0.33, cab.z], P.excavator);
  u.box([0.96, 1.12, 0.91], [cab.x, 1.04, cab.z], P.glass, { grain: 0.35 });
  for (const [dx, dz] of [[-0.48, -0.455], [0.48, -0.455], [0.48, 0.455], [-0.48, 0.455]] as const) {
    u.box([0.07, 1.14, 0.07], [cab.x + dx, 1.05, cab.z + dz], EXCAVATOR_DARK);
  }
  u.box([0.05, 1.1, 0.05], [cab.x - 0.05, 1.05, cab.z + 0.465], EXCAVATOR_DARK);
  u.box([1.0, 0.06, 0.95], [cab.x, 0.5, cab.z], EXCAVATOR_DARK);
  u.box([1.08, 0.08, 1.02], [cab.x - 0.02, 1.65, cab.z], P.excavator);
  u.box([0.3, 0.1, 0.16], [cab.x + 0.42, 1.74, cab.z], EMISSIVE.lampFace.color, { emissive: 4 });
  u.rod([cab.x + 0.2, 0.55, cab.z + 0.5], [cab.x + 0.2, 1.4, cab.z + 0.5], 0.018, P.galvanized);
  // Bom ayağının taşıyıcı sacları.
  for (const dz of [-0.28, 0.28]) u.box([0.75, 1.0, 0.07], [0.95, 0.68, -0.35 + dz], P.excavator);

  const boom = kit.part(upper.pivot, [0.9, 1.15, -0.35], [0, 0, EXCAVATOR_REST.boom]);
  const bo = boom.builder;
  // Bom: kutu kesitli, kökten uca daralan "muz" biçimi; dirseklerde yuvarlak geçiş, pim yuvaları.
  bo.beam([0, 0, 0], [1.35, 1.28, 0], 0.52, P.excavator, { depth: 0.5 });
  bo.cylinder(0.27, 0.5, [1.35, 1.28, 0], P.excavator, { rotation: [90, 0, 0], segments: 12 });
  bo.beam([1.35, 1.28, 0], [2.75, 1.7, 0], 0.48, P.excavator, { depth: 0.48 });
  bo.cylinder(0.25, 0.48, [2.75, 1.7, 0], P.excavator, { rotation: [90, 0, 0], segments: 12 });
  bo.beam([2.75, 1.7, 0], [4.4, 1.0, 0], 0.38, P.excavator, { depth: 0.44 });
  bo.cylinder(0.2, 0.5, [4.4, 1.0, 0], P.excavator, { rotation: [90, 0, 0], segments: 12 });
  for (const [x, y, length] of [[0, 0, 0.72], [4.4, 1.0, 0.6]] as const) bo.cylinder(0.09, length, [x, y, 0], P.steelDark, { rotation: [90, 0, 0], segments: 8 });
  bo.box([0.32, 0.26, 0.62], [1.9, 1.12, 0], P.excavator);
  bo.box([0.3, 0.3, 0.3], [1.7, 1.8, 0], P.excavator);
  // Hidrolik hortumlar bomun sırtı boyunca.
  for (const dz of [-0.12, 0.12]) bo.cable([[0.25, 0.45, dz], [1.35, 1.6, dz], [2.75, 2.0, dz], [4.15, 1.35, dz]], 0.028, P.cable, { step: 0.4 });

  const stick = kit.part(boom.pivot, [4.4, 1, 0], [0, 0, EXCAVATOR_REST.stick]);
  const st = stick.builder;
  st.beam([-0.05, 0.85, 0], [0.12, -0.9, 0], 0.36, P.excavator, { depth: 0.36 });
  st.beam([0.12, -0.9, 0], [0.3, -2.5, 0], 0.3, P.excavator, { depth: 0.34 });
  st.box([0.22, 0.22, 0.3], [-0.15, 0.75, 0], P.excavator);
  st.box([0.2, 0.2, 0.3], [-0.22, 0.4, 0], P.excavator);
  st.cylinder(0.15, 0.42, [0.3, -2.5, 0], P.excavator, { rotation: [90, 0, 0], segments: 10 });

  const bucket = kit.part(stick.pivot, [0.3, -2.5, 0], [0, 0, EXCAVATOR_REST.bucket]);
  const bu = bucket.builder;
  // Kova: kavisli sırt, düz ağız, kesici kenarda dişler; arkasında bağlantı kulakları.
  const shell = new THREE.Shape();
  shell.moveTo(-0.12, 0.12);
  shell.lineTo(0.45, 0.2);
  shell.quadraticCurveTo(1.0, 0.12, 1.0, -0.42);
  shell.lineTo(0.92, -0.72);
  shell.lineTo(0.15, -0.3);
  shell.closePath();
  extrude(bu, shell, 0.95, P.steelDark, { bevel: 0.03, curveSegments: 8, grain: 1.4 });
  const lip = new THREE.Vector3(0.92, -0.72, 0);
  const tooth = new THREE.Vector3(0.77, -0.42, 0).normalize();
  for (const z of [-0.36, -0.18, 0, 0.18, 0.36]) bu.beam(lip.clone().setZ(z), lip.clone().addScaledVector(tooth, 0.16).setZ(z), 0.06, P.steelDark, { depth: 0.08 });
  bu.box([0.2, 0.18, 0.5], [-0.25, 0.25, 0], EXCAVATOR_DARK);

  // Hidrolik silindirler. a: gövdenin bağlandığı nokta (A uzvunda), b: piston kolunun ucu (B uzvunda), pivot: B'nin A'daki
  // eklemi; açı: eklemin z dönüşü. Gövde a'dan b'ye, kol b'den a'ya bakar.
  type Joint = 'boom' | 'stick' | 'bucket';
  const hydraulics: { joint: Joint; barrel: THREE.Object3D; rod: THREE.Object3D; a: THREE.Vector2; b: THREE.Vector2; pivot: THREE.Vector2 }[] = [];
  const solve = (a: THREE.Vector2, bLocal: THREE.Vector2, pivot: THREE.Vector2, degrees: number) => {
    const angle = THREE.MathUtils.degToRad(degrees);
    const bInA = bLocal.clone().rotateAround(new THREE.Vector2(), angle).add(pivot);
    const aInB = a.clone().sub(pivot).rotateAround(new THREE.Vector2(), -angle);
    return {
      barrel: Math.atan2(bInA.y - a.y, bInA.x - a.x),
      rod: Math.atan2(aInB.y - bLocal.y, aInB.x - bLocal.x),
      length: bInA.distanceTo(a),
    };
  };
  const hydraulic = (
    joint: Joint,
    parentA: THREE.Object3D,
    parentB: THREE.Object3D,
    a: readonly [number, number, number],
    bLocal: readonly [number, number, number],
    pivot: readonly [number, number],
    offsets: readonly number[],
    radius: number,
  ) => {
    const pa = new THREE.Vector2(a[0], a[1]);
    const pb = new THREE.Vector2(bLocal[0], bLocal[1]);
    const pp = new THREE.Vector2(pivot[0], pivot[1]);
    const rest = solve(pa, pb, pp, EXCAVATOR_REST[joint]);
    const barrel = kit.part(parentA, a, [0, 0, THREE.MathUtils.radToDeg(rest.barrel)]);
    const rod = kit.part(parentB, bLocal, [0, 0, THREE.MathUtils.radToDeg(rest.rod)]);
    const barrelLength = rest.length * 0.6;
    const rodLength = rest.length * 0.62;
    for (const dz of offsets) {
      barrel.builder.cylinder(radius * 1.15, 0.16, [0, 0, dz], P.excavator, { rotation: [90, 0, 0], segments: 10 });
      barrel.builder.rod([0, 0, dz], [barrelLength, 0, dz], radius, P.excavator, { segments: 10 });
      barrel.builder.rod([barrelLength - 0.08, 0, dz], [barrelLength, 0, dz], radius * 1.12, EXCAVATOR_DARK, { segments: 10 });
      rod.builder.rod([0, 0, dz], [rodLength, 0, dz], radius * 0.55, CHROME_ROD, { segments: 8, finish: 'metal' });
      rod.builder.cylinder(radius * 0.9, 0.14, [0, 0, dz], EXCAVATOR_DARK, { rotation: [90, 0, 0], segments: 10 });
    }
    hydraulics.push({ joint, barrel: barrel.pivot, rod: rod.pivot, a: pa, b: pb, pivot: pp });
  };
  hydraulic('boom', upper.pivot, boom.pivot, [1.25, 0.45, -0.35], [1.9, 1.0, 0], [0.9, 1.15], [-0.34, 0.34], 0.1);
  hydraulic('stick', boom.pivot, stick.pivot, [1.7, 1.95, 0], [-0.15, 0.75, 0], [4.4, 1.0], [0], 0.1);
  hydraulic('bucket', stick.pivot, bucket.pivot, [-0.22, 0.4, 0], [-0.3, 0.3, 0], [0.3, -2.5], [0], 0.08);

  /** Uzuvların açılarına göre silindirleri birbirine çevirir (her karede, açılar ayarlandıktan sonra). */
  const aim = (state: Record<Joint, number>) => {
    for (const item of hydraulics) {
      const solved = solve(item.a, item.b, item.pivot, state[item.joint]);
      item.barrel.rotation.z = solved.barrel;
      item.rod.rotation.z = solved.rod;
    }
  };

  return { upper: upper.pivot, boom: boom.pivot, stick: stick.pivot, bucket: bucket.pivot, aim };
}

/** Ekskavatörün dinlenme açıları (derece): kova kanalın ucunda. */
export const EXCAVATOR_REST = { boom: -9, stick: 6, bucket: 18 };

/** Güneş tarlası: direkler ve tork boruları sabit; paneller tek InstancedMesh (eksen etrafında döner). */
export function buildSolarFrames(b: Builder) {
  const { x0, columns, moduleWidth, rows } = LAYOUT.solar;
  const length = columns * moduleWidth;
  for (const z of rows) {
    for (let column = 0; column <= columns; column++) b.cylinder(0.08, 1.5, [x0 + column * moduleWidth, 0.75, z], P.steel, { segments: 6 });
    b.rod([x0 - 0.2, 1.5, z], [x0 + length + 0.2, 1.5, z], 0.08, P.steel);
    b.box([0.35, 0.35, 0.35], [x0 + length / 2, 1.35, z + 0.25], P.steelDark);
  }
  // Son sıranın kurulmayı bekleyen panelleri: paletlerde.
  const last = rows[rows.length - 1];
  for (const [x, z] of [
    [x0 + length * 0.72, last + 3.6],
    [x0 + length * 0.72 + 2.6, last + 3.6],
  ] as const) {
    b.box([2.3, 0.14, 1.3], [x, 0.07, z], P.wood);
    b.box([2.15, 0.85, 1.15], [x, 0.57, z], P.solarCell, { grain: 0.5 });
    b.box([2.2, 0.06, 1.2], [x, 1.0, z], P.solarFrame);
    b.shadowBox([2.3, 1, 1.3], [x, 0.5, z]);
  }
  // Toplama kutusu.
  b.box([0.1, 1.2, 0.1], [x0 - 1.2, 0.6, 3], P.steel);
  b.box([0.6, 0.8, 0.3], [x0 - 1.2, 1.3, 3], P.white);
  b.box([0.08, 0.08, 0.02], [x0 - 1.05, 1.5, 3.16], '#58ff9a', { emissive: 3 });
}

/** Panel modülünün yerleri: sıra, sütun ve merkez. */
export function solarModules() {
  const { x0, columns, moduleWidth, rows, installedInLastRow } = LAYOUT.solar;
  const modules: { row: number; column: number; position: THREE.Vector3 }[] = [];
  rows.forEach((z, row) => {
    const count = row === rows.length - 1 ? installedInLastRow : columns;
    for (let column = 0; column < count; column++) {
      modules.push({ row, column, position: new THREE.Vector3(x0 + (column + 0.5) * moduleWidth, 1.6, z) });
    }
  });
  return modules;
}

/** Tek panel modülü (ekseni tork borusunda, yerel x boyunca). */
export function buildSolarPanel(b: Builder) {
  const width = LAYOUT.solar.moduleWidth - 0.1;
  b.box([width, 0.05, 3.5], [0, 0.12, 0], P.solarCell, { grain: 0.5 });
  for (const z of [-1.75, 1.75]) b.box([width, 0.07, 0.05], [0, 0.12, z], P.solarFrame);
  for (const x of [-width / 2, width / 2]) b.box([0.05, 0.07, 3.5], [x, 0.12, 0], P.solarFrame);
  for (const z of [-0.88, 0, 0.88]) b.box([width - 0.05, 0.06, 0.025], [0, 0.13, z], '#33497a');
  b.box([0.025, 0.06, 3.45], [0, 0.13, 0], '#33497a');
  b.box([0.2, 0.12, 2.6], [0, 0.03, 0], P.steel);
}

/** Rüzgâr türbini: kule, gövde ve ayrı pivotta dönen rotor. */
export function buildTurbine(kit: Kit) {
  const position = LAYOUT.turbine;
  const yaw = 28;
  const b = kit.builder;
  b.place(position, yaw, () => {
    b.cylinder(4.5, 0.5, [0, 0.25, 0], P.concrete, { segments: 16 });
    b.cylinder(1.75, 40, [0, 20.5, 0], P.turbine, { radiusTop: 1.05, segments: 14 });
    b.box([0.9, 2, 0.2], [0, 1.6, 1.72], P.steelDark);
    b.box([2.4, 2.4, 6], [0, 41.7, -0.8], P.turbine);
    b.box([1.4, 0.4, 1.6], [0, 43.1, -2.6], P.turbine);
    b.shadowBox([3.5, 40, 3.5], [0, 20, 0], 0.6, 0.6);
  });
  const frame = kit.frame(position, yaw);
  const rotor = kit.part(frame, [0, 41.7, 2.6]);
  const r = rotor.builder;
  r.sphere(1.1, [0, 0, 0], P.turbine, { segments: 10 });
  r.cone(1.05, 1.8, [0, 0, 0.9], P.turbine, { rotation: [90, 0, 0], segments: 10 });
  for (let index = 0; index < 3; index++) {
    r.transform(new THREE.Matrix4().makeRotationZ((index * Math.PI * 2) / 3), () => {
      // Kanat: kökten uca daralan dört parça, uca doğru hafif burulma.
      const sections = [
        { from: 0.9, to: 3.5, chord: 1.2, thick: 0.6, twist: 4 },
        { from: 3.5, to: 8, chord: 1.5, thick: 0.38, twist: 9 },
        { from: 8, to: 13, chord: 1, thick: 0.26, twist: 13 },
        { from: 13, to: 18, chord: 0.55, thick: 0.15, twist: 16 },
      ];
      for (const section of sections) {
        r.box([section.chord, section.to - section.from, section.thick], [0.18, (section.from + section.to) / 2, 0], P.turbine, {
          rotation: [0, section.twist, 0],
        });
      }
    });
  }
  return { rotor: rotor.pivot, light: vec(position).add(new THREE.Vector3(0, 43.5, 0)) };
}

/** Projektör kulesi (römorklu): lamba başlıkları hedefe bakar. */
export function buildLightTower(b: Builder, lamp: THREE.Vector3, target: THREE.Vector3) {
  const heading = Math.atan2(target.x - lamp.x, target.z - lamp.z);
  const yaw = THREE.MathUtils.radToDeg(heading);
  b.place([lamp.x, 0, lamp.z], yaw, () => {
    b.box([1.4, 0.7, 2.6], [0, 0.85, -0.4], '#d6d2c7');
    b.box([1.3, 0.5, 1.2], [0, 1.45, -0.9], '#e2b02e');
    for (const x of [-0.75, 0.75]) b.cylinder(0.32, 0.22, [x, 0.32, -0.4], P.tire, { rotation: [0, 0, 90] });
    for (const [sx, sz] of [
      [-1, -1],
      [1, -1],
      [-1, 1],
      [1, 1],
    ] as const) {
      b.beam([sx * 0.6, 0.9, -0.4 + sz * 1], [sx * 1.6, 0.25, -0.4 + sz * 1.6], 0.09, P.steel);
      b.box([0.3, 0.06, 0.3], [sx * 1.6, 0.03, -0.4 + sz * 1.6], P.steelDark);
    }
    b.box([0.24, 4, 0.24], [0, 3.2, 0], P.galvanized);
    b.box([0.18, 3.6, 0.18], [0, 6.8, 0], P.galvanized);
    b.box([0.12, 1.2, 0.12], [0, 8.6, 0], P.galvanized);
    b.box([2.2, 0.1, 0.12], [0, lamp.y - 0.3, 0], P.steelDark);
    // Dört lamba, hedefe doğru eğik.
    const tilt = THREE.MathUtils.radToDeg(Math.atan2(lamp.y, Math.hypot(target.x - lamp.x, target.z - lamp.z)));
    for (const [x, y] of [
      [-0.7, 0.25],
      [0.7, 0.25],
      [-0.7, -0.35],
      [0.7, -0.35],
    ] as const) {
      b.box([0.6, 0.45, 0.18], [x, lamp.y + y, 0], P.dark, { rotation: [tilt, 0, 0] });
      b.box([0.5, 0.36, 0.04], [x, lamp.y + y, 0.11], EMISSIVE.lampFace.color, { emissive: EMISSIVE.lampFace.strength, rotation: [tilt, 0, 0] });
      // Siperlik: lambanın üstünde öne uzanan sac, ışığı aşağı toplar.
      b.box([0.64, 0.025, 0.26], [x, lamp.y + y + 0.25, 0.12], P.dark, { rotation: [tilt, 0, 0] });
    }
    // Teleskopik direğin bilezikleri, direk boyunca inen besleme kablosu ve bağlantı kutusu.
    for (const y of [5.2, 8.6]) b.box([0.34, 0.1, 0.34], [0, y, 0], P.steelDark);
    b.cable(
      [
        [0.2, lamp.y - 0.4, -0.05],
        [0.17, 6, -0.12],
        [0.17, 2.4, -0.15],
        [0.35, 1.5, -0.5],
      ],
      0.018,
      P.cable,
      { step: 0.8 },
    );
    b.box([0.32, 0.4, 0.2], [0, 1.75, -0.22], '#d6d2c7');
    b.shadowBox([3.2, 1.7, 3.2], [0, 0.85, -0.4], 0.8, 0.8);
  });
  return [-0.7, 0.7].flatMap((x) => [0.25, -0.35].map((y) => b.world([lamp.x, 0, lamp.z]).add(new THREE.Vector3(x * Math.cos(heading), lamp.y + y, -x * Math.sin(heading)))));
}

/** Şantiye konteynerleri (iki katlı), merdiven, tuvalet ve jeneratör. */
export function buildCamp(b: Builder) {
  b.place(LAYOUT.containers, 0, () => {
    for (const level of [0, 1]) {
      const y0 = level * 2.6;
      b.box([6, 2.5, 2.4], [0, y0 + 1.3, 0], level ? P.containerWhite : P.containerBlue);
      for (let index = 0; index < 14; index++) b.box([0.07, 2.2, 0.05], [-2.6 + index * 0.4, y0 + 1.3, 1.22], level ? '#c4c1b9' : '#35506f');
      for (const [sx, sz] of CORNERS) b.box([0.16, 2.6, 0.16], [sx * 2.92, y0 + 1.3, sz * 1.12], P.steelDark);
      b.box([1.1, 0.8, 0.05], [-1.6, y0 + 1.5, 1.25], EMISSIVE.window.color, { emissive: EMISSIVE.window.strength });
      if (level === 0) b.box([1.1, 0.8, 0.05], [0, y0 + 1.5, 1.25], EMISSIVE.window.color, { emissive: EMISSIVE.window.strength * 0.8 });
      else b.box([1.1, 0.8, 0.05], [0, y0 + 1.5, 1.25], P.glass, { grain: 0.35 });
      b.box([0.9, 2.05, 0.05], [2.35, y0 + 1.1, 1.25], P.steelDark);
      b.box([0.3, 0.12, 0.16], [2.35, y0 + 2.35, 1.32], EMISSIVE.window.color, { emissive: 7 });
    }
    // Merdiven ve sahanlık.
    b.box([1.5, 0.12, 1.1], [2.35, 2.6, 1.85], P.galvanized);
    for (const z of [1.35, 2.35]) b.beam([-1.6, 0, z + 0.05], [1.6, 2.6, z + 0.05], 0.12, P.galvanized);
    for (let step = 1; step < 9; step++) b.box([0.3, 0.05, 1], [-1.6 + step * 0.36, step * 0.29, 1.9], P.galvanized);
    b.beam([-1.6, 1, 2.4], [1.6, 3.6, 2.4], 0.05, P.galvanized);
    b.beam([1.6, 3.6, 2.4], [3.1, 3.6, 2.4], 0.05, P.galvanized);
    b.box([0.8, 0.6, 0.5], [-3.3, 3.6, 0], P.white);
    b.shadowBox([6, 5.2, 2.4], [0, 2.6, 0]);
    b.shadowBox([3.4, 2.7, 1.2], [0.2, 1.35, 1.9], 0.4, 0.2);
  });
  const [campX, , campZ] = LAYOUT.containers;
  b.place([campX + 6.6, 0, campZ - 1.4], -10, () => {
    b.box([1.15, 2.25, 1.15], [0, 1.13, 0], P.toilet);
    b.box([1.25, 0.12, 1.25], [0, 2.31, 0], P.white);
    b.shadowBox([1.15, 2.3, 1.15], [0, 1.15, 0]);
  });
  b.place([campX + 6.5, 0, campZ + 5], 6, () => {
    b.box([3.2, 1.6, 1.3], [0, 0.95, 0], '#3e4a43');
    b.box([3.3, 0.15, 1.4], [0, 0.08, 0], P.dark);
    b.box([3.22, 0.12, 1.32], [0, 1.2, 0], '#e2b02e');
    b.rod([1.1, 1.75, 0.3], [1.1, 2.3, 0.3], 0.07, P.dark);
    b.shadowBox([3.2, 1.75, 1.3], [0, 0.88, 0]);
  });
}

/**
 * Kamyonet: kapının içinde, farları açık, tavanında sarı tepe lambaları (şantiye aracı). Gövde çevre yolundaki
 * araçlarla aynı modeldir (`siteVehicleBody.ts`), burada kapıdan içeri (-z) bakar. Lambaların dünya konumlarını döndürür.
 */
export function buildPickup(b: Builder) {
  let beacons: THREE.Vector3[] = [];
  let headlights: THREE.Vector3[] = [];
  b.place(LAYOUT.pickup, 90, () => {
    const lamps = buildVehicleBody(b, 'pickup', P.white, { beacons: true, cargo: true });
    b.shadowBox([5.4, 1.9, 1.95], [0, 0.95, 0]);
    beacons = lamps.roof.map((lamp) => b.world(lamp));
    headlights = lamps.heads.map((lamp) => b.world(lamp));
  });
  return { beacons, headlights };
}

/** Kanat taşıyan tır (türbinin sıradaki kanadı). Tepe lambasının yerini döndürür. */
export function buildBladeTruck(b: Builder) {
  let beacon = new THREE.Vector3();
  b.place(LAYOUT.bladeTruck, 0, () => {
    b.box([2.6, 2.4, 2.5], [-13.2, 1.9, 0], '#2f5d8a');
    b.box([0.05, 1, 2.1], [-14.52, 2.4, 0], P.glass, { grain: 0.35 });
    b.box([3.6, 0.6, 2.3], [-12.6, 0.8, 0], P.dark);
    for (const x of [-13.6, -11.6]) for (const z of [-1, 1]) b.cylinder(0.5, 0.4, [x, 0.5, z], P.tire, { rotation: [90, 0, 0], segments: 10 });
    b.box([19, 0.45, 2.4], [-1.2, 1.1, 0], P.steelDark);
    for (const x of [5.8, 7.2, 8.6]) for (const z of [-1, 1]) b.cylinder(0.45, 0.4, [x, 0.45, z], P.tire, { rotation: [90, 0, 0], segments: 10 });
    for (const x of [-8.6, 7]) b.box([0.8, 1.2, 2.2], [x, 1.9, 0], P.steelDark);
    // Kanat: kök silindiri ve uca daralan parçalar.
    b.cylinder(1, 1.4, [-9.4, 2.8, 0], P.turbine, { rotation: [0, 0, 90], segments: 12 });
    const sections = [
      { from: -8.7, to: -4.5, chord: 2.6, thick: 1, twist: 3 },
      { from: -4.5, to: 1.5, chord: 2.2, thick: 0.62, twist: 8 },
      { from: 1.5, to: 7, chord: 1.5, thick: 0.4, twist: 12 },
      { from: 7, to: 12.5, chord: 0.8, thick: 0.24, twist: 16 },
    ];
    for (const section of sections) {
      b.box([section.to - section.from, section.thick, section.chord], [(section.from + section.to) / 2, 2.8, 0.25], P.turbine, {
        rotation: [section.twist, 0, 0],
      });
    }
    b.shadowBox([25, 3.6, 2.7], [-1, 1.8, 0], 0.8);
    beacon = b.world([-13.2, 3.25, 0]);
  });
  return beacon;
}

/** İşçi: baret, reflektörlü yelek. pose: duruş (stand), çalışma (work), işaret (point), kaynak (weld). */
export function buildWorker(b: Builder, position: V3, yaw: number, pose: 'stand' | 'work' | 'point' | 'weld' = 'stand') {
  b.place(position, yaw, () => {
    const crouch = pose === 'weld' ? 0.35 : 0;
    for (const z of [-0.11, 0.11]) {
      if (crouch) {
        b.box([0.5, 0.18, 0.18], [0.1, 0.34, z], P.trousers);
        b.box([0.17, 0.42, 0.18], [0.32, 0.2, z], P.trousers);
      } else b.box([0.17, 0.85, 0.18], [0, 0.425, z], P.trousers);
    }
    const y = 1.16 - crouch * 1.3;
    b.box([0.3, 0.62, 0.46], [0, y, 0], P.hiVis);
    b.box([0.31, 0.06, 0.47], [0, y - 0.1, 0], '#dfe3e6', { emissive: 1.4 });
    b.box([0.31, 0.05, 0.47], [0, y + 0.12, 0], '#dfe3e6', { emissive: 1.4 });
    const shoulder = y + 0.26;
    for (const side of [-1, 1]) {
      let hand: V3 = [0.05, shoulder - 0.57, side * 0.31];
      if (pose === 'work' || pose === 'weld') hand = [0.48, shoulder - 0.35, side * 0.16];
      if (pose === 'point' && side === 1) hand = [0.45, shoulder + 0.35, 0.4];
      b.beam([0, shoulder, side * 0.29], hand, 0.1, P.hiVis);
    }
    b.sphere(0.12, [0.02, shoulder + 0.18, 0], P.skin, { segments: 6 });
    b.hemisphere(0.15, [0.02, shoulder + 0.22, 0], P.helmet, { segments: 8 });
    b.cylinder(0.17, 0.02, [0.04, shoulder + 0.23, 0], P.helmet, { segments: 8 });
    if (pose === 'weld') b.box([0.06, 0.2, 0.22], [0.15, shoulder + 0.16, 0], P.dark);
    b.shadowBox([0.45, 1.8 - crouch, 0.5], [0, (1.8 - crouch) / 2, 0], 0.7, 0.5);
  });
}

/** Makara flanşlarının ahşap tonları (yeni, güneş görmüş, eski): her makara konumuna göre birini alır. */
const DRUM_WOOD = ['#93693f', '#a27c4d', '#7c6043'] as const;

/**
 * Kablo makarası. yaw: y dönüşü (derece), raised: döşeme sehpasında, scale: büyüklük, lagged: kalasla kapatılmış.
 * Flanşlar ahşap, dış yüzlerinde çapraz takviye çıtaları, ortada çelik göbek sacı ve mil deliği; birinin üstünde kablo
 * etiketi. Açık makarada kablo sargısı tur tur okunur, üst katın bir kısmı açılmış (basamak), kablonun ucu flanşın
 * üstünden dışarı çıkıp kırmızı başlıkla biter. Kalaslı makarada kalaslar tek tek, iki çelik bantla sarılı.
 */
export function buildDrum(b: Builder, position: V3, yaw: number, raised = false, scale = 1, lagged = false) {
  const p = vec(position);
  const wood = DRUM_WOOD[Math.floor(hash3(p.x * 0.37, 0, p.z * 0.53) * DRUM_WOOD.length)];
  b.place(
    position,
    yaw,
    () => {
      const y = raised ? 1.4 : 1.05;
      for (const z of [-0.58, 0.58]) {
        const out = Math.sign(z);
        const face = z + out * 0.06;
        b.cylinder(1.05, 0.12, [0, y, z], wood, { rotation: [90, 0, 0], segments: 28, finish: 'wood' });
        // Takviye çıtaları (# biçiminde) ve çelik göbek sacı.
        for (const offset of [-0.36, 0.36]) {
          b.box([1.82, 0.11, 0.05], [0, y + offset, face + out * 0.02], P.woodDark, { finish: 'wood' });
          b.box([0.11, 1.82, 0.05], [offset, y, face + out * 0.065], P.woodDark, { finish: 'wood' });
        }
        b.cylinder(0.24, 0.02, [0, y, face + out * 0.1], P.steelDark, { rotation: [90, 0, 0], segments: 14 });
        b.cylinder(0.09, 0.03, [0, y, face + out * 0.1], P.dark, { rotation: [90, 0, 0], segments: 10 });
        b.detail(() => {
          for (const [bx, by] of CORNERS) bolt(b, [bx * 0.36, y + by * 0.36, face + out * 0.1], 'z', 0.025);
          boltCircle(b, [0, y, face + out * 0.115], 0.18, 6, 'z', 0.018, P.galvanized);
        });
      }
      // Kablo etiketi (kâğıt, flanşın dışında).
      b.box([0.3, 0.2, 0.01], [0.6, y + 0.55, 0.648], '#e6e2d6', { finish: 'matte' });
      if (lagged) {
        // Kalaslar ve iki çelik bant.
        const planks = 22;
        for (let index = 0; index < planks; index++) {
          const angle = (index / planks) * Math.PI * 2;
          const tone = index % 3 === 0 ? P.woodDark : wood;
          b.box([0.05, 0.27, 1.04], [Math.cos(angle) * 0.97, y + Math.sin(angle) * 0.97, 0], tone, {
            rotation: [0, 0, THREE.MathUtils.radToDeg(angle)],
            finish: 'wood',
          });
        }
        for (const z of [-0.3, 0.3]) b.cylinder(1.005, 0.035, [0, y, z], P.galvanized, { rotation: [90, 0, 0], segments: 28 });
      } else {
        // Sargı: alt kat dolu, üst kat yarısına kadar; turlar sığ oluklarla okunur.
        b.cylinder(0.84, 1.04, [0, y, 0], P.cable, { rotation: [90, 0, 0], segments: 22 });
        const turns = 8;
        for (let turn = 0; turn < turns; turn++) {
          const z = -0.47 + (turn / (turns - 1)) * 0.94;
          const outer = turn < 5;
          b.cylinder(outer ? 0.9 : 0.865, 0.1, [0, y, z], P.cable, { rotation: [90, 0, 0], segments: 22 });
        }
        // Kablonun ucu: üst kattan çıkıp flanşın üstünden dışarı sarkar, kırmızı başlıkla biter.
        const end = [
          [-0.15, y + 0.9, 0.0],
          [0.15, y + 0.98, 0.32],
          [0.32, y + 1.07, 0.62],
          [0.42, y + 0.92, 0.78],
          [0.47, y + 0.7, 0.8],
        ] as const;
        b.cable(end, 0.04, P.cable, { step: 0.12 });
        b.cylinder(0.05, 0.12, [0.47, y + 0.64, 0.8], P.barrierRed, { segments: 8, finish: 'plastic' });
      }
      b.cylinder(0.16, 1.36, [0, y, 0], P.steelDark, { rotation: [90, 0, 0], segments: 10 });
      if (raised) {
        for (const z of [-0.82, 0.82]) {
          b.beam([-0.7, 0, z], [0, y, z], 0.1, P.steelDark);
          b.beam([0.7, 0, z], [0, y, z], 0.1, P.steelDark);
        }
        b.rod([0, y, -1.02], [0, y, 1.02], 0.05, P.galvanized);
      }
      b.shadowBox([2.1, y + 1.05, 1.4], [0, (y + 1.05) / 2, 0]);
    },
    scale,
  );
}

/** Trafik konisi. */
export function buildCone(b: Builder, position: V3) {
  const p = vec(position);
  b.placeTilted(p, [jitter(p.x, p.z, 4, 1), jitter(p.x, p.z, 180, 2), jitter(p.x, p.z, 4, 3)], () => {
    b.box([0.38, 0.04, 0.38], [0, 0.02, 0], P.dark);
    b.cone(0.16, 0.72, [0, 0.4, 0], P.cone, { segments: 8 });
    b.cylinder(0.085, 0.1, [0, 0.44, 0], P.white, { segments: 8 });
  });
}

/** Plastik bariyer (kırmızı / beyaz sırayla). */
export function buildBarrier(b: Builder, position: V3, yaw: number, white: boolean) {
  const p = vec(position);
  b.placeTilted(p, [jitter(p.x, p.z, 1.5, 4), yaw + jitter(p.x, p.z, 6, 5), jitter(p.x, p.z, 1.5, 6)], () => {
    b.box([1.2, 0.7, 0.3], [0, 0.5, 0], white ? P.white : P.barrierRed);
    for (const x of [-0.45, 0.45]) b.box([0.2, 0.15, 0.6], [x, 0.08, 0], white ? P.white : P.barrierRed);
    b.shadowBox([1.2, 0.85, 0.4], [0, 0.42, 0], 0.8, 0.5);
  });
}

/** Yığın (toprak, çakıl, kum): iki koninin birleşimi. */
export function buildPile(b: Builder, position: V3, radius: number, height: number, paint: Paint) {
  const p = vec(position);
  // Tohum konumdan: her yığın başka biçimde. Taban düzlenir, yığın biraz basık ve yana yatık durur.
  const seed = Math.abs(p.x * 1.37 + p.z * 0.71) % 17;
  b.blob([radius, height, radius * 0.85], [p.x, 0, p.z], paint, { detail: 2, roughness: 0.22, seed, flat: 0, grain: 1.3, rotation: [0, seed * 21, 0] });
  b.blob([radius * 0.6, height * 0.7, radius * 0.55], [p.x + radius * 0.6, 0, p.z + radius * 0.25], paint, {
    detail: 1,
    roughness: 0.25,
    seed: seed + 5,
    flat: 0,
    grain: 1.3,
  });
  b.shadowBox([radius * 1.6, height, radius * 1.6], [p.x + radius * 0.2, height / 2, p.z], 0.7, 0.4);
}

/** Çelik profil ve boru istifleri. */
export function buildStacks(b: Builder) {
  b.place([2, 0, -40], 8, () => {
    for (const x of [-2.6, 0, 2.6]) b.box([0.3, 0.2, 2.4], [x, 0.1, 0], P.wood);
    // Profiller elle istiflenmiş: boyları, uçları ve açıları biraz farklı.
    for (let layer = 0; layer < 2; layer++) {
      for (let index = 0; index < 4; index++) {
        const salt = layer * 4 + index;
        b.box([7 - Math.abs(jitter(salt, 1, 0.5, 7)), 0.34, 0.3], [jitter(salt, 2, 0.25, 8), 0.37 + layer * 0.36, -0.75 + index * 0.5], '#4d5a66', {
          rotation: [0, jitter(salt, 3, 1.6, 9), 0],
        });
      }
    }
    b.shadowBox([7, 0.9, 2.4], [0, 0.45, 0]);
  });
  b.place([50, 0, -33], -15, () => {
    const rows = [3, 2, 1];
    rows.forEach((count, layer) => {
      for (let index = 0; index < count; index++) {
        b.cylinder(0.3, 6, [jitter(layer, index, 0.3, 10), 0.3 + layer * 0.52, (index - (count - 1) / 2) * 0.62], '#62717c', {
          rotation: [0, jitter(layer, index, 2, 11), 90],
          segments: 12,
        });
      }
    });
    b.shadowBox([6, 1.6, 2], [0, 0.8, 0]);
  });
}

/** Çit: direkler ve üst boru (tel örgü çizgilerle ayrıca çizilir). Örgünün çizgi uç noktalarını döndürür. */
export function buildFence(b: Builder) {
  const { x0, x1, z0, z1, gate } = LAYOUT.fence;
  const runs: [THREE.Vector3, THREE.Vector3][] = [
    [new THREE.Vector3(x0, 0, z0), new THREE.Vector3(x1, 0, z0)],
    [new THREE.Vector3(x1, 0, z0), new THREE.Vector3(x1, 0, z1)],
    [new THREE.Vector3(x1, 0, z1), new THREE.Vector3(gate[1], 0, z1)],
    [new THREE.Vector3(gate[0], 0, z1), new THREE.Vector3(x0, 0, z1)],
    [new THREE.Vector3(x0, 0, z1), new THREE.Vector3(x0, 0, z0)],
  ];
  const wires: number[] = [];
  const height = 2;
  for (const [from, to] of runs) {
    const length = from.distanceTo(to);
    const count = Math.max(1, Math.round(length / 3));
    for (let index = 0; index <= count; index++) {
      const point = from.clone().lerp(to, index / count);
      b.box([0.08, height, 0.08], [point.x, height / 2, point.z], P.galvanized);
      b.box([0.6, 0.14, 0.24], [point.x, 0.07, point.z], P.concreteDark);
    }
    b.rod([from.x, height, from.z], [to.x, height, to.z], 0.03, P.galvanized, { segments: 4 });
    // Tel örgü: dikey teller ve iki yatay tel.
    const wireCount = Math.round(length / 0.7);
    for (let index = 0; index <= wireCount; index++) {
      const point = from.clone().lerp(to, index / wireCount);
      wires.push(point.x, 0.15, point.z, point.x, height, point.z);
    }
    for (const y of [0.15, 1.05]) wires.push(from.x, y, from.z, to.x, y, to.z);
  }
  // Açık kapı kanatları.
  for (const [x, direction] of [
    [gate[0], 1],
    [gate[1], -1],
  ] as const) {
    const angle = direction > 0 ? -70 : 250;
    b.place([x, 0, z1], angle, () => {
      b.beam([0, 0.2, 0], [4.4, 0.2, 0], 0.06, P.galvanized);
      b.beam([0, 1.95, 0], [4.4, 1.95, 0], 0.06, P.galvanized);
      b.beam([4.4, 0.2, 0], [4.4, 1.95, 0], 0.06, P.galvanized);
      b.beam([0, 0.2, 0], [4.4, 1.95, 0], 0.04, P.galvanized);
    });
  }
  return wires;
}
