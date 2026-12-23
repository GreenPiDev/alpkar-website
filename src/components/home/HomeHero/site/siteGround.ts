import * as THREE from 'three';
import { noise3 } from './siteBuilder';
import { GROUND_COLORS as G, LAYOUT, PERIMETER_ROAD, TERRAIN } from './siteConfig';
import { type Baker, type GroundFrame, LIGHTMAP_SCALE } from './siteLighting';
import { applyGroundDetail, type GroundLamp } from './siteSurface';

/**
 * Zemin: tek düzlem, iki doku. Renk dokusu (toprak, çakıllı şalt sahası, yollar, kanal, tekerlek izleri) tuvalde
 * boyanır; ışık haritası `bakeGroundLight` ile pişer. Doku şantiyenin çevresindeki kareyi kaplar, düzlem ufka kadar
 * uzanır: dokunun kenar pikselleri dışarı doğru uzar, kenar şeridi bu yüzden düz renktir; uzak kısmı sis yutar.
 * Şantiyenin çevresi düzdür, uzaklaştıkça hafif tepelere döner; tepelerin yamaçları ay ışığına göre köşe renginde
 * gölgelenir. Ekran kartında üstüne ince tane ve leke eklenir (`applyGroundDetail`). Boyarken aynı şekillerden ayrıca
 * küçük bir ıslaklık maskesi çizilir: su birikintileri ve aralıklı ıslak tekerlek izleri lambaları yansıtır.
 */

function smoothstep(edge0: number, edge1: number, value: number) {
  const t = Math.min(1, Math.max(0, (value - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

function segmentDistance(x: number, z: number, ax: number, az: number, bx: number, bz: number) {
  const dx = bx - ax;
  const dz = bz - az;
  const t = Math.min(1, Math.max(0, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)));
  return Math.hypot(x - ax - dx * t, z - az - dz * t);
}

/** Hattın geçtiği şerit: direkten uzak direğe ve ufka. */
const LINE_CORRIDOR = [
  [LAYOUT.pylon[0], LAYOUT.pylon[2]],
  [LAYOUT.farPylon[0], LAYOUT.farPylon[2]],
  [LAYOUT.farPylon[0] + LAYOUT.lineOut[0] * 400, LAYOUT.farPylon[2] + LAYOUT.lineOut[1] * 400],
] as const;

/** Arazinin yüksekliği (m). Şantiyede 0; ağaçlar, uzak ışıklar ve zemin aynı işlevi kullanır. */
/** Bir noktanın enerji hattına (direkler ve ufka uzanan kısmı) yatay uzaklığı. */
export function lineDistance(x: number, z: number) {
  let line = Infinity;
  for (let index = 0; index < LINE_CORRIDOR.length - 1; index++) {
    const [ax, az] = LINE_CORRIDOR[index];
    const [bx, bz] = LINE_CORRIDOR[index + 1];
    line = Math.min(line, segmentDistance(x, z, ax, az, bx, bz));
  }
  return line;
}

export function terrainHeight(x: number, z: number) {
  const { flat, rise, height, wavelength, corridor } = TERRAIN;
  const dx = Math.max(flat.x0 - x, 0, x - flat.x1);
  const dz = Math.max(flat.z0 - z, 0, z - flat.z1);
  const outside = Math.hypot(dx, dz);
  if (outside <= 0) return 0;
  const line = lineDistance(x, z);
  const u = x / wavelength;
  const v = z / wavelength;
  // Üç katlı gürültü; karesi alınınca tepeler ayrışır, aralarında düzlükler kalır.
  const n = noise3(u, 0.5, v) * 0.6 + noise3(u * 2.3 + 4, 1.5, v * 2.3) * 0.28 + noise3(u * 5.1, 2.5, v * 5.1 - 3) * 0.12;
  return smoothstep(0, rise, outside) * smoothstep(corridor * 0.4, corridor, line) * n * n * (height.base + outside * height.perMeter) * 2.2;
}

/** Çevre yolunun dikdörtgeni: merkez, yarı ölçüler ve köşe yarıçapı (çitin `margin` kadar dışı). */
function perimeterFrame() {
  const { x0, x1, z0, z1 } = LAYOUT.fence;
  const { margin, radius } = PERIMETER_ROAD;
  return { cx: (x0 + x1) / 2, cz: (z0 + z1) / 2, hx: (x1 - x0) / 2 + margin, hz: (z1 - z0) / 2 + margin, radius };
}

/** Bir noktanın çevre yolunun orta çizgisine yatay uzaklığı (yuvarlatılmış dikdörtgen). Ağaçlar ve kayalar yoldan kaçar. */
export function perimeterRoadDistance(x: number, z: number) {
  const { cx, cz, hx, hz, radius } = perimeterFrame();
  const qx = Math.abs(x - cx) - (hx - radius);
  const qz = Math.abs(z - cz) - (hz - radius);
  const outside = Math.hypot(Math.max(qx, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qz), 0) - radius;
  return Math.abs(outside);
}

/** Çevre yolunun orta çizgisi: saat yönünün tersine kapalı halka (ilk nokta sonda tekrarlanmaz). */
export function perimeterRoadPoints(): [number, number][] {
  const { cx, cz, hx, hz, radius } = perimeterFrame();
  const points: [number, number][] = [];
  const corners = [
    [cx + hx - radius, cz + hz - radius, 0],
    [cx + hx - radius, cz - hz + radius, -Math.PI / 2],
    [cx - hx + radius, cz - hz + radius, -Math.PI],
    [cx - hx + radius, cz + hz - radius, -Math.PI * 1.5],
  ] as const;
  const steps = 8;
  for (const [x, z, start] of corners) {
    for (let step = 0; step <= steps; step++) {
      const angle = start + Math.PI / 2 - (step / steps) * (Math.PI / 2);
      points.push([x + Math.cos(angle) * radius, z + Math.sin(angle) * radius]);
    }
  }
  return points;
}

/** Tekrarlanabilir rastgele sayı (her açılışta aynı zemin). */
function random(seed: number) {
  let state = seed >>> 0;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

/** Islaklık maskesinin çözünürlüğü: renk dokusunun dörtte biri (yansıma için yeterli, bellekte küçük). */
const WET_DIVISOR = 4;

export function paintGround(frame: GroundFrame) {
  const { size, extent, centerZ } = frame;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const context = canvas.getContext('2d');
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  // Islaklık maskesi: siyah zemine beyaz (ıslak). Saydamlık kullanılmaz, kırmızı kanal okunur.
  const wetSize = Math.max(64, Math.round(size / WET_DIVISOR));
  const wetCanvas = document.createElement('canvas');
  wetCanvas.width = wetSize;
  wetCanvas.height = wetSize;
  const wetContext = wetCanvas.getContext('2d');
  const wet = new THREE.CanvasTexture(wetCanvas);
  wet.colorSpace = THREE.NoColorSpace;
  if (!context || !wetContext) return { albedo: texture, wet };
  wetContext.fillStyle = '#000';
  wetContext.fillRect(0, 0, wetSize, wetSize);
  const wetScale = wetSize / (extent * 2);

  const scale = size / (extent * 2);
  const px = (meters: number) => meters * scale;
  const x = (value: number) => (value + extent) * scale;
  const z = (value: number) => (value - centerZ + extent) * scale;
  const rand = random(7);

  const blot = (cx: number, cy: number, radius: number, color: string, alpha: number) => {
    const gradient = context.createRadialGradient(cx, cy, 0, cx, cy, radius);
    const hex = Math.round(alpha * 255).toString(16).padStart(2, '0');
    gradient.addColorStop(0, `${color}${hex}`);
    gradient.addColorStop(1, `${color}00`);
    context.fillStyle = gradient;
    context.fillRect(cx - radius, cy - radius, radius * 2, radius * 2);
  };
  const density = (size * size) / (2048 * 2048);

  // Çevre: çimen; açık ve koyu tutamlar, kuru ot ve toprak lekeleri.
  context.fillStyle = G.grass;
  context.fillRect(0, 0, size, size);
  const meadow = [G.earthDark, G.earth, G.grassLight, G.grassDark, G.straw];
  for (let index = 0; index < 700; index++) {
    blot(rand() * size, rand() * size, px(2 + rand() * 14), meadow[Math.floor(rand() * meadow.length)], 0.25 + rand() * 0.3);
  }
  // Ot tutamları: kısa, rastgele yönlü çizgiler.
  context.lineCap = 'round';
  const blades = Math.round(26000 * density);
  for (let index = 0; index < blades; index++) {
    const bx = rand() * size;
    const by = rand() * size;
    const angle = rand() * Math.PI;
    const length = px(0.25 + rand() * 0.5);
    context.strokeStyle = rand() > 0.5 ? `${G.grassLight}99` : `${G.grassDark}aa`;
    context.lineWidth = Math.max(1, px(0.07));
    context.beginPath();
    context.moveTo(bx, by);
    context.lineTo(bx + Math.cos(angle) * length, by + Math.sin(angle) * length);
    context.stroke();
  }

  // Şantiye: çitin biraz dışına taşan toprak alan; kenarı düz çizgi değil, gürültüyle girintili.
  const { x0, x1, z0, z1 } = LAYOUT.fence;
  const outline: [number, number][] = [];
  const edge = (fromX: number, fromZ: number, toX: number, toZ: number) => {
    const steps = Math.ceil(Math.hypot(toX - fromX, toZ - fromZ) / 1.5);
    for (let step = 0; step < steps; step++) {
      const t = step / steps;
      const ex = fromX + (toX - fromX) * t;
      const ez = fromZ + (toZ - fromZ) * t;
      const push = 1.5 + (noise3(ex * 0.12, 0, ez * 0.12) - 0.5) * 7 + (rand() - 0.5) * 0.8;
      const nx = toZ - fromZ;
      const nz = -(toX - fromX);
      const length = Math.hypot(nx, nz) || 1;
      outline.push([ex + (nx / length) * push, ez + (nz / length) * push]);
    }
  };
  edge(x0, z0, x0, z1);
  edge(x0, z1, x1, z1);
  edge(x1, z1, x1, z0);
  edge(x1, z0, x0, z0);
  context.save();
  context.shadowColor = G.earth;
  context.shadowBlur = px(3);
  context.fillStyle = G.earth;
  context.beginPath();
  outline.forEach(([ox, oz], index) => (index === 0 ? context.moveTo(x(ox), z(oz)) : context.lineTo(x(ox), z(oz))));
  context.closePath();
  context.fill();
  context.restore();
  // Toprağın içinde koyu-açık lekeler ve ezilmiş ot kalıntıları.
  context.save();
  context.clip();
  for (let index = 0; index < 620; index++) {
    const color = [G.earthDark, G.spoil, G.wet, G.earth][Math.floor(rand() * 4)];
    blot(x(x0 + rand() * (x1 - x0)), z(z0 + rand() * (z1 - z0)), px(1.5 + rand() * 7), color, 0.3 + rand() * 0.35);
  }
  context.restore();

  // Yollar: dışarıdan kapıya asfalt, içeride sıkıştırılmış toprak.
  const stroke = (points: readonly (readonly [number, number])[], width: number, color: string, soft = 0) => {
    if (soft > 0) {
      // Kenarı yumuşak: önce geniş, yarı saydam bir geçiş (dökülmüş toprak, ezilmiş ot).
      context.save();
      context.globalAlpha = 0.35;
      stroke(points, width + soft, color);
      context.restore();
    }
    context.strokeStyle = color;
    context.lineWidth = px(width);
    context.lineCap = 'round';
    context.lineJoin = 'round';
    context.beginPath();
    points.forEach(([px0, pz0], index) => (index === 0 ? context.moveTo(x(px0), z(pz0)) : context.lineTo(x(px0), z(pz0))));
    context.stroke();
  };
  const gateX = (LAYOUT.fence.gate[0] + LAYOUT.fence.gate[1]) / 2;
  stroke([[gateX, z1], [gateX, centerZ + extent]], 7.5, G.asphalt, 1.5);
  // Ana yol kapıdan trafo merkezinin önüne, oradan şalt sahasına; vinç yolu köşk sahasına ve vincin dibine; kamp
  // yolu; makara ve pano sahalarına kol.
  const haulRoad: [number, number][] = [
    [gateX, z1 + 1],
    [gateX, 20],
    [-1, -12],
    [-8, -16],
    [-16, -25],
    [-26, -31],
    [-36, -32],
  ];
  const craneRoad: [number, number][] = [
    [-1, -12],
    [12, -13.6],
    [18.5, -13.4],
    [25, -22],
    [36, -23],
    [46.5, -23.6],
    [49, -32],
    [49, -44],
    [42, -59],
    [28, -66],
    [14, -68],
  ];
  const yardRoad: [number, number][] = [
    [gateX, 20],
    [14, 15.5],
    [38, 15.5],
    [44, 8],
  ];
  // Çitin dışında toprak çevre yolu (kapalı halka) ve üstünde tekerlek izleri.
  const perimeter = perimeterRoadPoints();
  const loop = [...perimeter, perimeter[0]];
  stroke(loop, PERIMETER_ROAD.width, G.track, 3);
  context.globalAlpha = 0.45;
  for (const offset of [-1.6, -1.1, 1.1, 1.6]) {
    context.strokeStyle = G.earthDark;
    context.lineWidth = px(0.3);
    context.beginPath();
    loop.forEach(([lx, lz], index) => {
      const next = loop[(index + 1) % loop.length];
      const previous = loop[(index - 1 + loop.length) % loop.length];
      const dx = next[0] - previous[0];
      const dz = next[1] - previous[1];
      const length = Math.hypot(dx, dz) || 1;
      const ox = (-dz / length) * offset;
      const oz = (dx / length) * offset;
      if (index === 0) context.moveTo(x(lx + ox), z(lz + oz));
      else context.lineTo(x(lx + ox), z(lz + oz));
    });
    context.stroke();
  }
  context.globalAlpha = 1;
  stroke(haulRoad, 6.5, G.track, 2.5);
  stroke(craneRoad, 6, G.track, 2.5);
  stroke(yardRoad, 5.5, G.track, 2.5);
  stroke([[-8, -16], [-26, -12], [-40, -6]], 5, G.track, 2);

  // Tekerlek izleri: yolların üstünde ince, hafif kıvrımlı çiftler.
  context.globalAlpha = 0.5;
  for (const road of [haulRoad, craneRoad, yardRoad]) {
    for (const offset of [-1.7, -1.5, -0.95, 0.95, 1.5, 1.7]) {
      context.strokeStyle = rand() > 0.4 ? G.earthDark : G.wet;
      context.lineWidth = px(0.25 + rand() * 0.25);
      context.beginPath();
      road.forEach(([rx, rz], index) => {
        const next = road[Math.min(road.length - 1, index + 1)];
        const previous = road[Math.max(0, index - 1)];
        const dx = next[0] - previous[0];
        const dz = next[1] - previous[1];
        const length = Math.hypot(dx, dz) || 1;
        const nx = (-dz / length) * offset + (rand() - 0.5) * 0.3;
        const nz = (dx / length) * offset + (rand() - 0.5) * 0.3;
        if (index === 0) context.moveTo(x(rx + nx), z(rz + nz));
        else context.lineTo(x(rx + nx), z(rz + nz));
      });
      context.stroke();
    }
  }
  context.globalAlpha = 1;

  // Şalt sahası: çakıl zemin ve kenar bordürü.
  const yard = LAYOUT.yard;
  context.fillStyle = G.gravel;
  context.fillRect(x(yard.x0), z(yard.z0), px(yard.x1 - yard.x0), px(yard.z1 - yard.z0));
  context.strokeStyle = G.concrete;
  context.lineWidth = px(0.3);
  context.strokeRect(x(yard.x0), z(yard.z0), px(yard.x1 - yard.x0), px(yard.z1 - yard.z0));

  // Çakıl taneleri.
  const stones = Math.round(14000 * density);
  for (let index = 0; index < stones; index++) {
    const sx = x(yard.x0 + rand() * (yard.x1 - yard.x0));
    const sz = z(yard.z0 + rand() * (yard.z1 - yard.z0));
    context.fillStyle = rand() > 0.5 ? 'rgba(255,255,255,0.13)' : 'rgba(30,26,22,0.22)';
    context.beginPath();
    context.arc(sx, sz, Math.max(0.6, px(0.04 + rand() * 0.08)), 0, Math.PI * 2);
    context.fill();
  }

  // Temeller.
  context.fillStyle = G.concrete;
  const slab = (cx: number, cz: number, width: number, depth: number) =>
    context.fillRect(x(cx - width / 2), z(cz - depth / 2), px(width), px(depth));
  const { center, width: buildingWidth, depth: buildingDepth } = LAYOUT.substation;
  slab(center[0], center[2], buildingWidth + 2, buildingDepth + 7);
  slab(LAYOUT.crane[0], LAYOUT.crane[2], 7, 7);
  slab(LAYOUT.containers[0], LAYOUT.containers[2], 7, 3.4);
  slab(LAYOUT.distribution[0] - 2, LAYOUT.distribution[2], 18, 5);
  slab(LAYOUT.safety[0], LAYOUT.safety[2] + 0.6, 7, 4);
  slab(LAYOUT.panels[0] + 2.3, LAYOUT.panels[2] + 0.6, 7, 3.6);
  // Köşk sahası: çakıl serilmiş şerit.
  const kioskY = LAYOUT.kiosks.monoblock[2];
  context.fillStyle = G.gravel;
  context.fillRect(x(LAYOUT.kiosks.plinth[0] - 4), z(kioskY - 3.2), px(LAYOUT.kiosks.sheetMetal[0] - LAYOUT.kiosks.plinth[0] + 7.5), px(6.4));
  // Makara sahası: sıkıştırılmış çakıl.
  const [drumX, , drumZ] = LAYOUT.drumYard;
  context.fillStyle = `${G.gravel}aa`;
  context.fillRect(x(drumX - 1), z(drumZ - 1.4), px(19), px(15));
  context.fillStyle = G.concrete;
  context.beginPath();
  context.arc(x(LAYOUT.turbine[0]), z(LAYOUT.turbine[2]), px(6), 0, Math.PI * 2);
  context.fill();

  // Güneş tarlası: sıraların altında açık şeritler.
  const { x0: solarX, columns, moduleWidth, rows } = LAYOUT.solar;
  context.fillStyle = `${G.gravel}66`;
  for (const row of rows) context.fillRect(x(solarX - 0.5), z(row - 0.6), px(columns * moduleWidth + 1), px(1.2));

  // Kablo kanalı: kenarlarında dökülmüş toprak, ortası koyu.
  const trench = LAYOUT.trench.map(([tx, , tz]) => [tx, tz] as const);
  stroke(trench, 2.6, G.spoil);
  stroke(trench, 1.1, G.trench);

  // Su birikintileri: üst üste binen elipslerden düzensiz biçim, çevresinde ıslak koyu toprak.
  const wetLobes: number[][] = [];
  for (const [px0, pz0, rx, rz] of [
    [-6, 5, 2.2, 1.1],
    [14, -13, 1.6, 0.9],
    [-28, -30, 2.8, 1.2],
    [-1.5, 22, 1.8, 0.8],
    [24, 19, 1.3, 0.7],
    [-38, 1, 1.6, 0.8],
    [40, -19, 2, 1],
    [-14, -66, 1.8, 0.9],
  ] as const) {
    const lobes = Array.from({ length: 4 }, () => [
      px0 + (rand() - 0.5) * rx,
      pz0 + (rand() - 0.5) * rz,
      rx * (0.45 + rand() * 0.4),
      rz * (0.5 + rand() * 0.5),
      rand() * Math.PI,
    ]);
    for (const [color, grow] of [
      [G.wet, 0.7],
      [G.puddle, 0],
    ] as const) {
      context.fillStyle = color;
      for (const [lx, lz, lrx, lrz, angle] of lobes) {
        context.beginPath();
        context.ellipse(x(lx), z(lz), px(lrx + grow), px(lrz + grow), angle, 0, Math.PI * 2);
        context.fill();
      }
    }
    wetLobes.push(...lobes);
  }

  // Tekerlek izlerinde su: yolların izleri boyunca ince ıslak şeritler, rastgele lekelerle kesik kesik.
  wetContext.lineCap = 'round';
  wetContext.lineJoin = 'round';
  wetContext.strokeStyle = 'rgba(255,255,255,0.55)';
  wetContext.lineWidth = Math.max(1, 0.4 * wetScale);
  for (const road of [haulRoad, craneRoad, yardRoad]) {
    for (const offset of [-1.25, 1.25]) {
      wetContext.beginPath();
      road.forEach(([rx, rz], index) => {
        const next = road[Math.min(road.length - 1, index + 1)];
        const previous = road[Math.max(0, index - 1)];
        const dx = next[0] - previous[0];
        const dz = next[1] - previous[1];
        const length = Math.hypot(dx, dz) || 1;
        const wx = (rx + (-dz / length) * offset + extent) * wetScale;
        const wz = (rz + (dx / length) * offset - centerZ + extent) * wetScale;
        if (index === 0) wetContext.moveTo(wx, wz);
        else wetContext.lineTo(wx, wz);
      });
      wetContext.stroke();
    }
  }
  wetContext.fillStyle = 'rgba(0,0,0,0.75)';
  for (let index = 0; index < 1600; index++) {
    wetContext.beginPath();
    wetContext.arc(rand() * wetSize, rand() * wetSize, (0.8 + rand() * 2.2) * wetScale, 0, Math.PI * 2);
    wetContext.fill();
  }
  // Birikintiler maskede en son: çevresi nemli (yarı), ortası su.
  for (const [shade, grow] of [
    ['#555', 0.7],
    ['#fff', 0],
  ] as const) {
    wetContext.fillStyle = shade;
    for (const [lx, lz, lrx, lrz, angle] of wetLobes) {
      wetContext.beginPath();
      wetContext.ellipse((lx + extent) * wetScale, (lz - centerZ + extent) * wetScale, (lrx + grow) * wetScale, (lrz + grow) * wetScale, angle, 0, Math.PI * 2);
      wetContext.fill();
    }
  }

  // Toprakta dağınık taşlar.
  const pebbles = Math.round(5000 * density);
  for (let index = 0; index < pebbles; index++) {
    const sx = x(x0 + rand() * (x1 - x0));
    const sz = z(z0 + rand() * (z1 - z0));
    const radius = Math.max(0.7, px(0.05 + rand() * rand() * 0.25));
    context.fillStyle = 'rgba(20,16,12,0.35)';
    context.beginPath();
    context.arc(sx + radius * 0.4, sz + radius * 0.4, radius, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = `${G.stone}${rand() > 0.5 ? 'cc' : '88'}`;
    context.beginPath();
    context.arc(sx, sz, radius, 0, Math.PI * 2);
    context.fill();
  }

  // Ayrıntı: ince taneler (toprak ve çakıl dokusu).
  const grain = Math.round(size * size * 0.02);
  for (let index = 0; index < grain; index++) {
    const light = rand() > 0.5;
    context.fillStyle = light ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.08)';
    const sizePx = rand() > 0.85 ? 2 : 1;
    context.fillRect(rand() * size, rand() * size, sizePx, sizePx);
  }

  // Kenar şeridi düz renk: doku dışarı doğru uzadığında çizgi görünmesin.
  const border = Math.ceil(size * 0.02);
  context.fillStyle = G.grass;
  context.fillRect(0, 0, size, border);
  context.fillRect(0, size - border, size, border);
  context.fillRect(0, 0, border, size);
  context.fillRect(size - border, 0, border, size);

  texture.needsUpdate = true;
  wet.needsUpdate = true;
  return { albedo: texture, wet };
}

/** Ufka kadar uzanan zemin; UV'ler doku karesine göre hesaplanır, yükseklik `terrainHeight`'tan. */
export function createGround(
  albedo: THREE.Texture,
  wet: THREE.Texture,
  lamps: readonly GroundLamp[],
  lightMap: THREE.Texture,
  frame: GroundFrame,
  anisotropy: number,
  baker: Baker,
) {
  const reach = 700;
  const segments = 140;
  const geometry = new THREE.PlaneGeometry(reach * 2, reach * 2, segments, segments);
  geometry.rotateX(-Math.PI / 2);
  const position = geometry.getAttribute('position');
  const uv = geometry.getAttribute('uv');
  for (let index = 0; index < position.count; index++) {
    const px = position.getX(index);
    const pz = position.getZ(index);
    position.setY(index, terrainHeight(px, pz));
    const u = (px + frame.extent) / (frame.extent * 2);
    // Tuvalin üst satırı (v = 1) dünyada z = centerZ - extent.
    const v = 1 - (pz - frame.centerZ + frame.extent) / (frame.extent * 2);
    uv.setXY(index, u, v);
  }
  geometry.computeVertexNormals();

  // Yamaç gölgesi: ışık haritası düz zemine göre pişer; eğimli köşe, ortam + ay ışığının düz zemine oranıyla çarpılır.
  const normals = geometry.getAttribute('normal');
  const up = new THREE.Vector3(0, 1, 0);
  const flat = baker.ambient(up, 1, new THREE.Color());
  const normal = new THREE.Vector3();
  const lit = new THREE.Color();
  const colors = new Float32Array(position.count * 3);
  for (let index = 0; index < position.count; index++) {
    normal.fromBufferAttribute(normals, index);
    baker.ambient(normal, 1, lit);
    // Yükseldikçe bitki örtüsü sıklaşır, tepeler biraz koyulaşır.
    const cover = 1 - Math.min(0.25, position.getY(index) * 0.012);
    colors[index * 3] = (lit.r / flat.r) * cover;
    colors[index * 3 + 1] = (lit.g / flat.g) * cover;
    colors[index * 3 + 2] = (lit.b / flat.b) * cover;
  }
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.deleteAttribute('normal');

  for (const texture of [albedo, lightMap, wet]) {
    texture.wrapS = THREE.ClampToEdgeWrapping;
    texture.wrapT = THREE.ClampToEdgeWrapping;
    texture.anisotropy = anisotropy;
  }
  const material = applyGroundDetail(
    new THREE.MeshBasicMaterial({
      map: albedo,
      lightMap,
      vertexColors: true,
      // MeshBasicMaterial ışık haritasını 1/π ile çarpar; sıkıştırma çarpanı da burada geri açılır.
      lightMapIntensity: Math.PI * LIGHTMAP_SCALE,
    }),
    wet,
    lamps,
  );
  const mesh = new THREE.Mesh(geometry, material);
  mesh.renderOrder = -1;
  return mesh;
}
