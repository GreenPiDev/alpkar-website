import * as THREE from 'three';
import { type Builder, type Paint, vec } from './siteBuilder';
import { EMISSIVE, KIOSK_LOAD_DROP, LAYOUT, PALETTE as P } from './siteConfig';
import { buildDrum, CORNERS, insulator, truss } from './siteModels';
import { boltFrame, boltRow, dial, doorHandle, earthStrap, gland, hinge, liftingEye, liftingLug, louvre, nameplate } from './siteParts';

/**
 * Şantiyedeki ürün gruplarının modelleri (`SITE_PRODUCTS`). Her grup kendi kurucusunda, kendi bölgesinde kurulur ve
 * bir ya da birkaç seçim kutusu (`hitBox`) bırakır: ilk kutu kameranın yaklaşırken çerçevelediği asıl bölgedir.
 * Firma distribütördür; sahnede ürünler teslim alınmış, kurulmakta ya da kurulmuş hâlde durur (üretim yok).
 * Ölçüler gerçeğe yakın, ayrıntı low-poly. Trafo merkezi binasının kabuğu ürün değildir, sabit sahnede kurulur.
 */

/** Önde kapaklı dolap gövdesi (pano, redresör): kaide, gövde, tepe, kapı çizgileri ve kol. Taban y=0, ön yüz +z. */
function cabinet(b: Builder, width: number, height: number, depth: number, paint: Paint = P.cabinet) {
  b.box([width, 0.1, depth], [0, 0.05, 0], P.cabinetDark);
  b.box([width, height - 0.1, depth], [0, 0.05 + height / 2, 0], paint);
  b.box([width + 0.02, 0.04, depth + 0.02], [0, height + 0.02, 0], paint);
  b.box([width - 0.08, height - 0.3, 0.02], [0, height / 2 + 0.08, depth / 2 + 0.005], P.cabinetDoor);
  b.box([0.03, 0.18, 0.04], [width / 2 - 0.12, height * 0.55, depth / 2 + 0.03], P.dark);
  b.detail(() => {
    // Tavanda dört mapa, kapının sol kenarında menteşeler, kaidede cıvatalar.
    for (const [sx, sz] of CORNERS) liftingEye(b, [sx * (width / 2 - 0.07), height + 0.04, sz * (depth / 2 - 0.07)]);
    for (const y of [0.35, height - 0.35]) hinge(b, [-width / 2 + 0.05, y, depth / 2 + 0.005], 0.1);
    nameplate(b, [0, height - 0.22, depth / 2 + 0.012], Math.min(0.22, width * 0.3), 0.06);
    boltRow(b, [-width / 2 + 0.06, 0.1, depth / 2 - 0.05], [width / 2 - 0.06, 0.1, depth / 2 - 0.05], 2, 'y', 0.014);
  });
}

// --- Transformatörler ----------------------------------------------------------------------------------------------

/** Ahşap kızak: iki kalas, üstündeki gövde y=0.16'dan başlar. */
function skid(b: Builder, width: number, depth: number) {
  for (const z of [-depth * 0.32, depth * 0.32]) b.box([width + 0.3, 0.16, 0.2], [0, 0.08, z], P.wood);
}

/** Yağlı hermetik trafo: oluklu (dalgalı) kazan, düz kapak, YG ve AG buşingleri. */
function hermetic(b: Builder) {
  skid(b, 1.9, 1.2);
  b.box([2, 0.14, 1.2], [0, 0.23, 0], P.steelDark);
  b.box([1.7, 1.3, 0.9], [0, 0.95, 0], P.transformer);
  // Oluklar: ön ve arkada sık dilimler, yanlarda daha az.
  for (let index = 0; index < 16; index++) {
    const x = -0.8 + index * 0.107;
    for (const side of [-1, 1]) b.box([0.035, 1.2, 0.22], [x, 0.95, side * 0.56], P.transformer);
  }
  for (let index = 0; index < 6; index++) {
    const z = -0.33 + index * 0.13;
    for (const side of [-1, 1]) b.box([0.22, 1.2, 0.035], [side * 0.96, 0.95, z], P.transformer);
  }
  b.box([1.82, 0.08, 1.02], [0, 1.64, 0], P.transformer);
  for (const x of [-0.55, 0, 0.55]) {
    insulator(b, [x, 1.68, -0.2], [x, 2.12, -0.2], 0.08, 4);
    b.cylinder(0.03, 0.12, [x, 2.18, -0.2], P.galvanized);
  }
  for (const x of [-0.6, -0.2, 0.2, 0.6]) {
    b.cylinder(0.045, 0.24, [x, 1.8, 0.25], P.porcelain);
    b.box([0.05, 0.08, 0.02], [x, 1.95, 0.25], P.copper);
  }
  for (const [x, z] of [[-0.85, -0.45], [0.85, -0.45], [-0.85, 0.45], [0.85, 0.45]] as const) b.box([0.08, 0.12, 0.08], [x, 1.72, z], P.steelDark);
  b.box([0.22, 0.14, 0.01], [0.45, 1.15, 0.68], P.white);
  // Boşaltma vanası ve topraklama pabuçları (ön altta).
  b.cylinder(0.045, 0.12, [-0.55, 0.45, 0.66], P.steelDark, { rotation: [90, 0, 0], segments: 8 });
  for (const x of [-0.82, 0.82]) b.box([0.08, 0.08, 0.02], [x, 0.38, 0.69], P.copper);
  b.detail(() => {
    boltFrame(b, [0, 1.685, 0], 1.78, 0.98, 0.16, 0.016, P.transformer);
    for (const [sx, sz] of CORNERS) liftingLug(b, [sx * 0.78, 1.68, sz * 0.42], 90, P.transformer);
    nameplate(b, [0.45, 1.15, 0.685], 0.2, 0.12, P.white);
    b.cylinder(0.08, 0.02, [-0.55, 0.45, 0.73], P.dark, { rotation: [90, 0, 0], segments: 10 });
    // Kademe değiştirici kolu ve termometre cebi kapakta.
    b.cylinder(0.06, 0.05, [0.7, 1.71, 0.3], P.steelDark, { segments: 10 });
    b.box([0.16, 0.02, 0.025], [0.7, 1.75, 0.3], P.dark);
    b.cylinder(0.025, 0.1, [-0.75, 1.73, 0.3], P.steelDark, { segments: 6 });
  });
  b.shadowBox([2.2, 2.2, 1.4], [0, 1.1, 0]);
}

/** Genleşme depolu trafo: radyatör petekli kazan, kapağın üstünde yatık genleşme tankı. */
function conservator(b: Builder) {
  skid(b, 1.8, 1.3);
  b.box([1.9, 0.14, 1.3], [0, 0.23, 0], P.steelDark);
  b.box([1.6, 1.4, 0.95], [0, 1, 0], P.transformer);
  for (const side of [-1, 1]) {
    for (let index = 0; index < 6; index++) b.box([0.05, 1.1, 0.42], [-0.6 + index * 0.24, 0.98, side * 0.7], P.transformer);
    for (const y of [0.42, 1.52]) b.rod([-0.7, y, side * 0.55], [0.7, y, side * 0.55], 0.04, P.transformer);
  }
  b.box([1.72, 0.08, 1.07], [0, 1.74, 0], P.transformer);
  // Genleşme tankı, ayakları ve bağlantı borusu.
  b.cylinder(0.21, 1.25, [0.1, 2.2, 0.36], P.transformer, { rotation: [0, 0, 90], segments: 12 });
  for (const x of [-0.35, 0.55]) b.box([0.06, 0.36, 0.06], [x, 1.94, 0.36], P.steelDark);
  b.rod([0.55, 2.05, 0.36], [0.4, 1.78, 0.1], 0.03, P.steelDark);
  b.box([0.1, 0.08, 0.08], [0.47, 1.9, 0.22], P.steelDark);
  for (const x of [-0.5, 0, 0.5]) {
    insulator(b, [x, 1.78, -0.25], [x, 2.32, -0.25], 0.085, 5);
    b.cylinder(0.03, 0.12, [x, 2.38, -0.25], P.galvanized);
  }
  for (const x of [-0.55, -0.18, 0.18, 0.55]) b.cylinder(0.045, 0.24, [x, 1.9, 0.02], P.porcelain);
  b.cylinder(0.05, 0.22, [-0.5, 1.98, 0.36], '#c8b07a');
  // Boşaltma vanası, topraklama pabuçları.
  b.cylinder(0.045, 0.12, [-0.5, 0.45, 0.53], P.steelDark, { rotation: [90, 0, 0], segments: 8 });
  for (const x of [-0.75, 0.75]) b.box([0.08, 0.08, 0.02], [x, 0.38, 0.49], P.copper);
  b.detail(() => {
    boltFrame(b, [0, 1.785, 0], 1.68, 1.03, 0.16, 0.016, P.transformer);
    for (const [sx, sz] of CORNERS) liftingLug(b, [sx * 0.74, 1.78, sz * 0.44], 90, P.transformer);
    // Genleşme tankının ucunda yağ seviye göstergesi, gövdede etiket.
    dial(b, [0.74, 2.2, 0.36], 0.09, 'x');
    nameplate(b, [0.35, 1.2, 0.48], 0.22, 0.14, P.white);
    b.cylinder(0.08, 0.02, [-0.5, 0.45, 0.6], P.dark, { rotation: [90, 0, 0], segments: 10 });
  });
  b.shadowBox([2, 2.5, 1.5], [0, 1.25, 0]);
}

/** Dökme reçineli kuru tip trafo: açık çerçevede üç reçine sargı, üst ve alt boyunduruk, bakır bağlantılar. */
function castResin(b: Builder) {
  skid(b, 1.9, 1);
  for (const z of [-0.32, 0.32]) b.box([1.95, 0.16, 0.14], [0, 0.24, z], P.steelDark);
  b.box([1.85, 0.22, 0.42], [0, 0.43, 0], P.steelDark);
  for (const x of [-0.62, 0, 0.62]) {
    b.cylinder(0.3, 1.12, [x, 1.1, 0], P.resin, { segments: 16, grain: 0.45 });
    for (const y of [0.56, 1.64]) b.cylinder(0.315, 0.05, [x, y, 0], '#46525a', { segments: 16, grain: 0.4 });
    // Kademe bağlantıları.
    b.box([0.08, 0.16, 0.03], [x, 1.1, 0.31], P.copper);
  }
  b.box([1.85, 0.22, 0.42], [0, 1.78, 0], P.steelDark);
  for (const [x, z] of [[-0.9, -0.18], [0.9, -0.18], [-0.9, 0.18], [0.9, 0.18]] as const) b.rod([x, 0.4, z], [x, 1.85, z], 0.025, P.galvanized);
  // YG üçgen bağlantısı (önde) ve AG baraları (tepede).
  b.rod([-0.62, 1.5, 0.33], [0, 0.72, 0.33], 0.022, P.copper);
  b.rod([0, 1.5, 0.33], [0.62, 0.72, 0.33], 0.022, P.copper);
  b.rod([0.62, 1.5, 0.33], [-0.62, 0.72, 0.36], 0.022, P.copper);
  for (const x of [-0.6, -0.2, 0.2, 0.6]) b.box([0.08, 0.5, 0.02], [x, 2.12, -0.12], P.copper);
  for (const x of [-0.75, 0.75]) b.box([0.1, 0.16, 0.06], [x, 1.97, 0], P.steelDark);
  b.box([0.16, 0.12, 0.08], [0.85, 1.4, 0.24], P.cabinet);
  // Sargı ile boyunduruk arasındaki takozlar.
  for (const x of [-0.62, 0, 0.62]) for (const y of [0.57, 1.63]) for (const dz of [-0.2, 0.2]) b.box([0.08, 0.05, 0.06], [x + dz * 0.6, y, dz], '#3a3d41');
  b.detail(() => {
    // Boyunduruk sıkma cıvataları, ön ve arkada; etiket.
    for (const y of [0.43, 1.78]) for (const z of [-0.215, 0.215]) boltRow(b, [-0.85, y, z], [0.85, y, z], 6, 'z', 0.016, P.galvanized);
    nameplate(b, [-0.75, 1.05, 0.24], 0.16, 0.1);
  });
  b.shadowBox([2.1, 2.3, 1], [0, 1.15, 0], 0.6);
}

/**
 * Teslim alınmış dağıtım transformatörleri: kızaklarda hermetik, genleşme depolu ve kuru tip. Güç trafosu
 * (`buildTransformer`) aynı kurucuya eklenir, ikisi birlikte "Transformatörler" grubudur.
 */
export function buildDistributionTransformers(b: Builder) {
  const [cx, , cz] = LAYOUT.distribution;
  b.hitBox([16, 2.8, 3.2], [cx - 2, 1.4, cz]);
  b.place([cx - 7.5, 0, cz], 0, () => hermetic(b));
  b.place([cx - 2.5, 0, cz], 0, () => conservator(b));
  b.place([cx + 3, 0, cz], 0, () => castResin(b));
  // Teslimat sandığı.
  b.place([cx + 6.2, 0, cz + 0.4], 12, () => {
    b.box([1.4, 1.1, 1], [0, 0.55, 0], P.wood);
    for (const x of [-0.55, 0, 0.55]) b.box([0.08, 1.12, 1.02], [x, 0.55, 0], P.woodDark);
    b.shadowBox([1.4, 1.1, 1], [0, 0.55, 0]);
  });
}

// --- OG Ekipmanları ------------------------------------------------------------------------------------------------

/**
 * Kurulmakta olan ikinci fider: parafudrlar takılı, ayırıcının yalnızca iki fazı, kesicinin yalnızca taşıyıcısı var;
 * iletkenleri henüz çekilmedi. Yanında izolatör sandığı ve yere yatırılmış izolatörler. Birinci fiderin teçhizatı
 * (`buildEquipment`) aynı kurucuya eklenir.
 */
export function buildEquipmentBay(b: Builder) {
  const [arresterX, disconnectorX, breakerX] = LAYOUT.equipmentX;
  const zs = LAYOUT.busZ2;
  b.hitBox([10, 4.6, 8.5], [(arresterX + breakerX) / 2 + 1, 2.3, (zs[0] + zs[2]) / 2 + 0.6]);
  zs.forEach((z, phase) => {
    b.box([0.3, 2.4, 0.3], [arresterX, 1.2, z], P.galvanized);
    b.box([0.5, 0.08, 0.5], [arresterX, 2.44, z], P.galvanized);
    insulator(b, [arresterX, 2.48, z], [arresterX, 4.1, z], 0.24, 7);
    for (const dx of [-0.6, 0.6]) {
      b.box([0.26, 2.4, 0.26], [disconnectorX + dx, 1.2, z], P.galvanized);
      if (phase < 2) insulator(b, [disconnectorX + dx, 2.4, z], [disconnectorX + dx, 4, z], 0.22, 6);
    }
    b.beam([disconnectorX - 0.8, 2.4, z], [disconnectorX + 0.8, 2.4, z], 0.16, P.galvanized);
    b.box([0.4, 2.2, 0.4], [breakerX, 1.1, z], P.galvanized);
    b.detail(() => {
      for (const [x, size] of [[arresterX, 0.5], [disconnectorX - 0.6, 0.46], [disconnectorX + 0.6, 0.46], [breakerX, 0.6]] as const) {
        b.box([size, 0.025, size], [x, 0.0125, z], P.galvanized);
        boltRow(b, [x - size / 2 + 0.05, 0.035, z - size / 2 + 0.05], [x + size / 2 - 0.05, 0.035, z - size / 2 + 0.05], 2, 'y', 0.018);
        boltRow(b, [x - size / 2 + 0.05, 0.035, z + size / 2 - 0.05], [x + size / 2 - 0.05, 0.035, z + size / 2 - 0.05], 2, 'y', 0.018);
      }
    });
    b.shadowBox([2.6, 4, 0.5], [(arresterX + disconnectorX) / 2, 2, z], 0.4, 0.3);
  });
  // İzolatör sandığı (açık) ve yanında yere yatırılmış izolatörler.
  b.place([breakerX + 3, 0, zs[2] + 2], 18, () => {
    b.box([2.2, 0.14, 1.2], [0, 0.07, 0], P.wood);
    b.box([2.2, 0.6, 0.08], [0, 0.44, -0.56], P.wood);
    b.box([2.2, 0.6, 0.08], [0, 0.44, 0.56], P.wood);
    b.box([0.08, 0.6, 1.2], [-1.06, 0.44, 0], P.wood);
    for (const z of [-0.3, 0.05, 0.4]) insulator(b, [-0.9, 0.42, z], [0.8, 0.42, z], 0.16, 6);
    b.shadowBox([2.2, 0.8, 1.2], [0, 0.4, 0]);
  });
  for (const [x, z] of [[breakerX + 1.6, zs[0] - 0.4], [breakerX + 2, zs[0] + 0.3]] as const) {
    insulator(b, [x, 0.2, z], [x + 1.6, 0.2, z + 0.2], 0.2, 6);
  }
}

// --- Trafo merkezi binası, OG hücreleri, akü ve redresör ------------------------------------------------------------

/** Binanın iç ölçüleri (dünya koordinatı): x0..x1, z0 (arka) .. z1 (ön), döşeme üstü ve duvar yüksekliği. */
function substationFrame() {
  const { center, width, depth, partition } = LAYOUT.substation;
  const [cx, , cz] = center;
  return { x0: cx - width / 2, x1: cx + width / 2, z0: cz - depth / 2, z1: cz + depth / 2, floor: 0.3, height: 3.6, partition };
}

/**
 * Trafo merkezi binası (ürün değil, sabit sahne): döşeme, arka ve yan duvarlar, OG odası ile kontrol odası arası
 * bölme, önde betonarme kolonlar ve kiriş. Çatısı kapanmamış (makaslar ve aşıklar takılı), önü açık: OG odasının
 * önüne tuğla örülmeye başlanmış, kontrol odasının önünde kapı ve camı takılmamış pencere boşluğu.
 * Tavandan sarkan lambaların yerlerini döndürür.
 */
export function buildSubstationShell(b: Builder) {
  const { x0, x1, z0, z1, floor, height, partition } = substationFrame();
  const cx = (x0 + x1) / 2;
  const cz = (z0 + z1) / 2;
  const wallY = floor + height / 2;
  b.box([x1 - x0 + 0.6, floor, z1 - z0 + 0.6], [cx, floor / 2, cz], P.concreteDark);
  b.box([x1 - x0, height, 0.25], [cx, wallY, z0 + 0.125], P.plaster);
  for (const x of [x0 + 0.125, x1 - 0.125]) b.box([0.25, height, z1 - z0], [x, wallY, cz], P.plaster);
  // Bölme: önde kapı boşluğu.
  b.box([0.2, height, z1 - z0 - 1.6], [partition, wallY, (z0 + z1 - 1.6) / 2], P.plaster);
  // Önde kolonlar ve kiriş.
  for (const x of [x0 + 0.2, x0 + 4.7, x0 + 9.2, partition, x1 - 0.2]) b.box([0.4, height, 0.4], [x, wallY, z1 - 0.2], P.concrete);
  b.box([x1 - x0, 0.45, 0.4], [cx, floor + height + 0.075, z1 - 0.2], P.concrete);
  // OG odasının önü: yarım örülmüş tuğla duvar.
  b.box([4.1, 1.4, 0.22], [x0 + 2.45, floor + 0.7, z1 - 0.2], P.brick);
  b.box([2.2, 0.2, 0.22], [x0 + 1.5, floor + 1.5, z1 - 0.2], P.brick);
  b.box([0.9, 0.2, 0.22], [x0 + 0.85, floor + 1.7, z1 - 0.2], P.brick);
  // Kontrol odasının önü: kapı boşluğu, ardından pencere boşluklu duvar.
  b.box([0.8, height, 0.22], [partition + 0.6, wallY, z1 - 0.2], P.plaster);
  const windowX0 = partition + 2.2;
  const windowX1 = x1 - 0.4;
  b.box([windowX1 - windowX0, 1, 0.22], [(windowX0 + windowX1) / 2, floor + 0.5, z1 - 0.2], P.plaster);
  b.box([windowX1 - windowX0, 0.7, 0.22], [(windowX0 + windowX1) / 2, floor + height - 0.35, z1 - 0.2], P.plaster);
  // Çatı makasları (z boyunca) ve aşıklar.
  for (const x of [x0 + 0.2, x0 + 4.7, x0 + 9.2, partition, x1 - 4, x1 - 0.2]) {
    b.place([x, floor + height + 0.3, cz], 90, () => truss(b, -(z1 - z0) / 2, (z1 - z0) / 2, 0, 0.8, 0.1, 1.25, P.steelDark, 0.09, 0.04, true));
  }
  for (const z of [z0 + 1.5, cz, z1 - 1.5]) b.beam([x0, floor + height + 0.95, z], [x1, floor + height + 0.95, z], 0.1, P.steel);
  // Sarkan lambalar.
  const lamps = [
    new THREE.Vector3(x0 + 6, floor + height - 0.2, cz),
    new THREE.Vector3(partition + 3, floor + height - 0.2, cz),
  ];
  for (const lamp of lamps) {
    b.rod([lamp.x, floor + height + 0.3, lamp.z], [lamp.x, lamp.y + 0.1, lamp.z], 0.015, P.dark);
    b.box([1.2, 0.08, 0.2], [lamp.x, lamp.y, lamp.z], P.steelDark);
    b.box([1.1, 0.03, 0.14], [lamp.x, lamp.y - 0.05, lamp.z], EMISSIVE.lampFace.color, { emissive: 4 });
  }
  // Önde tuğla paletleri (kanalın sağında), yanda çatı panelleri.
  for (const x of [x0 + 6.5, x0 + 7.9]) {
    b.box([1.1, 0.14, 1.1], [x, 0.07, z1 + 2.2], P.wood);
    b.box([1, 0.8, 1], [x, 0.54, z1 + 2.2], P.brick);
    b.shadowBox([1.1, 0.95, 1.1], [x, 0.47, z1 + 2.2]);
  }
  b.box([2, 0.6, 6], [x1 + 2.4, 0.3, cz + 1], P.roofPanel);
  for (const x of [x1 + 1.6, x1 + 3.2]) b.box([0.2, 0.1, 6], [x, 0.05, cz + 1], P.wood);
  b.shadowBox([2, 0.6, 6], [x1 + 2.4, 0.3, cz + 1]);
  // Gölge: duvarlar zemine, kolonlar hafif.
  b.shadowBox([x1 - x0, height + floor, 0.3], [cx, (height + floor) / 2, z0 + 0.15]);
  for (const x of [x0 + 0.15, x1 - 0.15]) b.shadowBox([0.3, height + floor, z1 - z0], [x, (height + floor) / 2, cz]);
  b.shadowBox([x1 - x0, 1.2, 0.3], [cx, floor + height + 0.6, z1 - 0.2], 0.3, 0);
  return lamps;
}

/**
 * OG hücreleri: arka duvar boyunca hava yalıtımlı modüler hücre dizisi, yanında gaz yalıtımlı kompakt hücre (RMU);
 * önde paletle getirilmiş, yerine konmayı bekleyen iki hücre.
 */
export function buildCells(b: Builder) {
  const { x0, z0, floor } = substationFrame();
  const back = z0 + 0.25;
  const depth = 1.2;
  const cz = back + depth / 2;
  const front = back + depth;
  b.hitBox([10.6, 3, 5.8], [x0 + 5.3, 1.5, back + 2.9]);
  const cell = (x: number, z: number, frontZ: number, lamps: boolean) => {
    b.box([0.74, 0.1, depth], [x, floor + 0.05, z], P.cabinetDark);
    b.box([0.74, 2.1, depth], [x, floor + 1.15, z], P.cabinet);
    b.box([0.74, 0.45, 0.6], [x, floor + 2.43, z + 0.3], P.cabinet);
    b.box([0.62, 0.9, 0.02], [x, floor + 1.55, frontZ + 0.01], P.cabinetDoor);
    b.box([0.62, 0.7, 0.02], [x, floor + 0.6, frontZ + 0.01], P.cabinetDoor);
    b.box([0.02, 0.62, 0.012], [x - 0.12, floor + 1.55, frontZ + 0.025], P.dark);
    b.box([0.18, 0.12, 0.012], [x + 0.12, floor + 1.25, frontZ + 0.025], P.glass, { grain: 0.3 });
    b.box([0.04, 0.16, 0.03], [x + 0.25, floor + 0.6, frontZ + 0.03], P.dark);
    b.detail(() => {
      // Menteşeler, üstte havalandırma panjuru, etiket ve tek hat şeması (bara ve fider çizgisi).
      for (const y of [floor + 1.2, floor + 1.9, floor + 0.4, floor + 0.8]) hinge(b, [x - 0.33, y, frontZ + 0.02], 0.08);
      louvre(b, [x, floor + 2.43, z + 0.6], 0.5, 0.22, 5);
      nameplate(b, [x + 0.12, floor + 2.07, frontZ + 0.02], 0.16, 0.05);
      b.box([0.5, 0.012, 0.004], [x, floor + 1.88, frontZ + 0.024], P.dark);
      b.box([0.012, 0.3, 0.004], [x + 0.05, floor + 1.73, frontZ + 0.024], P.dark);
      b.cylinder(0.03, 0.006, [x + 0.05, floor + 1.7, frontZ + 0.026], P.dark, { rotation: [90, 0, 0], segments: 10 });
    });
    if (lamps) {
      b.box([0.04, 0.04, 0.012], [x - 0.12, floor + 2.32, frontZ + 0.03], '#58ff9a', { emissive: 3 });
      b.box([0.04, 0.04, 0.012], [x - 0.04, floor + 2.32, frontZ + 0.03], '#ff4a2a', { emissive: 2.4 });
      b.box([0.16, 0.1, 0.012], [x + 0.14, floor + 2.5, front + 0.01], EMISSIVE.screen.color, { emissive: EMISSIVE.screen.strength });
    }
  };
  for (let index = 0; index < 7; index++) cell(x0 + 0.9 + index * 0.75, cz, front, true);
  // Hücrelerin önünde kablo kanalının çelik kapak sacları (aralarında derz).
  for (let index = 0; index < 6; index++) b.box([0.86, 0.012, 0.6], [x0 + 1.1 + index * 0.88, floor + 0.006, front + 0.45], P.steelDark, { finish: 'metal' });
  // Gaz yalıtımlı kompakt hücre: alçak gövde, önde şema çizgileri, anahtarlar ve gaz göstergesi.
  {
    const x = x0 + 7.1;
    const z = back + 0.4;
    b.box([1.3, 1.45, 0.8], [x, floor + 0.725, z], P.cabinet);
    b.box([1.22, 0.75, 0.02], [x, floor + 1.0, z + 0.41], P.cabinetDoor);
    b.box([1.0, 0.02, 0.012], [x, floor + 1.15, z + 0.425], P.dark);
    for (const dx of [-0.4, 0, 0.4]) {
      b.box([0.02, 0.4, 0.012], [x + dx, floor + 1.0, z + 0.425], P.dark);
      b.cylinder(0.06, 0.03, [x + dx, floor + 0.88, z + 0.43], P.dark, { rotation: [90, 0, 0], segments: 10 });
    }
    b.cylinder(0.05, 0.02, [x + 0.5, floor + 1.28, z + 0.43], '#e8e6df', { rotation: [90, 0, 0], segments: 10 });
    b.box([1.22, 0.45, 0.02], [x, floor + 0.3, z + 0.41], P.cabinetDark);
  }
  // Paletteki iki hücre ve transpalet.
  const px = x0 + 9.7;
  const pz = front + 2.6;
  b.box([1.6, 0.14, 1.3], [px, floor + 0.07, pz], P.wood);
  for (const dx of [-0.38, 0.38]) {
    b.box([0.74, 2.1, 1.2], [px + dx, floor + 1.19, pz], P.cabinet);
    b.box([0.62, 0.9, 0.02], [px + dx, floor + 1.6, pz + 0.61], P.cabinetDoor);
  }
  b.detail(() => {
    // Paletteki hücrelerin altından görünen kablo bağlantı boşlukları ve nakliye kayışı.
    for (const dx of [-0.38, 0.38]) {
      for (const gz of [-0.2, 0.2]) gland(b, [px + dx, floor + 0.14, pz + gz], 0.035);
      b.box([0.76, 0.03, 1.24], [px + dx, floor + 1.4, pz], '#d4a72c', { finish: 'matte' });
    }
  });
  b.box([0.5, 0.08, 1.1], [px + 1.1, floor + 0.1, pz], P.barrierRed);
  b.rod([px + 1.1, floor + 0.15, pz], [px + 1.6, floor + 1.1, pz], 0.03, P.dark);
  b.shadowBox([1.6, 2.4, 1.3], [px, 1.2, pz], 0.8, 0.6);
}

/**
 * Akü ve redresör grubu, kontrol odasında: arka duvarda iki redresör dolabı ve DC dağıtım panosu, sağ duvar boyunca
 * iki katlı iki akü rafı.
 */
export function buildBatteryRoom(b: Builder) {
  const { x1, z0, z1, floor, partition } = substationFrame();
  const back = z0 + 0.25;
  b.hitBox([x1 - partition - 0.2, 3, z1 - z0 - 0.6], [(partition + x1) / 2, 1.5, (z0 + z1) / 2 - 0.2]);
  [partition + 0.9, partition + 1.75, partition + 2.6].forEach((x, index) => {
    b.place([x, floor, back + 0.32], 0, () => {
      cabinet(b, 0.8, 2, 0.6);
      if (index < 2) {
        b.box([0.3, 0.18, 0.012], [0, 1.6, 0.31], EMISSIVE.screen.color, { emissive: EMISSIVE.screen.strength });
        for (const dx of [-0.15, 0.15]) b.cylinder(0.06, 0.02, [dx, 1.3, 0.315], '#e8e6df', { rotation: [90, 0, 0], segments: 10 });
        b.box([0.04, 0.04, 0.012], [0.25, 1.82, 0.315], '#58ff9a', { emissive: 3 });
        for (let slat = 0; slat < 5; slat++) b.box([0.5, 0.025, 0.012], [0, 0.3 + slat * 0.06, 0.315], P.dark);
      } else {
        // DC dağıtım panosu: sıra sıra sigorta.
        for (let row = 0; row < 4; row++) for (let column = 0; column < 6; column++) b.box([0.07, 0.11, 0.03], [-0.22 + column * 0.088, 0.9 + row * 0.24, 0.32], P.dark);
      }
    });
  });
  // Akü rafları: sağ duvar boyunca, aküler odanın ortasına bakar.
  const rackX = x1 - 0.55;
  for (const [from, to] of [
    [back + 0.5, back + 3.3],
    [back + 3.7, back + 6.5],
  ] as const) {
    const length = to - from;
    const mid = (from + to) / 2;
    for (const z of [from, to]) for (const dx of [-0.24, 0.24]) b.box([0.05, 1.5, 0.05], [rackX + dx, floor + 0.75, z], P.steel);
    for (const tier of [0.25, 0.95]) {
      b.box([0.52, 0.05, length], [rackX, floor + tier, mid], P.steel);
      const count = 8;
      for (let index = 0; index < count; index++) {
        const z = from + ((index + 0.5) * length) / count;
        b.box([0.32, 0.36, 0.28], [rackX, floor + tier + 0.205, z], P.battery);
        b.box([0.33, 0.04, 0.29], [rackX, floor + tier + 0.4, z], '#53585e');
        b.box([0.04, 0.05, 0.04], [rackX - 0.1, floor + tier + 0.44, z - 0.07], P.terminalRed);
        b.box([0.04, 0.05, 0.04], [rackX - 0.1, floor + tier + 0.44, z + 0.07], P.dark);
      }
      b.beam([rackX - 0.1, floor + tier + 0.47, from + 0.2], [rackX - 0.1, floor + tier + 0.47, to - 0.2], 0.02, P.copper);
      b.detail(() => {
        // Aküler arası bağlantı köprüleri ve havalandırma tıpaları.
        for (let index = 0; index < count; index++) {
          const z = from + ((index + 0.5) * length) / count;
          b.cylinder(0.022, 0.03, [rackX + 0.06, floor + tier + 0.435, z], '#2a2c30', { segments: 6 });
          if (index < count - 1) b.box([0.03, 0.012, length / count - 0.1], [rackX - 0.1, floor + tier + 0.475, z + length / count / 2], P.copper);
        }
      });
    }
    b.shadowBox([0.55, 1.5, length], [rackX, floor + 0.75, mid], 0.7, 0.5);
  }
}

// --- OG Dağıtım Merkezleri (köşkler) -------------------------------------------------------------------------------

/** Beton köşk gövdesi: taban y=0, ön yüz +z. doors: kapı merkezleri ve genişlikleri; louvered: panjurlu kapılar. */
function concreteKiosk(b: Builder, width: number, height: number, depth: number, doors: readonly (readonly [number, number, boolean])[]) {
  b.box([width + 0.2, 0.25, depth + 0.3], [0, 0.125, 0], P.concreteDark);
  b.box([width, height, depth], [0, 0.25 + height / 2, 0], P.kiosk);
  b.box([width + 0.3, 0.18, depth + 0.3], [0, 0.25 + height + 0.09, 0], '#a9a498');
  for (const [x, doorWidth, louvered] of doors) {
    b.box([doorWidth, 2.1, 0.05], [x, 0.25 + 1.1, depth / 2 + 0.02], P.kioskDoor);
    b.box([0.02, 2.1, 0.02], [x, 0.25 + 1.1, depth / 2 + 0.05], P.dark);
    if (louvered) for (let slat = 0; slat < 9; slat++) b.box([doorWidth - 0.2, 0.05, 0.04], [x, 0.6 + slat * 0.18, depth / 2 + 0.06], P.dark);
    b.box([0.24, 0.24, 0.012], [x + doorWidth * 0.25, 2.05, depth / 2 + 0.055], P.signYellow);
    b.detail(() => {
      for (const y of [0.55, 1.35, 2.1]) hinge(b, [x - doorWidth / 2 + 0.04, y, depth / 2 + 0.045], 0.13);
      doorHandle(b, [x + doorWidth / 2 - 0.12, 1.45, depth / 2 + 0.045]);
    });
  }
  b.detail(() => {
    // Çatıda kaldırma ankrajları, kaidede topraklama bağlantısı.
    for (const [sx, sz] of CORNERS) b.box([0.12, 0.05, 0.12], [sx * (width / 2 - 0.4), 0.25 + height + 0.205, sz * (depth / 2 - 0.35)], P.galvanized);
    earthStrap(b, [[width / 2 - 0.3, 0.6, depth / 2 + 0.01], [width / 2 - 0.3, 0.26, depth / 2 + 0.01], [width / 2 - 0.3, 0.02, depth / 2 + 0.5]]);
  });
  for (const side of [-1, 1]) b.box([0.04, 0.6, 1.2], [side * (width / 2 + 0.01), 0.25 + height - 0.6, 0], P.dark);
}

/**
 * Köşk sahası: bitmiş monoblok beton köşk, sac köşk ve vincin indirdiği prefabrik köşkün beklediği temel.
 * Vincin kancasındaki köşk ayrıca `buildKioskLoad` ile kurulur.
 */
export function buildKiosks(b: Builder) {
  const { monoblock, sheetMetal, plinth } = LAYOUT.kiosks;
  b.hitBox([22.4, 3.6, 4.4], [(plinth[0] - 3 + sheetMetal[0] + 2.6) / 2, 1.8, monoblock[2]]);
  b.place(monoblock, 0, () => {
    concreteKiosk(b, 6.4, 2.7, 2.6, [
      [-2.1, 1.4, false],
      [0, 1.6, true],
      [2.1, 1.1, false],
    ]);
    b.box([0.3, 0.12, 0.16], [0, 2.6, 1.38], EMISSIVE.window.color, { emissive: 7 });
    b.shadowBox([6.6, 3.2, 2.9], [0, 1.6, 0]);
  });
  // Sac köşk: nervürlü panel gövde, şapka çatı.
  b.place(sheetMetal, 0, () => {
    b.box([4.4, 0.2, 2.4], [0, 0.1, 0], P.steelDark);
    b.box([4.2, 2.3, 2.2], [0, 1.35, 0], P.sheetMetal);
    for (let index = 0; index < 12; index++) {
      const x = -1.9 + index * 0.345;
      for (const side of [-1, 1]) b.box([0.05, 2.2, 0.03], [x, 1.35, side * 1.11], P.sheetMetal);
    }
    b.box([4.5, 0.1, 2.5], [0, 2.55, 0], '#6f7b75');
    b.box([4.3, 0.2, 1.4], [0, 2.7, 0], '#6f7b75');
    for (const x of [-1, 1]) {
      b.box([1.4, 1.95, 0.04], [x, 1.2, 1.13], '#76837d');
      for (let slat = 0; slat < 5; slat++) b.box([1.1, 0.05, 0.03], [x, 0.45 + slat * 0.12, 1.16], P.dark);
      b.box([0.04, 0.18, 0.04], [x + 0.55, 1.2, 1.16], P.dark);
    }
    b.box([0.24, 0.24, 0.012], [-1, 1.85, 1.16], P.signYellow);
    b.detail(() => {
      for (const x of [-1, 1]) for (const y of [0.5, 1.85]) hinge(b, [x - 0.66, y, 1.15], 0.12);
      for (const [sx, sz] of CORNERS) liftingEye(b, [sx * 1.9, 2.8, sz * 0.55]);
      nameplate(b, [0.2, 1.85, 1.15], 0.24, 0.1);
    });
    b.shadowBox([4.4, 2.8, 2.5], [0, 1.4, 0]);
  });
  // Prefabrik köşkün temeli: kablo giriş boşlukları.
  b.place(plinth, 0, () => {
    b.box([5.4, 0.3, 3], [0, 0.15, 0], P.concrete);
    for (const x of [-1.6, -0.6, 0.6, 1.6]) b.box([0.34, 0.02, 0.34], [x, 0.31, -0.6], P.dark);
    b.shadowBox([5.4, 0.3, 3], [0, 0.15, 0], 0.5, 0.6);
  });
}

/** Vincin kancasındaki prefabrik köşk ve sapanları (kanca pivotunun yerel koordinatında). Tabanı `KIOSK_LOAD_DROP` aşağıda. */
export function buildKioskLoad(b: Builder) {
  for (const [x, z] of [[-2.3, -1.15], [2.3, -1.15], [-2.3, 1.15], [2.3, 1.15]] as const) b.beam([0, -0.7, 0], [x, -3.2, z], 0.04, P.steelDark);
  b.place([0, -KIOSK_LOAD_DROP, 0], 0, () => {
    b.box([5, 2.45, 2.5], [0, 1.225, 0], P.kiosk);
    b.box([5.2, 0.15, 2.7], [0, 2.52, 0], '#a9a498');
    for (const x of [-1.2, 1.2]) {
      b.box([1.3, 2, 0.05], [x, 1.1, 1.27], P.kioskDoor);
      for (let slat = 0; slat < 7; slat++) b.box([1.1, 0.05, 0.04], [x, 0.4 + slat * 0.2, 1.3], P.dark);
    }
  });
}

// --- Kablolar ------------------------------------------------------------------------------------------------------

/**
 * Kablo makarası sahası: üç sıra makara (büyüklükleri farklı, bazıları kalasla kapatılmış), takozlar ve bir
 * makaradan sarkan kablo ucu. Kanalda döşenen kablo ve makarası da bu gruba eklenir (`siteScene`).
 */
export function buildDrumYard(b: Builder) {
  const [ox, , oz] = LAYOUT.drumYard;
  b.hitBox([18, 3.6, 13], [ox + 8.8, 1.8, oz + 6]);
  const drums: [number, number, number, boolean][] = [
    [1.6, 1.4, 1.3, false],
    [5.1, 1.4, 1.3, true],
    [8.6, 1.4, 1.1, false],
    [11.6, 1.4, 1.1, false],
    [14.5, 1.4, 0.9, true],
    [1.8, 6, 1.5, false],
    [5.8, 6, 1.5, false],
    [9.7, 6, 1.2, true],
    [12.9, 6, 1, false],
    [15.6, 6, 1, false],
    [2.2, 10.6, 1.1, true],
    [5.3, 10.6, 1.1, false],
    [8.6, 10.6, 1.3, false],
    [12, 10.6, 0.85, false],
    [14.4, 10.6, 0.85, false],
  ];
  for (const [dx, dz, scale, lagged] of drums) {
    const x = ox + dx;
    const z = oz + dz;
    buildDrum(b, [x, 0, z], (dx * 7) % 9 - 4, false, scale, lagged);
    for (const side of [-1, 1]) b.box([0.3, 0.22, 0.9 * scale], [x + side * 1.05 * scale * 0.82, 0.11, z], P.woodDark, { rotation: [0, 0, side * 28] });
  }
  // Açılmış makaranın ucu yere iner.
  // Açılmış makaradan sarkan kablo yere iner, biraz kıvrılarak uzanır.
  b.cable(
    [
      [ox + 9.5, 1.4, oz + 10.9],
      [ox + 9.9, 0.7, oz + 11.7],
      [ox + 10.4, 0.1, oz + 12.5],
      [ox + 11.3, 0.07, oz + 12.9],
      [ox + 12.1, 0.07, oz + 12.8],
      [ox + 12.9, 0.07, oz + 13.4],
    ],
    0.06,
    P.cable,
  );
}

// --- Kablo Ekipmanları ---------------------------------------------------------------------------------------------

/**
 * Kablo eki ve başlığı: kanalın üstünde ek çadırı (altında döşenmiş kablonun eki, iş lambası, ek setleri, tüp) ve
 * yanında üç dış tip kablo başlığının takıldığı sehpa. İş lambasının yerini döndürür.
 */
export function buildJointing(b: Builder) {
  const lamp = new THREE.Vector3();
  const trench = LAYOUT.trench;
  const yaw = THREE.MathUtils.radToDeg(Math.atan2(-(trench[2][2] - trench[1][2]), trench[2][0] - trench[1][0]));
  b.place(LAYOUT.jointTent, yaw, () => {
    b.hitBox([3.8, 3.3, 3.8], [0, 1.65, 0]);
    for (const [x, z] of [[-1.55, -1.55], [1.55, -1.55], [1.55, 1.55], [-1.55, 1.55]] as const) b.rod([x, 0, z], [x, 2.3, z], 0.035, P.galvanized);
    b.box([3.3, 0.05, 3.3], [0, 2.33, 0], P.canopy, { grain: 0.6 });
    b.cone(2.33, 0.75, [0, 2.73, 0], P.canopy, { segments: 4, rotation: [0, 45, 0], grain: 0.6 });
    for (const [x, z, rx] of [[0, -1.66, 0], [0, 1.66, 0], [-1.66, 0, 90], [1.66, 0, 90]] as const) {
      b.box([3.3, 0.28, 0.03], [x, 2.2, z], '#c08f24', { rotation: [0, rx, 0] });
    }
    // Ek: döşenmiş kablonun üstünde koyu ek manşonu ve bakır bağlantı.
    b.cylinder(0.13, 0.9, [0, 0.12, 0], '#2b2d31', { rotation: [0, 0, 90], segments: 10 });
    b.cylinder(0.08, 0.2, [0, 0.12, 0], P.copper, { rotation: [0, 0, 90], segments: 8 });
    // İş lambası, ek setleri, tüp.
    b.box([0.24, 0.16, 0.08], [1.2, 1.9, 1.3], P.dark);
    b.box([0.2, 0.12, 0.02], [1.2, 1.9, 1.25], EMISSIVE.lampFace.color, { emissive: 6 });
    lamp.copy(b.world([1.2, 1.9, 1.2]));
    b.box([0.8, 0.4, 0.5], [2.4, 0.2, -0.8], P.cardboard);
    b.box([0.7, 0.35, 0.45], [2.4, 0.575, -0.8], P.cardboard);
    b.cylinder(0.14, 0.55, [2.2, 0.28, 0.9], '#cfd3d6', { segments: 10 });
    b.shadowBox([3.3, 0.3, 3.3], [0, 2.4, 0], 0.5, 0);
  });
  // Kablo başlığı sehpası: iki dikme, kiriş, alttan gelen kablolar ve üç dış tip başlık.
  b.place(LAYOUT.terminationStand, 20, () => {
    b.hitBox([3, 3, 1.6], [0, 1.5, 0]);
    for (const x of [-1.15, 1.15]) {
      b.box([0.5, 0.06, 0.5], [x, 0.03, 0], P.steelDark);
      b.box([0.12, 2.7, 0.12], [x, 1.35, 0], P.galvanized);
    }
    b.box([2.5, 0.12, 0.14], [0, 2.6, 0], P.galvanized);
    for (const x of [-0.7, 0, 0.7]) {
      // Kablo yerden yatık gelir, sehpaya doğru kıvrılarak dikleşir.
      b.cable([[x + 0.1, 0.05, 1.05], [x, 0.08, 0.55], [x, 0.35, 0.2], [x, 1.15, 0.1]], 0.06, P.cable, { step: 0.2 });
      b.box([0.2, 0.06, 0.2], [x, 1.18, 0.1], P.steelDark);
      insulator(b, [x, 1.2, 0.1], [x, 2.35, 0.1], 0.14, 6, '#7f3a28');
      b.box([0.08, 0.2, 0.05], [x, 2.47, 0.1], P.galvanized);
    }
    b.box([0.7, 0.35, 0.45], [1.8, 0.175, 0.5], P.cardboard);
    b.shadowBox([2.5, 2.7, 0.6], [0, 1.35, 0], 0.4, 0.3);
  });
  return lamp;
}

// --- Panolar -------------------------------------------------------------------------------------------------------

/**
 * Panolar: paletin üstünde beş AG panosu (biri açık: montaj plakası, baralar ve sigorta sıraları görünür) ve bir
 * panoyu getiren forklift. Forkliftin tepe lambasının yerini döndürür.
 */
export function buildPanels(b: Builder) {
  let beacon = new THREE.Vector3();
  b.place(LAYOUT.panels, 0, () => {
    b.hitBox([5.4, 2.8, 2], [2.3, 1.4, 0.2]);
    b.box([4.9, 0.14, 1], [2.3, 0.07, 0], P.wood);
    for (let index = 0; index < 5; index++) {
      const x = 0.45 + index * 0.92;
      b.place([x, 0.14, 0], 0, () => {
        if (index !== 2) {
          cabinet(b, 0.9, 2.1, 0.6);
          for (let slat = 0; slat < 4; slat++) b.box([0.5, 0.025, 0.012], [0, 0.3 + slat * 0.06, 0.315], P.dark);
          if (index === 0) b.box([0.2, 0.2, 0.012], [0, 1.7, 0.315], P.signYellow);
          return;
        }
        // Açık pano: gövde, iç montaj plakası, baralar, sigortalar; kapı menteşesinden açık.
        b.box([0.9, 0.1, 0.6], [0, 0.05, 0], P.cabinetDark);
        b.box([0.9, 2.0, 0.04], [0, 1.1, -0.28], P.cabinet);
        for (const side of [-1, 1]) b.box([0.04, 2.0, 0.6], [side * 0.43, 1.1, 0], P.cabinet);
        b.box([0.92, 0.04, 0.62], [0, 2.12, 0], P.cabinet);
        b.box([0.8, 1.85, 0.02], [0, 1.1, -0.25], P.galvanized);
        for (let bar = 0; bar < 3; bar++) b.box([0.76, 0.04, 0.02], [0, 1.88 + bar * 0.07, -0.22], P.copper);
        for (let row = 0; row < 4; row++) {
          for (let column = 0; column < 8; column++) b.box([0.07, 0.12, 0.06], [-0.3 + column * 0.085, 0.95 + row * 0.22, -0.2], column % 4 === 0 ? '#e8e6df' : P.dark);
        }
        b.box([0.3, 0.26, 0.12], [0, 0.62, -0.18], P.dark);
        b.place([-0.45, 0, 0.3], -105, () => {
          b.box([0.88, 2.0, 0.03], [0.44, 1.1, 0], P.cabinetDoor);
          b.box([0.03, 0.18, 0.04], [0.76, 1.15, 0.03], P.dark);
        });
      });
    }
    b.shadowBox([4.9, 2.3, 0.7], [2.3, 1.15, 0]);
  });
  // Forklift: sola (panolara) bakar, çatallarında bir pano.
  b.place(LAYOUT.forklift, 180, () => {
    b.hitBox([4, 3, 1.8], [0.6, 1.5, 0]);
    for (const [x, radius] of [[0.75, 0.34], [-0.75, 0.28]] as const) {
      for (const z of [-0.5, 0.5]) b.cylinder(radius, 0.24, [x, radius, z], P.tire, { rotation: [90, 0, 0], segments: 10 });
    }
    b.box([2, 0.75, 1.05], [0, 0.72, 0], P.forklift);
    b.box([0.55, 0.85, 1.05], [-0.95, 0.85, 0], P.dark);
    b.box([0.5, 0.35, 0.5], [-0.1, 1.28, 0], P.dark);
    for (const [x, z] of [[-0.6, -0.48], [-0.6, 0.48], [0.55, -0.48], [0.55, 0.48]] as const) b.beam([x, 1.1, z], [x * 0.9, 2.2, z], 0.06, P.dark);
    b.box([1.3, 0.05, 1.05], [0, 2.22, 0], P.dark);
    for (const z of [-0.35, 0.35]) b.box([0.1, 2.6, 0.1], [1.12, 1.35, z], P.steelDark);
    b.box([0.12, 0.5, 0.9], [1.22, 0.55, 0], P.steelDark);
    for (const z of [-0.3, 0.3]) b.box([1.1, 0.05, 0.12], [1.8, 0.36, z], P.steelDark);
    b.place([1.85, 0.4, 0], 90, () => cabinet(b, 0.9, 2.1, 0.6));
    b.cylinder(0.08, 0.1, [-0.5, 2.3, 0], '#ffae2a', { emissive: 2 });
    beacon = b.world([-0.5, 2.32, 0]);
    b.shadowBox([3.2, 2.5, 1.2], [0.5, 1.25, 0]);
  });
  return beacon;
}

// --- Elektriksel Güvenlik Malzemeleri ------------------------------------------------------------------------------

/**
 * Güvenlik istasyonu: sundurmalı panoda yalıtkan eldivenler, gerilim dedektörü, ilk yardım dolabı ve topraklama
 * seti; rafta baretler. Yanında panoya yaslanmış fiberglas istaka, palette yalıtkan paspas ruloları, önde serili
 * paspas ve yalıtkan tabure, uyarı levhası.
 */
export function buildSafetyStation(b: Builder) {
  b.place(LAYOUT.safety, 0, () => {
    b.hitBox([6.2, 3.4, 3], [0.3, 1.7, 0.6]);
    for (const x of [-1.35, 1.35]) b.box([0.1, 2.25, 0.1], [x, 1.125, -0.05], P.steelDark);
    b.box([2.8, 1.5, 0.05], [0, 1.4, 0], '#e6e3d9');
    for (const [size, position] of [
      [[2.86, 0.06, 0.07], [0, 2.15, 0]],
      [[2.86, 0.06, 0.07], [0, 0.65, 0]],
      [[0.06, 1.5, 0.07], [-1.42, 1.4, 0]],
      [[0.06, 1.5, 0.07], [1.42, 1.4, 0]],
    ] as const) {
      b.box(size, position, P.signYellow);
    }
    b.box([3.1, 0.05, 0.6], [0, 2.32, 0.15], P.roofPanel, { rotation: [-10, 0, 0] });
    // Eldivenler (çiftler), gerilim dedektörü, ilk yardım dolabı, topraklama seti.
    [P.glove, P.gloveOrange, P.glove].forEach((paint, pair) => {
      for (const dx of [0, 0.15]) {
        const x = -1.1 + pair * 0.38 + dx;
        b.box([0.12, 0.3, 0.04], [x, 1.5, 0.05], paint);
        b.box([0.04, 0.1, 0.04], [x + 0.07, 1.45, 0.05], paint);
      }
    });
    b.rod([0.2, 0.85, 0.06], [0.2, 2.05, 0.06], 0.025, P.hotStick);
    b.box([0.1, 0.18, 0.06], [0.2, 2.0, 0.06], P.dark);
    b.box([0.38, 0.32, 0.12], [0.75, 1.75, 0.08], P.white);
    b.box([0.16, 0.04, 0.012], [0.75, 1.75, 0.145], P.firstAid);
    b.box([0.04, 0.16, 0.012], [0.75, 1.75, 0.145], P.firstAid);
    const coil = 10;
    for (let index = 0; index < coil; index++) {
      const a = (index / coil) * Math.PI * 2;
      const c = ((index + 1) / coil) * Math.PI * 2;
      b.rod([0.75 + Math.cos(a) * 0.2, 1.1 + Math.sin(a) * 0.2, 0.06], [0.75 + Math.cos(c) * 0.2, 1.1 + Math.sin(c) * 0.2, 0.06], 0.02, '#8f8473');
    }
    b.box([0.1, 0.12, 0.05], [0.75, 0.86, 0.06], P.copper);
    // Baret rafı.
    b.box([2.6, 0.04, 0.26], [0, 0.82, 0.14], P.steelDark);
    for (const [x, paint] of [[-0.9, P.helmet], [-0.5, P.helmet], [-0.1, P.signYellow]] as const) b.hemisphere(0.15, [x, 0.84, 0.14], paint, { segments: 8 });
    // Yaslanmış istaka.
    b.rod([-1.65, 0, 0.45], [-1.5, 3.2, 0.08], 0.03, P.hotStick);
    b.box([0.08, 0.2, 0.08], [-1.5, 3.25, 0.08], P.galvanized);
    // Paspas ruloları, serili paspas, tabure.
    b.box([1.2, 0.14, 1], [2.3, 0.07, 0.5], P.wood);
    for (const [y, z] of [[0.32, 0.25], [0.32, 0.75], [0.62, 0.5]] as const) b.cylinder(0.18, 1.05, [2.3, y, z], P.mat, { rotation: [0, 0, 90], segments: 12 });
    b.box([1.8, 0.02, 1], [0, 0.01, 1], P.mat);
    b.box([1.8, 0.022, 0.05], [0, 0.012, 1.48], P.signYellow);
    b.box([0.6, 0.06, 0.6], [-0.6, 0.28, 1.05], P.signYellow);
    for (const [x, z] of [[-0.85, 0.8], [-0.35, 0.8], [-0.85, 1.3], [-0.35, 1.3]] as const) b.box([0.05, 0.26, 0.05], [x, 0.13, z], P.dark);
    // Uyarı levhası: direk ve üçgen.
    b.rod([-2.4, 0, 0.6], [-2.4, 1.9, 0.6], 0.03, P.galvanized);
    b.cylinder(0.36, 0.02, [-2.4, 1.75, 0.62], P.dark, { segments: 3, rotation: [-90, 0, 0] });
    b.cylinder(0.31, 0.025, [-2.4, 1.75, 0.635], P.signYellow, { segments: 3, rotation: [-90, 0, 0] });
    b.shadowBox([2.8, 2.3, 0.3], [0, 1.15, 0], 0.7, 0.3);
    b.shadowBox([1.2, 0.8, 1], [2.3, 0.4, 0.5]);
  });
}

/** Ürün grubunun seçim kutularından, kameranın yaklaşırken çerçevelediği bölge: ilk kutu. */
export function focusBox(hits: readonly THREE.Box3[]) {
  return hits[0]?.clone() ?? new THREE.Box3(vec([0, 0, 0]), vec([1, 1, 1]));
}
