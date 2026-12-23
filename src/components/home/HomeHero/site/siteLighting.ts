import * as THREE from 'three';
import { AMBIENT, type BakedLight, SHEEN } from './siteConfig';

/**
 * Pişmiş ışık. Sahnede gerçek zamanlı ışık yoktur: yüzeylerin aydınlığı açılışta bir kez hesaplanır, modellerde köşe
 * rengine, zeminde ışık haritasına yazılır. Malzemeler ışıksız (MeshBasicMaterial) çizilir, ekran kartı her karede
 * yalnızca renk okur. İkisi aynı formülü kullanır, böylece bir projektörün havuzu zeminde ve yanındaki kasada
 * aynı parlaklıktadır. Zeminde ayrıca projektör ve ay gölgeleri ile yapıların dibindeki temas karartması vardır.
 */

const WRAP = 0.15;
/** Işık haritası 8 bitlik sRGB dokudur: 1'in üstündeki ışınım bu çarpanla sıkıştırılıp malzemede geri açılır. */
export const LIGHTMAP_SCALE = 4;
/**
 * Köşeye yazılan baskın ışığın şiddeti 8 bitte saklanır: karekökü bu ölçeğe bölünerek sıkıştırılır (zayıf ışıkta
 * çözünürlük kalsın). Yüzey shader'ı aynı sabitle geri açar.
 */
export const LIGHT_ENCODE = 10;
const UP = new THREE.Vector3(0, 1, 0);

type PreparedLight = {
  position: THREE.Vector3;
  direction: THREE.Vector3 | null;
  color: THREE.Color;
  intensity: number;
  range: number;
  cosOuter: number;
  cosInner: number;
  /** Yansıma için ağırlık: ışığın parlaklığının projektör rengine oranı (yansıma tek renkle, projektör rengiyle çizilir). */
  weight: number;
};

/** Gölge düşüren kutu (dünya koordinatında). shadow: gölgenin koyuluğu, ao: dibindeki temas karartması. */
export type Caster = { min: THREE.Vector3; max: THREE.Vector3; shadow: number; ao: number };

const luminance = (color: THREE.Color) => color.r * 0.2126 + color.g * 0.7152 + color.b * 0.0722;
/** Yansımanın rengi: projektörlerin sıcak beyazı (`SURFACE_UNIFORMS.uFloodColor` ile aynı). */
export const FLOOD_SPECULAR = '#ffd6a0';
const FLOOD_LUMINANCE = luminance(new THREE.Color(FLOOD_SPECULAR));

function smoothstep(edge0: number, edge1: number, x: number) {
  const t = Math.min(1, Math.max(0, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

export class Baker {
  readonly lights: PreparedLight[];
  private readonly sky = new THREE.Color().fromArray(AMBIENT.sky);
  private readonly ground = new THREE.Color().fromArray(AMBIENT.ground);
  private readonly moonColor = new THREE.Color().fromArray(AMBIENT.moonColor);
  readonly moonDirection = new THREE.Vector3().fromArray(AMBIENT.moonDirection).normalize();
  private readonly toLight = new THREE.Vector3();
  private readonly incoming = new THREE.Vector3();
  private readonly groundPoint = new THREE.Vector3();

  constructor(specs: readonly BakedLight[]) {
    this.lights = specs.map((spec) => {
      const position = new THREE.Vector3().fromArray(spec.position);
      const direction = spec.target ? new THREE.Vector3().fromArray(spec.target).sub(position).normalize() : null;
      return {
        position,
        direction,
        color: new THREE.Color(spec.color),
        intensity: spec.intensity,
        range: spec.range,
        cosOuter: Math.cos(THREE.MathUtils.degToRad(spec.outer ?? 180)),
        cosInner: Math.cos(THREE.MathUtils.degToRad(spec.inner ?? 180)),
        weight: luminance(new THREE.Color(spec.color)) / FLOOD_LUMINANCE,
      };
    });
  }

  /** Ortam (gök + yer) ve ay ışığı. moonVisibility: ay gölgesi (0 gölgede, 1 açıkta). */
  ambient(normal: THREE.Vector3, moonVisibility: number, out: THREE.Color) {
    out.copy(this.ground).lerp(this.sky, normal.y * 0.5 + 0.5);
    const moon = Math.max(0, normal.dot(this.moonDirection)) * moonVisibility;
    out.r += this.moonColor.r * moon;
    out.g += this.moonColor.g * moon;
    out.b += this.moonColor.b * moon;
    return out;
  }

  /** Bir ışığın noktaya katkısının şiddeti (renk çarpanı hariç). */
  lightAmount(index: number, point: THREE.Vector3, normal: THREE.Vector3) {
    const light = this.lights[index];
    const toLight = this.toLight.subVectors(light.position, point);
    const distanceSq = toLight.lengthSq();
    if (distanceSq > light.range * light.range) return 0;
    const distance = Math.sqrt(distanceSq);
    toLight.divideScalar(distance || 1);
    const facing = Math.max(0, (normal.dot(toLight) + WRAP) / (1 + WRAP));
    if (facing === 0) return 0;
    let spot = 1;
    if (light.direction) {
      const cos = -toLight.dot(light.direction);
      spot = smoothstep(light.cosOuter, light.cosInner, cos);
      if (spot === 0) return 0;
    }
    const ratio = distance / light.range;
    const window = Math.max(0, 1 - ratio * ratio * ratio * ratio) ** 2;
    return (light.intensity / (distanceSq + 1)) * window * spot * facing;
  }

  /**
   * Yüzey rengi: malzeme rengi × (ortam + ay + ışıklar + zeminden sıçrayan ışık) × yere yakınlık karartması.
   * light verilirse baskın ışık yazılır: xyz gelen ışığın ağırlıklı yönü, w sıkıştırılmış şiddeti (`LIGHT_ENCODE`).
   * Yansıma ekran kartında bu yönle hesaplanır; yüzey gerçek zamanlı ışık almadan projektöre göre parlar.
   */
  shade(albedo: THREE.Color, point: THREE.Vector3, normal: THREE.Vector3, out: THREE.Color, light?: THREE.Vector4) {
    this.ambient(normal, 1, out);
    const incoming = this.incoming.set(0, 0, 0);
    for (let index = 0; index < this.lights.length; index++) {
      const amount = this.lightAmount(index, point, normal);
      if (amount === 0) continue;
      const source = this.lights[index];
      out.r += source.color.r * amount;
      out.g += source.color.g * amount;
      out.b += source.color.b * amount;
      // lightAmount, ışığa doğru birim vektörü toLight'ta bırakır.
      incoming.addScaledVector(this.toLight, amount * source.weight);
    }
    // Zeminden sıçrayan ışık: projektör havuzunun içindeki yapıların yan ve alt yüzleri karanlıkta kaybolmasın.
    // Aşağı bakan yüz tam, dik yüz yarı, yukarı bakan yüz hiç almaz; yükseldikçe azalır.
    const facingDown = (1 - normal.y) * 0.5;
    if (facingDown > 0.02) {
      const fade = (SHEEN.bounce * facingDown) / (1 + Math.max(0, point.y) * 0.18);
      const ground = this.groundPoint.set(point.x, 0, point.z);
      for (let index = 0; index < this.lights.length; index++) {
        const amount = this.lightAmount(index, ground, UP);
        if (amount === 0) continue;
        const color = this.lights[index].color;
        out.r += color.r * amount * fade;
        out.g += color.g * amount * fade;
        out.b += color.b * amount * fade;
      }
    }
    if (light) {
      const strength = incoming.length();
      if (strength > 1e-4) {
        incoming.divideScalar(strength);
        light.set(incoming.x, incoming.y, incoming.z, Math.sqrt(Math.min(1, strength / LIGHT_ENCODE)));
      } else light.set(0, 1, 0, 0);
    }
    // Yere yakın yüzeyler ve aşağı bakan yüzler koyulaşır (pişmiş ortam kapanması yerine ucuz bir yaklaşım).
    const nearGround = 0.5 + 0.5 * smoothstep(0, 1.4, point.y);
    const downward = normal.y < -0.5 ? 0.6 : 1;
    return out.multiply(albedo).multiplyScalar(nearGround * downward);
  }
}

/** Monotone chain ile dışbükey zarf. */
function convexHull(points: THREE.Vector2[]) {
  const sorted = [...points].sort((a, b) => a.x - b.x || a.y - b.y);
  const cross = (o: THREE.Vector2, a: THREE.Vector2, b: THREE.Vector2) =>
    (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x);
  const lower: THREE.Vector2[] = [];
  for (const point of sorted) {
    while (lower.length >= 2 && cross(lower[lower.length - 2], lower[lower.length - 1], point) <= 0) lower.pop();
    lower.push(point);
  }
  const upper: THREE.Vector2[] = [];
  for (let index = sorted.length - 1; index >= 0; index--) {
    const point = sorted[index];
    while (upper.length >= 2 && cross(upper[upper.length - 2], upper[upper.length - 1], point) <= 0) upper.pop();
    upper.push(point);
  }
  upper.pop();
  lower.pop();
  return lower.concat(upper);
}

function corners(caster: Caster) {
  const { min, max } = caster;
  const result: THREE.Vector3[] = [];
  for (const x of [min.x, max.x]) for (const y of [min.y, max.y]) for (const z of [min.z, max.z]) result.push(new THREE.Vector3(x, y, z));
  return result;
}

/** İki geçişli ayrılabilir kutu bulanıklığı (yaklaşık Gauss), yerinde. */
function boxBlur(data: Float32Array, width: number, height: number, radius: number) {
  if (radius < 1) return;
  const buffer = new Float32Array(Math.max(width, height));
  const passes = 2;
  for (let pass = 0; pass < passes; pass++) {
    for (let y = 0; y < height; y++) {
      const row = y * width;
      let sum = 0;
      for (let x = -radius; x <= radius; x++) sum += data[row + Math.min(width - 1, Math.max(0, x))];
      for (let x = 0; x < width; x++) {
        buffer[x] = sum / (radius * 2 + 1);
        sum += data[row + Math.min(width - 1, x + radius + 1)] - data[row + Math.max(0, x - radius)];
      }
      data.set(buffer.subarray(0, width), row);
    }
    for (let x = 0; x < width; x++) {
      let sum = 0;
      for (let y = -radius; y <= radius; y++) sum += data[Math.min(height - 1, Math.max(0, y)) * width + x];
      for (let y = 0; y < height; y++) {
        buffer[y] = sum / (radius * 2 + 1);
        sum += data[Math.min(height - 1, y + radius + 1) * width + x] - data[Math.max(0, y - radius) * width + x];
      }
      for (let y = 0; y < height; y++) data[y * width + x] = buffer[y];
    }
  }
}

/** Zemin dokusunun dünya koordinatına eşlenmesi: kenarı 2 × extent metre olan kare, merkezi (0, centerZ). */
export type GroundFrame = { size: number; extent: number; centerZ: number };

/**
 * Bir bölgenin maskesi: beyaz zemine siyah çokgenler çizilir, okunur ve bulanıklaştırılır (1 açık, 0 gölge).
 * Bölge: dokunun piksel dikdörtgeni [x0, y0, w, h].
 */
function polygonMask(
  frame: GroundFrame,
  region: readonly [number, number, number, number],
  polygons: { points: THREE.Vector2[]; opacity: number }[],
  blur: number,
) {
  const [x0, y0, width, height] = region;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d', { willReadFrequently: true });
  const mask = new Float32Array(width * height).fill(1);
  if (!context) return mask;
  const scale = frame.size / (frame.extent * 2);
  context.fillStyle = '#fff';
  context.fillRect(0, 0, width, height);
  for (const { points, opacity } of polygons) {
    if (points.length < 3) continue;
    context.fillStyle = `rgba(0,0,0,${opacity.toFixed(3)})`;
    context.beginPath();
    points.forEach((point, index) => {
      const px = (point.x + frame.extent) * scale - x0;
      const py = (point.y - frame.centerZ + frame.extent) * scale - y0;
      if (index === 0) context.moveTo(px, py);
      else context.lineTo(px, py);
    });
    context.closePath();
    context.fill();
  }
  const pixels = context.getImageData(0, 0, width, height).data;
  for (let index = 0; index < mask.length; index++) mask[index] = pixels[index * 4] / 255;
  boxBlur(mask, width, height, blur);
  return mask;
}

function toSrgb(value: number) {
  const v = Math.min(1, Math.max(0, value));
  return v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055;
}

/**
 * Zeminin ışık haritası: her piksel için ortam + ay (ay gölgesiyle) + ışıklar (her birinin kendi gölgesiyle),
 * ardından temas karartması. Sonuç sRGB kodlu tuvale yazılır (koyu tonlarda bant oluşmaz).
 */
export function bakeGroundLight(baker: Baker, casters: readonly Caster[], frame: GroundFrame) {
  const { size, extent, centerZ } = frame;
  const metersPerPixel = (extent * 2) / size;
  const pixelsPerMeter = 1 / metersPerPixel;
  const light = new Float32Array(size * size * 3);
  const up = new THREE.Vector3(0, 1, 0);
  const point = new THREE.Vector3();
  const color = new THREE.Color();
  const worldX = (px: number) => (px + 0.5) * metersPerPixel - extent;

  // Ay gölgesi: kutunun köşeleri ay yönünün tersine, yere izdüşürülür.
  const moon = baker.moonDirection;
  const moonPolygons = casters
    .filter((caster) => caster.shadow > 0)
    .map((caster) => ({
      opacity: caster.shadow * 0.85,
      points: convexHull(
        corners(caster).map((corner) => new THREE.Vector2(corner.x - (moon.x / moon.y) * corner.y, corner.z - (moon.z / moon.y) * corner.y)),
      ),
    }));
  const fullRegion = [0, 0, size, size] as const;
  const moonMask = polygonMask(frame, fullRegion, moonPolygons, Math.round(0.35 * pixelsPerMeter));

  // Temas karartması: yapının izi biraz genişletilip geniş bulanıklaştırılır.
  const aoPolygons = casters
    .filter((caster) => caster.ao > 0)
    .map((caster) => {
      const grow = 0.35;
      const { min, max } = caster;
      return {
        opacity: caster.ao * 0.7,
        points: [
          new THREE.Vector2(min.x - grow, min.z - grow),
          new THREE.Vector2(max.x + grow, min.z - grow),
          new THREE.Vector2(max.x + grow, max.z + grow),
          new THREE.Vector2(min.x - grow, max.z + grow),
        ],
      };
    });
  const aoMask = polygonMask(frame, fullRegion, aoPolygons, Math.round(0.9 * pixelsPerMeter));

  for (let py = 0; py < size; py++) {
    for (let px = 0; px < size; px++) {
      const index = py * size + px;
      baker.ambient(up, moonMask[index], color);
      light[index * 3] = color.r;
      light[index * 3 + 1] = color.g;
      light[index * 3 + 2] = color.b;
    }
  }

  // Her ışık yalnızca menzilindeki bölgede, kendi gölge maskesiyle eklenir.
  baker.lights.forEach((source, lightIndex) => {
    const { position, range } = source;
    const x0 = Math.max(0, Math.floor((position.x - range + extent) * pixelsPerMeter));
    const y0 = Math.max(0, Math.floor((position.z - range - centerZ + extent) * pixelsPerMeter));
    const x1 = Math.min(size, Math.ceil((position.x + range + extent) * pixelsPerMeter));
    const y1 = Math.min(size, Math.ceil((position.z + range - centerZ + extent) * pixelsPerMeter));
    const width = x1 - x0;
    const height = y1 - y0;
    if (width <= 0 || height <= 0) return;

    const polygons = casters
      .filter((caster) => caster.shadow > 0 && caster.min.y < position.y - 0.2)
      .map((caster) => ({
        opacity: caster.shadow,
        points: convexHull(
          corners(caster).map((corner) => {
            const y = Math.min(corner.y, position.y - 0.2);
            const t = Math.min(6, position.y / (position.y - y));
            return new THREE.Vector2(position.x + (corner.x - position.x) * t, position.z + (corner.z - position.z) * t);
          }),
        ),
      }));
    const mask = polygonMask(frame, [x0, y0, width, height], polygons, Math.round(0.3 * pixelsPerMeter));
    const { r, g, b } = source.color;

    for (let y = 0; y < height; y++) {
      const z = worldX(y0 + y) + centerZ;
      for (let x = 0; x < width; x++) {
        const visibility = mask[y * width + x];
        if (visibility <= 0.001) continue;
        point.set(worldX(x0 + x), 0, z);
        const amount = baker.lightAmount(lightIndex, point, up) * visibility;
        if (amount === 0) continue;
        const index = ((y0 + y) * size + x0 + x) * 3;
        light[index] += r * amount;
        light[index + 1] += g * amount;
        light[index + 2] += b * amount;
      }
    }
  });

  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const context = canvas.getContext('2d');
  if (context) {
    const image = context.createImageData(size, size);
    for (let index = 0; index < size * size; index++) {
      const occlusion = 1 - (1 - aoMask[index]) * 0.85;
      image.data[index * 4] = toSrgb((light[index * 3] * occlusion) / LIGHTMAP_SCALE) * 255;
      image.data[index * 4 + 1] = toSrgb((light[index * 3 + 1] * occlusion) / LIGHTMAP_SCALE) * 255;
      image.data[index * 4 + 2] = toSrgb((light[index * 3 + 2] * occlusion) / LIGHTMAP_SCALE) * 255;
      image.data[index * 4 + 3] = 255;
    }
    context.putImageData(image, 0, 0);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.ClampToEdgeWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;
  // Işık haritası ana dokuyla aynı UV'yi kullanır (ayrı uv1 kanalı yok).
  texture.channel = 0;
  return texture;
}
