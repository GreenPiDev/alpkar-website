import { useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { gsap, useGSAP } from '../../animations/gsap';
import { getPageIntroDelay } from '../../animations/pageIntro';
import { drawMapIn, highlightRegion, pulseLines } from '../../animations/references';
import { HEADQUARTERS_PROVINCE, type RegionKey } from '../../content/references';
import { MAP_DOT_PATH, MAP_DOT_PITCH } from '../../content/turkeyDotMap';
import { usePrefersReducedMotion } from '../../hooks/useDevice';
import {
  ABROAD_NODES,
  edgeAlign,
  HQ_POINT,
  nodeRadius,
  PROVINCE_NODES,
  toPercentStyle,
  VIEWBOX,
} from './mapGeometry';
import styles from './ReferenceMap.module.css';

type State = 'idle' | 'active' | 'dim';

// Akım dalgasının giriş çizimi bitince başlaması için ek bekleme (sn).
const PULSE_START_DELAY = 1.6;

const HQ_RADIUS = nodeRadius(PROVINCE_NODES.find(({ key }) => key === HEADQUARTERS_PROVINCE)?.count ?? 1) + 3;
const LINED_PROVINCES = PROVINCE_NODES.filter((node) => node.path !== null);
const DOT_NODES = PROVINCE_NODES.filter(({ key }) => key !== HEADQUARTERS_PROVINCE);

type ReferenceMapProps = {
  /** Açık penceredeki bölge. Yoksa harita tüm hatlarıyla genel görünümdedir. */
  activeRegion: RegionKey | null;
  /** Küçük ekranda noktalar büyütülür. */
  nodeScale: number;
  /** Giriş animasyonunun gecikmesi (sn); verilmezse sayfa girişine göre. `null`: giriş bekletilir, harita gizli durur. */
  introDelay?: number | null;
};

/**
 * "Şebeke haritası"nın çizimi, alttan üste:
 * - Türkiye nokta ızgarası (gri) ve üstünde bölge ışıkları: referans bulunan illerin çevresindeki ızgara noktaları
 *   vurgu renginde yanar, merkezde yoğun, kenarda soluk; yalnızca karadaki noktalar olduğu için ışık kıyıyı izler.
 * - Merkez ofisten illere kavisli hatlar; her hatta merkezden uca ara ara hafif bir parlama ilerler (akım dalgası).
 *   Yurt dışı hatları kesiklidir, haritanın kenarında bir yön okuyla biter.
 * - İl noktaları (tek hat şemasındaki bağlantı noktası gibi halka ve çekirdek) ve koyu "kaynak" olarak merkez ofis.
 * Bir bölge açılınca hattı yeniden çekilir, ışığı büyüyüp parlar, dalga yalnızca onun hattında sürer, diğerleri söner.
 * Etkileşim ve erişilebilirlik `ReferenceExplorer`'dadır; çizim ekran okuyuculardan gizlidir.
 */
export function ReferenceMap({ activeRegion, nodeScale, introDelay }: ReferenceMapProps) {
  const { t, i18n } = useTranslation('references');
  const prefersReducedMotion = usePrefersReducedMotion();
  const rootRef = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const pulsesRef = useRef<gsap.core.Timeline[]>([]);
  // Son çizilen bölge: hat yalnızca bölge gerçekten değişince yeniden çekilir (ilk çizimde giriş animasyonu çalışır).
  const drawnRegionRef = useRef(activeRegion);

  const stateOf = (region: RegionKey): State =>
    activeRegion === null ? 'idle' : activeRegion === region ? 'active' : 'dim';

  useGSAP(
    () => {
      const svg = svgRef.current;
      const root = rootRef.current;
      if (prefersReducedMotion || !svg || !root) return;
      // "Yan çevirin" katmanı açıkken harita gizli bekler; katman kalkınca giriş baştan oynar (context geri alınır).
      if (introDelay === null) {
        gsap.set(root, { autoAlpha: 0 });
        return;
      }

      const delay = (introDelay ?? getPageIntroDelay()) + 0.3;
      drawMapIn(HQ_POINT, delay, {
        dots: svg.querySelector('[data-map-dots]'),
        halos: Array.from(svg.querySelectorAll('[data-map-halo]')),
        lines: Array.from(svg.querySelectorAll('[data-map-line]')),
        nodes: Array.from(svg.querySelectorAll('[data-map-node]')),
        labels: Array.from(root.querySelectorAll('[data-map-label]')),
      });

      const lines = Array.from(svg.querySelectorAll('[data-map-pulse]'), (line) => Array.from(line.children));
      pulsesRef.current = pulseLines(lines, delay + PULSE_START_DELAY);
    },
    { scope: rootRef, dependencies: [prefersReducedMotion, introDelay], revertOnUpdate: true },
  );

  // Harita ekran dışındayken (footer'a inilince) akım dalgası durur.
  useEffect(() => {
    const root = rootRef.current;
    if (!root || prefersReducedMotion) return;

    const observer = new IntersectionObserver(([entry]) => {
      pulsesRef.current.forEach((timeline) => (entry.isIntersecting ? timeline.resume() : timeline.pause()));
    });
    observer.observe(root);
    return () => observer.disconnect();
  }, [prefersReducedMotion]);

  useGSAP(
    () => {
      const svg = svgRef.current;
      if (!svg || drawnRegionRef.current === activeRegion) return;
      drawnRegionRef.current = activeRegion;
      if (prefersReducedMotion) return;

      const lines = Array.from(svg.querySelectorAll<SVGElement>('[data-map-line]'));
      const ofRegion = (element: SVGElement) => element.dataset.region === activeRegion;
      highlightRegion(
        lines,
        lines.filter(ofRegion),
        Array.from(svg.querySelectorAll<SVGElement>('[data-map-halo]')).filter(ofRegion),
        HQ_POINT,
      );
    },
    { scope: rootRef, dependencies: [activeRegion, prefersReducedMotion] },
  );

  return (
    <div ref={rootRef} className={styles.map} aria-hidden="true">
      <svg ref={svgRef} className={styles.svg} viewBox={VIEWBOX} preserveAspectRatio="xMidYMid meet">
        <path className={styles.dots} d={MAP_DOT_PATH} strokeDasharray={`0 ${MAP_DOT_PITCH}`} data-map-dots />

        {/* Bölge ışıkları: dış kap durumu (opaklık, CSS), iç kap giriş ve büyüme hareketini (GSAP) taşır. */}
        <g>
          {PROVINCE_NODES.map(({ key, halo }) => (
            <g key={key} className={styles.halo} data-state={stateOf(key)}>
              <g data-map-halo data-region={key}>
                <path className={styles.haloRim} d={halo.rim} />
                <path className={styles.haloCore} d={halo.core} />
              </g>
            </g>
          ))}
        </g>

        <g>
          {LINED_PROVINCES.map(({ key, path }) => (
            <path
              key={key}
              className={styles.line}
              d={path ?? undefined}
              vectorEffect="non-scaling-stroke"
              data-state={stateOf(key)}
              data-region={key}
              data-map-line
            />
          ))}
          {ABROAD_NODES.map(({ key, path }) => (
            <path
              key={key}
              className={`${styles.line} ${styles.abroadLine}`}
              d={path}
              vectorEffect="non-scaling-stroke"
              data-state={stateOf(key)}
              data-region={key}
              data-map-line
            />
          ))}
        </g>

        {/* Akım dalgası: hattın üstünde, eğrisi boyunca kısa parçalar; GSAP opaklıklarını sırayla değiştirir. */}
        {!prefersReducedMotion && (
          <g>
            {[...LINED_PROVINCES, ...ABROAD_NODES].map(({ key, segments }) => (
              <g key={key} className={styles.pulseLine} data-state={stateOf(key)}>
                <g data-map-pulse>
                  {segments.map((segment, index) => (
                    <path key={index} className={styles.pulseSegment} d={segment} vectorEffect="non-scaling-stroke" />
                  ))}
                </g>
              </g>
            ))}
          </g>
        )}

        <g>
          {ABROAD_NODES.map(({ key, point, angle }) => (
            <g key={key} transform={`translate(${point.x} ${point.y}) rotate(${angle})`}>
              <g className={styles.node} data-state={stateOf(key)} data-map-node>
                <circle className={styles.pulse} r={11 * nodeScale} />
                <path
                  className={styles.arrow}
                  d={`M${-6 * nodeScale} ${-5 * nodeScale}L${1 * nodeScale} 0L${-6 * nodeScale} ${5 * nodeScale}`}
                  vectorEffect="non-scaling-stroke"
                />
              </g>
            </g>
          ))}
          {DOT_NODES.map(({ key, count, point }) => {
            const radius = nodeRadius(count) * nodeScale;
            return (
              <g key={key} transform={`translate(${point.x} ${point.y})`}>
                <g className={styles.node} data-state={stateOf(key)} data-map-node>
                  <circle className={styles.pulse} r={radius * 1.9} />
                  <circle className={styles.ring} r={radius} vectorEffect="non-scaling-stroke" />
                  <circle className={styles.core} r={radius * 0.48} />
                </g>
              </g>
            );
          })}

          {/* Merkez ofis (Ankara): koyu kaynak, çevresinden düzenli aralıkla halkalar yayılır. */}
          <g transform={`translate(${HQ_POINT.x} ${HQ_POINT.y})`}>
            <g className={styles.source} data-state={stateOf(HEADQUARTERS_PROVINCE)} data-map-node>
              <circle className={styles.sourceWave} r={HQ_RADIUS * nodeScale} vectorEffect="non-scaling-stroke" />
              <circle className={styles.sourceWave} r={HQ_RADIUS * nodeScale} vectorEffect="non-scaling-stroke" />
              <circle className={styles.sourceBody} r={HQ_RADIUS * nodeScale} />
              <circle className={styles.sourceCore} r={HQ_RADIUS * nodeScale * 0.32} />
            </g>
          </g>
        </g>
      </svg>

      {ABROAD_NODES.map(({ key, point, edge }) => (
        <span
          key={key}
          className={styles.abroadLabel}
          style={toPercentStyle(point)}
          data-edge={edgeAlign(edge)}
          data-state={stateOf(key)}
          data-map-label
        >
          {t(`countries.${key}.short`).toLocaleUpperCase(i18n.language)}
        </span>
      ))}
    </div>
  );
}
