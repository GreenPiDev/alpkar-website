import * as THREE from 'three';
import type { Builder } from './siteBuilder';
import { EMISSIVE, PALETTE as P } from './siteConfig';
import { extrude, polygon } from './siteParts';

/**
 * Arazi aracının gövdesi (çift kabin pikap ya da SUV): kapının önündeki kamyonet ve çevre yolundaki araçlar aynı
 * modeli kullanır. Kutu yığını yerine yandan çizilmiş profillerden kurulur: kaput öne eğimli iner, ön cam yatık,
 * tavan ve arka cam gerçek açısında; tekerlekler çamurluk kavislerinin içinde, kavislerin çevresinde plastik
 * dodik, jant ve göbek ayrı. Kabin gövdeden dar (yandan bakınca omuz çizgisi), pikapta kasa açık (yukarıdan içi
 * görünür: kasa tabanı, teker yuvaları, kapak). Önde koruma demiri, panjur, tampon; arkada basamaklı tampon, çeki
 * demiri. Ölçüler 5,3 m'lik çift kabin pikaba göre. Yerel +x ileri, taban y = 0, ortası x = 0.
 */

export type VehicleKind = 'pickup' | 'suv';
/** Far, stop ve tavan lambalarının yerleri (yerel). */
export type VehicleLamps = { heads: THREE.Vector3[]; tails: THREE.Vector3[]; roof: THREE.Vector3[] };

const TRIM = '#232527';
const RIM = '#8b9096';
const CHROME = '#b9bdc0';
const BEACON = '#ffae2a';
const WHEEL = { front: 1.52, rear: -1.56, radius: 0.39, width: 0.27, track: 0.8 };
const ARCH = { y: 0.47, radius: 0.46 };
const HALF_WIDTH = 0.93;
const CABIN_HALF = 0.81;

function lowerBody(kind: VehicleKind) {
  const shape = new THREE.Shape();
  shape.moveTo(2.58, 0.48);
  shape.lineTo(2.68, 0.64);
  shape.lineTo(2.68, 0.96);
  shape.lineTo(2.5, 1.1);
  shape.lineTo(0.98, 1.2);
  if (kind === 'pickup') {
    // Kabinin arkasında kasa tabanına iner: kasa açıktır.
    shape.lineTo(-0.98, 1.2);
    shape.lineTo(-0.98, 0.88);
    shape.lineTo(-2.62, 0.88);
  } else {
    shape.lineTo(-2.6, 1.2);
  }
  shape.lineTo(-2.66, 0.62);
  shape.lineTo(-2.58, 0.48);
  // Alt kenar arkadan öne, iki tekerlek kavisiyle.
  shape.lineTo(WHEEL.rear - ARCH.radius, 0.48);
  shape.absarc(WHEEL.rear, ARCH.y, ARCH.radius, Math.PI, 0, true);
  shape.lineTo(WHEEL.front - ARCH.radius, 0.48);
  shape.absarc(WHEEL.front, ARCH.y, ARCH.radius, Math.PI, 0, true);
  shape.closePath();
  return shape;
}

/** Ön camın alt ve üst kenarı (profilde). */
const WINDSHIELD = [new THREE.Vector2(0.98, 1.19), new THREE.Vector2(0.14, 1.79)] as const;

const CABIN: Record<VehicleKind, readonly (readonly [number, number])[]> = {
  pickup: [
    [0.98, 1.18],
    [0.14, 1.8],
    [-0.86, 1.83],
    [-0.98, 1.18],
  ],
  suv: [
    [0.98, 1.18],
    [0.14, 1.8],
    [-2.3, 1.84],
    [-2.58, 1.2],
  ],
};

const SIDE_WINDOWS: Record<VehicleKind, readonly (readonly (readonly [number, number])[])[]> = {
  pickup: [
    [
      [0.86, 1.27],
      [0.18, 1.73],
      [-0.36, 1.75],
      [-0.36, 1.27],
    ],
    [
      [-0.44, 1.27],
      [-0.44, 1.75],
      [-0.78, 1.76],
      [-0.88, 1.27],
    ],
  ],
  suv: [
    [
      [0.86, 1.27],
      [0.18, 1.73],
      [-0.36, 1.75],
      [-0.36, 1.27],
    ],
    [
      [-0.44, 1.27],
      [-0.44, 1.75],
      [-1.42, 1.77],
      [-1.42, 1.27],
    ],
    [
      [-1.5, 1.27],
      [-1.5, 1.77],
      [-2.26, 1.79],
      [-2.44, 1.27],
    ],
  ],
};

/**
 * Profildeki bir kenarın üstüne oturan cam: kenarın iki ucu (alttan üste), dışa doğru biraz kaldırılmış. outward: kenarın
 * normali (yönün sağı) dışa bakıyorsa 1 (ön cam), içe bakıyorsa -1 (arka cam).
 */
function pane(b: Builder, from: THREE.Vector2, to: THREE.Vector2, width: number, outward: 1 | -1, inset = 0) {
  const direction = to.clone().sub(from).normalize();
  const normal = new THREE.Vector2(direction.y, -direction.x).multiplyScalar(outward);
  const start = from.clone().addScaledVector(direction, inset).addScaledVector(normal, 0.008);
  const end = to.clone().addScaledVector(direction, -inset).addScaledVector(normal, 0.008);
  b.beam([start.x, start.y, 0], [end.x, end.y, 0], 0.012, P.glass, { depth: width });
}

export function buildVehicleBody(b: Builder, kind: VehicleKind, paint: string, options: { beacons?: boolean; cargo?: boolean } = {}): VehicleLamps {
  // Gövde ve kabin: yan profillerden, kenarları pahlı.
  extrude(b, lowerBody(kind), HALF_WIDTH * 2, paint, { bevel: 0.05, curveSegments: 10 });
  extrude(b, polygon(CABIN[kind]), CABIN_HALF * 2, paint, { bevel: 0.04 });
  for (const window of SIDE_WINDOWS[kind]) {
    for (const side of [-1, 1]) extrude(b, polygon(window), 0.012, P.glass, { center: side * (CABIN_HALF + 0.004) });
  }
  pane(b, WINDSHIELD[0], WINDSHIELD[1], 1.5, 1, 0.03);
  if (kind === 'pickup') pane(b, new THREE.Vector2(-0.96, 1.3), new THREE.Vector2(-0.88, 1.74), 1.3, -1);
  else pane(b, new THREE.Vector2(-2.55, 1.3), new THREE.Vector2(-2.33, 1.78), 1.3, -1);
  // Ön camın alt kenarında silecek yuvası.
  b.box([0.12, 0.03, 1.5], [0.97, 1.21, 0], TRIM);

  // Tekerlekler: lastik, içe gömük jant, göbek; arkalarında çamurluk lastiği.
  for (const x of [WHEEL.front, WHEEL.rear]) {
    for (const side of [-1, 1]) {
      const z = side * WHEEL.track;
      b.cylinder(WHEEL.radius, WHEEL.width, [x, WHEEL.radius, z], P.tire, { rotation: [90, 0, 0], segments: 18 });
      b.cylinder(0.24, WHEEL.width + 0.004, [x, WHEEL.radius, z - side * 0.012], RIM, { rotation: [90, 0, 0], segments: 14, finish: 'metal' });
      b.cylinder(0.08, WHEEL.width + 0.014, [x, WHEEL.radius, z], TRIM, { rotation: [90, 0, 0], segments: 8 });
      b.box([0.015, 0.3, 0.28], [x - 0.5, 0.33, z], TRIM, { finish: 'rubber' });
      // Çamurluk dodiği: kavisin çevresinde kalın plastik şerit.
      const steps = 7;
      for (let step = 0; step < steps; step++) {
        const a0 = Math.PI * (0.96 - (step / steps) * 0.92);
        const a1 = Math.PI * (0.96 - ((step + 1) / steps) * 0.92);
        const r = ARCH.radius + 0.035;
        b.beam(
          [x + Math.cos(a0) * r, ARCH.y + Math.sin(a0) * r, side * (HALF_WIDTH + 0.02)],
          [x + Math.cos(a1) * r, ARCH.y + Math.sin(a1) * r, side * (HALF_WIDTH + 0.02)],
          0.09,
          TRIM,
          { depth: 0.07, finish: 'plastic' },
        );
      }
    }
    // Aks.
    b.rod([x, WHEEL.radius, -0.68], [x, WHEEL.radius, 0.68], 0.06, P.dark);
  }
  // Şasi, marşpiyeller.
  b.box([4.1, 0.2, 1.05], [0, 0.42, 0], P.dark);
  for (const side of [-1, 1]) {
    b.box([1.9, 0.05, 0.2], [(WHEEL.front + WHEEL.rear) / 2, 0.5, side * 1.0], TRIM, { finish: 'plastic' });
    for (const x of [-0.6, 0.6]) b.box([0.06, 0.08, 0.14], [x, 0.46, side * 0.9], P.dark);
  }

  // Ön: panjur ve kromlu çıtalar, far yuvaları, çelik tampon, koruma demiri.
  b.box([0.04, 0.3, 1.0], [2.69, 0.8, 0], TRIM);
  for (let bar = 0; bar < 3; bar++) b.box([0.02, 0.03, 0.96], [2.715, 0.7 + bar * 0.09, 0], CHROME, { finish: 'metal' });
  for (const z of [-0.6, 0.6]) b.box([0.05, 0.17, 0.42], [2.685, 0.9, z], TRIM);
  b.box([0.25, 0.22, 1.9], [2.66, 0.55, 0], '#3a3d40', { finish: 'darkMetal' });
  for (const z of [-0.42, 0.42]) b.rod([2.86, 0.55, z], [2.86, 1.05, z], 0.03, P.dark, { segments: 8 });
  b.rod([2.86, 1.05, -0.42], [2.86, 1.05, 0.42], 0.03, P.dark, { segments: 8 });
  b.rod([2.86, 0.82, -0.42], [2.86, 0.82, 0.42], 0.025, P.dark, { segments: 8 });
  for (const z of [-0.42, 0.42]) b.rod([2.86, 0.6, z], [2.75, 0.6, z], 0.03, P.dark, { segments: 8 });

  // Arka: basamaklı tampon, çeki demiri.
  b.box([0.2, 0.2, 1.84], [-2.66, 0.56, 0], '#6f7478', { finish: 'metal' });
  b.box([0.28, 0.07, 0.07], [-2.86, 0.5, 0], P.dark);
  b.sphere(0.04, [-2.96, 0.57, 0], CHROME, { segments: 8, finish: 'metal' });

  // Aynalar, kapı kolları.
  for (const side of [-1, 1]) {
    b.beam([0.86, 1.3, side * 0.9], [0.82, 1.33, side * 1.0], 0.04, TRIM);
    b.box([0.1, 0.15, 0.22], [0.82, 1.36, side * 1.07], TRIM);
    for (const x of [0.06, -0.7]) b.box([0.13, 0.03, 0.02], [x, 1.1, side * (HALF_WIDTH + 0.006)], TRIM);
  }
  b.detail(() => {
    // Kapı aralıkları (yakından okunur).
    for (const side of [-1, 1]) {
      for (const x of kind === 'pickup' ? [0.92, -0.4, -0.97] : [0.92, -0.4, -1.46]) {
        b.box([0.01, 0.64, 0.004], [x, 0.88, side * (HALF_WIDTH + 0.002)], TRIM);
      }
    }
  });

  if (kind === 'pickup') {
    // Açık kasa: yan duvarlar, plastik üst kapaklar, kasa tabanı kaplaması, teker yuvaları, arka kapak.
    for (const side of [-1, 1]) {
      b.box([1.6, 0.36, 0.06], [-1.8, 1.06, side * 0.9], paint);
      b.box([1.64, 0.04, 0.12], [-1.8, 1.26, side * 0.88], TRIM, { finish: 'plastic' });
      b.box([0.75, 0.22, 0.24], [WHEEL.rear, 0.99, side * 0.75], TRIM, { finish: 'rubber' });
    }
    b.box([0.06, 0.36, 1.74], [-1.01, 1.06, 0], paint);
    b.box([1.56, 0.015, 1.74], [-1.8, 0.89, 0], TRIM, { finish: 'rubber' });
    b.box([0.06, 0.4, 1.8], [-2.63, 1.07, 0], paint);
    b.box([0.02, 0.05, 0.22], [-2.665, 1.16, 0], TRIM);
    if (options.cargo) {
      // Kabinin arkasında enlemesine takım sandığı, kasada malzeme kolisi.
      b.box([0.45, 0.3, 1.66], [-1.28, 1.04, 0], P.dark, { finish: 'darkMetal' });
      b.box([0.8, 0.5, 0.9], [-1.95, 1.15, 0.25], P.cardboard);
    }
  } else {
    for (const side of [-1, 1]) {
      b.box([2.0, 0.04, 0.05], [-1.1, 1.9, side * 0.68], TRIM);
      for (const x of [-0.25, -1.95]) b.box([0.08, 0.06, 0.06], [x, 1.86, side * 0.68], TRIM);
    }
    b.box([0.6, 0.6, 0.25], [-2.78, 1.05, 0], P.dark);
  }

  // Farlar, stop lambaları, tavanda lamba çubuğu (şantiye aracında sarı tepe lambası).
  const heads = [-0.6, 0.6].map((z) => new THREE.Vector3(2.72, 0.9, z));
  const tails = (kind === 'pickup' ? [-0.84, 0.84] : [-0.8, 0.8]).map((z) => new THREE.Vector3(-2.69, kind === 'pickup' ? 1.06 : 1.0, z));
  for (const head of heads) b.box([0.03, 0.12, 0.34], head, EMISSIVE.headlight.color, { emissive: EMISSIVE.headlight.strength });
  for (const tail of tails) b.box([0.03, kind === 'pickup' ? 0.3 : 0.2, 0.13], tail, EMISSIVE.tailLight.color, { emissive: EMISSIVE.tailLight.strength });
  const barX = -0.12;
  b.box([0.28, 0.07, 1.3], [barX, 1.87, 0], TRIM);
  for (const side of [-1, 1]) b.box([0.06, 0.06, 0.06], [barX, 1.85, side * 0.6], TRIM);
  let roof: THREE.Vector3[];
  if (options.beacons) {
    roof = [-0.42, 0.42].map((z) => new THREE.Vector3(barX, 1.97, z));
    for (const lamp of roof) b.box([0.2, 0.12, 0.24], lamp, BEACON, { emissive: 2.2 });
  } else {
    roof = [-0.45, 0, 0.45].map((z) => new THREE.Vector3(barX + 0.15, 1.88, z));
    for (const lamp of roof) b.box([0.03, 0.08, 0.32], lamp, EMISSIVE.lampFace.color, { emissive: 4 });
  }
  return { heads, tails, roof };
}
