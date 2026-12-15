import * as THREE from 'three';
import { DETAIL, type Finish, FINISHES, finishOf } from './siteConfig';
import type { Baker, Caster } from './siteLighting';

/**
 * Model kurucusu. Parçalar (kutu, silindir, kiriş…) tek bir geometride birleştirilir, her köşeye pişmiş ışıkla boyanmış
 * renk yazılır; malzeme ışıksız çizilir, sahnede gerçek zamanlı ışık yoktur.
 *
 * Köşede renkten başka, ekran kartının yansımayı ve yakın plan ayrıntısını hesaplaması için sıkıştırılmış veriler durur:
 * - normal (Int8): kutularda yüz normali (keskin kenar), silindir, koni, küre ve izolatör eteğinde yumuşak normal
 *   (köşeli değil, yuvarlak gölgelenir); organik kütlelerde ikisinin karışımı.
 * - aLight (Int8): pişirme sırasında yüzeye gelen ışığın ağırlıklı yönü ve şiddeti. Yansıma bu yönle hesaplanır.
 * - aSurface (Uint8): doku şiddeti, yansıtma, parlaklık, kenar aşınması (yüzey türü boya renginden, `finishOf`).
 * - aEdge (Float32): yüzün içindeki konum ve yüzün ölçüsü (metre). Shader buradan kenara uzaklığı bulur: yakın planda
 *   pah, aşınma ve dipte kir. Kenarı olmayan yüzeylerde (küre, yığın) değerler çok büyüktür.
 * Yüzler arasında küçük ton farkı ve yere yakın köşelerde çamur kirlenmesi de pişer.
 *
 * Ayrıntı katmanı (`detail`): küçük parçalar (cıvata, menteşe…) bölge bölge ayrı geometrilere gider, kamera yakınken
 * çizilir (`DETAIL`). Hareketli parçalar (vinç kolu, ekskavatör bomu…) kendi kurucusuyla, kendi pivotuna göre yerel
 * koordinatta kurulur; `bakeMatrix` pivotun duruş konumundaki dünya dönüşümüdür, ışık o duruşa göre pişirilir.
 */

export type Paint = THREE.ColorRepresentation;

export type PartOptions = {
  /** Kendinden ışıklı: ışık hesaplanmaz, renk bu çarpanla yazılır. Dokusu, yansıması ve yıpranması olmaz. */
  emissive?: number;
  /** Yüzey dokusu ve dip kirlenmesinin şiddeti (olağan 1). */
  grain?: number;
  /** Yüzey türü; verilmezse boya renginden çıkarılır. */
  finish?: Finish;
  /** Euler dönüşü (derece). */
  rotation?: readonly [number, number, number];
};

/** box: kenarları yüz koordinatından; cylinder: yalnızca kapak kenarları; other: kenar yok. */
type ProtoKind = 'box' | 'cylinder' | 'other';
/** smoothness: köşe normalinin yüz normalinden yumuşak normale ne kadar kaydığı (0 keskin, 1 yuvarlak). */
type Proto = { positions: Float32Array; normals: Float32Array; kind: ProtoKind; smoothness: number };

// Ortak ilkel geometriler: indekssiz, birim boyutta; dönüşümle ölçeklenir.
const protoCache = new Map<string, Proto>();

function proto(key: string, create: () => THREE.BufferGeometry, kind: ProtoKind, smoothness: number): Proto {
  let cached = protoCache.get(key);
  if (!cached) {
    const geometry = create();
    const flat = geometry.index ? geometry.toNonIndexed() : geometry;
    if (!flat.getAttribute('normal')) flat.computeVertexNormals();
    cached = {
      positions: Float32Array.from(flat.getAttribute('position').array),
      normals: Float32Array.from(flat.getAttribute('normal').array),
      kind,
      smoothness,
    };
    geometry.dispose();
    flat.dispose();
    protoCache.set(key, cached);
  }
  return cached;
}

const BOX = () => proto('box', () => new THREE.BoxGeometry(1, 1, 1), 'box', 0);
const CYLINDER = (segments: number) => proto(`cylinder${segments}`, () => new THREE.CylinderGeometry(0.5, 0.5, 1, segments, 1), 'cylinder', 1);
const CONE = (segments: number) => proto(`cone${segments}`, () => new THREE.ConeGeometry(0.5, 1, segments, 1), 'other', 1);
const SPHERE = (segments: number) =>
  proto(`sphere${segments}`, () => new THREE.SphereGeometry(0.5, segments, Math.max(3, Math.round(segments * 0.6))), 'other', 1);
/** Organik şekil tabanı: birim ikosahedron (indekssiz; ortak köşeler aynı konumdan aynı girintiyi alır). */
const ICOSAHEDRON = (detail: number) => proto(`ico${detail}`, () => new THREE.IcosahedronGeometry(1, detail), 'other', 0.6);
const HEMISPHERE = (segments: number) =>
  proto(
    `hemisphere${segments}`,
    () => new THREE.SphereGeometry(0.5, segments, Math.max(2, Math.round(segments * 0.3)), 0, Math.PI * 2, 0, Math.PI / 2),
    'other',
    1,
  );
/**
 * İzolatör eteği: birim yükseklik ve çapta döner profil. Üstü gövdeden dışa eğimli iner, kenarı kalınca, altında damlalık
 * çıkıntısı; yukarısı +y. Düz disk yerine gerçek eteğin silüeti ve ışıkta yuvarlak gölgelenmesi.
 */
const SHED = () =>
  proto(
    'shed',
    () =>
      new THREE.LatheGeometry(
        [
          new THREE.Vector2(0.17, 0.5),
          new THREE.Vector2(0.5, -0.12),
          new THREE.Vector2(0.49, -0.3),
          new THREE.Vector2(0.4, -0.4),
          new THREE.Vector2(0.17, -0.5),
        ],
        9,
      ),
    'other',
    1,
  );

/** Yıpranma: yerden sıçrayan çamur rengi, ulaştığı yükseklik (m) ve en koyu karışımı; yüzler arası ton farkı. */
const WEAR = { mud: new THREE.Color('#3a3026'), height: 0.9, amount: 0.42, faceJitter: 0.07 };
/** Kenarı olmayan yüzeyde yüz koordinatı: kenara uzaklık hiçbir zaman küçülmez. */
const NO_EDGE = 1000;
const NO_FINISH = { reflect: 0, gloss: 0, wear: 0 };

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
const tempWorld = new THREE.Matrix4();
const tempQuaternion = new THREE.Quaternion();
const tempEuler = new THREE.Euler();
const tempScale = new THREE.Vector3();
const tempPosition = new THREE.Vector3();

export type V3 = readonly [number, number, number] | THREE.Vector3;

export function vec(value: V3) {
  return value instanceof THREE.Vector3 ? value.clone() : new THREE.Vector3(value[0], value[1], value[2]);
}

/** Bir geometrinin köşe verileri; `toGeometry` sıkıştırılmış özniteliklerle BufferGeometry kurar. */
class Chunk {
  positions: number[] = [];
  colors: number[] = [];
  normals: number[] = [];
  lights: number[] = [];
  surfaces: number[] = [];
  edges: number[] = [];

  get vertexCount() {
    return this.positions.length / 3;
  }

  toGeometry() {
    if (this.positions.length === 0) return null;
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(this.positions, 3));
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(this.colors, 3));
    geometry.setAttribute('normal', new THREE.Int8BufferAttribute(Int8Array.from(this.normals), 3, true));
    geometry.setAttribute('aLight', new THREE.Int8BufferAttribute(Int8Array.from(this.lights), 4, true));
    geometry.setAttribute('aSurface', new THREE.Uint8BufferAttribute(Uint8Array.from(this.surfaces), 4, true));
    geometry.setAttribute('aEdge', new THREE.Float32BufferAttribute(this.edges, 4));
    geometry.computeBoundingSphere();
    return geometry;
  }
}

const toByte = (value: number) => Math.round(THREE.MathUtils.clamp(value, -1, 1) * 127);

export class Builder {
  private main = new Chunk();
  /** Ayrıntı katmanının bölgeleri (anahtar: bölge hücresi). */
  private details = new Map<string, Chunk>();
  private detailDepth = 0;
  private readonly stack: THREE.Matrix4[] = [new THREE.Matrix4()];
  readonly casters: Caster[] = [];
  /** Seçim kutuları (dünya koordinatında): ürün grubunun üstüne gelme ve tıklama bunlarla sınanır. */
  readonly hits: THREE.Box3[] = [];
  private readonly baker: Baker;
  private readonly bakeMatrix: THREE.Matrix4;
  // Her üçgen için tekrar kullanılan geçici değerler.
  private readonly corners = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  private readonly worldCorners = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  private readonly protoPoint = new THREE.Vector3();
  private readonly protoNormal = new THREE.Vector3();
  private readonly faceLocal = new THREE.Vector3();
  private readonly faceWorld = new THREE.Vector3();
  private readonly normalLocal = new THREE.Vector3();
  private readonly normalWorld = new THREE.Vector3();
  private readonly edge = new THREE.Vector3();
  private readonly localNormalMatrix = new THREE.Matrix3();
  private readonly worldNormalMatrix = new THREE.Matrix3();
  private readonly protoScale = new THREE.Vector3();
  private readonly light = new THREE.Vector4();
  private readonly albedo = new THREE.Color();
  private readonly worn = new THREE.Color();
  private readonly shaded = new THREE.Color();

  constructor(baker: Baker, bakeMatrix = new THREE.Matrix4()) {
    this.baker = baker;
    this.bakeMatrix = bakeMatrix;
  }

  get vertexCount() {
    let count = this.main.vertexCount;
    for (const chunk of this.details.values()) count += chunk.vertexCount;
    return count;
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

  /** Eğik yerleştirme: konum ve Euler dönüşü (derece). Yerde hafif yatık duran nesneler için. */
  placeTilted(position: V3, rotation: readonly [number, number, number], draw: () => void) {
    tempEuler.set(...(rotation.map((value) => THREE.MathUtils.degToRad(value)) as [number, number, number]));
    const matrix = new THREE.Matrix4().compose(vec(position), new THREE.Quaternion().setFromEuler(tempEuler), new THREE.Vector3(1, 1, 1));
    this.transform(matrix, draw);
  }

  /** Genel dönüşümle yerleştirme (eğik parçalar için). */
  transform(matrix: THREE.Matrix4, draw: () => void) {
    this.stack.push(this.top.clone().multiply(matrix));
    draw();
    this.stack.pop();
  }

  /** İçindeki parçalar ayrıntı katmanına gider: yalnızca kamera yakınken çizilir (`DETAIL`). */
  detail(draw: () => void) {
    this.detailDepth++;
    draw();
    this.detailDepth--;
  }

  private get top() {
    return this.stack[this.stack.length - 1];
  }

  /** Yerel noktanın dünya konumu (o anki yığına göre). */
  world(point: V3) {
    return vec(point).applyMatrix4(this.top).applyMatrix4(this.bakeMatrix);
  }

  /** Üçgenin gideceği geometri: olağan parçalar ana geometriye, ayrıntılar ağırlık merkezinin bölgesine. */
  private chunkFor(a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3) {
    if (this.detailDepth === 0) return this.main;
    const cell = DETAIL.cell;
    const key = `${Math.floor((a.x + b.x + c.x) / 3 / cell)},${Math.floor((a.z + b.z + c.z) / 3 / cell)}`;
    let chunk = this.details.get(key);
    if (!chunk) {
      chunk = new Chunk();
      this.details.set(key, chunk);
    }
    return chunk;
  }

  private addProto(source: Proto, matrix: THREE.Matrix4, paint: Paint, options: PartOptions = {}) {
    const local = tempMatrix.multiplyMatrices(this.top, matrix);
    const world = tempWorld.multiplyMatrices(this.bakeMatrix, local);
    this.localNormalMatrix.getNormalMatrix(local);
    this.worldNormalMatrix.getNormalMatrix(world);
    // Birim parçanın eksenleri boyunca gerçek ölçüsü (m): yüz koordinatı metreye bu ölçeklerle çevrilir.
    const e = local.elements;
    const scale = this.protoScale.set(Math.hypot(e[0], e[1], e[2]), Math.hypot(e[4], e[5], e[6]), Math.hypot(e[8], e[9], e[10]));
    // Parçanın y ekseni dünyada yukarı bakıyorsa yan yüzlerin dibi gerçekten "dip"tir: orada kir birikir.
    const w = world.elements;
    const upright = w[5] / (Math.hypot(w[4], w[5], w[6]) || 1) > 0.7;

    const positions = source.positions;
    const normals = source.normals;
    const emissive = options.emissive;
    const grain = emissive === undefined ? (options.grain ?? 1) : 0;
    const finish = emissive === undefined ? FINISHES[options.finish ?? finishOf(paint)] : NO_FINISH;
    const surface = [Math.round(Math.min(1, grain / 2) * 255), Math.round(finish.reflect * 255), Math.round(finish.gloss * 255), Math.round(finish.wear * 255)];
    const smoothness = source.smoothness;
    this.albedo.set(paint);
    const { corners, worldCorners, protoPoint, protoNormal, faceLocal, faceWorld, normalLocal, normalWorld, edge, light, shaded, worn } = this;

    // Yuvarlak yüzeylerde ton farkı parça başına (yüz başına olursa köşeli görünür).
    let jitter = 1;
    if (smoothness > 0) {
      const origin = protoPoint.set(0, 0, 0).applyMatrix4(world);
      jitter = 1 + (hash3(origin.x, origin.y, origin.z) - 0.5) * 2 * WEAR.faceJitter * grain;
    }

    for (let index = 0; index < positions.length; index += 9) {
      for (let corner = 0; corner < 3; corner++) {
        corners[corner].fromArray(positions, index + corner * 3).applyMatrix4(local);
        worldCorners[corner].copy(corners[corner]).applyMatrix4(this.bakeMatrix);
      }
      const [a, b, c] = corners;
      const [worldA, worldB, worldC] = worldCorners;
      faceLocal.subVectors(b, a).cross(edge.subVectors(c, a)).normalize();
      faceWorld.subVectors(worldB, worldA).cross(edge.subVectors(worldC, worldA)).normalize();
      const chunk = this.chunkFor(worldA, worldB, worldC);
      if (smoothness === 0) {
        // Yüzler arasında küçük ton farkı: aynı renkli düz yüzeyler kalıptan çıkmış gibi durmasın.
        jitter =
          1 + (hash3(worldA.x + worldB.x + worldC.x, worldA.y + worldB.y + worldC.y, worldA.z + worldB.z + worldC.z) - 0.5) * 2 * WEAR.faceJitter * grain;
      }

      for (let corner = 0; corner < 3; corner++) {
        const offset = index + corner * 3;
        const point = corners[corner];
        const worldPoint = worldCorners[corner];
        protoNormal.fromArray(normals, offset);
        if (smoothness > 0) {
          normalLocal.copy(protoNormal).applyMatrix3(this.localNormalMatrix).normalize();
          normalWorld.copy(protoNormal).applyMatrix3(this.worldNormalMatrix).normalize();
          if (smoothness < 1) {
            normalLocal.lerp(faceLocal, 1 - smoothness).normalize();
            normalWorld.lerp(faceWorld, 1 - smoothness).normalize();
          }
        } else {
          normalLocal.copy(faceLocal);
          normalWorld.copy(faceWorld);
        }
        chunk.positions.push(point.x, point.y, point.z);
        chunk.normals.push(toByte(normalLocal.x), toByte(normalLocal.y), toByte(normalLocal.z));
        chunk.surfaces.push(surface[0], surface[1], surface[2], surface[3]);

        if (emissive !== undefined) {
          const { r, g, b: blue } = this.albedo;
          chunk.colors.push(r * emissive, g * emissive, blue * emissive);
          chunk.lights.push(0, 0, 0, 0);
          chunk.edges.push(NO_EDGE / 2, NO_EDGE / 2, NO_EDGE, -NO_EDGE);
          continue;
        }

        // Dipte çamur: yere yakın köşeler toprak rengine kayar.
        const mud = Math.max(0, 1 - worldPoint.y / WEAR.height);
        worn.copy(this.albedo).lerp(WEAR.mud, mud * mud * WEAR.amount * Math.min(1, grain));
        this.baker.shade(worn, worldPoint, normalWorld, shaded, light);
        chunk.colors.push(shaded.r * jitter, shaded.g * jitter, shaded.b * jitter);
        chunk.lights.push(toByte(light.x), toByte(light.y), toByte(light.z), toByte(light.w));

        protoPoint.fromArray(positions, offset);
        pushEdge(chunk.edges, source.kind, protoPoint, protoNormal, scale, upright);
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
      const ratio = options.radiusTop / radius;
      const source = proto(`taper${segments}-${ratio.toFixed(3)}`, () => new THREE.CylinderGeometry(0.5 * ratio, 0.5, 1, segments, 1), 'cylinder', 1);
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

  /** İzolatör eteği: iki nokta arasında (from altta, to üstte), çapı radius × 2. */
  shed(from: V3, to: V3, radius: number, paint: Paint, options?: PartOptions) {
    this.between(SHED(), from, to, radius * 2, radius * 2, paint, options);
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
    const base = ICOSAHEDRON(detail);
    const source = base.positions;
    const shaped = new Float32Array(source.length);
    const normals = new Float32Array(source.length);
    for (let index = 0; index < source.length; index += 3) {
      const x = source[index];
      const y = source[index + 1];
      const z = source[index + 2];
      const bump = noise3(x * 1.6 + seed * 3.1, y * 1.6 + seed, z * 1.6 - seed * 1.7) * 0.7 + noise3(x * 3.4 - seed, y * 3.4, z * 3.4 + seed) * 0.3;
      const radius = 1 + (bump - 0.5) * 2 * roughness;
      const flattened = flat !== undefined && y * radius < flat;
      shaped[index] = x * radius;
      shaped[index + 1] = flattened ? (flat as number) : y * radius;
      shaped[index + 2] = z * radius;
      // Yumuşak normal: merkezden dışa (taban düzlemde aşağı); yüz normaliyle karışarak girintiler okunur kalır.
      normals[index] = flattened ? 0 : x;
      normals[index + 1] = flattened ? -1 : y;
      normals[index + 2] = flattened ? 0 : z;
    }
    this.addProto({ positions: shaped, normals, kind: 'other', smoothness: base.smoothness }, this.matrixFor(position, size, options?.rotation), paint, options);
  }

  /** İki nokta arasında kare kesitli kiriş (kafes elemanları, korkuluklar). */
  beam(from: V3, to: V3, thickness: number, paint: Paint, options?: PartOptions & { depth?: number }) {
    this.between(BOX(), from, to, thickness, options?.depth ?? thickness, paint, options);
  }

  /** İki nokta arasında yuvarlak çubuk (borular, direkler). */
  rod(from: V3, to: V3, radius: number, paint: Paint, options?: PartOptions & { segments?: number }) {
    this.between(CYLINDER(options?.segments ?? 6), from, to, radius * 2, radius * 2, paint, options);
  }

  /**
   * Kablo ya da hortum: noktalardan geçen yumuşak eğri boyunca yuvarlak kesit. Düz çubuk yerine doğal bükümlü durur;
   * parça sayısı eğrinin uzunluğuna göredir (step m'de bir).
   */
  cable(points: readonly V3[], radius: number, paint: Paint, options?: PartOptions & { segments?: number; step?: number }) {
    if (points.length < 2) return;
    const curve = new THREE.CatmullRomCurve3(points.map(vec), false, 'centripetal');
    const count = Math.max(2, Math.ceil(curve.getLength() / (options?.step ?? 0.35)));
    const samples = curve.getSpacedPoints(count);
    for (let index = 0; index < samples.length - 1; index++) {
      // Komşu parçalar biraz örtüşür: bükümde aralık görünmesin.
      const from = samples[index];
      const to = samples[index + 1];
      const overlap = to.clone().sub(from).multiplyScalar(0.08);
      this.rod(from.clone().sub(overlap), to.clone().add(overlap), radius, paint, { segments: options?.segments ?? 6, ...options });
    }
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

  /**
   * Hazır bir geometriyi (ör. ExtrudeGeometry) ekler; geometri burada atılmaz. Kenar işlenmez; smoothness verilmezse
   * düz gölgelenir (verilirse geometrinin kendi normalleriyle yumuşar).
   */
  geometry(geometry: THREE.BufferGeometry, matrix: THREE.Matrix4, paint: Paint, options?: PartOptions & { smoothness?: number }) {
    const flat = geometry.index ? geometry.toNonIndexed() : geometry.clone();
    if (!flat.getAttribute('normal')) flat.computeVertexNormals();
    this.addProto(
      {
        positions: flat.getAttribute('position').array as Float32Array,
        normals: flat.getAttribute('normal').array as Float32Array,
        kind: 'other',
        smoothness: options?.smoothness ?? 0,
      },
      matrix,
      paint,
      options,
    );
    flat.dispose();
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

  /** Ana geometri (yoksa null). Kurucunun verileri boşaltılır. */
  build() {
    const geometry = this.main.toGeometry();
    this.main = new Chunk();
    return geometry;
  }

  /** Ayrıntı katmanının bölge geometrileri. */
  buildDetails() {
    const geometries: THREE.BufferGeometry[] = [];
    for (const chunk of this.details.values()) {
      const geometry = chunk.toGeometry();
      if (geometry) geometries.push(geometry);
    }
    this.details = new Map();
    return geometries;
  }
}

/**
 * Köşenin yüz koordinatı (metre): (u, v, yüzün u ölçüsü, v ölçüsü). v ekseni yan yüzlerde parçanın y eksenidir;
 * ölçünün işareti eksi ise yüzün dibi gerçek dip değildir (üst yüz, yatık parça), orada kir birikmez.
 * p: birim parçadaki konum (±0,5), n: birim parçadaki normal, scale: parçanın eksen ölçüleri.
 */
function pushEdge(out: number[], kind: ProtoKind, p: THREE.Vector3, n: THREE.Vector3, scale: THREE.Vector3, upright: boolean) {
  if (kind === 'box') {
    const ax = Math.abs(n.x);
    const ay = Math.abs(n.y);
    const az = Math.abs(n.z);
    if (ay >= ax && ay >= az) {
      out.push((p.x + 0.5) * scale.x, (p.z + 0.5) * scale.z, scale.x, -scale.z);
    } else if (ax >= az) {
      out.push((p.z + 0.5) * scale.z, (p.y + 0.5) * scale.y, scale.z, upright ? scale.y : -scale.y);
    } else {
      out.push((p.x + 0.5) * scale.x, (p.y + 0.5) * scale.y, scale.x, upright ? scale.y : -scale.y);
    }
    return;
  }
  if (kind === 'cylinder') {
    if (Math.abs(n.y) > 0.9) {
      // Kapak: merkezden uzaklık r ise u = R + r, ölçü 2R; kenara uzaklık R - r olur.
      const radius = Math.hypot(p.x, p.z);
      out.push((0.5 + radius) * scale.x, NO_EDGE / 2, scale.x, -NO_EDGE);
    } else {
      out.push(NO_EDGE / 2, (p.y + 0.5) * scale.y, NO_EDGE, upright ? scale.y : -scale.y);
    }
    return;
  }
  out.push(NO_EDGE / 2, NO_EDGE / 2, NO_EDGE, -NO_EDGE);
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
