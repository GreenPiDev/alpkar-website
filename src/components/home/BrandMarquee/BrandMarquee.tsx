import { type ComponentProps, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { gsap, MOTION, ScrollTrigger, useGSAP } from '../../../animations/gsap';
import { BRAND_LOGO_SIZE, BRANDS } from '../../../content/brands';
import { useHasFinePointer, usePrefersReducedMotion } from '../../../hooks/useDevice';
import styles from './BrandMarquee.module.css';

// Tek kopya en geniş ekrandan kısa kalabileceği için liste üç kez yazılır, bant bir kopya boyu kayıp başa döner.
const COPY_COUNT = 3;

/**
 * Birlikte çalışılan markaların yavaş akan tek renk logo bandı. Zemini içinde durduğu bölümden alır,
 * logolar `--surface-logo-filter` ile zemine göre beyaz ya da siyah çizilir.
 * Fare üzerine gelince bant yumuşakça durur, logo tam opak olur.
 * Hareket azaltma tercihinde bant durur ve logolar sarmalanan sabit bir dizilim olur.
 */
export function BrandMarquee({ className = '', ...rest }: ComponentProps<'section'>) {
  const { t, i18n } = useTranslation();
  const prefersReducedMotion = usePrefersReducedMotion();
  const hasFinePointer = useHasFinePointer();
  const rootRef = useRef<HTMLElement>(null);
  const viewportRef = useRef<HTMLDivElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);

  useGSAP(
    (_context, contextSafe) => {
      const viewport = viewportRef.current;
      const track = trackRef.current;
      const copy = track?.firstElementChild;
      if (prefersReducedMotion || !viewport || !track || !(copy instanceof HTMLElement) || !contextSafe) return;

      // Hız ekran genişliğinden bağımsız sabit kalsın diye süre kopya boyundan hesaplanır.
      const loop = gsap.to(track, {
        xPercent: -100 / COPY_COUNT,
        duration: copy.offsetWidth / MOTION.brandMarqueeSpeed,
        ease: 'none',
        repeat: -1,
      });

      // Ekran dışındayken çalışmaz.
      ScrollTrigger.create({
        trigger: rootRef.current,
        start: 'top bottom',
        end: 'bottom top',
        onToggle: (self) => (self.isActive ? loop.play() : loop.pause()),
      });

      // Hover yalnızca fareli cihazlarda: bant yumuşakça durur, çıkınca yeniden hızlanır.
      if (!hasFinePointer) return;

      const settleTo = (timeScale: number) =>
        gsap.to(loop, { timeScale, duration: MOTION.brandMarqueeSettle, ease: MOTION.ease, overwrite: true });
      const onEnter = contextSafe(() => settleTo(0));
      const onLeave = contextSafe(() => settleTo(1));
      viewport.addEventListener('mouseenter', onEnter);
      viewport.addEventListener('mouseleave', onLeave);

      return () => {
        viewport.removeEventListener('mouseenter', onEnter);
        viewport.removeEventListener('mouseleave', onLeave);
      };
    },
    { scope: rootRef, dependencies: [prefersReducedMotion, hasFinePointer, i18n.language], revertOnUpdate: true },
  );

  return (
    <section
      {...rest}
      ref={rootRef}
      className={`${styles.section} ${className}`}
      aria-label={t('brands.title')}
    >
      <div ref={viewportRef} className={styles.viewport}>
        <div ref={trackRef} className={styles.track}>
          {Array.from({ length: COPY_COUNT }, (_, copyIndex) => {
            const isDuplicate = copyIndex > 0;
            return (
              <ul
                key={copyIndex}
                className={`${styles.list} ${isDuplicate ? styles.duplicate : ''}`}
                aria-hidden={isDuplicate || undefined}
              >
                {BRANDS.map((brand) => (
                  <li key={brand.id} className={styles.item}>
                    <img
                      className={styles.logo}
                      src={brand.logo}
                      alt={isDuplicate ? '' : t('brands.logoAlt', { name: brand.name })}
                      width={BRAND_LOGO_SIZE}
                      height={BRAND_LOGO_SIZE}
                      // Yatayda ekran dışındaki kopyalar geç yüklenip boş görünmesin diye lazy kullanılmaz, dosyalar küçüktür.
                      decoding="async"
                      fetchPriority="low"
                      draggable={false}
                    />
                  </li>
                ))}
              </ul>
            );
          })}
        </div>
      </div>
    </section>
  );
}
