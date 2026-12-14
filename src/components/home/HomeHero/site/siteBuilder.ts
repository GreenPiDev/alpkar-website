import * as THREE from 'three';
import type { Baker, Caster } from './siteLighting';

/**
 * Model kurucusu. Parçalar (kutu, silindir, kiriş…) tek bir geometride birleştirilir, her üçgenin köşelerine pişmiş
 * ışıkla boyanmış renk yazılır. Normal ve UV saklanmaz: ışıksız malzeme yalnızca konum ve renk okur.
 * Düz gölgeli (low-poly) görünüm için normal her üçgenin kendi yüzünden hesaplanır. Yüzler arasında küçük ton farkı ve
 * yere yakın köşelerde çamur kirlenmesi pişer; her köşede ayrıca yüzey dokusunun şiddeti (`aGrain`) saklanır.
 *
 * Hareketli parçalar (vinç kolu, ekskavatör bomu…) kendi kurucusuyla, kendi pivotuna göre yerel koordinatta kurulur.
 * `bakeMatrix` pivotun duruş konumundaki dünya dönüşümüdür: ışık o duruşa göre pişirilir.
 */

export type Paint = THREE.ColorRepresentation;

export type PartOptions = {
  /** Kendinden ışıklı: ışık hesaplanmaz, renk bu çarpanla yazılır. Dokusu ve yıpranması olmaz. */
  emissive?: number;
  /** Yüzey dokusu ve dip kirlenmesinin şiddeti (olağan 1). */
  grain?: number;
  /** Euler dönüşü (derece). */
  rotation?: readonly [number, number, number];
};

type Proto = { positions: Float32Array };

// Ortak ilkel geometriler: indekssiz, birim boyutta; dönüşümle ölçeklenir.
const protoCache = new Map<string, Proto>();

function proto(key: string, create: () => THREE.BufferGeometry): Proto {
  let cached = protoCache.get(key);
  if (!cached) {
    const geometry = create();
    const flat = geometry.index ? geometry.toNonIndexed() : geometry;
    cached = { positions: Float32Array.from(flat.getAttribute('position').array) };
    geometry.dispose();
    flat.dispose();
    protoCache.set(key, cached);
  }
  return cached;
}

const BOX = () => proto('box', () => new THREE.BoxGeometry(1, 1, 1));
const CYLINDER = (segments: number) =>
  proto(`cylinder${segments}`, () => new THREE.CylinderGeometry(0.5, 0.5, 1, segments, 1));
const CONE = (segments: number) => proto(`cone${segments}`, () => new THREE.ConeGeometry(0.5, 1, segments, 1));
const SPHERE = (segments: number) =>
  proto(`sphere${segments}`, () => new THREE.SphereGeometry(0.5, segments, Math.max(3, Math.round(segments * 0.6))));
/** Organik şekil tabanı: birim ikosahedron (indekssiz; ortak köşeler aynı konumdan aynı girintiyi alır). */
const ICOSAHEDRON = (detail: number) => proto(`ico${detail}`, () => new THREE.IcosahedronGeometry(1, detail));
const HEMISPHERE = (segments: number) =>
  proto(`hemisphere${segments}`, () => new THREE.SphereGeometry(0.5, segments, Math.max(2, Math.round(segments * 0.3)), 0, Math.PI * 2, 0, Math.PI / 2));

/** Yıpranma: yerden sıçrayan çamur rengi, ulaştığı yükseklik (m) ve en koyu karışımı; yüzler arası ton farkı. */
const WEAR = { mud: new THREE.Color('#3a3026'), height: 0.9, amount: 0.42, faceJitter: 0.07 };

/** Konumdan tekrarlanabilir 0..1 değer (yüz başına ton farkı, organik şekillerin girintileri). */
export function hash3(x: number, y: number, z: number) {
  const value = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453;
  return value - Math.floor(value);
}

/** Yumuşak 3B değer gürültüsü (0..1). */
export function noise3(x: number, y: number, z: number) {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const iz = Math.floor(z);
  const fx = x - ix;
  const fy = y - iy;
  const fz = z - iz;
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);
  const uz = fz * fz * (3 - 2 * fz);
  const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
  const corner = (dx: number, dy: number, dz: number) => hash3(ix + dx, iy + dy, iz + dz);
  return lerp(
    lerp(lerp(corner(0, 0, 0), corner(1, 0, 0), ux), lerp(corner(0, 1, 0), corner(1, 1, 0), ux), uy),
    lerp(lerp(corner(0, 0, 1), corner(1, 0, 1), ux), lerp(corner(0, 1, 1), corner(1, 1, 1), ux), uy),
    uz,
  );
}

const Y_AXIS = new THREE.Vector3(0, 1, 0);
const tempMatrix = new THREE.Matrix4();
const tempQuaternion = new THREE.Quaternion();
const tempEuler = new THREE.Euler();
const tempScale = new THREE.Vector3();
const tempPosition = new THREE.Vector3();

export type V3 = readonly [number, number, number] | THREE.Vector3;

export function vec(value: V3) {
  return value instanceof THREE.Vector3 ? value.clone() : new THREE.Vector3(value[0], value[1], value[2]);
}

export class Builder {
  private positions: number[] = [];
  private colors: number[] = [];
  private grains: number[] = [];
  private readonly stack: THREE.Matrix4[] = [new THREE.Matrix4()];
  readonly casters: Caster[] = [];
  /** Seçim kutuları (dünya koordinatında): ürün grubunun üstüne gelme ve tıklama bunlarla sınanır. */
  readonly hits: THREE.Box3[] = [];
  private readonly baker: Baker;
  private readonly bakeMatrix: THREE.Matrix4;
  // Her üçgen için tekrar kullanılan geçici değerler.
  private readonly a = new THREE.Vector3();
  private readonly b = new THREE.Vector3();
  private readonly c = new THREE.Vector3();
  private readonly worldA = new THREE.Vector3();
  private readonly worldB = new THREE.Vector3();
  private readonly worldC = new THREE.Vector3();
  private readonly normal = new THREE.Vector3();
  private readonly edge = new THREE.Vector3();
  private readonly albedo = new THREE.Color();
  private readonly worn = new THREE.Color();
  private readonly shaded = new THREE.Color();

  constructor(baker: Baker, bakeMatrix = new THREE.Matrix4()) {
    this.baker = baker;
    this.bakeMatrix = bakeMatrix;
  }

  get vertexCount() {
    return this.positions.length / 3;
  }

  /** Yerel dönüşüm yığını: içindeki her parça bu konum ve y dönüşüyle yerleşir. */
  place(position: V3, yawDegrees: number, draw: () => void, scale = 1) {
    const matrix = new THREE.Matrix4().compose(
      vec(position),
      new THREE.Quaternion().setFromAxisAngle(Y_AXIS, THREE.MathUtils.degToRad(yawDegrees)),
      new THREE.Vector3(scale, scale, scale),
    );
    this.stack.push(this.top.clone().multiply(matrix));
    draw();
    this.stack.pop();
  }

  /** Genel dönüşümle yerleştirme (eğik parçalar için). */
  transform(matrix: THREE.Matrix4, draw: () => void) {
    this.stack.push(this.top.clone().multiply(matrix));
    draw();
    this.stack.pop();
  }

  private get top() {
    return this.stack[this.stack.length - 1];
  }

  /** Yerel noktanın dünya konumu (o anki yığına göre). */
  world(point: V3) {
    return vec(point).applyMatrix4(this.top).applyMatrix4(this.bakeMatrix);
  }

  private addProto(source: Proto, matrix: THREE.Matrix4, paint: Paint, options: PartOptions = {}) {
    const local = tempMatrix.multiplyMatrices(this.top, matrix);
    const positions = source.positions;
    const emissive = options.emissive;
    const grain = emissive === undefined ? (options.grain ?? 1) : 0;
    this.albedo.set(paint);
    const { a, b, c, worldA, worldB, worldC, normal, edge, shaded, worn } = this;
    for (let index = 0; index < positions.length; index += 9) {
      a.fromArray(positions, index).applyMatrix4(local);
      b.fromArray(positions, index + 3).applyMatrix4(local);
      c.fromArray(positions, index + 6).applyMatrix4(local);
      this.positions.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z);
      this.grains.push(grain, grain, grain);
      if (emissive !== undefined) {
        const { r, g, b: blue } = this.albedo;
        for (let corner = 0; corner < 3; corner++) this.colors.push(r * emissive, g * emissive, blue * emissive);
        continue;
      }
      worldA.copy(a).applyMatrix4(this.bakeMatrix);
      worldB.copy(b).applyMatrix4(this.bakeMatrix);
      worldC.copy(c).applyMatrix4(this.bakeMatrix);
      normal.subVectors(worldB, worldA).cross(edge.subVectors(worldC, worldA)).normalize();
      // Yüzler arasında küçük ton farkı: aynı renkli düz yüzeyler kalıptan çıkmış gibi durmasın.
      const jitter =
        1 + (hash3(worldA.x + worldB.x + worldC.x, worldA.y + worldB.y + worldC.y, worldA.z + worldB.z + worldC.z) - 0.5) * 2 * WEAR.faceJitter * grain;
      for (const corner of [worldA, worldB, worldC]) {
        // Dipte çamur: yere yakın köşeler toprak rengine kayar.
        const mud = Math.max(0, 1 - corner.y / WEAR.height);
        worn.copy(this.albedo).lerp(WEAR.mud, mud * mud * WEAR.amount * Math.min(1, grain));
        this.baker.shade(worn, corner, normal, shaded);
        this.colors.push(shaded.r * jitter, shaded.g * jitter, shaded.b * jitter);
      }
    }
  }

  private matrixFor(position: V3, size: V3, rotation?: readonly [number, number, number]) {
    tempEuler.set(
      THREE.MathUtils.degToRad(rotation?.[0] ?? 0),
      THREE.MathUtils.degToRad(rotation?.[1] ?? 0),
      THREE.MathUtils.degToRad(rotation?.[2] ?? 0),
    );
    tempQuaternion.setFromEuler(tempEuler);
    return new THREE.Matrix4().compose(vec(position), tempQuaternion, vec(size));
  }

  /** Kutu: boyutlar ve merkez. Tabanı yere oturtmak için y = h / 2 verilir. */
  box(size: V3, position: V3, paint: Paint, options?: PartOptions) {
    this.addProto(BOX(), this.matrixFor(position, size, options?.rotation), paint, options);
  }

  /** Dikey silindir: yarıçap, boy, merkez. */
  cylinder(radius: number, height: number, position: V3, paint: Paint, options?: PartOptions & { segments?: number; radiusTop?: number }) {
    const segments = options?.segments ?? 8;
    if (options?.radiusTop !== undefined && options.radiusTop !== radius) {
      // Konik silindir önbelleğe alınmaz, nadiren kullanılır.
      const key = `taper${segments}-${(options.radiusTop / radius).toFixed(3)}`;
      const ratio = options.radiusTop / radius;
      const source = proto(key, () => new THREE.CylinderGeometry(0.5 * ratio, 0.5, 1, segments, 1));
      this.addProto(source, this.matrixFor(position, [radius * 2, height, radius * 2], options.rotation), paint, options);
      return;
    }
    this.addProto(CYLINDER(segments), this.matrixFor(position, [radius * 2, height, radius * 2], options?.rotation), paint, options);
  }

  cone(radius: number, height: number, position: V3, paint: Paint, options?: PartOptions & { segments?: number }) {
    this.addProto(CONE(options?.segments ?? 8), this.matrixFor(position, [radius * 2, height, radius * 2], options?.rotation), paint, options);
  }

  sphere(radius: number, position: V3, paint: Paint, options?: PartOptions & { segments?: number }) {
    this.addProto(SPHERE(options?.segments ?? 8), this.matrixFor(position, [radius * 2, radius * 2, radius * 2], options?.rotation), paint, options);
  }

  hemisphere(radius: number, position: V3, paint: Paint, options?: PartOptions & { segments?: number }) {
    this.addProto(HEMISPHERE(options?.segments ?? 8), this.matrixFor(position, [radius * 2, radius * 2, radius * 2], options?.rotation), paint, options);
  }

  /**
   * Organik kütle (toprak yığını, kaya, ağaç tacı): gürültüyle girintilenmiş ikosahedron. size: yarı boyutlar,
   * position: merkez. roughness: girinti oranı; flat: verilen yerel yükseklikten aşağısı düzlenir (yığının tabanı).
   */
  blob(
    size: V3,
    position: V3,
    paint: Paint,
    options?: PartOptions & { detail?: number; roughness?: number; seed?: number; flat?: number },
  ) {
    const detail = options?.detail ?? 1;
    const roughness = options?.roughness ?? 0.3;
    const seed = options?.seed ?? 0;
    const flat = options?.flat;
    const source = ICOSAHEDRON(detail).positions;
    const shaped = new Float32Array(source.length);
    for (let index = 0; index < source.length; index += 3) {
      const x = source[index];
      const y = source[index + 1];
      const z = source[index + 2];
      const bump = noise3(x * 1.6 + seed * 3.1, y * 1.6 + seed, z * 1.6 - seed * 1.7) * 0.7 + noise3(x * 3.4 - seed, y * 3.4, z * 3.4 + seed) * 0.3;
      const radius = 1 + (bump - 0.5) * 2 * roughness;
      shaped[index] = x * radius;
      shaped[index + 1] = flat === undefined ? y * radius : Math.max(flat, y * radius);
      shaped[index + 2] = z * radius;
    }
    this.addProto({ positions: shaped }, this.matrixFor(position, size, options?.rotation), paint, options);
  }

  /** İki nokta arasında kare kesitli kiriş (kafes elemanları, korkuluklar). */
  beam(from: V3, to: V3, thickness: number, paint: Paint, options?: PartOptions & { depth?: number }) {
    this.between(BOX(), from, to, thickness, options?.depth ?? thickness, paint, options);
  }

  /** İki nokta arasında yuvarlak çubuk (borular, direkler). */
  rod(from: V3, to: V3, radius: number, paint: Paint, options?: PartOptions & { segments?: number }) {
    this.between(CYLINDER(options?.segments ?? 6), from, to, radius * 2, radius * 2, paint, options);
  }

  private between(source: Proto, from: V3, to: V3, width: number, depth: number, paint: Paint, options?: PartOptions) {
    const start = vec(from);
    const end = vec(to);
    const direction = end.clone().sub(start);
    const length = direction.length();
    if (length < 1e-4) return;
    tempQuaternion.setFromUnitVectors(Y_AXIS, direction.divideScalar(length));
    tempPosition.addVectors(start, end).multiplyScalar(0.5);
    tempScale.set(width, length, depth);
    this.addProto(source, new THREE.Matrix4().compose(tempPosition, tempQuaternion, tempScale), paint, options);
  }

  /** Hazır bir geometriyi (ör. ExtrudeGeometry) ekler; geometri burada atılmaz. */
  geometry(geometry: THREE.BufferGeometry, matrix: THREE.Matrix4, paint: Paint, options?: PartOptions) {
    const flat = geometry.index ? geometry.toNonIndexed() : geometry;
    this.addProto({ positions: flat.getAttribute('position').array as Float32Array }, matrix, paint, options);
    if (flat !== geometry) flat.dispose();
  }

  /**
   * Zemine gölge düşüren kutu (yerel koordinatta merkez ve boyut). shadow: projektör ve ay gölgesinin koyuluğu
   * (kafes yapılarda düşük), ao: dibindeki temas karartması.
   */
  shadowBox(size: V3, position: V3, shadow = 1, ao = 1) {
    const s = vec(size).multiplyScalar(0.5);
    const p = vec(position);
    const min = new THREE.Vector3(Infinity, Infinity, Infinity);
    const max = new THREE.Vector3(-Infinity, -Infinity, -Infinity);
    for (const x of [-1, 1]) for (const y of [-1, 1]) for (const z of [-1, 1]) {
      const corner = this.world([p.x + s.x * x, p.y + s.y * y, p.z + s.z * z]);
      min.min(corner);
      max.max(corner);
    }
    this.casters.push({ min, max: max.setY(Math.max(max.y, 0.05)), shadow, ao });
  }

  /**
   * Seçim kutusu (yerel koordinatta merkez ve boyut). İnce parçalardan kurulu modellerde (kafes, izolatör) de
   * imlecin tutunacağı dolu bir hacim verir.
   */
  hitBox(size: V3, position: V3) {
    const s = vec(size).multiplyScalar(0.5);
    const p = vec(position);
    const box = new THREE.Box3();
    for (const x of [-1, 1]) for (const y of [-1, 1]) for (const z of [-1, 1]) box.expandByPoint(this.world([p.x + s.x * x, p.y + s.y * y, p.z + s.z * z]));
    this.hits.push(box);
  }

  build() {
    if (this.positions.length === 0) return null;
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(this.positions, 3));
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(this.colors, 3));
    geometry.setAttribute('aGrain', new THREE.Float32BufferAttribute(this.grains, 1));
    geometry.computeBoundingSphere();
    this.positions = [];
    this.colors = [];
    this.grains = [];
    return geometry;
  }
}

/** Sarkan iletken: iki nokta arasında, ortası `sag` kadar aşağıda parabolik eğri. */
export function catenary(from: THREE.Vector3, to: THREE.Vector3, sag: number, segments: number) {
  const points: THREE.Vector3[] = [];
  for (let index = 0; index <= segments; index++) {
    const u = index / segments;
    points.push(from.clone().lerp(to, u).setY(THREE.MathUtils.lerp(from.y, to.y, u) - 4 * sag * u * (1 - u)));
  }
  return points;
}
