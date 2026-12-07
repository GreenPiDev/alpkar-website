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
 * Fare üzerine gelince bant yumuşakça durur, logo tam opak olur. Açık zeminde logo marka renkleriyle
 * renklenir: aynı çizimin boyalı hali üstte belirir, geçiş yalnızca opaklıkla.
 * Bant fareyle tutulup ya da parmakla basılıp yatayda sürüklenebilir, bırakınca son hızıyla süzülüp
 * yavaşlar ve akışına döner. Dikey parmak hareketi sayfayı kaydırmaya devam eder.
 * Hareket azaltma tercihinde bant durur ve logolar sarmalanan sabit bir dizilim olur.
 */
export function BrandMarquee({ className = '', ...rest }: ComponentProps<'section'>) {
  const { t, i18n } = useTranslation();
  const prefersReducedMotion = usePrefersReducedMotion();
  const hasFinePointer = useHasFinePointer();
  const rootRef = useRef<HTMLElement>(null);
  const viewportRef = useRef<HTMLDivElement>(null);
  // Renkli logolar yalnızca hover olan cihazlarda indirilir, dokunmatik ekranlar fazladan dosya yüklemez.
  const showColor = hasFinePointer;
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

      const copyWidth = copy.offsetWidth;
      // Bandı piksel cinsinden kaydırır: sağa sürükleme ilerlemeyi geri alır, kopya boyunda başa sarar.
      const shiftBy = (px: number) => loop.progress(gsap.utils.wrap(0, 1, loop.progress() - px / copyWidth));

      const settleTo = (timeScale: number) =>
        gsap.to(loop, { timeScale, duration: MOTION.brandMarqueeSettle, ease: MOTION.ease, overwrite: true });

      let isHovering = false;
      let activePointer: number | null = null;
      let lastX = 0;
      let lastTime = 0;
      let velocity = 0; // px/sn
      let isGliding = false;

      // Sürükleme ya da süzülme bitince akış kaldığı yerden yumuşakça hızlanır, fare üstündeyse durgun kalır.
      const resume = () => settleTo(isHovering ? 0 : 1);

      // Bırakıldıktan sonra bant son hızıyla süzülüp sürtünmeyle yavaşlar.
      function glide(_time: number, deltaTime: number) {
        velocity *= Math.pow(MOTION.brandMarqueeFriction, deltaTime / (1000 / 60));
        shiftBy((velocity * deltaTime) / 1000);
        if (Math.abs(velocity) < MOTION.brandMarqueeMinVelocity) stopGlide(true);
      }
      function stopGlide(shouldResume: boolean) {
        if (!isGliding) return;
        isGliding = false;
        gsap.ticker.remove(glide);
        if (shouldResume) resume();
      }

      const onPointerDown = contextSafe((event: PointerEvent) => {
        if (activePointer !== null || (event.pointerType === 'mouse' && event.button !== 0)) return;
        activePointer = event.pointerId;
        lastX = event.clientX;
        lastTime = event.timeStamp;
        velocity = 0;
        stopGlide(false);
        gsap.killTweensOf(loop);
        loop.timeScale(0);
        viewport.setPointerCapture(event.pointerId);
      });

      const onPointerMove = contextSafe((event: PointerEvent) => {
        if (event.pointerId !== activePointer) return;
        const dx = event.clientX - lastX;
        const dt = event.timeStamp - lastTime;
        shiftBy(dx);
        // Hız son hareketlere ağırlık verilerek yumuşatılır, tek titrek olay fırlatmayı bozmasın.
        if (dt > 0) velocity = 0.8 * ((dx / dt) * 1000) + 0.2 * velocity;
        lastX = event.clientX;
        lastTime = event.timeStamp;
      });

      const onPointerEnd = contextSafe((event: PointerEvent) => {
        if (event.pointerId !== activePointer) return;
        activePointer = null;
        if (viewport.hasPointerCapture(event.pointerId)) viewport.releasePointerCapture(event.pointerId);
        // Parmak durup sonra kalktıysa fırlatma yoktur. Tarayıcı dikey kaydırmayı devraldıysa (cancel) de süzülmez.
        const isFling = event.type === 'pointerup' && event.timeStamp - lastTime < MOTION.brandMarqueeFlingWindow;
        if (isFling && Math.abs(velocity) >= MOTION.brandMarqueeMinVelocity) {
          isGliding = true;
          gsap.ticker.add(glide);
        } else {
          resume();
        }
      });

      // Hover yalnızca fareli cihazlarda: bant yumuşakça durur, çıkınca yeniden hızlanır.
      const onPointerEnter = contextSafe((event: PointerEvent) => {
        if (event.pointerType !== 'mouse') return;
        isHovering = true;
        if (activePointer === null && !isGliding) settleTo(0);
      });
      const onPointerLeave = contextSafe((event: PointerEvent) => {
        if (event.pointerType !== 'mouse') return;
        isHovering = false;
        if (activePointer === null && !isGliding) settleTo(1);
      });

      viewport.addEventListener('pointerdown', onPointerDown);
      viewport.addEventListener('pointermove', onPointerMove);
      viewport.addEventListener('pointerup', onPointerEnd);
      viewport.addEventListener('pointercancel', onPointerEnd);
      if (hasFinePointer) {
        viewport.addEventListener('pointerenter', onPointerEnter);
        viewport.addEventListener('pointerleave', onPointerLeave);
      }

      return () => {
        gsap.ticker.remove(glide);
        viewport.removeEventListener('pointerdown', onPointerDown);
        viewport.removeEventListener('pointermove', onPointerMove);
        viewport.removeEventListener('pointerup', onPointerEnd);
        viewport.removeEventListener('pointercancel', onPointerEnd);
        viewport.removeEventListener('pointerenter', onPointerEnter);
        viewport.removeEventListener('pointerleave', onPointerLeave);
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
                  <li key={brand.id} className={`${styles.item} ${showColor && brand.logoColor ? styles.hasColor : ''}`}>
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
                    {showColor && brand.logoColor && (
                      // Tek renkli logonun görsel kopyası, adı zaten onda okunur.
                      <img
                        className={styles.colorLogo}
                        src={brand.logoColor}
                        alt=""
                        width={BRAND_LOGO_SIZE}
                        height={BRAND_LOGO_SIZE}
                        decoding="async"
                        fetchPriority="low"
                        draggable={false}
                      />
                    )}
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
