import { type RefObject, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { gsap, ScrollTrigger, useGSAP } from '../../../animations/gsap';
import { getHorizontalScrollTarget, isHorizontallyOffset } from '../../../animations/horizontal';
import { useSmoothScroll } from '../../../hooks/useSmoothScroll';
import styles from './SectionRail.module.css';

// Bir bölüm, üst kenarı ekranın bu yüksekliğine gelince etkin sayılır.
const ACTIVE_LINE_PERCENT = 55;

// Rayın altındaki zemini belirleyen öğeler. Header da `data-surface` taşır, sayfa içeriğiyle sınırlanır.
const SURFACE_SELECTOR = 'main [data-surface]';

/**
 * Kapsayıcının bölümleri: doğrudan alt öğeler; `data-rail-group` taşıyan bir şerit (yatay dizi) varsa onun alt öğeleri.
 * Şerit pin'lendiğinde ScrollTrigger'ın pin kabına sarılır, bu yüzden alt öğenin içinde de aranır.
 */
function collectSections(sequence: HTMLElement): Element[] {
  return Array.from(sequence.children).flatMap((child) => {
    const group = child.matches('[data-rail-group]') ? child : child.querySelector('[data-rail-group]');
    return group ? Array.from(group.children) : [child];
  });
}

/**
 * Rayın kutusunda koyu zeminin üstüne düşen satırlar (kutuya göre px, [üst, alt] aralıkları). Zeminler belge
 * sırasıyla boyanır, iç içe olanda içteki (sonra gelen) kazanır. Hiçbir zeminin olmadığı yer açık sayılır.
 */
function getDarkRuns(box: DOMRect, surfaces: Iterable<Element>): [number, number][] {
  const height = Math.max(Math.round(box.height), 0);
  const rows = new Uint8Array(height);
  for (const surface of surfaces) {
    const rect = surface.getBoundingClientRect();
    if (rect.right <= box.left || rect.left >= box.right) continue;
    const from = Math.max(Math.round(rect.top - box.top), 0);
    const to = Math.min(Math.round(rect.bottom - box.top), height);
    if (from >= to) continue;
    rows.fill(surface.getAttribute('data-surface') === 'dark' ? 1 : 0, from, to);
  }

  const runs: [number, number][] = [];
  let start = -1;
  for (let row = 0; row <= height; row += 1) {
    const isDark = row < height && rows[row] === 1;
    if (isDark && start < 0) start = row;
    if (!isDark && start >= 0) {
      runs.push([start, row]);
      start = -1;
    }
  }
  return runs;
}

/** Aralıkları tam genişlik şeritler olarak gösteren `clip-path`. Şeritler sol kenardaki sıfır alanlı kenarla birleşir. */
function toClipPath(runs: [number, number][], height: number): string {
  if (runs.length === 0) return 'inset(0 0 100% 0)';
  if (runs.length === 1 && runs[0][0] === 0 && runs[0][1] === height) return 'none';
  const points = runs.flatMap(([top, bottom]) => [`0 ${top}px`, `100% ${top}px`, `100% ${bottom}px`, `0 ${bottom}px`]);
  return `polygon(${points.join(', ')})`;
}

/** Açık satırlar: koyu aralıkların tümleyeni. */
function invertRuns(runs: [number, number][], height: number): [number, number][] {
  const inverted: [number, number][] = [];
  let cursor = 0;
  for (const [top, bottom] of runs) {
    if (top > cursor) inverted.push([cursor, top]);
    cursor = bottom;
  }
  if (cursor < height) inverted.push([cursor, height]);
  return inverted;
}

function formatNumber(value: number) {
  return String(value).padStart(2, '0');
}

export type SectionRailItem = {
  key: string;
  /** Çevrilmiş kısa bölüm adı. */
  label: string;
};

type SectionRailProps = {
  /** Doğrudan alt öğeleri bölümler olan kapsayıcı. Sıra `items` ile aynı olmalıdır. */
  sequenceRef: RefObject<HTMLElement | null>;
  items: readonly SectionRailItem[];
  /**
   * Sayfaya özel ayar için. Numaraların fontu `--rail-number-font`, kalınlıkları `--rail-number-weight`
   * ve `--rail-counter-weight` ile değiştirilebilir (varsayılan: şablon font, kalın).
   */
  className?: string;
};

/**
 * Uzun sayfalarda hangi bölümde olunduğunu ve ne kadar kaldığını gösterir, istenen bölüme atlatır.
 * Masaüstünde sağda dikey ray, mobilde ve dikey tablette altta şerittir.
 *
 * Masaüstünde ray açık zeminde koyu, koyu zeminde (vurgu rengi dahil) açık çizilir. Ray iki zeminin sınırına
 * denk geldiğinde her parçası kendi zeminine göre renklenir: rayın birbirinin aynı iki görsel katmanı vardır
 * (koyu ve açık mürekkep), her karede altındaki `data-surface` sınırları ölçülür ve katmanlar `clip-path` ile
 * zeminlere göre kırpılır. Kaydırdıkça renk sınırla birlikte kayar. Etkileşim ayrı, görünmez bir katmandadır;
 * görsel katmanlar etkin ve üzerine gelinen bölümü durumdan alır.
 * Ray içeriğin üstüne binmesin diye bölümlerin sağında masaüstünde `--rail-width` kadar yer bırakılır.
 *
 * Dikey scroll'a bağlı yatay dizideki bölümler (`data-rail-group` şeridi) sol kenarları ekran genişliğinin aynı
 * oranına gelince etkin olur, atlayınca panel tam ekrana oturur. Dizi kurulunca ya da kalkınca ray yeniden kurulmalıdır.
 */
export function SectionRail({ sequenceRef, items, className = '' }: SectionRailProps) {
  const { t, i18n } = useTranslation();
  const lenisRef = useSmoothScroll();
  const rootRef = useRef<HTMLElement>(null);
  const triggersRef = useRef<ScrollTrigger[]>([]);
  const sectionsRef = useRef<Element[]>([]);
  const [activeIndex, setActiveIndex] = useState(0);
  const [isVisible, setIsVisible] = useState(false);
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);
  const darkInkRef = useRef<HTMLDivElement>(null);
  const lightInkRef = useRef<HTMLDivElement>(null);

  // Hareket içermez, hareket azaltma tercihinde de konum bilgisi çalışır.
  useGSAP(
    () => {
      const sequence = sequenceRef.current;
      const root = rootRef.current;
      if (!sequence || !root) return;

      const sections = collectSections(sequence);
      sectionsRef.current = sections;

      const triggers = sections.map((section, index) =>
        ScrollTrigger.create({
          // Yatay dizide sağdan gelen bölüm: konumu dikey değil, yatay ölçülür (her yenilemede yeniden hesaplanır).
          ...(isHorizontallyOffset(section)
            ? {
                start: () =>
                  (getHorizontalScrollTarget(section) ?? 0) - (window.innerWidth * ACTIVE_LINE_PERCENT) / 100,
              }
            : { trigger: section, start: `top ${ACTIVE_LINE_PERCENT}%` }),
          end: 'max',
          onEnter: () => setActiveIndex(index),
          onLeaveBack: () => setActiveIndex(Math.max(index - 1, 0)),
        }),
      );
      triggersRef.current = triggers;

      const visibility = ScrollTrigger.create({
        trigger: sequence,
        start: `top ${ACTIVE_LINE_PERCENT}%`,
        end: `bottom ${ACTIVE_LINE_PERCENT}%`,
        onToggle: (self) => setIsVisible(self.isActive),
      });

      ScrollTrigger.create({
        trigger: sequence,
        start: 'top top',
        end: 'bottom bottom',
        onUpdate: (self) => root.style.setProperty('--progress', String(self.progress)),
      });

      // Yapışık bölümlerin konumu ancak sayfa başından doğru ölçülür, dil değişimi sayfanın ortasında olabilir.
      ScrollTrigger.refresh();
      const scroll = window.scrollY;
      setActiveIndex(Math.max(triggers.findLastIndex((trigger) => scroll >= trigger.start), 0));
      setIsVisible(visibility.isActive);

      return () => {
        triggersRef.current = [];
        sectionsRef.current = [];
      };
    },
    { dependencies: [i18n.language, items.length], revertOnUpdate: true },
  );

  // Mürekkep katmanları her karede rayın altındaki zemine göre kırpılır. Ray görünürken ve dikey düzendeyken
  // (masaüstü) çalışır; mobil şeritte katmanlar gizlidir. Değişmeyen kırpma yeniden yazılmaz.
  useGSAP(
    () => {
      const root = rootRef.current;
      const darkInk = darkInkRef.current;
      const lightInk = lightInkRef.current;
      if (!isVisible || !root || !darkInk || !lightInk) return;

      let lastClip = '';
      const update = () => {
        if (lightInk.offsetParent === null) return;
        const box = root.getBoundingClientRect();
        const height = Math.round(box.height);
        const darkRuns = getDarkRuns(box, document.querySelectorAll(SURFACE_SELECTOR));
        const lightClip = toClipPath(darkRuns, height);
        if (lightClip === lastClip) return;
        lastClip = lightClip;
        lightInk.style.clipPath = lightClip;
        darkInk.style.clipPath = toClipPath(invertRuns(darkRuns, height), height);
      };

      update();
      gsap.ticker.add(update);
      return () => gsap.ticker.remove(update);
    },
    { dependencies: [isVisible], revertOnUpdate: true },
  );

  const jumpTo = (index: number) => {
    const trigger = triggersRef.current[index];
    const section = sectionsRef.current[index];
    if (!trigger || !section) return;

    const target =
      getHorizontalScrollTarget(section) ?? trigger.start + (window.innerHeight * ACTIVE_LINE_PERCENT) / 100;
    if (lenisRef.current) lenisRef.current.scrollTo(target, { force: true });
    else window.scrollTo(0, target);
  };

  // Görsel katmanlar ve etkileşim katmanı aynı yerleşimi çizer, üst üste tam oturur.
  const renderLayer = (layer: 'interactive' | 'dark' | 'light') => {
    const isInteractive = layer === 'interactive';

    return (
      <div
        ref={layer === 'dark' ? darkInkRef : layer === 'light' ? lightInkRef : undefined}
        className={`${styles.layer} ${isInteractive ? styles.interactive : `${styles.ink} ${styles[layer]}`}`}
        aria-hidden={isInteractive ? undefined : true}
        inert={isInteractive ? undefined : true}
      >
        <p className={styles.counter} aria-hidden="true">
          {formatNumber(activeIndex + 1)}
          <span className={styles.counterTotal}>/{formatNumber(items.length)}</span>
        </p>

        <div className={styles.rail}>
          <ol className={styles.list}>
            {items.map(({ key, label }, index) => {
              const isActive = index === activeIndex;
              const stateClasses = [
                isActive ? styles.active : '',
                index === hoveredIndex ? styles.hovered : '',
              ].join(' ');

              return (
                <li key={key}>
                  {isInteractive ? (
                    <button
                      className={`${styles.item} ${stateClasses}`}
                      type="button"
                      aria-label={label}
                      aria-current={isActive ? 'true' : undefined}
                      onClick={() => jumpTo(index)}
                      onPointerEnter={(event) => event.pointerType === 'mouse' && setHoveredIndex(index)}
                      onPointerLeave={() => setHoveredIndex((current) => (current === index ? null : current))}
                    >
                      <span className={styles.label} aria-hidden="true">
                        {label}
                      </span>
                      <span className={styles.number} aria-hidden="true">
                        {formatNumber(index + 1)}
                      </span>
                      <span className={styles.tick} aria-hidden="true" />
                    </button>
                  ) : (
                    <span className={`${styles.item} ${stateClasses}`}>
                      <span className={styles.number}>{formatNumber(index + 1)}</span>
                      <span className={styles.tick} />
                    </span>
                  )}
                </li>
              );
            })}
          </ol>

          <span className={styles.track} aria-hidden="true">
            <span className={styles.fill} />
          </span>
        </div>
      </div>
    );
  };

  return (
    <nav
      ref={rootRef}
      className={`${styles.root} ${isVisible ? styles.visible : ''} ${className}`}
      aria-label={t('sectionRail.label')}
    >
      {renderLayer('interactive')}
      {renderLayer('dark')}
      {renderLayer('light')}
    </nav>
  );
}
