import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { ACCENT, CURRENT, SKY } from './siteConfig';

/**
 * Işık efektleri: hepsi toplamalı (additive) karışımla, derinliğe yazmadan çizilir ve tek çağrıda toplanır.
 * - Hale noktaları: lambalar, uyarı ışıkları, kaynak ışığı, uzak şehir. Yanıp sönme ve titreme shader'da.
 * - Projektör konileri: havadaki ışık hüzmesi (görünüşe göre ortası parlak, kenarı yumuşak), içinde yavaşça kayan
 *   pus dalgaları ve süzülen toz zerreleri.
 * - Akım: hatlar boyunca vurgu renginde akan darbeler (sayfa geçişindeki "Akım" hattının sahnedeki karşılığı).
 */

const OUTPUT = /* glsl */ `
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
`;

/** Hale türü: sabit (projektörler, dalgalanmada titrer), kısa çakma, yavaş nabız, kaynak titremesi, hep sabit. */
export const GLOW = { steady: 0, flash: 1, pulse: 2, weld: 3, constant: 4 } as const;

export type GlowSpec = {
  position: THREE.Vector3;
  color: THREE.ColorRepresentation;
  /** Halenin dünya boyutu (metre). */
  size: number;
  strength?: number;
  kind?: (typeof GLOW)[keyof typeof GLOW];
  /** Yanıp sönme periyodu (sn) ve faz (0..1). */
  period?: number;
  phase?: number;
};

export function createGlowMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      // Ekran yüksekliği (piksel) / (2 · tan(fov / 2)): dünya boyutunu piksele çevirir.
      uScale: { value: 600 },
      uSteady: { value: 1 },
      uWeld: { value: 0 },
    },
    vertexShader: /* glsl */ `
      uniform float uTime;
      uniform float uScale;
      uniform float uSteady;
      uniform float uWeld;
      attribute vec3 aColor;
      attribute float aSize;
      attribute vec3 aBlink;
      varying vec3 vColor;
      float hash(float n) { return fract(sin(n) * 43758.5453); }
      void main() {
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * mv;
        float on = 1.0;
        float t = fract(uTime / max(aBlink.y, 0.001) + aBlink.z);
        if (aBlink.x < 0.5) on = uSteady;
        else if (aBlink.x < 1.5) on = smoothstep(0.0, 0.03, t) * (1.0 - smoothstep(0.12, 0.2, t));
        else if (aBlink.x < 2.5) on = 0.06 + 0.94 * pow(0.5 + 0.5 * cos(6.2831853 * t), 6.0);
        else if (aBlink.x < 3.5) on = uWeld * (0.4 + 0.6 * hash(floor(uTime * 24.0) + aBlink.z * 17.0));
        vColor = aColor * on;
        gl_PointSize = on > 0.002 ? aSize * uScale / max(-mv.z, 0.1) : 0.0;
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec3 vColor;
      void main() {
        vec2 p = gl_PointCoord * 2.0 - 1.0;
        float d = dot(p, p);
        if (d > 1.0) discard;
        float glow = exp(-d * 8.0) * 0.5 + exp(-d * 55.0) * 1.8;
        gl_FragColor = vec4(vColor * glow, 1.0);
        ${OUTPUT}
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
}

export function createGlowPoints(specs: readonly GlowSpec[], material: THREE.ShaderMaterial) {
  const positions = new Float32Array(specs.length * 3);
  const colors = new Float32Array(specs.length * 3);
  const sizes = new Float32Array(specs.length);
  const blinks = new Float32Array(specs.length * 3);
  const color = new THREE.Color();
  specs.forEach((spec, index) => {
    spec.position.toArray(positions, index * 3);
    color.set(spec.color).multiplyScalar(spec.strength ?? 1).toArray(colors, index * 3);
    sizes[index] = spec.size;
    blinks[index * 3] = spec.kind ?? GLOW.steady;
    blinks[index * 3 + 1] = spec.period ?? 1;
    blinks[index * 3 + 2] = spec.phase ?? 0;
  });
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('aColor', new THREE.BufferAttribute(colors, 3));
  geometry.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
  geometry.setAttribute('aBlink', new THREE.BufferAttribute(blinks, 3));
  const points = new THREE.Points(geometry, material);
  // Halelerin bir kısmı ekran dışından taşar; sınır küresi küçük kalınca yanlışlıkla elenmesinler.
  points.frustumCulled = false;
  points.renderOrder = 3;
  return points;
}

/** Projektör konileri: lambadan hedefe, her ışık için bir koni, tek geometride. */
export function createLightCones(beams: readonly { from: THREE.Vector3; to: THREE.Vector3; angle: number }[]) {
  const up = new THREE.Vector3(0, 1, 0);
  const geometries = beams.map(({ from, to, angle }) => {
    const axis = from.clone().sub(to);
    const height = axis.length();
    const radius = height * Math.tan(THREE.MathUtils.degToRad(angle));
    const geometry = new THREE.ConeGeometry(radius, height, 28, 1, true);
    const matrix = new THREE.Matrix4().compose(
      from.clone().add(to).multiplyScalar(0.5),
      new THREE.Quaternion().setFromUnitVectors(up, axis.normalize()),
      new THREE.Vector3(1, 1, 1),
    );
    geometry.applyMatrix4(matrix);
    return geometry;
  });
  const merged = mergeGeometries(geometries) ?? new THREE.BufferGeometry();
  geometries.forEach((geometry) => geometry.dispose());
  const material = new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: new THREE.Color('#ffcf94') },
      uIntensity: { value: 0.085 },
      uTime: { value: 0 },
      uFogNear: { value: SKY.fogNear },
      uFogFar: { value: SKY.fogFar },
    },
    vertexShader: /* glsl */ `
      varying float vAlong;
      varying float vFacing;
      varying float vDepth;
      varying vec3 vWorld;
      void main() {
        vAlong = uv.y;
        vWorld = (modelMatrix * vec4(position, 1.0)).xyz;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vec3 n = normalize(normalMatrix * normal);
        vFacing = abs(dot(n, normalize(-mv.xyz)));
        vDepth = -mv.z;
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor;
      uniform float uIntensity;
      uniform float uTime;
      uniform float uFogNear;
      uniform float uFogFar;
      varying float vAlong;
      varying float vFacing;
      varying float vDepth;
      varying vec3 vWorld;
      float hazeHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float hazeNoise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(mix(hazeHash(i), hazeHash(i + vec2(1, 0)), f.x), mix(hazeHash(i + vec2(0, 1)), hazeHash(i + vec2(1, 1)), f.x), f.y);
      }
      void main() {
        float fog = smoothstep(uFogNear, uFogFar, vDepth);
        // Pus: havada yavaşça sürüklenen yoğunluk farkları, hüzme düz bir koni gibi durmasın.
        vec2 drift = vec2(uTime * 0.35, uTime * 0.12);
        float haze = hazeNoise(vWorld.xz * 0.35 + vWorld.y * 0.2 + drift) * 0.65 + hazeNoise(vWorld.xy * 0.9 - drift * 1.7) * 0.35;
        float a = (0.25 + 0.75 * vAlong) * smoothstep(0.0, 0.15, vAlong) * pow(vFacing, 1.6) * uIntensity * (1.0 - fog) * (0.55 + 0.9 * haze);
        gl_FragColor = vec4(uColor * a, 1.0);
        ${OUTPUT}
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const mesh = new THREE.Mesh(merged, material);
  mesh.renderOrder = 2;
  return mesh;
}

/**
 * Hüzmelerdeki toz: her koninin içine dağılmış zerreler. Hareket ekran kartında (yavaş süzülme, hafif parıltı),
 * parlaklık lambaya yakınlık ve koninin eksenine uzaklıkla azalır. time: hale malzemesiyle ortak saat.
 */
export function createDust(beams: readonly { from: THREE.Vector3; to: THREE.Vector3; angle: number }[], time: { value: number }, perBeam: number) {
  let state = 5;
  const rand = () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
  const positions: number[] = [];
  const glow: number[] = [];
  const axis = new THREE.Vector3();
  const side = new THREE.Vector3();
  const across = new THREE.Vector3();
  for (const { from, to, angle } of beams) {
    axis.subVectors(to, from);
    const length = axis.length();
    axis.divideScalar(length);
    side.set(0, 1, 0).cross(axis);
    if (side.lengthSq() < 1e-4) side.set(1, 0, 0);
    side.normalize();
    across.crossVectors(axis, side);
    const spread = Math.tan(THREE.MathUtils.degToRad(angle));
    for (let index = 0; index < perBeam; index++) {
      const t = 0.08 + 0.85 * Math.sqrt(rand());
      const radius = Math.sqrt(rand()) * t * length * spread * 0.85;
      const turn = rand() * Math.PI * 2;
      const point = from
        .clone()
        .addScaledVector(axis, t * length)
        .addScaledVector(side, Math.cos(turn) * radius)
        .addScaledVector(across, Math.sin(turn) * radius);
      if (point.y < 0.3) continue;
      positions.push(point.x, point.y, point.z);
      // Lambaya yakın ve eksene yakın zerreler daha parlak.
      glow.push((1 - radius / (t * length * spread + 0.01)) * (1.2 - t), rand());
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('aGlow', new THREE.Float32BufferAttribute(glow, 2));
  const material = new THREE.ShaderMaterial({
    uniforms: { uTime: time, uScale: { value: 600 }, uColor: { value: new THREE.Color('#ffe2b8') }, uIntensity: { value: 1 } },
    vertexShader: /* glsl */ `
      uniform float uTime;
      uniform float uScale;
      attribute vec2 aGlow;
      varying float vGlow;
      void main() {
        float phase = aGlow.y * 6.2831853;
        vec3 p = position + vec3(sin(uTime * 0.21 + phase) * 0.6, sin(uTime * 0.13 + phase * 1.7) * 0.4, cos(uTime * 0.17 + phase * 0.7) * 0.6);
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mv;
        // Parıltı: zerre dönerken ışığı yakalayıp bırakır.
        float twinkle = 0.35 + 0.65 * pow(0.5 + 0.5 * sin(uTime * (0.8 + aGlow.y) + phase * 3.0), 3.0);
        vGlow = aGlow.x * twinkle;
        gl_PointSize = clamp(0.06 * uScale / max(-mv.z, 0.1), 1.0, 4.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor;
      uniform float uIntensity;
      varying float vGlow;
      void main() {
        vec2 p = gl_PointCoord * 2.0 - 1.0;
        float d = dot(p, p);
        if (d > 1.0) discard;
        gl_FragColor = vec4(uColor * vGlow * uIntensity * (1.0 - d) * 0.9, 1.0);
        ${OUTPUT}
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const points = new THREE.Points(geometry, material);
  points.frustumCulled = false;
  points.renderOrder = 3;
  return points;
}

/** Akımın geçtiği yol parçası: noktalar ve yolun başındaki mesafe (darbeler mesafe arttıkça akar). */
export type CurrentPath = { points: THREE.Vector3[]; start: number };

/** Yol parçasının uzunluğu (tüp ile aynı eğriden). */
export function pathLength(points: THREE.Vector3[]) {
  return new THREE.CatmullRomCurve3(points, false, 'centripetal').getLength();
}

export function createCurrent(paths: readonly CurrentPath[]) {
  const geometries = paths.map(({ points, start }) => {
    const curve = new THREE.CatmullRomCurve3(points, false, 'centripetal');
    const length = curve.getLength();
    const geometry = new THREE.TubeGeometry(curve, Math.max(2, Math.ceil(length / 1.2)), CURRENT.radius, 5, false);
    const uv = geometry.getAttribute('uv');
    const distance = new Float32Array(uv.count);
    for (let index = 0; index < uv.count; index++) distance[index] = start + uv.getX(index) * length;
    geometry.setAttribute('aDist', new THREE.BufferAttribute(distance, 1));
    geometry.deleteAttribute('uv');
    return geometry;
  });
  const merged = mergeGeometries(geometries) ?? new THREE.BufferGeometry();
  geometries.forEach((geometry) => geometry.dispose());
  const material = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uColor: { value: new THREE.Color(ACCENT) },
      uSpeed: { value: CURRENT.speed },
      uSpacing: { value: CURRENT.spacing },
      uEnergy: { value: CURRENT.energy },
      uBase: { value: 0.04 },
      uWave: { value: -1000 },
      uWaveAmp: { value: 0 },
      uFogNear: { value: SKY.fogNear },
      uFogFar: { value: SKY.fogFar },
    },
    vertexShader: /* glsl */ `
      attribute float aDist;
      varying float vDist;
      varying float vFacing;
      varying float vDepth;
      void main() {
        vDist = aDist;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vec3 n = normalize(normalMatrix * normal);
        vFacing = abs(dot(n, normalize(-mv.xyz)));
        vDepth = -mv.z;
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uColor;
      uniform float uSpeed;
      uniform float uSpacing;
      uniform float uEnergy;
      uniform float uBase;
      uniform float uWave;
      uniform float uWaveAmp;
      uniform float uFogNear;
      uniform float uFogFar;
      varying float vDist;
      varying float vFacing;
      varying float vDepth;
      void main() {
        float f = fract((vDist - uTime * uSpeed) / uSpacing);
        // Darbenin başı keskin, kuyruğu arkaya doğru söner.
        float head = pow(f, 9.0) * (1.0 - smoothstep(0.965, 1.0, f));
        float wave = uWaveAmp * exp(-pow((vDist - uWave) / 5.0, 2.0));
        float fog = smoothstep(uFogNear, uFogFar, vDepth);
        float intensity = (uBase + head * uEnergy + wave) * pow(vFacing, 1.2) * (1.0 - fog);
        gl_FragColor = vec4(uColor * intensity * 2.2, 1.0);
        ${OUTPUT}
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const mesh = new THREE.Mesh(merged, material);
  mesh.renderOrder = 2;
  return mesh;
}

/** Ufuktaki şehir pusu: şantiyeyi uzaktan saran silindirin altından yukarı sönen ışıltı. */
export function createHorizonGlow() {
  const geometry = new THREE.CylinderGeometry(420, 420, 110, 48, 1, true);
  geometry.translate(0, 40, 0);
  const material = new THREE.ShaderMaterial({
    uniforms: { uColor: { value: new THREE.Color(SKY.horizonGlow) } },
    vertexShader: /* glsl */ `
      varying float vHeight;
      void main() {
        vHeight = uv.y;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor;
      varying float vHeight;
      void main() {
        float a = pow(1.0 - vHeight, 3.0) * 0.55;
        gl_FragColor = vec4(uColor * a, 1.0);
        ${OUTPUT}
      }
    `,
    side: THREE.BackSide,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.renderOrder = 1;
  return mesh;
}

/** Uzak şehir ışıkları ve ufuktaki birkaç uyarı lambası (sabit, sis dışı). */
export function cityLightSpecs(groundAt: (x: number, z: number) => number, seed = 3): GlowSpec[] {
  let state = seed;
  const rand = () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
  const specs: GlowSpec[] = [];
  const colors = ['#ffcf8a', '#ffe2b8', '#ffb46a', '#e8eeff'];
  for (let index = 0; index < 520; index++) {
    // Kümelenme: bazı yönlerde yoğun yerleşim.
    const cluster = Math.floor(rand() * 7);
    const angle = cluster * 0.9 + (rand() - 0.5) * 0.75 + rand() * 0.15;
    const radius = 270 + rand() * 170;
    const x = Math.cos(angle) * radius;
    const z = Math.sin(angle) * radius;
    specs.push({
      position: new THREE.Vector3(x, groundAt(x, z) + 1.5 + rand() * rand() * 9, z),
      color: colors[Math.floor(rand() * colors.length)],
      size: 0.35 + rand() * 0.55,
      strength: 0.6 + rand() * 1.4,
      kind: GLOW.constant,
    });
  }
  for (let index = 0; index < 6; index++) {
    const angle = rand() * Math.PI * 2;
    const radius = 300 + rand() * 80;
    const x = Math.cos(angle) * radius;
    const z = Math.sin(angle) * radius;
    specs.push({
      position: new THREE.Vector3(x, groundAt(x, z) + 30 + rand() * 25, z),
      color: '#ff2a1a',
      size: 1.6,
      strength: 3,
      kind: GLOW.pulse,
      period: 2.2,
      phase: rand(),
    });
  }
  return specs;
}

/** Kaynak ışığının zemindeki titrek havuzu. */
export function createWeldPool(position: THREE.Vector3, weld: { value: number }, time: { value: number }) {
  const geometry = new THREE.CircleGeometry(3.2, 24);
  geometry.rotateX(-Math.PI / 2);
  const material = new THREE.ShaderMaterial({
    uniforms: { uWeld: weld, uTime: time, uColor: { value: new THREE.Color('#9cc8ff') } },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uWeld;
      uniform float uTime;
      uniform vec3 uColor;
      varying vec2 vUv;
      float hash(float n) { return fract(sin(n) * 43758.5453); }
      void main() {
        float r = length(vUv - 0.5) * 2.0;
        float flicker = 0.45 + 0.55 * hash(floor(uTime * 24.0));
        float a = pow(max(0.0, 1.0 - r), 2.2) * uWeld * flicker * 0.55;
        gl_FragColor = vec4(uColor * a, 1.0);
        ${OUTPUT}
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.copy(position).setY(0.04);
  mesh.renderOrder = 1;
  return mesh;
}

/** Kaynak kıvılcımları: CPU'da güncellenen az sayıda nokta. */
export class Sparks {
  readonly points: THREE.Points;
  private readonly origin: THREE.Vector3;
  private readonly positions: Float32Array;
  private readonly velocities: Float32Array;
  private readonly ages: Float32Array;
  private readonly count = 40;

  constructor(origin: THREE.Vector3) {
    this.origin = origin;
    this.positions = new Float32Array(this.count * 3);
    this.velocities = new Float32Array(this.count * 3);
    this.ages = new Float32Array(this.count).fill(10);
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(this.positions, 3).setUsage(THREE.DynamicDrawUsage));
    const material = new THREE.PointsMaterial({
      color: new THREE.Color('#ffd79a').multiplyScalar(3),
      size: 0.07,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.points = new THREE.Points(geometry, material);
    this.points.frustumCulled = false;
    this.points.renderOrder = 3;
  }

  /** active: kaynak yanıyor mu. Kıvılcımlar yalnızca yanarken doğar, kalanlar düşüp söner. */
  update(delta: number, active: boolean) {
    const step = Math.min(delta, 0.05);
    let alive = false;
    for (let index = 0; index < this.count; index++) {
      const i3 = index * 3;
      this.ages[index] += step;
      if (this.ages[index] > 0.7 && active && Math.random() < step * 18) {
        this.ages[index] = 0;
        this.positions[i3] = this.origin.x;
        this.positions[i3 + 1] = this.origin.y;
        this.positions[i3 + 2] = this.origin.z;
        const angle = Math.random() * Math.PI * 2;
        const speed = 1 + Math.random() * 2.6;
        this.velocities[i3] = Math.cos(angle) * speed;
        this.velocities[i3 + 1] = 1 + Math.random() * 2.4;
        this.velocities[i3 + 2] = Math.sin(angle) * speed;
      }
      if (this.ages[index] > 0.7) {
        this.positions[i3 + 1] = -10;
        continue;
      }
      alive = true;
      this.velocities[i3 + 1] -= 9.8 * step;
      this.positions[i3] += this.velocities[i3] * step;
      this.positions[i3 + 1] = Math.max(0.02, this.positions[i3 + 1] + this.velocities[i3 + 1] * step);
      this.positions[i3 + 2] += this.velocities[i3 + 2] * step;
    }
    this.points.geometry.getAttribute('position').needsUpdate = true;
    return alive;
  }

  dispose() {
    this.points.geometry.dispose();
    (this.points.material as THREE.Material).dispose();
  }
}
