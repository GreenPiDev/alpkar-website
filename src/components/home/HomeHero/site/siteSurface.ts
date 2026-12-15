import * as THREE from 'three';
import { AMBIENT, SHEEN, WET } from './siteConfig';
import { FLOOD_SPECULAR, LIGHT_ENCODE } from './siteLighting';

/**
 * Yüzey shader'ı. Sahnede gerçek zamanlı ışık yoktur: renk köşeye pişmiştir (`siteLighting.ts`). Ekran kartı her
 * pikselde yalnızca bakışa bağlı olanı ekler, maliyeti birkaç nokta çarpımı ve birkaç hash'tir:
 *
 * - Yüzey dokusu: renk konumdan üretilen gürültüyle kırılır (leke, yağmur izi). Doku dosyası yok. Gürültü modelin kendi
 *   koordinatında örneklenir, dönen parçalarda (vinç kolu) doku kaymaz.
 * - Yansıma: köşeye pişen baskın ışığın yönüyle (normalize Blinn), ay ışığıyla ve göğün/ufkun yansımasıyla; Fresnel'le
 *   kenara doğru güçlenir. Şiddeti yüzey türünden (`FINISHES`): metal parlar, cam göğü yansıtır, beton mat kalır.
 * - Yakın plan (piksel birkaç santimetreye inince): kenarda pah ve aşınma (boya kırığı), yüzlerin dibinde kir.
 *   Uzakta söner, açılış bakışında titreşmez.
 *
 * `SURFACE_UNIFORMS` tüm malzemelerde ortaktır: kalite kademesi (`uDetail`) tek yerden değişir.
 */

const linear = (hex: string) => new THREE.Color(hex);
const float = (value: number) => value.toFixed(4);

export const SURFACE_UNIFORMS = {
  /** 1: tam ayrıntı; 0: doku, kenar ve kir hesaplanmaz (yansıma sürer). Kare hızı düşünce SiteCanvas indirir. */
  uDetail: { value: 1 },
  uSpecular: { value: SHEEN.specular },
  uFloodColor: { value: linear(FLOOD_SPECULAR) },
  uMoonDir: { value: new THREE.Vector3().fromArray(AMBIENT.moonDirection).normalize() },
  uMoonColor: { value: new THREE.Color().fromArray(AMBIENT.moonColor) },
  uEnvSky: { value: linear(SHEEN.env.sky) },
  uEnvHorizon: { value: linear(SHEEN.env.horizon) },
  uEnvGround: { value: linear(SHEEN.env.ground) },
};

/** Doku şiddetleri. */
export const SURFACE = {
  /** İnce lekelenme (yaklaşık 0,6 m'lik). */
  fine: 0.2,
  /** Geniş renk dalgalanması (yaklaşık 3 m'lik). */
  patches: 0.28,
  /** Dikey akıntı izleri (pas, yağmur). */
  streaks: 0.3,
  /** Zemin: ince tane, orta leke, tanenin söndüğü uzaklık (m). */
  groundFine: 0.16,
  groundPatches: 0.3,
  groundFade: [45, 150] as const,
};

const NOISE = /* glsl */ `
  float surfHash(vec3 p) {
    p = fract(p * 0.3183099 + vec3(0.71, 0.113, 0.419));
    p *= 17.0;
    return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
  }
  float surfNoise(vec3 x) {
    vec3 i = floor(x);
    vec3 f = fract(x);
    f = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(mix(surfHash(i), surfHash(i + vec3(1, 0, 0)), f.x), mix(surfHash(i + vec3(0, 1, 0)), surfHash(i + vec3(1, 1, 0)), f.x), f.y),
      mix(mix(surfHash(i + vec3(0, 0, 1)), surfHash(i + vec3(1, 0, 1)), f.x), mix(surfHash(i + vec3(0, 1, 1)), surfHash(i + vec3(1, 1, 1)), f.x), f.y),
      f.z
    );
  }
`;

const ENV_UNIFORMS = /* glsl */ `
  uniform float uDetail;
  uniform vec3 uEnvSky;
  uniform vec3 uEnvHorizon;
  uniform vec3 uEnvGround;
`;

function shareUniforms(shader: THREE.WebGLProgramParametersWithUniforms, names: readonly (keyof typeof SURFACE_UNIFORMS)[]) {
  for (const name of names) shader.uniforms[name] = SURFACE_UNIFORMS[name];
}

/** Model malzemesine yüzey dokusu ve yansıma ekler (MeshBasicMaterial, köşe renkli, `Builder` geometrisi). */
export function applySurfaceDetail(material: THREE.MeshBasicMaterial) {
  const edge = SHEEN.edgeWidth;
  material.onBeforeCompile = (shader) => {
    shareUniforms(shader, ['uDetail', 'uSpecular', 'uFloodColor', 'uMoonDir', 'uMoonColor', 'uEnvSky', 'uEnvHorizon', 'uEnvGround']);
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        /* glsl */ `#include <common>
        attribute vec4 aSurface;
        attribute vec4 aLight;
        attribute vec4 aEdge;
        varying vec3 vSurface;
        varying vec4 vSurfaceMat;
        varying vec4 vLight;
        varying vec4 vEdge;
        varying vec3 vWorld;
        varying vec3 vNormalW;`,
      )
      .replace(
        '#include <begin_vertex>',
        /* glsl */ `#include <begin_vertex>
        vSurfaceMat = aSurface;
        vLight = aLight;
        vEdge = aEdge;
        #ifdef USE_INSTANCING
          mat4 surfacePlace = modelMatrix * instanceMatrix;
          vSurface = (instanceMatrix * vec4(position, 1.0)).xyz;
        #else
          mat4 surfacePlace = modelMatrix;
          vSurface = position;
        #endif
        vWorld = (surfacePlace * vec4(position, 1.0)).xyz;
        vNormalW = mat3(surfacePlace) * normal;`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        /* glsl */ `#include <common>
        ${ENV_UNIFORMS}
        uniform float uSpecular;
        uniform vec3 uFloodColor;
        uniform vec3 uMoonDir;
        uniform vec3 uMoonColor;
        varying vec3 vSurface;
        varying vec4 vSurfaceMat;
        varying vec4 vLight;
        varying vec4 vEdge;
        varying vec3 vWorld;
        varying vec3 vNormalW;
        ${NOISE}`,
      )
      .replace(
        '#include <color_fragment>',
        /* glsl */ `#include <color_fragment>
        float surfEdge = 0.0;
        if (uDetail > 0.5) {
          float grain = vSurfaceMat.x * 2.0;
          vec3 p = vSurface;
          float fine = surfNoise(p * 1.7) - 0.5;
          float patches = surfNoise(p * 0.33 + 7.1) - 0.5;
          // Dikeyde uzamış gürültü: üstten aşağı akan koyu izler.
          float streak = surfNoise(vec3(p.x * 2.6, p.y * 0.22, p.z * 2.6) + 3.7);
          streak = streak * streak * streak;
          float detail = fine * ${float(SURFACE.fine)} + patches * ${float(SURFACE.patches)} - streak * ${float(SURFACE.streaks)};
          diffuseColor.rgb *= max(0.0, 1.0 + grain * detail);

          // Yüz içindeki konumdan kenara uzaklık (m) ve pikselin dünyadaki boyu.
          float faceHeight = abs(vEdge.w);
          float toEdge = min(min(vEdge.x, vEdge.z - vEdge.x), min(vEdge.y, faceHeight - vEdge.y));
          float pixel = max(length(dFdx(vWorld)), length(dFdy(vWorld)));
          // Yalnızca yakın planda: piksel pah genişliğinin birkaç katından büyükse kenar işlenmez (titreşmesin).
          float near = 1.0 - smoothstep(${float(edge * 0.8)}, ${float(edge * 3.5)}, pixel);
          if (near > 0.0) {
            // Pah: kenar ışığı yakalar. Aşınma: kenar boyunca düzensiz boya kırıkları (açık renkli alt kat).
            float bevel = 1.0 - smoothstep(${float(edge * 0.4)}, ${float(edge)} + pixel, toEdge);
            float chips = smoothstep(0.55, 0.78, surfNoise(p * 9.0 + 4.3)) * (1.0 - smoothstep(${float(edge * 0.6)}, ${float(edge * 4.5)}, toEdge));
            surfEdge = bevel * near;
            diffuseColor.rgb *= 1.0 + surfEdge * 0.18 + chips * vSurfaceMat.w * 0.55 * near;
          }
          // Dipte kir: dik yüzün alt şeridi (başka parçaya oturduğu yer) koyulaşır, lekeli.
          if (vEdge.w >= 0.0 && vEdge.y < 0.35) {
            float grime = (1.0 - smoothstep(0.0, 0.35, vEdge.y)) * (0.45 + 0.55 * surfNoise(p * 2.3 + 1.7));
            diffuseColor.rgb *= 1.0 - grime * ${float(SHEEN.grime)} * min(1.0, grain);
          }
        }`,
      )
      .replace(
        '#include <opaque_fragment>',
        /* glsl */ `{
          float reflectance = vSurfaceMat.y;
          if (reflectance > 0.001) {
            float gloss = vSurfaceMat.z;
            vec3 N = normalize(vNormalW);
            vec3 V = normalize(cameraPosition - vWorld);
            float NdV = clamp(dot(N, V), 0.0, 1.0);
            // Normalize Blinn: parlak yüzeyde dar ve güçlü, matta geniş ve sönük.
            float shine = exp2(1.0 + gloss * 9.0);
            float norm = (shine + 8.0) * 0.125;
            float F = reflectance + (1.0 - reflectance) * pow(1.0 - NdV, 5.0) * gloss * gloss;
            vec3 lit = vec3(0.0);
            float amount = vLight.w * vLight.w * ${float(LIGHT_ENCODE)};
            if (amount > 0.002) {
              vec3 H = normalize(normalize(vLight.xyz) + V);
              lit += uFloodColor * amount * pow(max(dot(N, H), 0.0), shine) * norm;
            }
            vec3 moonHalf = normalize(uMoonDir + V);
            lit += uMoonColor * max(dot(N, uMoonDir), 0.0) * pow(max(dot(N, moonHalf), 0.0), shine) * norm;
            // Gök, ufuk pusu ve aydınlık zemin: parlak yüzeyler (cam, porselen, metal) çevrelerini soluk yansıtır.
            vec3 R = reflect(-V, N);
            vec3 env = mix(uEnvGround, uEnvSky, smoothstep(-0.2, 0.3, R.y)) + uEnvHorizon * exp(-abs(R.y) * 7.0);
            vec3 reflected = (lit + env * (0.35 + 0.65 * gloss)) * F * uSpecular * (1.0 + surfEdge * 1.5);
            // Vurgu ve karartma (malzeme rengi) yansımaya da uygulanır.
            outgoingLight += min(reflected, vec3(${float(SHEEN.clamp)})) * min(diffuse, vec3(2.0));
          }
        }
        #include <opaque_fragment>`,
      );
  };
  // Aynı kaynak kodlu malzemeler tek programı paylaşsın.
  material.customProgramCacheKey = () => 'site-surface-2';
  return material;
}

/** Zemindeki lamba: konum ve parlaklık (doğrusal renk × şiddet), ıslak yüzeyde yansır. */
export type GroundLamp = { position: THREE.Vector3; radiance: THREE.Color };

/**
 * Zemin malzemesine ince tane, leke ve ıslaklık ekler. Islak yerde (su birikintisi, tekerlek izi; `wetMap`'in kırmızı
 * kanalı) toprak koyulaşır, göğü ve ufku yansıtır, projektör lambaları kırışık su yüzeyinde parlak benek olarak görünür.
 * Lamba döngüsü yalnızca ıslak piksellerde çalışır.
 */
export function applyGroundDetail(material: THREE.MeshBasicMaterial, wetMap: THREE.Texture, lamps: readonly GroundLamp[]) {
  const [fadeNear, fadeFar] = SURFACE.groundFade;
  const count = Math.max(1, lamps.length);
  const positions = Array.from({ length: count }, (_, index) => lamps[index]?.position.clone() ?? new THREE.Vector3(0, -1000, 0));
  const radiances = Array.from({ length: count }, (_, index) => lamps[index]?.radiance.clone() ?? new THREE.Color(0, 0, 0));
  material.onBeforeCompile = (shader) => {
    shareUniforms(shader, ['uDetail', 'uEnvSky', 'uEnvHorizon', 'uEnvGround']);
    shader.uniforms.uWetMap = { value: wetMap };
    shader.uniforms.uLampPos = { value: positions };
    shader.uniforms.uLampColor = { value: radiances };
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        /* glsl */ `#include <common>
        varying vec3 vGround;`,
      )
      .replace(
        '#include <project_vertex>',
        /* glsl */ `#include <project_vertex>
        vGround = vec3(position.x, position.z, -mvPosition.z);`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        /* glsl */ `#include <common>
        ${ENV_UNIFORMS}
        uniform sampler2D uWetMap;
        uniform vec3 uLampPos[${count}];
        uniform vec3 uLampColor[${count}];
        varying vec3 vGround;
        ${NOISE}`,
      )
      .replace(
        '#include <map_fragment>',
        /* glsl */ `#include <map_fragment>
        if (uDetail > 0.5) {
          vec3 p = vec3(vGround.xy, 0.0);
          float near = 1.0 - smoothstep(${float(fadeNear)}, ${float(fadeFar)}, vGround.z);
          float fine = (surfNoise(p * 3.1) - 0.5) * 0.6 + (surfNoise(p * 7.3 + 2.0) - 0.5) * 0.4;
          float patches = surfNoise(p * 0.21 + 11.0) - 0.5;
          diffuseColor.rgb *= max(0.0, 1.0 + fine * ${float(SURFACE.groundFine)} * near + patches * ${float(SURFACE.groundPatches)});
        }`,
      )
      .replace(
        'vec3 outgoingLight = reflectedLight.indirectDiffuse;',
        /* glsl */ `vec3 outgoingLight = reflectedLight.indirectDiffuse;
        {
          float wet = texture2D(uWetMap, vMapUv).r;
          if (wet > 0.02) {
            vec3 P = vec3(vGround.x, 0.0, vGround.y);
            vec3 V = normalize(cameraPosition - P);
            // Su yüzeyi tam düz değil: hafif kırışıklık yansımayı kırar, lamba benekleri uzayıp titreşmez.
            vec2 ripple = vec2(surfNoise(vec3(P.xz * 2.7, 0.0)), surfNoise(vec3(P.xz * 2.7 + 9.1, 0.0))) - 0.5;
            vec3 N = normalize(vec3(ripple.x * ${float(WET.ripple * 2)}, 1.0, ripple.y * ${float(WET.ripple * 2)}));
            vec3 R = reflect(-V, N);
            float fres = 0.02 + 0.98 * pow(1.0 - max(dot(N, V), 0.0), 5.0);
            vec3 sky = mix(uEnvHorizon, uEnvSky, smoothstep(0.0, 0.45, R.y));
            vec3 glints = vec3(0.0);
            for (int i = 0; i < ${count}; i++) {
              vec3 L = uLampPos[i] - P;
              float d2 = dot(L, L);
              float facing = max(dot(R, L * inversesqrt(d2)), 0.0);
              glints += uLampColor[i] * (pow(facing, 900.0) * 113.0 / (d2 + 1.0));
            }
            vec3 mirror = (sky + min(glints * ${float(WET.glint)}, vec3(6.0))) * fres;
            outgoingLight = outgoingLight * (1.0 - wet * ${float(WET.darken)}) + mirror * wet * diffuse;
          }
        }`,
      );
  };
  material.customProgramCacheKey = () => 'site-ground-2';
  return material;
}
