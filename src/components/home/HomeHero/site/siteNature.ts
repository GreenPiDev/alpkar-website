import * as THREE from 'three';
import { Builder, type Paint, type V3, vec } from './siteBuilder';
import { LAYOUT, NATURE } from './siteConfig';
import { lineDistance, perimeterRoadDistance, terrainHeight } from './siteGround';

/**
 * Doğa: şantiyenin çevresindeki korular, çalılar, ot öbekleri ve içerideki dağınık taşlar. Hepsi gürültüyle
 * girintilenmiş kütlelerden (`Builder.blob`) kurulur, böylece kutu ve silindirlerin düz çizgilerini yumuşatır.
 * Ağaçlar kameranın önüne (şantiyeyle kamera arasına) konmaz, enerji hattının altında ve türbinin çevresinde açıklık
 * bırakılır.
 */

/** Tekrarlanabilir rastgele sayı (her açılışta aynı yerleşim). */
function random(seed: number) {
  let state = seed >>> 0;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

type Rand = () => number;

function pick<T>(rand: Rand, items: readonly T[]) {
  return items[Math.floor(rand() * items.length)];
}

/** Çite uzaklık (içeride negatif). */
function fenceDistance(x: number, z: number) {
  const { x0, x1, z0, z1 } = LAYOUT.fence;
  const dx = Math.max(x0 - x, x - x1);
  const dz = Math.max(z0 - z, z - z1);
  return dx > 0 && dz > 0 ? Math.hypot(dx, dz) : Math.max(dx, dz);
}

/** Ağaç dikilemeyen yer: önde kamera tarafı, giriş yolu, hat koridoru, türbin. */
function treeBlocked(x: number, z: number) {
  if (z > LAYOUT.fence.z1 - 2) return true;
  const [tx, , tz] = LAYOUT.turbine;
  if (Math.hypot(x - tx, z - tz) < 18) return true;
  if (lineDistance(x, z) < 14) return true;
  if (perimeterRoadDistance(x, z) < 7) return true;
  return false;
}

/** Çevre yolunun üstüne alçak bitki ve taş da konmaz (yol kenarında biraz pay). */
function onRoad(x: number, z: number) {
  return perimeterRoadDistance(x, z) < 4.5;
}

function conifer(b: Builder, x: number, z: number, height: number, rand: Rand) {
  const y = terrainHeight(x, z);
  const color = pick(rand, NATURE.conifer);
  const lean: [number, number, number] = [(rand() - 0.5) * 6, rand() * 360, (rand() - 0.5) * 6];
  b.place([x, y, z], 0, () => {
    b.cylinder(height * 0.035, height * 0.3, [0, height * 0.15, 0], NATURE.trunk, { segments: 5 });
    // Üç kat, her biri biraz döndürülmüş ve yatık; kenarları blob gibi düzensiz değil ama aynı da değil.
    const tiers = 3;
    for (let tier = 0; tier < tiers; tier++) {
      const t = tier / tiers;
      const radius = height * (0.3 - t * 0.08) * (0.9 + rand() * 0.2);
      const tierHeight = height * (0.48 - t * 0.08);
      b.cone(radius, tierHeight, [(rand() - 0.5) * 0.2, height * (0.32 + t * 0.24) + tierHeight / 2, (rand() - 0.5) * 0.2], color, {
        segments: 7,
        rotation: [lean[0] + (rand() - 0.5) * 6, lean[1] + tier * 23, lean[2] + (rand() - 0.5) * 6],
        grain: 1.4,
      });
    }
  });
  return y;
}

function broadleaf(b: Builder, x: number, z: number, height: number, rand: Rand) {
  const y = terrainHeight(x, z);
  const color = pick(rand, NATURE.broadleaf);
  const seed = rand() * 50;
  b.place([x, y, z], rand() * 360, () => {
    b.rod([0, 0, 0], [(rand() - 0.5) * 0.4, height * 0.55, (rand() - 0.5) * 0.4], height * 0.045, NATURE.trunk, { segments: 5 });
    const radius = height * 0.3;
    b.blob([radius, radius * 0.85, radius], [0, height * 0.62, 0], color, { seed, roughness: 0.32, grain: 1.5 });
    b.blob([radius * 0.75, radius * 0.7, radius * 0.75], [radius * 0.55, height * 0.5, radius * 0.25], color, { seed: seed + 3, roughness: 0.32, grain: 1.5 });
  });
  return y;
}

function bush(b: Builder, x: number, z: number, size: number, rand: Rand, paint: Paint = pick(rand, NATURE.bush)) {
  const y = terrainHeight(x, z);
  const seed = rand() * 50;
  b.blob([size, size * 0.6, size * 0.9], [x, y, z], paint, { detail: size > 1.3 ? 1 : 0, seed, roughness: 0.35, flat: -0.15, grain: 1.5, rotation: [0, rand() * 360, 0] });
  if (rand() > 0.5) {
    b.blob([size * 0.6, size * 0.45, size * 0.6], [x + size * 0.7, y, z + size * 0.3], paint, { detail: 0, seed: seed + 2, roughness: 0.3, flat: -0.2, grain: 1.5 });
  }
}

/** Ot öbeği: tabandan dışa yatık ince yapraklar. */
function tuft(b: Builder, x: number, z: number, size: number, rand: Rand) {
  const y = terrainHeight(x, z);
  const color = pick(rand, NATURE.tuft);
  const blades = 5;
  b.place([x, y, z], rand() * 360, () => {
    for (let blade = 0; blade < blades; blade++) {
      const height = size * (0.6 + rand() * 0.6);
      const angle = (blade / blades) * 360 + rand() * 40;
      const tilt = 12 + rand() * 22;
      b.place([0, 0, 0], angle, () => {
        const radians = THREE.MathUtils.degToRad(tilt);
        b.cone(size * 0.09, height, [Math.sin(radians) * height * 0.5, Math.cos(radians) * height * 0.5, 0], color, {
          segments: 3,
          rotation: [0, 0, -tilt],
          grain: 0.8,
        });
      });
    }
  });
}

function rock(b: Builder, position: V3, size: number, rand: Rand) {
  const p = vec(position);
  b.blob([size, size * (0.5 + rand() * 0.3), size * (0.7 + rand() * 0.3)], [p.x, terrainHeight(p.x, p.z) - size * 0.15, p.z], pick(rand, NATURE.rock), {
    detail: rand() > 0.6 ? 1 : 0,
    seed: rand() * 40,
    roughness: 0.3,
    flat: -0.3,
    grain: 1.4,
    rotation: [0, rand() * 360, 0],
  });
}

export function buildNature(b: Builder) {
  const rand = random(11);

  // Korular: çevrede küme merkezleri, her kümede birkaç ağaç. Uzaktakiler daha büyük ve sık.
  const groves = 28;
  for (let grove = 0; grove < groves; grove++) {
    const angle = (grove / groves) * Math.PI * 2 + rand() * 0.3;
    const distance = 100 + rand() * 100;
    const cx = Math.cos(angle) * distance * 1.1;
    const cz = Math.sin(angle) * distance - 30;
    const count = 3 + Math.floor(rand() * 6);
    const coniferous = rand() > 0.45;
    for (let tree = 0; tree < count; tree++) {
      const x = cx + (rand() - 0.5) * 22;
      const z = cz + (rand() - 0.5) * 16;
      if (fenceDistance(x, z) < 6 || treeBlocked(x, z)) continue;
      const height = 8 + rand() * 7 + Math.max(0, fenceDistance(x, z) - 30) * 0.04;
      if (coniferous || rand() > 0.75) conifer(b, x, z, height, rand);
      else broadleaf(b, x, z, height * 0.85, rand);
      if (fenceDistance(x, z) < 70) b.shadowBox([height * 0.5, height, height * 0.5], [x, height / 2, z], 0.5, 0.3);
    }
  }

  // Çitin dibinde ve dışında çalılar, ot öbekleri. Kapı aralığı boş kalır.
  const { x0, x1, z0, z1, gate } = LAYOUT.fence;
  const perimeter = 2 * (x1 - x0 + (z1 - z0));
  const pointOnFence = (t: number): [number, number, number, number] => {
    // Çevre üzerinde konum ve dışarı yön.
    let d = t * perimeter;
    if (d < x1 - x0) return [x0 + d, z0, 0, -1];
    d -= x1 - x0;
    if (d < z1 - z0) return [x1, z0 + d, 1, 0];
    d -= z1 - z0;
    if (d < x1 - x0) return [x1 - d, z1, 0, 1];
    d -= x1 - x0;
    return [x0, z1 - d, -1, 0];
  };
  for (let index = 0; index < 230; index++) {
    const [fx, fz, nx, nz] = pointOnFence(rand());
    if (nz === 1 && fx > gate[0] - 3 && fx < gate[1] + 3) continue;
    const out = rand() * rand() * 9 + 0.6;
    const along = (rand() - 0.5) * 2;
    const x = fx + nx * out + nz * along;
    const z = fz + nz * out + nx * along;
    if (onRoad(x, z)) continue;
    if (rand() > 0.55) bush(b, x, z, 0.7 + rand() * 0.9, rand);
    else tuft(b, x, z, 0.5 + rand() * 0.4, rand);
  }
  // Çitin içinde, dibinde ot öbekleri (biçilmemiş şerit).
  for (let index = 0; index < 115; index++) {
    const [fx, fz, nx, nz] = pointOnFence(rand());
    if (nz === 1 && fx > gate[0] - 3 && fx < gate[1] + 3) continue;
    tuft(b, fx - nx * (0.4 + rand() * 1.2), fz - nz * (0.4 + rand() * 1.2), 0.35 + rand() * 0.3, rand);
  }
  // Önde, kamerayla çit arasında yalnızca alçak bitkiler.
  for (let index = 0; index < 80; index++) {
    const x = -95 + rand() * 190;
    const z = z1 + 3 + rand() * 34;
    if (Math.abs(x - (gate[0] + gate[1]) / 2) < 8 || onRoad(x, z)) continue;
    if (rand() > 0.5) bush(b, x, z, 0.8 + rand() * 1.2, rand);
    else tuft(b, x, z, 0.5 + rand() * 0.4, rand);
  }

  // Taşlar: yığınların, kanalın ve çitin çevresinde birkaç küme.
  const rockSpots: [number, number, number][] = [
    [-50, -68, 4],
    [-46, -28, 3],
    [-20, 13, 3],
    [-10, 11, 2.5],
    [55, -48, 4],
    [-60, 26, 4],
    [58, 30, 3],
    [-60, -72, 3],
    [-26, -68, 3],
    [38, 28, 3],
  ];
  for (const [cx, cz, spread] of rockSpots) {
    const count = 3 + Math.floor(rand() * 4);
    for (let index = 0; index < count; index++) {
      rock(b, [cx + (rand() - 0.5) * spread * 2, 0, cz + (rand() - 0.5) * spread * 2], 0.18 + rand() * rand() * 0.6, rand);
    }
  }
  // Çevrede daha iri kayalar.
  for (let index = 0; index < 36; index++) {
    const angle = rand() * Math.PI * 2;
    const distance = 75 + rand() * 70;
    const x = Math.cos(angle) * distance;
    const z = Math.sin(angle) * distance * 0.95 - 22;
    if (fenceDistance(x, z) < 4 || onRoad(x, z)) continue;
    rock(b, [x, 0, z], 0.5 + rand() * 1.3, rand);
  }
}
