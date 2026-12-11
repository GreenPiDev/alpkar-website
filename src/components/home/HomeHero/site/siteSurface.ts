import * as THREE from 'three';

/**
 * Yüzey dokusu. Modellerin UV'si yoktur, doku dosyası da yok: renk, ekran kartında konumdan üretilen gürültüyle
 * kırılır. Böylece düz boyalı yüzeyler lekeli, yıpranmış, yağmur izli görünür; maliyeti piksel başına birkaç
 * hash'tir. Gürültü modelin kendi koordinatında örneklenir, dönen parçalarda (vinç kolu) doku kaymaz.
 *
 * Her köşede `aGrain` vardır (0: doku yok, ör. lamba camı; 1: olağan). Zeminde aynı gürültü yatay düzlemde,
 * uzaklıkla sönerek kullanılır (uzakta titreşmesin diye).
 */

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

const float = (value: number) => value.toFixed(4);

/** Model malzemesine yüzey dokusu ekler (MeshBasicMaterial, köşe renkli). */
export function applySurfaceDetail(material: THREE.MeshBasicMaterial) {
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        /* glsl */ `#include <common>
        attribute float aGrain;
        varying vec3 vSurface;
        varying float vGrain;`,
      )
      .replace(
        '#include <begin_vertex>',
        /* glsl */ `#include <begin_vertex>
        vGrain = aGrain;
        #ifdef USE_INSTANCING
          vSurface = (instanceMatrix * vec4(position, 1.0)).xyz;
        #else
          vSurface = position;
        #endif`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        /* glsl */ `#include <common>
        varying vec3 vSurface;
        varying float vGrain;
        ${NOISE}`,
      )
      .replace(
        '#include <color_fragment>',
        /* glsl */ `#include <color_fragment>
        {
          vec3 p = vSurface;
          float fine = surfNoise(p * 1.7) - 0.5;
          float patches = surfNoise(p * 0.33 + 7.1) - 0.5;
          // Dikeyde uzamış gürültü: üstten aşağı akan koyu izler.
          float streak = surfNoise(vec3(p.x * 2.6, p.y * 0.22, p.z * 2.6) + 3.7);
          streak = streak * streak * streak;
          float detail = fine * ${float(SURFACE.fine)} + patches * ${float(SURFACE.patches)} - streak * ${float(SURFACE.streaks)};
          diffuseColor.rgb *= max(0.0, 1.0 + vGrain * detail);
        }`,
      );
  };
  // Aynı kaynak kodlu malzemeler tek programı paylaşsın.
  material.customProgramCacheKey = () => 'site-surface';
  return material;
}

/** Zemin malzemesine ince tane ve leke ekler; uzakta söner. */
export function applyGroundDetail(material: THREE.MeshBasicMaterial) {
  const [fadeNear, fadeFar] = SURFACE.groundFade;
  material.onBeforeCompile = (shader) => {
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
        varying vec3 vGround;
        ${NOISE}`,
      )
      .replace(
        '#include <map_fragment>',
        /* glsl */ `#include <map_fragment>
        {
          vec3 p = vec3(vGround.xy, 0.0);
          float near = 1.0 - smoothstep(${float(fadeNear)}, ${float(fadeFar)}, vGround.z);
          float fine = (surfNoise(p * 3.1) - 0.5) * 0.6 + (surfNoise(p * 7.3 + 2.0) - 0.5) * 0.4;
          float patches = surfNoise(p * 0.21 + 11.0) - 0.5;
          diffuseColor.rgb *= max(0.0, 1.0 + fine * ${float(SURFACE.groundFine)} * near + patches * ${float(SURFACE.groundPatches)});
        }`,
      );
  };
  material.customProgramCacheKey = () => 'site-ground';
  return material;
}
