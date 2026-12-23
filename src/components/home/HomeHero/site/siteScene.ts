import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { gsap } from '../../../../animations/gsap';
import { Builder, catenary, vec } from './siteBuilder';
import { ACCENT, ACTIONS, CURRENT, DETAIL, FOCUS, LAYOUT, LIGHTS, PALETTE as P, SITE_PRODUCTS, type SiteAction, type SiteProduct, SKY } from './siteConfig';
import {
  createCurrent,
  createDust,
  createGlowMaterial,
  createGlowPoints,
  createHorizonGlow,
  createLightCones,
  createWeldPool,
  cityLightSpecs,
  type CurrentPath,
  GLOW,
  type GlowSpec,
  pathLength,
  Sparks,
} from './siteEffects';
import { createGround, paintGround, terrainHeight } from './siteGround';
import { Baker, bakeGroundLight, type Caster } from './siteLighting';
import {
  buildBarrier,
  buildBladeTruck,
  buildCamp,
  buildCone,
  buildCrane,
  buildDrum,
  buildEquipment,
  buildExcavator,
  buildFence,
  buildGantry,
  buildLightTower,
  buildPickup,
  buildPile,
  buildPylon,
  buildSolarFrames,
  buildSolarPanel,
  buildStacks,
  buildTransformer,
  buildTurbine,
  buildWorker,
  CRANE_PLINTH,
  CRANE_REST,
  CRANE_REST_YAW,
  EXCAVATOR_REST,
  Kit,
  pylonAttachments,
  solarModules,
} from './siteModels';
import { buildNature } from './siteNature';
import {
  buildBatteryRoom,
  buildCells,
  buildDistributionTransformers,
  buildDrumYard,
  buildEquipmentBay,
  buildJointing,
  buildKiosks,
  buildPanels,
  buildSafetyStation,
  buildSubstationShell,
  focusBox,
} from './siteProducts';
import { applySurfaceDetail, type GroundLamp, SURFACE_UNIFORMS } from './siteSurface';
import { createVehicles } from './siteVehicles';
import { createWalkers } from './siteWalkers';

/**
 * Şantiye sahnesinin kurulumu ve canlı kısmı. Kurulum ağırdır (model + ışık pişirme), ana iş parçacığını uzun süre
 * tutmasın diye aşamalar arasında `pause` ile tarayıcıya nefes aldırılır.
 */

export type SiteQuality = 'high' | 'low';

export type SiteOptions = {
  quality: SiteQuality;
  /** Kendiliğinden hareketler (vinç salınımı, türbin, kaynak). Hareket azaltmada kapalı. */
  ambientMotion: boolean;
  anisotropy: number;
  /** Aşamalar arasında ana iş parçacığını bırakır. */
  pause: () => Promise<void>;
};

/** Şantiyedeki bir ürün grubu: seçim kutuları, kameranın çerçevelediği bölge ve adının durduğu nokta. */
export type SiteProductSpot = {
  key: SiteProduct;
  hits: readonly THREE.Box3[];
  focus: THREE.Box3;
  anchor: THREE.Vector3;
};

/**
 * Kalite kademesi: 0 tam; 1 yüzey dokusu, kenar ayrıntısı ve hüzmelerdeki toz kapalı; 2 ayrıca yakın plan ayrıntı
 * katmanı kapalı. Kareler gecikirse SiteCanvas kademe kademe indirir.
 */
export type SiteDetailLevel = 0 | 1 | 2;

/** Açılış kademesi: zayıf cihazda (çoğu telefon) yüzey dokusu ve kenar ayrıntısı baştan kapalı, yansıma açık. */
export function initialDetailLevel(quality: SiteQuality): SiteDetailLevel {
  return quality === 'low' ? 1 : 0;
}

export type Site = {
  scene: THREE.Scene;
  /**
   * Kareyi ilerletir; sıradaki işi zamanı gelince başlatır. eye: kameranın konumu (yakın plan ayrıntısı buna göre
   * açılır). Vurgu geçişi sürüyorsa true döner.
   */
  update: (time: number, delta: number, eye: THREE.Vector3) => boolean;
  setDetailLevel: (level: SiteDetailLevel) => void;
  setPointScale: (scale: number) => void;
  products: readonly SiteProductSpot[];
  /** Üstüne gelinen ve seçili ürün grubu: grup aydınlanır, zeminde köşe işaretleri belirir; seçimde gerisi kararır. */
  setHighlight: (hovered: SiteProduct | null, selected: SiteProduct | null) => void;
  dispose: () => void;
};

/**
 * Zemin dokusunun kapladığı kare: yarı kenarı ve merkezinin z'si (m). Merkez geride: şantiye arkaya uzanır, aynı
 * çözünürlükle hem çevre yolu hem türbinin temeli dokunun içinde kalır.
 */
const GROUND_EXTENT = 100;
const GROUND_CENTER_Z = -26;
/** Vurgunun (parlaklık, karartma, köşe işaretleri) hedefe süzülme hızı (1/sn). */
const HIGHLIGHT_SPEED = 7;

/**
 * Zemindeki köşe işaretleri: grubun çerçevesinin dört köşesinde, yere yatık iki ince şerit (teknik çizimdeki
 * köşe imi). Işıksız, ton eşlemesiz; rengi ve görünürlüğü vurguyla değişir.
 */
function createBrackets(box: THREE.Box3, elevation: number) {
  const margin = 1.1;
  const x0 = box.min.x - margin;
  const x1 = box.max.x + margin;
  const z0 = box.min.z - margin;
  const z1 = box.max.z + margin;
  const length = Math.min(FOCUS.bracketLength, (x1 - x0) * 0.3, (z1 - z0) * 0.35);
  const width = FOCUS.bracketWidth;
  const parts: THREE.BufferGeometry[] = [];
  for (const [x, z, sx, sz] of [
    [x0, z0, 1, 1],
    [x1, z0, -1, 1],
    [x1, z1, -1, -1],
    [x0, z1, 1, -1],
  ] as const) {
    const along = new THREE.PlaneGeometry(length, width);
    along.rotateX(-Math.PI / 2);
    along.translate(x + (sx * length) / 2, 0, z + (sz * width) / 2);
    const across = new THREE.PlaneGeometry(width, length);
    across.rotateX(-Math.PI / 2);
    across.translate(x + (sx * width) / 2, 0, z + (sz * length) / 2);
    parts.push(along, across);
  }
  const geometry = mergeGeometries(parts) ?? new THREE.BufferGeometry();
  parts.forEach((part) => part.dispose());
  geometry.translate(0, elevation, 0);
  const material = new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0, depthWrite: false, toneMapped: false });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.renderOrder = 4;
  mesh.visible = false;
  return mesh;
}
/** Trafo devreye girerken gövdesinin en çok aydınlanması (renk çarpanına eklenir). */
const ENERGIZE_GLOW = 0.12;

function linePoints(points: readonly THREE.Vector3[], out: number[]) {
  for (let index = 0; index < points.length - 1; index++) out.push(...points[index].toArray(), ...points[index + 1].toArray());
}

/** Polyline'ın verilen oranına kadar olan kısmı. */
function polylineUntil(points: readonly THREE.Vector3[], fraction: number) {
  const lengths = points.slice(1).map((point, index) => point.distanceTo(points[index]));
  let remaining = lengths.reduce((sum, value) => sum + value, 0) * fraction;
  const result = [points[0].clone()];
  for (let index = 0; index < lengths.length; index++) {
    if (remaining >= lengths[index]) {
      result.push(points[index + 1].clone());
      remaining -= lengths[index];
      continue;
    }
    result.push(points[index].clone().lerp(points[index + 1], remaining / lengths[index]));
    break;
  }
  return result;
}

/** Çizgilere (iletken, tel örgü) pişmiş renk: yaklaşık yukarı-öne bakan yüzey gibi aydınlanır. */
function shadeLines(baker: Baker, positions: number[], paint: THREE.ColorRepresentation) {
  const albedo = new THREE.Color(paint);
  const normal = new THREE.Vector3(0, 0.7, 0.7).normalize();
  const point = new THREE.Vector3();
  const color = new THREE.Color();
  const colors: number[] = [];
  for (let index = 0; index < positions.length; index += 3) {
    point.fromArray(positions, index);
    baker.shade(albedo, point, normal, color);
    // İnce çizgiler kenar yumuşatmada soluklaşır, biraz parlatılır.
    colors.push(color.r * 1.6, color.g * 1.6, color.b * 1.6);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  return new THREE.LineSegments(geometry, new THREE.LineBasicMaterial({ vertexColors: true }));
}

export async function createSite({ quality, ambientMotion, anisotropy, pause }: SiteOptions): Promise<Site> {
  const baker = new Baker(LIGHTS);
  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(SKY.fog, SKY.fogNear, SKY.fogFar);

  const disposables: { dispose: () => void }[] = [];
  const track = <T extends { dispose: () => void }>(item: T) => {
    disposables.push(item);
    return item;
  };

  // Gök: düz renkli arka plan ton eşlemeden geçmez, sisli zemin geçer; ufukta renk dikişi olmasın diye arka plan
  // da sisin içinde kalan, sisle aynı renge boyanan bir küredir.
  const sky = new THREE.Mesh(
    track(new THREE.SphereGeometry(900, 24, 12)),
    track(new THREE.MeshBasicMaterial({ color: SKY.fog, side: THREE.BackSide, depthWrite: false })),
  );
  sky.renderOrder = -2;
  scene.add(sky);

  // --- Sabit sahne -------------------------------------------------------------------------------------------
  const scenery = new Kit(baker);
  const b = scenery.builder;
  buildPylon(b, LAYOUT.farPylon, LAYOUT.farPylonYaw);
  buildGantry(b);
  buildSubstationShell(b);
  buildCamp(b);
  const pickup = buildPickup(b);
  const truckBeacon = buildBladeTruck(b);
  buildStacks(b);
  const fenceWires = buildFence(b);
  buildNature(b);
  // İkinci fiderin henüz boş trafo temeli.
  b.box([6.4, 0.35, 5.4], [LAYOUT.secondPlinth[0], 0.175, LAYOUT.secondPlinth[2]], P.concrete);
  b.shadowBox([6.4, 0.35, 5.4], [LAYOUT.secondPlinth[0], 0.175, LAYOUT.secondPlinth[2]], 0, 0.4);

  const towerLamps: THREE.Vector3[][] = [];
  const beams: { from: THREE.Vector3; to: THREE.Vector3; angle: number }[] = [];
  for (const light of LIGHTS) {
    if (!light.tower) continue;
    const lamp = vec(light.position);
    const target = vec(light.target ?? [lamp.x, 0, lamp.z]);
    towerLamps.push(buildLightTower(b, lamp, target));
    beams.push({ from: lamp, to: target, angle: (light.outer ?? 45) * 0.62 });
  }
  for (const headlight of pickup.headlights) {
    beams.push({ from: headlight, to: headlight.clone().add(new THREE.Vector3(0, -0.86, -11)), angle: 12 });
  }

  // Kablo kanalı: kenarında toprak yığınları, kanalın ucunda bariyerler. Döşenen kablo "Kablolar" grubundadır.
  const trench = LAYOUT.trench.map((point) => vec(point));
  const laid = polylineUntil(trench, LAYOUT.cableLaid).map((point) => point.setY(0.1));
  // Kanalda serilen kablo düz çizgi değil: aralarına hafif yanal kıvrımlar giren yumuşak bir eğri.
  const laidCurve = laid.flatMap((point, index) => {
    if (index === laid.length - 1) return [point];
    const next = laid[index + 1];
    const side = new THREE.Vector3(-(next.z - point.z), 0, next.x - point.x).normalize();
    return [point, ...[0.33, 0.66].map((t, step) => point.clone().lerp(next, t).addScaledVector(side, (step === 0 ? 1 : -1) * 0.14 * ((index % 2) * 2 - 1)))];
  });
  for (let index = 0; index < trench.length - 1; index++) {
    const from = trench[index];
    const to = trench[index + 1];
    const side = new THREE.Vector3(-(to.z - from.z), 0, to.x - from.x).normalize();
    const count = Math.floor(from.distanceTo(to) / 1.9);
    for (let step = 0; step < count; step++) {
      const point = from.clone().lerp(to, (step + 0.5) / count).addScaledVector(side, 1.55);
      buildPile(b, point, 0.95 + ((step * 37) % 5) * 0.08, 0.55 + ((step * 13) % 3) * 0.08, P.dirt);
    }
  }
  const trenchEnd = trench[trench.length - 1];
  [
    [-1.6, -2.2, 20],
    [-0.4, -1.8, 20],
    [0.8, -1.4, 20],
  ].forEach(([dx, dz, yaw], index) => buildBarrier(b, [trenchEnd.x + dx, 0, trenchEnd.z + dz], yaw, index % 2 === 1));
  for (const [x, z] of [
    [-3, -0.5],
    [-7.6, 5.8],
    [-12.4, 9.6],
    [-3.4, 4.2],
    [-6.2, 26],
    [1.2, 26],
    [20.6, -25.4],
    [28.6, -25.6],
    [-17.6, -34],
    [-16, -35.4],
  ] as const) {
    buildCone(b, [x, 0, z]);
  }
  // Ana yolun kanalı geçtiği yerde çelik plaka.
  b.box([2.6, 0.05, 3.2], [-4.3, 0.03, -14.1], P.steelDark, { rotation: [0, 30, 0] });
  buildPile(b, [-54, 0, -68], 3.2, 2.3, P.gravel);
  buildPile(b, [-48.5, 0, -70.5], 2.4, 1.6, '#a08a63');

  // İşçiler.
  const weldOrigin = new THREE.Vector3(-27.15, 0.75, -37.1);
  buildWorker(b, [-27.9, 0, -37.6], -37, 'weld');
  buildWorker(b, [-2.4, 0.3, -26.2], 90, 'work');
  buildWorker(b, [11.6, 0.3, -24.5], 0, 'work');
  buildWorker(b, [21.6, 0, -26.6], -40, 'point');
  buildWorker(b, [27.6, 0, -26.4], 200, 'stand');
  buildWorker(b, [-1, 0, -50.2], 160, 'point');
  buildWorker(b, [-6.3, 0, 1.1], 210, 'weld');
  buildWorker(b, [-12.6, 0, 0.6], 110, 'stand');
  buildWorker(b, [9.8, 0, 4.6], 180, 'point');
  buildWorker(b, [30, 0, 16.5], 150, 'stand');
  buildWorker(b, [26.5, 0, 14.4], 220, 'work');
  buildWorker(b, [-35.6, 0, 8.6], 90, 'work');
  buildWorker(b, [-42.4, 0, -6.4], -30, 'stand');
  buildWorker(b, [-41.5, 0, -7.5], 150, 'stand');
  buildWorker(b, [-0.6, 0, 31.6], 200, 'stand');
  buildWorker(b, [-23, 0, 11.7], 125, 'point');
  buildWorker(b, [52, 0, 26.8], 90, 'work');
  await pause();

  // --- Ürün grupları: her biri kendi kurucusunda, kendi malzemesiyle (vurgu ve karartma gruba göre) ---------------
  const products = new Map<SiteProduct, Kit>(SITE_PRODUCTS.map((key) => [key, new Kit(baker)]));
  const kitOf = (key: SiteProduct) => products.get(key) as Kit;

  // Transformatörler: teslim alınmış dağıtım trafoları (asıl çerçeve) ve şalt sahasındaki güç trafosu.
  buildDistributionTransformers(kitOf('transformers').builder);
  const bushings = buildTransformer(kitOf('transformers').builder);
  // OG ekipmanları: birinci fiderin teçhizatı (iletken uçlarını döndürür) ve kurulmakta olan ikinci fider.
  const terminals = buildEquipment(kitOf('mvEquipment').builder);
  buildEquipmentBay(kitOf('mvEquipment').builder);
  buildCells(kitOf('modularCells').builder);
  buildBatteryRoom(kitOf('batteryRectifier').builder);
  buildKiosks(kitOf('kiosks').builder);
  // Kablolar: makara sahası (asıl çerçeve) ve kanalda döşenen kablo ile makarası.
  {
    const cables = kitOf('cables').builder;
    buildDrumYard(cables);
    cables.cable(laidCurve, 0.07, P.cable, { step: 0.6 });
    const laidEnd = laid[laid.length - 1];
    const drum = laidEnd.clone().add(new THREE.Vector3(1.4, 0, 2.4));
    buildDrum(cables, drum, 25, true);
    // Makaradan kanala inen kablo: kendi ağırlığıyla sarkar, yere değdiği yerde yatar.
    const top = drum.clone().setY(0.55 + 1.4);
    cables.cable(
      [top, top.clone().lerp(laidEnd, 0.35).setY(1.25), top.clone().lerp(laidEnd, 0.7).setY(0.35), laidEnd.clone().setY(0.12)],
      0.06,
      P.cable,
    );
    cables.hitBox([3.2, 2.8, 2.6], [drum.x, 1.4, drum.z]);
  }
  const jointLamp = buildJointing(kitOf('cableAccessories').builder);
  const forkliftBeacon = buildPanels(kitOf('panels').builder);
  buildSafetyStation(kitOf('electricalSafety').builder);
  await pause();

  // --- Hareketli ya da canlanan öğeler -----------------------------------------------------------------------
  const crane = new Kit(baker);
  const craneRig = buildCrane(crane);

  const pylon = new Kit(baker);
  buildPylon(pylon.builder, LAYOUT.pylon);

  const solar = new Kit(baker);
  buildSolarFrames(solar.builder);
  {
    const { x0, columns, moduleWidth, rows } = LAYOUT.solar;
    const length = columns * moduleWidth;
    for (const row of rows) solar.builder.shadowBox([length, 0.6, 3.4], [x0 + length / 2, 1.6, row], 0.85, 0);
  }

  const turbine = new Kit(baker);
  const turbineRig = buildTurbine(turbine);

  const excavator = new Kit(baker);
  const excavatorRig = buildExcavator(excavator);
  await pause();

  // --- Pişirme ------------------------------------------------------------------------------------------------
  const kits = { crane, pylon, solar, turbine, excavator } as const;
  const casters: Caster[] = [
    ...scenery.builder.casters,
    ...Object.values(kits).flatMap((kit) => kit.builder.casters),
    ...[...products.values()].flatMap((kit) => kit.builder.casters),
  ];
  const frame = { size: quality === 'high' ? 1280 : 768, extent: GROUND_EXTENT, centerZ: GROUND_CENTER_Z };
  const lightMap = track(bakeGroundLight(baker, casters, frame));
  await pause();
  const painted = paintGround({ size: quality === 'high' ? 2048 : 1024, extent: GROUND_EXTENT, centerZ: GROUND_CENTER_Z });
  const albedo = track(painted.albedo);
  const wet = track(painted.wet);
  // Islak zeminde yansıyan lambalar: yönlü ışıklar (projektörler, kamyonet farları).
  const groundLamps: GroundLamp[] = LIGHTS.filter((light) => light.target).map((light) => ({
    position: vec(light.position),
    radiance: new THREE.Color(light.color).multiplyScalar(light.intensity),
  }));
  const ground = createGround(albedo, wet, groundLamps, lightMap, frame, anisotropy, baker);
  track(ground.geometry);
  track(ground.material);
  scene.add(ground);
  await pause();

  // --- Ağlar ----------------------------------------------------------------------------------------------------
  const staticMaterial = track(applySurfaceDetail(new THREE.MeshBasicMaterial({ vertexColors: true })));
  const productMaterials = new Map<SiteProduct, THREE.MeshBasicMaterial>(
    SITE_PRODUCTS.map((key) => [key, track(applySurfaceDetail(new THREE.MeshBasicMaterial({ vertexColors: true })))]),
  );
  const materialFor = (tag: string | undefined, fallback: THREE.Material) =>
    (tag && productMaterials.get(tag as SiteProduct)) || fallback;
  // Yakın plan ayrıntı ağları: kamera bölgeye yaklaşınca görünür (`DETAIL`).
  const detailMeshes: { mesh: THREE.Mesh; center: THREE.Vector3; radius: number }[] = [];
  const addGeometry = (builder: Builder, parent: THREE.Object3D, material: THREE.Material) => {
    const geometry = builder.build();
    if (geometry) parent.add(new THREE.Mesh(track(geometry), material));
    for (const detail of builder.buildDetails()) {
      const mesh = new THREE.Mesh(track(detail), material);
      mesh.visible = false;
      parent.add(mesh);
      const sphere = detail.boundingSphere ?? new THREE.Sphere();
      detailMeshes.push({ mesh, center: sphere.center.clone(), radius: sphere.radius });
    }
  };
  const addKit = (kit: Kit, material: THREE.Material) => {
    addGeometry(kit.builder, kit.root, material);
    for (const { pivot, builder, tag } of kit.parts) addGeometry(builder, pivot, materialFor(tag, material));
    scene.add(kit.root);
  };
  addKit(scenery, staticMaterial);
  for (const kit of Object.values(kits)) addKit(kit, staticMaterial);
  for (const [key, kit] of products) addKit(kit, productMaterials.get(key) as THREE.Material);

  // Ürün gruplarının seçim kutuları, çerçeveleri, ad noktaları ve zemindeki köşe işaretleri.
  const spots: SiteProductSpot[] = SITE_PRODUCTS.map((key) => {
    const hits = kitOf(key).builder.hits;
    const focus = focusBox(hits);
    const anchor = new THREE.Vector3((focus.min.x + focus.max.x) / 2, focus.max.y + 1.2, (focus.min.z + focus.max.z) / 2);
    return { key, hits, focus, anchor };
  });
  const brackets = new Map(
    spots.map(({ key, focus }) => {
      // Trafo merkezi binasının içindekiler döşemenin (0,3 m) üstünde işaretlenir.
      const indoors = key === 'modularCells' || key === 'batteryRectifier';
      const mesh = createBrackets(focus, indoors ? 0.34 : 0.07);
      track(mesh.geometry);
      track(mesh.material);
      scene.add(mesh);
      return [key, mesh] as const;
    }),
  );
  const accentColor = new THREE.Color(ACCENT);
  const hoverColor = new THREE.Color('#ffffff');

  // Güneş panelleri: tek InstancedMesh. Panel geometrisi yalnızca ortam ışığıyla pişer, her panelin yerel ışığı
  // örnek rengine yazılır (yukarı bakan yüzeyin ışınımı / ortam ışınımı).
  const panelBuilder = new Builder(new Baker([]), new THREE.Matrix4().makeTranslation(0, 1.6, 0));
  buildSolarPanel(panelBuilder);
  const panelGeometry = track(panelBuilder.build() ?? new THREE.BufferGeometry());
  const modules = solarModules();
  const panels = new THREE.InstancedMesh(panelGeometry, staticMaterial, modules.length);
  {
    const up = new THREE.Vector3(0, 1, 0);
    const ambient = baker.ambient(up, 1, new THREE.Color());
    const lit = new THREE.Color();
    modules.forEach((module, index) => {
      baker.ambient(up, 1, lit);
      baker.lights.forEach((light, lightIndex) => {
        const amount = baker.lightAmount(lightIndex, module.position, up);
        lit.r += light.color.r * amount;
        lit.g += light.color.g * amount;
        lit.b += light.color.b * amount;
      });
      panels.setColorAt(index, new THREE.Color(lit.r / ambient.r, lit.g / ambient.g, lit.b / ambient.b));
    });
  }
  scene.add(panels);
  const panelState = { progress: 0 };
  const PANEL_REST = 6;
  const PANEL_TILT = 12;
  const panelDummy = new THREE.Object3D();
  const updatePanels = () => {
    const { x0, columns, moduleWidth } = LAYOUT.solar;
    modules.forEach((module, index) => {
      const delay = (module.position.x - x0) / (columns * moduleWidth);
      const local = THREE.MathUtils.clamp(panelState.progress * 1.5 - delay * 0.5 - module.row * 0.04, 0, 1);
      // Takip sistemi: paneller sırayla birkaç derece kalkar ve yerine döner.
      const angle = PANEL_REST + PANEL_TILT * Math.sin(local * Math.PI);
      panelDummy.position.copy(module.position);
      panelDummy.rotation.set(THREE.MathUtils.degToRad(angle), 0, 0);
      panelDummy.updateMatrix();
      panels.setMatrixAt(index, panelDummy.matrix);
    });
    panels.instanceMatrix.needsUpdate = true;
  };
  updatePanels();
  panels.computeBoundingSphere();

  // İletkenler, tel örgü, vinç halatları.
  const conductorPositions: number[] = [];
  const currentPaths: CurrentPath[] = [];
  const trenchFlow = [...laid].reverse();
  currentPaths.push({ points: trenchFlow, start: 0 });
  const transformerStart = pathLength(trenchFlow) + 10;
  const pylonPoints = pylonAttachments(LAYOUT.pylon);
  const farPoints = pylonAttachments(LAYOUT.farPylon).map((point) => {
    // Uzak direk hatta dik durmak için dönük: bağlantı noktaları da döner.
    const origin = vec(LAYOUT.farPylon);
    return point.sub(origin).applyAxisAngle(new THREE.Vector3(0, 1, 0), THREE.MathUtils.degToRad(LAYOUT.farPylonYaw)).add(origin);
  });
  let lineEnd = 0;
  terminals.forEach((terminal, phase) => {
    const gantryEnd = new THREE.Vector3(LAYOUT.gantry[0] - 2.3, 10.1, LAYOUT.phaseZ[phase]);
    const segments: THREE.Vector3[][] = [
      catenary(bushings[phase], terminal.breaker, 0.25, 8),
      catenary(terminal.breaker, terminal.disconnector[1], 0.12, 6),
      [terminal.disconnector[1], terminal.disconnector[0]],
      catenary(terminal.disconnector[0], terminal.arrester, 0.12, 6),
      catenary(terminal.arrester, gantryEnd, 0.7, 10),
      catenary(gantryEnd, pylonPoints[phase], 1.1, 16),
      catenary(pylonPoints[phase], farPoints[phase], 3.2, 24),
      catenary(farPoints[phase], farPoints[phase].clone().add(new THREE.Vector3(LAYOUT.lineOut[0] * 90, -1, LAYOUT.lineOut[1] * 90)), 3.2, 20),
    ];
    let distance = transformerStart;
    for (const points of segments) {
      currentPaths.push({ points, start: distance });
      linePoints(points, conductorPositions);
      distance += pathLength(points);
    }
    lineEnd = Math.max(lineEnd, distance);
  });
  const conductors = shadeLines(baker, conductorPositions, '#8d949b');
  const fence = shadeLines(baker, fenceWires, P.galvanized);
  for (const lines of [conductors, fence]) {
    track(lines.geometry);
    track(lines.material);
    scene.add(lines);
  }
  const ropeGeometry = track(new THREE.BufferGeometry());
  ropeGeometry.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(12), 3));
  const ropes = new THREE.LineSegments(ropeGeometry, track(new THREE.LineBasicMaterial({ color: '#59606a' })));
  ropes.frustumCulled = false;
  craneRig.trolley.add(ropes);

  const current = createCurrent(currentPaths);
  track(current.geometry);
  track(current.material);
  scene.add(current);
  const currentUniforms = (current.material as THREE.ShaderMaterial).uniforms;

  const cones = createLightCones(beams);
  track(cones.geometry);
  track(cones.material);
  scene.add(cones);
  const coneUniforms = (cones.material as THREE.ShaderMaterial).uniforms;

  const horizon = createHorizonGlow();
  track(horizon.geometry);
  track(horizon.material);
  scene.add(horizon);

  // Haleler.
  const glowMaterial = track(createGlowMaterial());
  const glowUniforms = glowMaterial.uniforms;
  const glows: GlowSpec[] = [];
  towerLamps.forEach((lamps, towerIndex) => {
    const light = LIGHTS.filter((spec) => spec.tower)[towerIndex];
    const toward = vec(light.target ?? light.position).sub(vec(light.position)).normalize().multiplyScalar(0.25);
    for (const lamp of lamps) glows.push({ position: lamp.clone().add(toward), color: '#fff1d8', size: 1.5, strength: 2.4 });
    const center = lamps.reduce((sum, lamp) => sum.add(lamp), new THREE.Vector3()).divideScalar(lamps.length).add(toward);
    glows.push({ position: center, color: '#ffd9a6', size: 7, strength: 0.32 });
  });
  for (const headlight of pickup.headlights) glows.push({ position: headlight, color: '#fff4e0', size: 1.3, strength: 2.4 });
  pickup.beacons.forEach((beacon, index) =>
    glows.push({ position: beacon, color: '#ffae2a', size: 1.2, strength: 3, kind: GLOW.flash, period: 0.8, phase: index * 0.5 }),
  );
  glows.push({ position: truckBeacon, color: '#ffae2a', size: 1.2, strength: 3, kind: GLOW.flash, period: 1.1, phase: 0.3 });
  glows.push({ position: forkliftBeacon, color: '#ffae2a', size: 1, strength: 2.6, kind: GLOW.flash, period: 0.9, phase: 0.6 });
  glows.push({ position: jointLamp, color: '#fff0d4', size: 1.3, strength: 2.2, kind: GLOW.constant });
  for (const lamp of LIGHTS.filter((spec) => !spec.tower && !spec.target)) {
    glows.push({ position: vec(lamp.position), color: '#ffc98a', size: 1.1, strength: 1.8, kind: GLOW.constant });
  }
  glows.push({ position: weldOrigin, color: '#bcd8ff', size: 2.4, strength: 3, kind: GLOW.weld, phase: 0.2 });
  glows.push({ position: turbineRig.light, color: '#ff2a1a', size: 2.2, strength: 3.2, kind: GLOW.pulse, period: 2.4 });
  glows.push(...cityLightSpecs(terrainHeight));
  const glowPoints = createGlowPoints(glows, glowMaterial);
  track(glowPoints.geometry);
  scene.add(glowPoints);
  const craneGlows = createGlowPoints(
    craneRig.lights.map((light, index) => ({
      position: vec(light.position),
      color: '#ff2a1a',
      size: 1.6,
      strength: 3,
      kind: GLOW.pulse,
      period: 1.8,
      phase: index * 0.15,
    })),
    glowMaterial,
  );
  track(craneGlows.geometry);
  craneRig.slew.add(craneGlows);

  // Hüzmelerdeki toz zerreleri.
  const dust = createDust(beams, glowUniforms.uTime, quality === 'high' ? 110 : 55);
  track(dust.geometry);
  track(dust.material);
  scene.add(dust);
  const dustUniforms = (dust.material as THREE.ShaderMaterial).uniforms;

  const weldPool = createWeldPool(weldOrigin, glowUniforms.uWeld, glowUniforms.uTime);
  track(weldPool.geometry);
  track(weldPool.material);
  scene.add(weldPool);
  const sparks = track(new Sparks(weldOrigin));
  scene.add(sparks.points);

  // Yürüyen işçiler.
  const walkers = createWalkers(baker);
  track(walkers);
  scene.add(walkers.group);
  // Çevre yolunda arazi araçları.
  const vehicles = createVehicles(baker, glowMaterial);
  track(vehicles);
  scene.add(vehicles.group);

  scene.updateMatrixWorld(true);

  // --- Canlı kısım ---------------------------------------------------------------------------------------------
  const craneState = { slew: 0, trolley: CRANE_REST.trolley, rope: CRANE_REST.rope };
  const excavatorState = { ...EXCAVATOR_REST, yaw: 0 };
  const turbineState = { boost: 0, angle: 0 };
  const surgeState = { energy: CURRENT.energy, speed: CURRENT.speed, flash: 0 };
  const waveState = { position: -1000, amplitude: 0 };
  const timelines = new Map<SiteAction, gsap.core.Timeline>();
  let weld = { on: false, until: 2 };
  // Her işin bir sonraki başlama zamanı; iş bitince kendi bekleme aralığından rastgele bir süre eklenir.
  const actionIds = Object.keys(ACTIONS.items) as SiteAction[];
  const nextActionAt = new Map(actionIds.map((id) => [id, ACTIONS.items[id].first as number]));
  const actionRunning = new Set<SiteAction>();
  const gapOf = (id: SiteAction) => {
    const [min, max] = ACTIONS.items[id].gap;
    return min + Math.random() * (max - min);
  };

  const play = (id: SiteAction, build: (timeline: gsap.core.Timeline) => void) => {
    const timeline = gsap.timeline({ defaults: { ease: 'sine.inOut' } });
    build(timeline);
    timelines.set(id, timeline);
  };

  // Hareketler gerçek hızına yakın ve ölçülü: ani sıçrama, ışık titremesi yok.
  const start = (id: SiteAction) => {
    switch (id) {
      case 'crane':
        // Yükü boş trafo temelinin üstüne taşır, temele indirir, kaldırıp yerine döner. Yük teçhizatın üstünden geçer.
        play(id, (timeline) =>
          timeline
            .to(craneState, { slew: CRANE_PLINTH.slew, trolley: CRANE_PLINTH.trolley, duration: 8 })
            .to(craneState, { rope: CRANE_PLINTH.rope, duration: 4.5 })
            .to(craneState, { rope: CRANE_REST.rope, duration: 4 }, '+=1.5')
            .to(craneState, { slew: 0, trolley: CRANE_REST.trolley, duration: 8 }, '-=1'),
        );
        break;
      case 'excavator':
        // Kanaldan bir kova toprak alıp yandaki yığına döker.
        play(id, (timeline) =>
          timeline
            .to(excavatorState, { stick: -24, bucket: 80, boom: -4, duration: 2.6 })
            .to(excavatorState, { boom: 16, duration: 1.8 })
            .to(excavatorState, { yaw: 60, duration: 2.6 }, '-=0.6')
            .to(excavatorState, { bucket: -20, stick: 22, duration: 1.6 })
            .to(excavatorState, { ...EXCAVATOR_REST, yaw: 0, duration: 3.4 }, '+=0.4'),
        );
        break;
      case 'solar':
        play(id, (timeline) => timeline.fromTo(panelState, { progress: 0 }, { progress: 1, duration: 10, ease: 'none' }));
        break;
      case 'turbine':
        // Rüzgâr biraz artar: rotor hafifçe hızlanır, yavaşça olağan hızına döner.
        play(id, (timeline) => timeline.to(turbineState, { boost: 0.3, duration: 4 }).to(turbineState, { boost: 0, duration: 9 }));
        break;
      case 'transformer':
        // Devreye giriş: hatta biraz daha parlak, biraz daha hızlı darbeler; gövde hafifçe aydınlanır.
        play(id, (timeline) =>
          timeline
            .to(surgeState, { energy: CURRENT.surge, speed: CURRENT.speed * 1.4, flash: 1, duration: 1.5 })
            .to(surgeState, { flash: 0, duration: 3 }, 2)
            .to(surgeState, { energy: CURRENT.energy, speed: CURRENT.speed, duration: 4 }, 2.5),
        );
        break;
      case 'pylon':
        // Hattı enerjilendirme: şalt sahasından şebekeye doğru giden tek, belirgin dalga.
        play(id, (timeline) =>
          timeline
            .set(waveState, { position: transformerStart, amplitude: 0 })
            .to(waveState, { amplitude: 1.1, duration: 0.8 }, 0)
            .to(waveState, { position: lineEnd, duration: 6, ease: 'none' }, 0)
            .to(waveState, { amplitude: 0, duration: 1.2 }, 4.8),
        );
        break;
    }
  };

  // Vurgu: hedefler setHighlight'ta yazılır, değerler her karede hedefe süzülür.
  const highlight = {
    hovered: null as SiteProduct | null,
    selected: null as SiteProduct | null,
    scene: 1,
    products: new Map<SiteProduct, number>(SITE_PRODUCTS.map((key) => [key, 1])),
    brackets: new Map<SiteProduct, number>(SITE_PRODUCTS.map((key) => [key, 0])),
  };
  const groundMaterial = ground.material as THREE.MeshBasicMaterial;
  const lineMaterials = [conductors.material, fence.material] as THREE.LineBasicMaterial[];
  const coneIntensity = coneUniforms.uIntensity.value as number;

  /** Vurgu değerlerini hedefe yaklaştırır, malzemelere yazar. Geçiş sürüyorsa true. */
  const updateHighlight = (delta: number) => {
    const { hovered, selected } = highlight;
    const step = 1 - Math.exp(-delta * HIGHLIGHT_SPEED);
    let moving = false;
    const approach = (value: number, goal: number) => {
      const next = value + (goal - value) * step;
      if (Math.abs(goal - next) < 0.002) return goal;
      moving = true;
      return next;
    };
    // Gerisi yalnızca seçimde kararır; üstüne gelmede sahne olduğu gibi kalır, grup aydınlanır.
    const rest = selected ? FOCUS.dim : 1;
    highlight.scene = approach(highlight.scene, rest);
    const sceneLevel = highlight.scene;
    staticMaterial.color.setScalar(sceneLevel);
    groundMaterial.color.setScalar(sceneLevel);
    for (const material of lineMaterials) material.color.setScalar(sceneLevel);
    coneUniforms.uIntensity.value = coneIntensity * (0.45 + 0.55 * sceneLevel);
    for (const key of SITE_PRODUCTS) {
      const goal = key === selected ? 1 + FOCUS.selected : key === hovered ? 1 + FOCUS.hover : rest;
      const level = approach(highlight.products.get(key) ?? 1, goal);
      highlight.products.set(key, level);
      const energize = key === 'transformers' ? 1 + surgeState.flash * ENERGIZE_GLOW : 1;
      productMaterials.get(key)?.color.setScalar(level * energize);
      const marked = key === selected || key === hovered ? 1 : 0;
      const mark = approach(highlight.brackets.get(key) ?? 0, marked);
      highlight.brackets.set(key, mark);
      const bracket = brackets.get(key);
      if (bracket) {
        const material = bracket.material as THREE.MeshBasicMaterial;
        material.opacity = mark;
        material.color.copy(key === selected ? accentColor : hoverColor);
        bracket.visible = mark > 0.01;
      }
    }
    return moving;
  };

  // Yakın plan ayrıntısı: kamera her ağın bölgesine DETAIL.distance'tan yakınsa çizilir. Kamera kıpırdamadıkça sınanmaz.
  let detailEnabled = true;
  const lastEye = new THREE.Vector3(Infinity, Infinity, Infinity);
  const detailCenter = new THREE.Vector3();
  const updateDetails = (eye: THREE.Vector3, force = false) => {
    if (!force && eye.distanceToSquared(lastEye) < 0.25) return;
    lastEye.copy(eye);
    for (const { mesh, center, radius } of detailMeshes) {
      detailCenter.copy(center).applyMatrix4(mesh.matrixWorld);
      mesh.visible = detailEnabled && detailCenter.distanceTo(eye) - radius < DETAIL.distance;
    }
  };

  const setDetailLevel = (level: SiteDetailLevel) => {
    SURFACE_UNIFORMS.uDetail.value = level === 0 ? 1 : 0;
    dust.visible = level === 0;
    detailEnabled = level < 2;
    updateDetails(lastEye, true);
  };

  const update = (time: number, delta: number, eye: THREE.Vector3) => {
    updateDetails(eye);
    const ambient = ambientMotion ? 1 : 0;
    glowUniforms.uTime.value = time;
    currentUniforms.uTime.value = ambientMotion ? time : 0;
    currentUniforms.uEnergy.value = surgeState.energy;
    currentUniforms.uSpeed.value = surgeState.speed;
    currentUniforms.uWave.value = waveState.position;
    currentUniforms.uWaveAmp.value = waveState.amplitude;
    coneUniforms.uTime.value = ambientMotion ? time : 0;

    // İşler: her biri kendi saatiyle başlar, aynı anda en çok `maxConcurrent` iş. Hareket azaltmada sahne durağan.
    if (ambientMotion) {
      for (const id of actionIds) {
        if (actionRunning.has(id) && !timelines.get(id)?.isActive()) {
          actionRunning.delete(id);
          nextActionAt.set(id, time + gapOf(id));
        }
      }
      for (const id of actionIds) {
        if (actionRunning.size >= ACTIONS.maxConcurrent) break;
        if (actionRunning.has(id) || time < (nextActionAt.get(id) ?? Infinity)) continue;
        start(id);
        actionRunning.add(id);
      }
    }

    // Vinç: boşta kol yavaşça salınır, yük hafifçe sallanır.
    const sway = ambient * 5 * Math.sin((time * Math.PI * 2) / 38);
    craneRig.slew.rotation.y = THREE.MathUtils.degToRad(CRANE_REST_YAW + craneState.slew + sway);
    craneRig.trolley.position.x = craneState.trolley;
    craneRig.hook.position.y = -craneState.rope;
    craneRig.hook.rotation.z = ambient * 0.02 * Math.sin(time * 1.1);
    const rope = ropes.geometry.getAttribute('position') as THREE.BufferAttribute;
    for (const [index, x] of [-0.18, 0.18].entries()) {
      rope.setXYZ(index * 2, x, -0.2, 0);
      rope.setXYZ(index * 2 + 1, x, -craneState.rope + 0.4, 0);
    }
    rope.needsUpdate = true;

    excavatorRig.upper.rotation.y = THREE.MathUtils.degToRad(excavatorState.yaw);
    excavatorRig.boom.rotation.z = THREE.MathUtils.degToRad(excavatorState.boom);
    excavatorRig.stick.rotation.z = THREE.MathUtils.degToRad(excavatorState.stick);
    excavatorRig.bucket.rotation.z = THREE.MathUtils.degToRad(excavatorState.bucket);
    excavatorRig.aim(excavatorState);

    turbineState.angle += (ambient * 0.28 + turbineState.boost) * delta;
    turbineRig.rotor.rotation.z = turbineState.angle;

    if (timelines.get('solar')?.isActive()) updatePanels();

    // Kaynak: birkaç saniye yanar, kısa bir ara verir.
    if (ambientMotion && time > weld.until) weld = { on: !weld.on, until: time + (weld.on ? 1.4 + Math.random() * 1.8 : 2.2 + Math.random() * 2.4) };
    const weldTarget = ambientMotion && weld.on ? 1 : 0;
    glowUniforms.uWeld.value += (weldTarget - glowUniforms.uWeld.value) * Math.min(1, delta * 20);
    sparks.update(delta, ambientMotion && weld.on);

    const highlightMoving = updateHighlight(delta);
    walkers.update(delta, ambientMotion, highlight.scene);
    vehicles.update(time, delta, ambientMotion, highlight.scene);
    return highlightMoving;
  };

  // Ortak uniform modül düzeyinde: her açılışta yeniden yazılır. Zayıf cihaz yüzey ayrıntısı olmadan başlar.
  setDetailLevel(initialDetailLevel(quality));

  return {
    scene,
    update,
    setDetailLevel,
    setPointScale: (scale) => {
      glowUniforms.uScale.value = scale;
      dustUniforms.uScale.value = scale;
    },
    products: spots,
    setHighlight: (hovered, selected) => {
      highlight.hovered = hovered;
      highlight.selected = selected;
    },
    dispose: () => {
      timelines.forEach((timeline) => timeline.kill());
      disposables.forEach((item) => item.dispose());
      panels.dispose();
      scene.clear();
    },
  };
}
