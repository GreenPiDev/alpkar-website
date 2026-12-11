import * as THREE from 'three';
import { gsap } from '../../../../animations/gsap';
import { Builder, catenary, vec } from './siteBuilder';
import { ACTIONS, CURRENT, LAYOUT, LIGHTS, PALETTE as P, type SiteAction, SKY } from './siteConfig';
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
  /** Kareyi ilerletir; sıradaki işi zamanı gelince başlatır. */
  update: (time: number, delta: number) => void;
  setPointScale: (scale: number) => void;
  dispose: () => void;
};

const GROUND_EXTENT = 90;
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

  // --- Hareketli ya da canlanan öğeler -----------------------------------------------------------------------
  const crane = new Kit(baker);
  const craneRig = buildCrane(crane);

  const transformer = new Kit(baker);
  const bushings = buildTransformer(transformer.builder);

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

  // Trafonun kendi malzemesi var: devreye girerken gövdesi hafifçe aydınlanır.
  const transformerMaterial = track(applySurfaceDetail(new THREE.MeshBasicMaterial({ vertexColors: true })));
  for (const [id, kit] of Object.entries(kits)) addKit(kit, id === 'transformer' ? transformerMaterial : staticMaterial);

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

  const update = (time: number, delta: number) => {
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

    turbineState.angle += (ambient * 0.28 + turbineState.boost) * delta;
    turbineRig.rotor.rotation.z = turbineState.angle;

    if (timelines.get('solar')?.isActive()) updatePanels();

    // Kaynak: birkaç saniye yanar, kısa bir ara verir.
    if (ambientMotion && time > weld.until) weld = { on: !weld.on, until: time + (weld.on ? 1.4 + Math.random() * 1.8 : 2.2 + Math.random() * 2.4) };
    const weldTarget = ambientMotion && weld.on ? 1 : 0;
    glowUniforms.uWeld.value += (weldTarget - glowUniforms.uWeld.value) * Math.min(1, delta * 20);
    sparks.update(delta, ambientMotion && weld.on);

    transformerMaterial.color.setScalar(1 + surgeState.flash * ENERGIZE_GLOW);
  };

  return {
    scene,
    update,
    setPointScale: (scale) => {
      glowUniforms.uScale.value = scale;
      dustUniforms.uScale.value = scale;
    },
    dispose: () => {
      timelines.forEach((timeline) => timeline.kill());
      disposables.forEach((item) => item.dispose());
      panels.dispose();
      scene.clear();
    },
  };
}
