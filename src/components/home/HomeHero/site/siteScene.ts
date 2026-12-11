import * as THREE from 'three';
import { gsap } from '../../../../animations/gsap';
import { Builder, catenary, vec } from './siteBuilder';
import { CURRENT, type HotspotId, LAYOUT, LIGHTS, PALETTE as P, SKY } from './siteConfig';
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
  buildSwitchgear,
  buildTransformer,
  buildTurbine,
  buildWorker,
  CRANE_PLINTH,
  CRANE_REST,
  CRANE_REST_YAW,
  EXCAVATOR_REST,
  Kit,
  PICK_MATERIAL,
  pylonAttachments,
  solarModules,
} from './siteModels';
import { buildNature } from './siteNature';
import { applySurfaceDetail } from './siteSurface';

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

export type Site = {
  scene: THREE.Scene;
  pickTargets: THREE.Object3D[];
  hotspotOf: (object: THREE.Object3D) => HotspotId | null;
  anchor: (id: HotspotId) => THREE.Vector3;
  setHovered: (id: HotspotId | null) => void;
  trigger: (id: HotspotId) => void;
  /** Kareyi ilerletir. busy: kullanıcının başlattığı bir hareket sürüyor (tam kare hızı gerekir). */
  update: (time: number, delta: number) => { busy: boolean; exposure: number };
  setPointScale: (scale: number) => void;
  dispose: () => void;
};

const GROUND_EXTENT = 90;
const HIGHLIGHT = 1.45;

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
  buildPylon(b, LAYOUT.farPylon, -4);
  buildGantry(b);
  const terminals = buildEquipment(b);
  buildSwitchgear(b);
  buildCamp(b);
  const pickup = buildPickup(b);
  const truckBeacon = buildBladeTruck(b);
  buildStacks(b);
  const fenceWires = buildFence(b);
  buildNature(b);
  // Henüz boş ikinci trafo temeli.
  b.box([6.4, 0.35, 5.4], [LAYOUT.transformer[0] + 9.5, 0.175, LAYOUT.transformer[2] - 3], P.concrete);
  b.shadowBox([6.4, 0.35, 5.4], [LAYOUT.transformer[0] + 9.5, 0.175, LAYOUT.transformer[2] - 3], 0, 0.4);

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

  // Kablo kanalı: döşenmiş kablo, kenarında toprak yığınları, kanalın ucunda bariyerler.
  const trench = LAYOUT.trench.map((point) => vec(point));
  const laid = polylineUntil(trench, LAYOUT.cableLaid).map((point) => point.setY(0.1));
  for (let index = 0; index < laid.length - 1; index++) b.rod(laid[index], laid[index + 1], 0.07, P.cable, { segments: 5 });
  const laidEnd = laid[laid.length - 1];
  buildDrum(b, laidEnd.clone().add(new THREE.Vector3(1.4, 0, 2.4)), 25, true);
  b.rod(laidEnd.clone().add(new THREE.Vector3(1.4, 0.55, 2.4)), laidEnd, 0.06, P.cable);
  buildDrum(b, [-4.2, 0, 18], 90);
  buildDrum(b, [-1.4, 0, 18.4], 80);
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
  [
    [-9.6, 10.3, 20],
    [-8.4, 10.7, 20],
    [-7.2, 11.1, 20],
  ].forEach(([x, z, yaw], index) => buildBarrier(b, [x, 0, z], yaw, index % 2 === 1));
  for (const [x, z] of [
    [-4.6, 6.2],
    [-6.8, 8.3],
    [3.6, 12.6],
    [8.8, 7.6],
    [10.6, 3.2],
    [-6.2, 23.6],
    [1.2, 23.6],
    [-3, 9.4],
  ] as const) {
    buildCone(b, [x, 0, z]);
  }
  buildPile(b, [-24, 0, -22], 3.2, 2.3, P.gravel);
  buildPile(b, [-18.5, 0, -25], 2.4, 1.6, '#a08a63');

  // İşçiler.
  const weldOrigin = new THREE.Vector3(-14.45, 0.75, -4.95);
  buildWorker(b, [-15.2, 0, -5.45], -37, 'weld');
  buildWorker(b, [1.6, 0, 11.6], 160, 'work');
  buildWorker(b, [3.6, 0, 9.7], 205, 'stand');
  buildWorker(b, [5.2, 0, -14.6], 150, 'point');
  buildWorker(b, [19.6, 0, 18.9], 90, 'work');
  buildWorker(b, [-24.4, 0, 7.6], -30, 'stand');
  buildWorker(b, [-23.5, 0, 6.5], 150, 'stand');
  buildWorker(b, [-0.6, 0, 25.6], 200, 'stand');
  buildWorker(b, [-9, 0, 15.7], 125, 'point');
  await pause();

  // --- Etkileşimli öğeler ------------------------------------------------------------------------------------
  const crane = new Kit(baker);
  const craneRig = buildCrane(crane);

  const transformer = new Kit(baker);
  const bushings = buildTransformer(transformer.builder);
  {
    const [tx, , tz] = LAYOUT.transformer;
    transformer.proxy(transformer.root, [6.4, 6, 5.4], [tx, 3, tz], PICK_MATERIAL);
  }

  const pylon = new Kit(baker);
  buildPylon(pylon.builder, LAYOUT.pylon);
  pylon.proxy(pylon.root, [6.5, 25, 6.5], [LAYOUT.pylon[0], 12.5, LAYOUT.pylon[2]], PICK_MATERIAL);
  pylon.proxy(pylon.root, [2, 3, 11], [LAYOUT.pylon[0], 21.5, LAYOUT.pylon[2]], PICK_MATERIAL);

  const solar = new Kit(baker);
  buildSolarFrames(solar.builder);
  {
    const { x0, columns, moduleWidth, rows } = LAYOUT.solar;
    const length = columns * moduleWidth;
    const first = rows[0];
    const last = rows[rows.length - 1];
    solar.proxy(solar.root, [length + 2, 2.6, last - first + 4], [x0 + length / 2, 1.3, (first + last) / 2], PICK_MATERIAL);
    for (const row of rows) solar.builder.shadowBox([length, 0.6, 3.4], [x0 + length / 2, 1.6, row], 0.85, 0);
  }

  const turbine = new Kit(baker);
  const turbineRig = buildTurbine(turbine);

  const excavator = new Kit(baker);
  const excavatorRig = buildExcavator(excavator);
  await pause();

  // --- Pişirme ------------------------------------------------------------------------------------------------
  const kits = { crane, transformer, pylon, solar, turbine, excavator } as const;
  const casters: Caster[] = [
    ...scenery.builder.casters,
    ...Object.values(kits).flatMap((kit) => kit.builder.casters),
  ];
  const frame = { size: quality === 'high' ? 1024 : 640, extent: GROUND_EXTENT };
  const lightMap = track(bakeGroundLight(baker, casters, frame));
  await pause();
  const albedo = track(paintGround({ size: quality === 'high' ? 2048 : 1024, extent: GROUND_EXTENT }));
  const ground = createGround(albedo, lightMap, frame, anisotropy, baker);
  track(ground.geometry);
  track(ground.material);
  scene.add(ground);
  await pause();

  // --- Ağlar ----------------------------------------------------------------------------------------------------
  const staticMaterial = track(applySurfaceDetail(new THREE.MeshBasicMaterial({ vertexColors: true })));
  const addKit = (kit: Kit, material: THREE.Material) => {
    const geometry = kit.builder.build();
    if (geometry) kit.root.add(new THREE.Mesh(track(geometry), material));
    for (const { pivot, builder } of kit.parts) {
      const partGeometry = builder.build();
      if (partGeometry) pivot.add(new THREE.Mesh(track(partGeometry), material));
    }
    scene.add(kit.root);
  };
  addKit(scenery, staticMaterial);

  const hotspotMaterials = new Map<HotspotId, THREE.MeshBasicMaterial>();
  const hotspotIds = Object.keys(kits) as HotspotId[];
  for (const id of hotspotIds) {
    const material = track(applySurfaceDetail(new THREE.MeshBasicMaterial({ vertexColors: true })));
    hotspotMaterials.set(id, material);
    addKit(kits[id], material);
    for (const proxy of kits[id].proxies) proxy.userData.hotspot = id;
  }

  // Güneş panelleri: tek InstancedMesh. Panel geometrisi yalnızca ortam ışığıyla pişer, her panelin yerel ışığı
  // örnek rengine yazılır (yukarı bakan yüzeyin ışınımı / ortam ışınımı).
  const panelBuilder = new Builder(new Baker([]), new THREE.Matrix4().makeTranslation(0, 1.6, 0));
  buildSolarPanel(panelBuilder);
  const panelGeometry = track(panelBuilder.build() ?? new THREE.BufferGeometry());
  const modules = solarModules();
  const panels = new THREE.InstancedMesh(panelGeometry, hotspotMaterials.get('solar'), modules.length);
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
  const panelDummy = new THREE.Object3D();
  const updatePanels = () => {
    const { x0, columns, moduleWidth } = LAYOUT.solar;
    modules.forEach((module, index) => {
      const delay = (module.position.x - x0) / (columns * moduleWidth);
      const local = THREE.MathUtils.clamp(panelState.progress * 1.5 - delay * 0.5 - module.row * 0.04, 0, 1);
      const angle = PANEL_REST + 40 * Math.sin(local * Math.PI * 2) * (1 - local * 0.15);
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
    // Uzak direk hafif dönük: bağlantı noktaları da döner.
    const origin = vec(LAYOUT.farPylon);
    return point.sub(origin).applyAxisAngle(new THREE.Vector3(0, 1, 0), THREE.MathUtils.degToRad(-4)).add(origin);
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
      catenary(farPoints[phase], farPoints[phase].clone().add(new THREE.Vector3(-90, -1, -5)), 3.2, 20),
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

  scene.updateMatrixWorld(true);

  // --- Canlı kısım ---------------------------------------------------------------------------------------------
  const pickTargets = hotspotIds.flatMap((id) => kits[id].proxies);
  const anchors: Record<HotspotId, THREE.Vector3> = {
    crane: new THREE.Vector3(LAYOUT.crane[0], 31, LAYOUT.crane[2]),
    transformer: new THREE.Vector3(LAYOUT.transformer[0], 6.4, LAYOUT.transformer[2]),
    solar: new THREE.Vector3(LAYOUT.solar.x0 + 7.7, 3.2, 6),
    turbine: new THREE.Vector3(LAYOUT.turbine[0], 61, LAYOUT.turbine[2]),
    excavator: new THREE.Vector3(LAYOUT.excavator[0] + 1, 4.4, LAYOUT.excavator[2]),
    pylon: new THREE.Vector3(LAYOUT.pylon[0], 25, LAYOUT.pylon[2]),
  };

  const craneState = { slew: 0, trolley: CRANE_REST.trolley, rope: CRANE_REST.rope };
  const excavatorState = { ...EXCAVATOR_REST, yaw: 0 };
  const turbineState = { boost: 0, angle: 0 };
  const surgeState = { energy: CURRENT.energy, speed: CURRENT.speed, exposure: 1, flash: 0 };
  const waveState = { position: -1000, amplitude: 0 };
  const highlight = new Map<HotspotId, number>(hotspotIds.map((id) => [id, 1]));
  let hovered: HotspotId | null = null;
  const timelines = new Map<HotspotId, gsap.core.Timeline>();
  let weld = { on: false, until: 2 };

  const play = (id: HotspotId, build: (timeline: gsap.core.Timeline) => void) => {
    if (timelines.get(id)?.isActive()) return;
    const timeline = gsap.timeline({ defaults: { ease: 'power2.inOut' } });
    build(timeline);
    timelines.set(id, timeline);
  };

  const trigger = (id: HotspotId) => {
    switch (id) {
      case 'crane':
        // Yükü boş trafo temelinin üstüne taşır, temele indirir, kaldırıp yerine döner. Yük teçhizatın üstünden geçer.
        play(id, (timeline) =>
          timeline
            .to(craneState, { slew: CRANE_PLINTH.slew, trolley: CRANE_PLINTH.trolley, duration: 4 })
            .to(craneState, { rope: CRANE_PLINTH.rope, duration: 2.4, ease: 'power2.out' })
            .to(craneState, { rope: CRANE_REST.rope, duration: 2.2 }, '+=0.7')
            .to(craneState, { slew: 0, trolley: CRANE_REST.trolley, duration: 4 }, '-=0.6'),
        );
        break;
      case 'excavator':
        play(id, (timeline) =>
          timeline
            .to(excavatorState, { stick: -32, bucket: 100, boom: -3, duration: 1.3 })
            .to(excavatorState, { boom: 24, duration: 0.8 })
            .to(excavatorState, { yaw: 72, duration: 1.2 }, '-=0.3')
            .to(excavatorState, { bucket: -30, stick: 32, duration: 0.7 })
            .to(excavatorState, { ...EXCAVATOR_REST, yaw: 0, duration: 1.6 }, '+=0.2'),
        );
        break;
      case 'solar':
        play(id, (timeline) => timeline.fromTo(panelState, { progress: 0 }, { progress: 1, duration: 5.5, ease: 'none' }));
        break;
      case 'turbine':
        play(id, (timeline) =>
          timeline.to(turbineState, { boost: 2.2, duration: 1.4, ease: 'power2.out' }).to(turbineState, { boost: 0, duration: 6, ease: 'power2.inOut' }),
        );
        break;
      case 'transformer':
        // Enerji verme: hatta güçlü darbeler, ışıklarda kısa bir titreme.
        play(id, (timeline) =>
          timeline
            .to(surgeState, { energy: CURRENT.surge, speed: CURRENT.speed * 2.2, flash: 1, duration: 0.25, ease: 'power3.out' })
            .to(surgeState, { exposure: 0.6, duration: 0.06, ease: 'none' }, 0.05)
            .to(surgeState, { exposure: 1.12, duration: 0.08, ease: 'none' }, 0.11)
            .to(surgeState, { exposure: 0.78, duration: 0.05, ease: 'none' }, 0.19)
            .to(surgeState, { exposure: 1, duration: 0.4, ease: 'power2.out' }, 0.24)
            .to(surgeState, { flash: 0, duration: 1.2, ease: 'power2.out' }, 0.4)
            .to(surgeState, { energy: CURRENT.energy, speed: CURRENT.speed, duration: 3, ease: 'power2.inOut' }, 0.8),
        );
        break;
      case 'pylon':
        // Hattı enerjilendirme: şalt sahasından şebekeye doğru giden tek, parlak dalga.
        play(id, (timeline) =>
          timeline
            .set(waveState, { position: transformerStart, amplitude: 0 })
            .to(waveState, { amplitude: 2.4, duration: 0.3, ease: 'power2.out' }, 0)
            .to(waveState, { position: lineEnd, duration: 3.6, ease: 'power1.in' }, 0)
            .to(waveState, { amplitude: 0, duration: 0.6 }, 3.1),
        );
        break;
    }
  };

  const target = new THREE.Vector3();
  const update = (time: number, delta: number) => {
    const ambient = ambientMotion ? 1 : 0;
    glowUniforms.uTime.value = time;
    currentUniforms.uTime.value = ambientMotion ? time : 0;
    currentUniforms.uEnergy.value = surgeState.energy;
    currentUniforms.uSpeed.value = surgeState.speed;
    currentUniforms.uWave.value = waveState.position;
    currentUniforms.uWaveAmp.value = waveState.amplitude;
    glowUniforms.uSteady.value = surgeState.exposure;
    coneUniforms.uIntensity.value = 0.085 * surgeState.exposure;
    coneUniforms.uTime.value = ambientMotion ? time : 0;
    dustUniforms.uIntensity.value = surgeState.exposure;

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

    turbineState.angle += (ambient * 0.28 + turbineState.boost) * delta;
    turbineRig.rotor.rotation.z = turbineState.angle;

    if (timelines.get('solar')?.isActive()) updatePanels();

    // Kaynak: birkaç saniye yanar, kısa bir ara verir.
    if (ambientMotion && time > weld.until) weld = { on: !weld.on, until: time + (weld.on ? 1.4 + Math.random() * 1.8 : 2.2 + Math.random() * 2.4) };
    const weldTarget = ambientMotion && weld.on ? 1 : 0;
    glowUniforms.uWeld.value += (weldTarget - glowUniforms.uWeld.value) * Math.min(1, delta * 20);
    sparks.update(delta, ambientMotion && weld.on);

    // Üzerine gelinen öğe biraz aydınlanır, trafo enerji verilince parlar.
    let settling = false;
    for (const id of hotspotIds) {
      const goal = (id === hovered ? HIGHLIGHT : 1) + (id === 'transformer' ? surgeState.flash * 0.9 : 0);
      const value = highlight.get(id) ?? 1;
      const next = value + (goal - value) * Math.min(1, delta * 10);
      if (Math.abs(goal - next) > 0.004) settling = true;
      highlight.set(id, Math.abs(goal - next) > 0.004 ? next : goal);
      hotspotMaterials.get(id)?.color.setScalar(highlight.get(id) ?? 1);
    }

    const busy = settling || [...timelines.values()].some((timeline) => timeline.isActive());
    return { busy, exposure: surgeState.exposure };
  };

  return {
    scene,
    pickTargets,
    hotspotOf: (object) => (object.userData.hotspot as HotspotId | undefined) ?? null,
    anchor: (id) => target.copy(anchors[id]),
    setHovered: (id) => {
      hovered = id;
    },
    trigger,
    update,
    setPointScale: (scale) => {
      glowUniforms.uScale.value = scale;
      dustUniforms.uScale.value = scale;
    },
    dispose: () => {
      timelines.forEach((timeline) => timeline.kill());
      disposables.forEach((item) => item.dispose());
      for (const proxy of pickTargets) if (proxy instanceof THREE.Mesh) proxy.geometry.dispose();
      panels.dispose();
      scene.clear();
    },
  };
}
