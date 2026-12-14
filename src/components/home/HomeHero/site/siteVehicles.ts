import * as THREE from 'three';
import { Builder } from './siteBuilder';
import { EMISSIVE, PALETTE as P } from './siteConfig';
import { createGlowPoints, GLOW, type GlowSpec } from './siteEffects';
import { perimeterRoadPoints } from './siteGround';
import { Baker } from './siteLighting';
import { applySurfaceDetail } from './siteSurface';

/** Şeridin yol orta çizgisinden sağa uzaklığı (m): karşılıklı gelen araçlar yan yana geçer. */
const LANE_OFFSET = 1.4;
/** Aynı yöndeki araçlar arası takip: bu aralığın altında yavaşlar, `FOLLOW_STOP`'ta öndekinin hızına iner (m). */
const FOLLOW_GAP = 22;
const FOLLOW_STOP = 10;

/**
 * Çevre yolunda dolaşan arazi araçları (kullanıcı isteği, 14 Aralık 2026: "yaşayan bir ortam"). Çitin dışındaki toprak
 * halkada, kendi hızlarında ve yönlerinde, gittiği yönün sağ şeridinden döner; aynı yöndeki araca yetişince arkasında
 * kalır (birbirinin içinden geçmezler); toprak yolda hafifçe sarsılır. Gece olduğu için farları, stop
 * lambaları ve tavandaki projektör çubuğu yanar (haleler araçla birlikte gider), önlerinde yere far ışığı düşer.
 * Model ışıksız pişer; ışık her karede aracın bulunduğu yere göre hesaplanır (projektörlerin yanından geçerken
 * aydınlanır). Hareket azaltmada yolda park hâlinde durur.
 */

type VehicleSpec = {
  kind: 'pickup' | 'suv';
  body: string;
  /** Hız (m/sn), yön (1: yolun çizim yönü), başlangıç yeri (halkanın oranı). */
  speed: number;
  direction: 1 | -1;
  start: number;
};

const VEHICLES: readonly VehicleSpec[] = [
  { kind: 'pickup', body: '#d9d8d2', speed: 7.5, direction: 1, start: 0.08 },
  { kind: 'suv', body: '#3f4a3f', speed: 6.2, direction: -1, start: 0.45 },
  { kind: 'pickup', body: '#59616a', speed: 8.4, direction: 1, start: 0.7 },
];

/** Arazi aracı: yerel +x ileri, taban y=0. Far, stop ve projektör çubuğunun yerlerini (yerel) döndürür. */
function buildVehicle(b: Builder, kind: VehicleSpec['kind'], paint: string) {
  for (const x of [-1.45, 1.45]) {
    for (const z of [-0.88, 0.88]) {
      b.cylinder(0.44, 0.34, [x, 0.44, z], P.tire, { rotation: [90, 0, 0], segments: 12 });
      b.cylinder(0.2, 0.36, [x, 0.44, z], P.steelDark, { rotation: [90, 0, 0], segments: 8 });
    }
  }
  b.box([4.7, 0.62, 1.86], [0, 0.95, 0], paint);
  b.box([4.6, 0.12, 1.9], [0, 0.6, 0], P.dark);
  // Kabin (pikapta kısa, kasası açık; SUV'de arkaya kadar), camlar.
  const cabinLength = kind === 'suv' ? 3.2 : 2.2;
  const cabinX = kind === 'suv' ? -0.45 : 0.05;
  b.box([cabinLength, 0.78, 1.78], [cabinX, 1.65, 0], paint);
  b.box([0.05, 0.58, 1.6], [cabinX + cabinLength / 2 + 0.01, 1.66, 0], P.glass, { rotation: [0, 0, -14], grain: 0.35 });
  for (const z of [-0.9, 0.9]) b.box([cabinLength - 0.3, 0.5, 0.04], [cabinX, 1.68, z], P.glass, { grain: 0.35 });
  if (kind === 'pickup') {
    for (const z of [-0.9, 0.9]) b.box([1.9, 0.42, 0.08], [-1.35, 1.45, z], paint);
    b.box([0.08, 0.42, 1.86], [-2.31, 1.45, 0], paint);
    b.box([0.9, 0.5, 1.1], [-1.4, 1.5, 0], P.cardboard);
  } else {
    b.box([0.6, 0.5, 0.5], [-2.45, 1.15, 0], P.dark);
  }
  // Ön koruma demiri, tavan çubuğu.
  b.box([0.12, 0.5, 1.7], [2.42, 0.9, 0], P.dark);
  b.box([0.3, 0.12, 1.5], [cabinX + cabinLength / 2 - 0.3, 2.1, 0], P.dark);
  const heads = [-0.62, 0.62].map((z) => new THREE.Vector3(2.37, 1.02, z));
  const tails = [-0.78, 0.78].map((z) => new THREE.Vector3(-2.37, 1.02, z));
  const roof = [-0.45, 0, 0.45].map((z) => new THREE.Vector3(cabinX + cabinLength / 2 - 0.15, 2.12, z));
  for (const head of heads) b.box([0.04, 0.16, 0.36], head, EMISSIVE.headlight.color, { emissive: EMISSIVE.headlight.strength });
  for (const tail of tails) b.box([0.04, 0.18, 0.14], tail, EMISSIVE.tailLight.color, { emissive: EMISSIVE.tailLight.strength });
  for (const lamp of roof) b.box([0.04, 0.1, 0.36], lamp, EMISSIVE.lampFace.color, { emissive: 4 });
  return { heads, tails, roof };
}

/** Farın yere düşen ışığı: aracın önünde uzayan, toplamalı karışımla çizilen yumuşak havuz. */
function createHeadlightPool() {
  const geometry = new THREE.PlaneGeometry(12, 6).rotateX(-Math.PI / 2).translate(2.6 + 6, 0.06, 0);
  const material = new THREE.ShaderMaterial({
    uniforms: { uColor: { value: new THREE.Color('#ffe9c8') }, uIntensity: { value: 0.32 } },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor;
      uniform float uIntensity;
      varying vec2 vUv;
      void main() {
        // Araca yakın kenarda parlak, ileri doğru söner; yanlara doğru daralır.
        float along = vUv.x;
        float spread = 0.18 + along * 0.32;
        float across = 1.0 - smoothstep(0.0, spread, abs(vUv.y - 0.5));
        float fade = smoothstep(0.0, 0.08, along) * pow(1.0 - along, 1.6);
        gl_FragColor = vec4(uColor * across * fade * uIntensity, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.renderOrder = 2;
  return mesh;
}

export type Vehicles = {
  group: THREE.Group;
  update: (time: number, delta: number, motion: boolean, sceneLevel: number) => void;
  dispose: () => void;
};

export function createVehicles(baker: Baker, glowMaterial: THREE.ShaderMaterial): Vehicles {
  const group = new THREE.Group();
  const disposables: { dispose: () => void }[] = [];
  const ambientBaker = new Baker([]);
  const up = new THREE.Vector3(0, 1, 0);
  const ambient = baker.ambient(up, 1, new THREE.Color());
  const lit = new THREE.Color();
  const probe = new THREE.Vector3();

  // Yol: kapalı halka, uzunluklarıyla.
  const points = perimeterRoadPoints().map(([x, z]) => new THREE.Vector3(x, 0, z));
  const lengths = points.map((point, index) => point.distanceTo(points[(index + 1) % points.length]));
  const total = lengths.reduce((sum, value) => sum + value, 0);
  const position = new THREE.Vector3();
  const tangent = new THREE.Vector3();
  const sample = (distance: number) => {
    let remaining = ((distance % total) + total) % total;
    for (let index = 0; index < points.length; index++) {
      if (remaining <= lengths[index] || index === points.length - 1) {
        const from = points[index];
        const to = points[(index + 1) % points.length];
        position.copy(from).lerp(to, Math.min(1, remaining / lengths[index]));
        tangent.subVectors(to, from).normalize();
        return;
      }
      remaining -= lengths[index];
    }
  };

  const vehicles = VEHICLES.map((spec) => {
    const builder = new Builder(ambientBaker);
    const lamps = buildVehicle(builder, spec.kind, spec.body);
    const geometry = builder.build() ?? new THREE.BufferGeometry();
    const material = applySurfaceDetail(new THREE.MeshBasicMaterial({ vertexColors: true }));
    disposables.push(geometry, material);
    const root = new THREE.Group();
    const body = new THREE.Group();
    body.add(new THREE.Mesh(geometry, material));
    const glows: GlowSpec[] = [
      ...lamps.heads.map((position) => ({ position: position.clone().add(new THREE.Vector3(0.1, 0, 0)), color: '#fff4e0', size: 1.5, strength: 2.6, kind: GLOW.constant })),
      ...lamps.tails.map((position) => ({ position, color: '#ff2a12', size: 0.8, strength: 2, kind: GLOW.constant })),
      ...lamps.roof.map((position) => ({ position, color: '#fff0d4', size: 0.9, strength: 1.6, kind: GLOW.constant })),
    ];
    const halos = createGlowPoints(glows, glowMaterial);
    disposables.push(halos.geometry);
    body.add(halos);
    root.add(body);
    const pool = createHeadlightPool();
    disposables.push(pool.geometry, pool.material as THREE.Material);
    root.add(pool);
    group.add(root);
    return { spec, root, body, material, distance: spec.start * total, speed: spec.speed, heading: 0, ready: false };
  });

  /** Aynı yönde giden en yakın öndeki araç ve aradaki mesafe (yol boyunca). */
  const leaderOf = (vehicle: (typeof vehicles)[number]) => {
    let best: (typeof vehicles)[number] | null = null;
    let bestGap = Infinity;
    for (const other of vehicles) {
      if (other === vehicle || other.spec.direction !== vehicle.spec.direction) continue;
      const gap = ((((other.distance - vehicle.distance) * vehicle.spec.direction) % total) + total) % total;
      if (gap < bestGap) {
        bestGap = gap;
        best = other;
      }
    }
    return { leader: best, gap: bestGap };
  };

  const update = (time: number, delta: number, motion: boolean, sceneLevel: number) => {
    for (const vehicle of vehicles) {
      const { spec } = vehicle;
      if (motion) {
        // Öndekine yaklaşınca hızını onunkine doğru düşürür, aralık açılınca kendi hızına döner.
        const { leader, gap } = leaderOf(vehicle);
        let goal = spec.speed;
        if (leader && gap < FOLLOW_GAP) {
          const t = THREE.MathUtils.clamp((gap - FOLLOW_STOP) / (FOLLOW_GAP - FOLLOW_STOP), 0, 1);
          goal = Math.min(spec.speed, THREE.MathUtils.lerp(Math.min(leader.speed, spec.speed) * (gap < FOLLOW_STOP ? 0.6 : 1), spec.speed, t));
        }
        vehicle.speed += (goal - vehicle.speed) * Math.min(1, delta * 1.5);
        vehicle.distance += spec.direction * vehicle.speed * delta;
      }
      sample(vehicle.distance);
      // Sağ şerit: gidiş yönünün sağı (yukarıdan bakınca ileri (fx, fz) için sağ (-fz, fx)).
      const forwardX = tangent.x * spec.direction;
      const forwardZ = tangent.z * spec.direction;
      position.x += -forwardZ * LANE_OFFSET;
      position.z += forwardX * LANE_OFFSET;
      const goal = Math.atan2(-tangent.z * spec.direction, tangent.x * spec.direction);
      const turn = Math.atan2(Math.sin(goal - vehicle.heading), Math.cos(goal - vehicle.heading));
      // Virajda yumuşak döner; ilk karede doğrudan yönüne oturur.
      vehicle.heading = vehicle.ready ? vehicle.heading + turn * Math.min(1, delta * 4) : goal;
      vehicle.ready = true;
      vehicle.root.position.set(position.x, 0, position.z);
      vehicle.root.rotation.y = vehicle.heading;
      // Toprak yolda sarsıntı: hafif zıplama ve yana yatma (yalnızca hareket varken).
      const shake = motion ? 1 : 0;
      const phase = vehicle.distance * 0.9 + time * 0.7;
      vehicle.body.position.y = shake * (Math.sin(phase * 2.3) * 0.025 + Math.sin(phase * 5.1) * 0.012);
      vehicle.body.rotation.x = shake * Math.sin(phase * 1.7) * 0.012;
      vehicle.body.rotation.z = shake * Math.sin(phase * 2.9 + 1) * 0.008;

      // Işık: bulunduğu yerde (ortam + ay + projektörler) / ortam; gövdenin çoğu dik yüzey.
      probe.set(position.x, 1.2, position.z);
      baker.ambient(up, 1, lit);
      baker.lights.forEach((light, index) => {
        const amount = baker.lightAmount(index, probe, up) * 0.65;
        lit.r += light.color.r * amount;
        lit.g += light.color.g * amount;
        lit.b += light.color.b * amount;
      });
      vehicle.material.color.setRGB((lit.r / ambient.r) * sceneLevel, (lit.g / ambient.g) * sceneLevel, (lit.b / ambient.b) * sceneLevel);
    }
  };

  return { group, update, dispose: () => disposables.forEach((item) => item.dispose()) };
}
