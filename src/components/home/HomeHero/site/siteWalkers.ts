import * as THREE from 'three';
import { Builder, type V3, vec } from './siteBuilder';
import { PALETTE as P } from './siteConfig';
import { Baker } from './siteLighting';
import { applySurfaceDetail } from './siteSurface';

/**
 * Şantiyede yürüyen işçiler (kullanıcı isteği, 14 Aralık 2026: "insanlar etrafta gezebilir mi?"). Her biri kendi
 * güzergâhında yürür, ucunda bir süre durup geri döner. Model ışıksız pişer (yalnızca ortam); ışık her karede işçinin
 * bulunduğu yere göre hesaplanıp malzemenin rengine yazılır, böylece projektör havuzundan geçerken aydınlanır, gölgede
 * kararır. Bacaklar ayrı pivotlarda sallanır; ayağının altında yumuşak bir temas gölgesi. Hareket azaltmada durur.
 */

type Route = {
  points: readonly (readonly [number, number])[];
  /** Hız (m/sn), uçlarda bekleme aralığı (sn), yelek rengi. */
  speed: number;
  pause: readonly [number, number];
  vest: string;
};

/** Güzergâhlar yollar ve sahalar arasındaki boşluklardan geçer, modellerin içinden geçmez. */
const ROUTES: readonly Route[] = [
  // Kapıdan trafo merkezinin önüne.
  { points: [[0.4, 29], [-0.4, 20], [0.8, -10], [3.4, -14.8]], speed: 1.35, pause: [2, 4], vest: P.hiVis },
  // Kamptan güvenlik istasyonunun önüne.
  { points: [[-44, -5.8], [-43, 9.2], [-33, 9.4]], speed: 1.2, pause: [3, 6], vest: P.hiVisYellow },
  // Makara sahasında iki sıra arası.
  { points: [[18.4, 9.3], [36, 9.3]], speed: 1.25, pause: [2, 5], vest: P.hiVis },
  // Köşklerin önü.
  { points: [[20, -24.4], [44.5, -24.4]], speed: 1.3, pause: [2.5, 5], vest: P.hiVisYellow },
  // Şalt sahasında iki fider arası.
  { points: [[-38, -46], [-13, -46]], speed: 1.15, pause: [3, 6], vest: P.hiVis },
  // Güneş tarlasında iki sıra arası.
  { points: [[46, 9.5], [60.5, 9.5]], speed: 1.1, pause: [3, 7], vest: P.hiVisYellow },
];

const HIP = 0.85;
/** Bir adımın uzunluğu (m) ve bacağın en çok salınımı (radyan). */
const STRIDE = 0.75;
const SWING = 0.5;

function random(seed: number) {
  let state = seed >>> 0;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

/** Gövde: yelek, kollar, baş ve baret (yerel +x yüzün baktığı yön, taban y=0, kalça `HIP`). */
function buildBody(b: Builder, vest: string) {
  b.box([0.22, 0.14, 0.42], [0, HIP + 0.02, 0], P.trousers);
  b.box([0.3, 0.62, 0.46], [0, 1.16, 0], vest);
  b.box([0.31, 0.06, 0.47], [0, 1.06, 0], '#dfe3e6', { emissive: 1.4 });
  b.box([0.31, 0.05, 0.47], [0, 1.28, 0], '#dfe3e6', { emissive: 1.4 });
  for (const side of [-1, 1]) b.beam([0, 1.42, side * 0.29], [0.04, 0.86, side * 0.32], 0.1, vest);
  b.sphere(0.12, [0.02, 1.6, 0], P.skin, { segments: 6 });
  b.hemisphere(0.15, [0.02, 1.64, 0], P.helmet, { segments: 8 });
  b.cylinder(0.17, 0.02, [0.04, 1.65, 0], P.helmet, { segments: 8 });
}

function buildLeg(b: Builder) {
  b.box([0.17, HIP - 0.06, 0.18], [0, -(HIP - 0.06) / 2, 0], P.trousers);
  b.box([0.24, 0.1, 0.16], [0.04, -HIP + 0.05, 0], P.dark);
}

type WalkerState = {
  root: THREE.Group;
  legs: [THREE.Object3D, THREE.Object3D];
  material: THREE.MeshBasicMaterial;
  points: THREE.Vector3[];
  lengths: number[];
  total: number;
  distance: number;
  direction: 1 | -1;
  waiting: number;
  heading: number;
  phase: number;
  route: Route;
  rand: () => number;
};

export type Walkers = {
  group: THREE.Group;
  /** Kareyi ilerletir. motion: yürüsünler mi (hareket azaltmada hayır), sceneLevel: sahnenin karartma çarpanı. */
  update: (delta: number, motion: boolean, sceneLevel: number) => void;
  dispose: () => void;
};

export function createWalkers(baker: Baker): Walkers {
  const group = new THREE.Group();
  const disposables: { dispose: () => void }[] = [];
  const ambientBaker = new Baker([]);
  const up = new THREE.Vector3(0, 1, 0);
  const ambient = baker.ambient(up, 1, new THREE.Color());
  const lit = new THREE.Color();
  const probe = new THREE.Vector3();

  const shadowGeometry = new THREE.CircleGeometry(0.42, 16).rotateX(-Math.PI / 2);
  const shadowMaterial = new THREE.MeshBasicMaterial({ color: '#000000', transparent: true, opacity: 0.35, depthWrite: false });
  disposables.push(shadowGeometry, shadowMaterial);

  const walkers: WalkerState[] = ROUTES.map((route, index) => {
    const rand = random(31 + index * 17);
    const material = applySurfaceDetail(new THREE.MeshBasicMaterial({ vertexColors: true }));
    disposables.push(material);
    const root = new THREE.Group();
    const mesh = (builder: Builder) => {
      const geometry = builder.build() ?? new THREE.BufferGeometry();
      disposables.push(geometry);
      return new THREE.Mesh(geometry, material);
    };
    const body = new Builder(ambientBaker);
    buildBody(body, route.vest);
    root.add(mesh(body));
    const legs = [-0.11, 0.11].map((z) => {
      const pivot = new THREE.Object3D();
      pivot.position.set(0, HIP, z);
      const leg = new Builder(ambientBaker);
      buildLeg(leg);
      pivot.add(mesh(leg));
      root.add(pivot);
      return pivot;
    }) as [THREE.Object3D, THREE.Object3D];
    const shadow = new THREE.Mesh(shadowGeometry, shadowMaterial);
    shadow.position.y = 0.03;
    shadow.renderOrder = 1;
    root.add(shadow);
    group.add(root);

    const points = route.points.map(([x, z]) => vec([x, 0, z] as V3));
    const lengths = points.slice(1).map((point, i) => point.distanceTo(points[i]));
    const total = lengths.reduce((sum, value) => sum + value, 0);
    return {
      root,
      legs,
      material,
      points,
      lengths,
      total,
      distance: rand() * total,
      direction: rand() > 0.5 ? 1 : -1,
      waiting: 0,
      heading: 0,
      phase: rand() * Math.PI * 2,
      route,
      rand,
    };
  });

  const position = new THREE.Vector3();
  const tangent = new THREE.Vector3();

  /** Güzergâhın verilen uzaklığındaki nokta ve o parçanın yönü. */
  const sample = (walker: WalkerState) => {
    let remaining = walker.distance;
    for (let index = 0; index < walker.lengths.length; index++) {
      const length = walker.lengths[index];
      if (remaining <= length || index === walker.lengths.length - 1) {
        const from = walker.points[index];
        const to = walker.points[index + 1];
        position.copy(from).lerp(to, Math.min(1, remaining / length));
        tangent.subVectors(to, from).normalize();
        return;
      }
      remaining -= length;
    }
  };

  const update = (delta: number, motion: boolean, sceneLevel: number) => {
    for (const walker of walkers) {
      const { route } = walker;
      let moving = false;
      if (motion) {
        if (walker.waiting > 0) {
          walker.waiting -= delta;
        } else {
          walker.distance += walker.direction * route.speed * delta;
          moving = true;
          if (walker.distance >= walker.total || walker.distance <= 0) {
            walker.distance = THREE.MathUtils.clamp(walker.distance, 0, walker.total);
            walker.direction = walker.direction === 1 ? -1 : 1;
            walker.waiting = route.pause[0] + walker.rand() * (route.pause[1] - route.pause[0]);
          }
        }
      }
      sample(walker);
      // Yürüdüğü yöne döner (uçta yavaşça arkasını döner).
      const goal = Math.atan2(-tangent.z * walker.direction, tangent.x * walker.direction);
      const turn = Math.atan2(Math.sin(goal - walker.heading), Math.cos(goal - walker.heading));
      walker.heading += turn * Math.min(1, delta * 5);
      // Adım: yürürken bacaklar salınır, dururken yerine döner; gövde adımla hafifçe iner kalkar.
      if (moving) walker.phase += (route.speed * delta * Math.PI) / STRIDE;
      const stride = moving ? Math.sin(walker.phase) * SWING : 0;
      walker.legs[0].rotation.z += (stride - walker.legs[0].rotation.z) * Math.min(1, delta * 12);
      walker.legs[1].rotation.z += (-stride - walker.legs[1].rotation.z) * Math.min(1, delta * 12);
      const bob = moving ? Math.abs(Math.cos(walker.phase)) * 0.035 : 0;
      walker.root.position.set(position.x, bob, position.z);
      walker.root.rotation.y = walker.heading;

      // Işık: bulunduğu yerde, göğüs yüksekliğinde (ortam + ay + projektörler) / ortam.
      probe.set(position.x, 1.2, position.z);
      baker.ambient(up, 1, lit);
      baker.lights.forEach((light, index) => {
        // Gövdenin çoğu dik yüzey: yukarı bakan yüzey kadar ışık almaz.
        const amount = baker.lightAmount(index, probe, up) * 0.65;
        lit.r += light.color.r * amount;
        lit.g += light.color.g * amount;
        lit.b += light.color.b * amount;
      });
      walker.material.color.setRGB((lit.r / ambient.r) * sceneLevel, (lit.g / ambient.g) * sceneLevel, (lit.b / ambient.b) * sceneLevel);
    }
  };

  return {
    group,
    update,
    dispose: () => disposables.forEach((item) => item.dispose()),
  };
}
