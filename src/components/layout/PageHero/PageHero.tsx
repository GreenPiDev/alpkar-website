import { type ReactNode, type Ref, useLayoutEffect, useRef } from 'react';
import { gsap, MOTION, SplitText, useGSAP } from '../../../animations/gsap';
import { getPageIntroDelay } from '../../../animations/pageIntro';
import { usePrefersReducedMotion } from '../../../hooks/useDevice';
import styles from './PageHero.module.css';

// Ölçüm farkları başlığı kenara değdirmesin diye küçük bir pay bırakılır.
const TITLE_FIT_MARGIN = 1.03;

// 1920 px genişliğinde, WebP. Header'ın arkasını ve sayfa başlığını kaplar.
const HERO_PHOTO = { src: '/hero-photo.webp', width: 1920, height: 310 } as const;

type PageHeroProps = {
  title: string;
  /** Başlığın altındaki alanın kaç kolona bölüneceği. */
  columns?: 1 | 2;
  className?: string;
  ref?: Ref<HTMLElement>;
  children?: ReactNode;
};

/** Başlığın `em` cinsinden genişliği. CSS bununla her sayfa adını satıra sığdırır. */
function measureTitle(element: HTMLElement, text: string): number | null {
  const context = document.createElement('canvas').getContext('2d');
  if (!context) return null;

  const { fontWeight, fontFamily } = getComputedStyle(element);
  context.font = `${fontWeight} 100px ${fontFamily}`;
  // CSS'teki `font-stretch: 105%` değeri için canvas'ta anahtar kelime gerekir: `semi-expanded` (112,5%) biraz geniş ölçer, bu güvenli taraftır.
  context.fontStretch = 'semi-expanded';
  // SplitText harfleri ayırdığı için ekrandaki metinde kerning yoktur.
  context.fontKerning = 'none';

  return context.measureText(text).width / 100;
}

/** Ana sayfa dışındaki sayfaların girişi: fotoğraflı üst bölümün altına yakın büyük serif sayfa adı ve altında sayfanın içeriği. */
export function PageHero({ title, columns = 1, className = '', ref, children }: PageHeroProps) {
  const prefersReducedMotion = usePrefersReducedMotion();
  const topRef = useRef<HTMLDivElement>(null);
  const innerRef = useRef<HTMLDivElement>(null);
  const gridRef = useRef<HTMLDivElement>(null);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const columnClass = columns === 2 ? styles.twoColumns : styles.oneColumn;

  useLayoutEffect(() => {
    const top = topRef.current;
    const heading = titleRef.current;
    if (!top || !heading) return;

    let isCancelled = false;
    const applyFit = () => {
      const em = measureTitle(heading, title);
      if (em === null || isCancelled) return;
      top.style.setProperty('--title-em', String(em * TITLE_FIT_MARGIN));
    };

    applyFit();
    // Doğrudan açılışta font sonradan iner, ölçüm gerçek fontla yenilenir.
    const { fontWeight, fontFamily } = getComputedStyle(heading);
    document.fonts.load(`${fontWeight} 1em ${fontFamily}`, title).then(applyFit, () => undefined);

    return () => {
      isCancelled = true;
    };
  }, [title]);

  // Başlık değişince (dil dahil) yeniden bölünür.
  useGSAP(
    () => {
      if (prefersReducedMotion || !titleRef.current) return;

      const delay = getPageIntroDelay();
      SplitText.create(titleRef.current, {
        type: 'chars',
        mask: 'chars',
        autoSplit: true,
        // Harfler kendi maskelerinden aşağıdan yukarı çıkar.
        onSplit: (self) =>
          gsap.from(self.chars, {
            yPercent: 110,
            duration: MOTION.slow,
            ease: MOTION.ease,
            stagger: MOTION.stagger,
            delay,
          }),
      });
    },
    { scope: topRef, dependencies: [title, prefersReducedMotion], revertOnUpdate: true },
  );

  useGSAP(
    () => {
      if (prefersReducedMotion || !gridRef.current) return;

      gsap.from(gridRef.current.children, {
        scaleY: 0,
        transformOrigin: '50% 0%',
        duration: MOTION.slow,
        ease: MOTION.ease,
        stagger: MOTION.stagger,
        delay: getPageIntroDelay(),
      });
    },
    { scope: gridRef, dependencies: [prefersReducedMotion], revertOnUpdate: true },
  );

  return (
    <section ref={ref} className={`${styles.hero} ${className}`}>
      {/* Fotoğraflı üst bölüm koyu zemin sayılır, header burada beyaz görünür. */}
      <div ref={topRef} className={styles.top} data-surface="dark">
        <img
          className={styles.photo}
          src={HERO_PHOTO.src}
          width={HERO_PHOTO.width}
          height={HERO_PHOTO.height}
          alt=""
          decoding="async"
          fetchPriority="high"
        />
        <span className={styles.scrim} aria-hidden="true" />

        <div className={styles.head}>
          {/* SplitText DOM'u değiştirdiği için başlık değişince React temiz bir eleman kurar. */}
          <h1 key={title} ref={titleRef} className={styles.title}>
            {title}
          </h1>
        </div>
      </div>

      <div ref={innerRef} className={styles.inner} data-surface="light" data-page-hero-inner>
        <div ref={gridRef} className={`${styles.grid} ${columnClass}`} aria-hidden="true">
          {Array.from({ length: columns }, (_, index) => (
            <span key={index} className={styles.gridLine} />
          ))}
        </div>

        <div className={`${styles.content} ${columnClass}`}>{children}</div>
      </div>
    </section>
  );
}
