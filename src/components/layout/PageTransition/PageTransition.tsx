import { Fragment, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { type BlockerFunction, NavigationType, useBlocker } from 'react-router';
import { gsap, MOTION, useGSAP } from '../../../animations/gsap';
import { LOGO_FOR_DARK, LOGO_HEIGHT, LOGO_WIDTH } from '../../../content/brand';
import { NAV_ITEMS, SAMPLE_NAV_ITEMS } from '../../../content/navigation';
import { getProductLabelKey } from '../../../content/products';
import { getCorporateLabelKey } from '../../../content/corporate';
import { getServiceLabelKey } from '../../../content/services';
import { REDUCED_MOTION_QUERY } from '../../../hooks/useDevice';
import { getLocaleFromPathname, stripLocale } from '../../../i18n/locale';
import styles from './PageTransition.module.css';

type Phase = 'idle' | 'entering' | 'covered' | 'leaving';

// Fontun hem latin hem latin-ext dosyası önceden insin, ilk geçişte yazı atlamasın.
const FONT_PRELOAD_GLYPHS = 'AİŞĞÇÖÜ';

/**
 * Satır kutusunun ortası ile büyük harflerin ortası arasındaki farkı em cinsinden verir.
 * Fontun üst ve alt payı eşit olmadığından yazı, kutuya ortalandığında gözle ortada durmaz.
 * Fark satır yüksekliğinden bağımsızdır: (alt pay - üst pay + büyük harf yüksekliği) / 2.
 */
function getCapCenterShift(font: string): number | null {
  const context = document.createElement('canvas').getContext('2d');
  if (!context) return null;
  context.font = font;
  const { fontBoundingBoxAscent, fontBoundingBoxDescent, actualBoundingBoxAscent } = context.measureText('H');
  if (!fontBoundingBoxAscent || !actualBoundingBoxAscent) return null;
  const size = 100;
  return (fontBoundingBoxDescent - fontBoundingBoxAscent + actualBoundingBoxAscent) / 2 / size;
}

/**
 * Harfler arası gecikme. Kısa adlarda sabit aralık kullanılır, uzun adlarda ortadan en dış harfe
 * kadar geçen süre `curtainLabelSpread` ile sınırlanır: perde süresi yazı uzunluğuyla büyümez.
 */
function getLabelStaggerEach(charCount: number): number {
  if (charCount <= 1) return MOTION.curtainLabelStagger;
  return Math.min(MOTION.curtainLabelStagger, (MOTION.curtainLabelSpread * 2) / (charCount - 1));
}

/**
 * Yarıların ayrılmaya başlayacağı an (çıkış zaman çizelgesinin başından, saniye).
 * Ek yeri ekranın ortasında, harflerin tam arkasında açılır: harfler maskesinden çıkmadan
 * yarılar ayrılırsa beyaz yazı bir an yeni sayfanın üstünde kalır. Bu yüzden açılma,
 * ortadan dışa sıralanan harflerin en sonuncusu çıkarken başlar.
 */
function getOpenAt(charCount: number): number {
  if (charCount === 0) return 0;
  const lastCharEnd = MOTION.curtainLabel + (getLabelStaggerEach(charCount) * (charCount - 1)) / 2;
  return Math.max(0, lastCharEnd - MOTION.curtainOpenOverlap);
}

// Dil değişiminde ve yönlendirmelerde (replace) perde çalışmaz.
const isPageChange: BlockerFunction = ({ currentLocation, nextLocation, historyAction }) =>
  historyAction !== NavigationType.Replace &&
  stripLocale(currentLocation.pathname) !== stripLocale(nextLocation.pathname);

/**
 * "Akım" geçişi: ortadan bir hat çekilir, iki yarı hattan büyüyüp ekranı kaplar, sonra kapı gibi ayrılır.
 * Sayfa değişimini perde ekranı kaplayana kadar bekletir, yeni sayfa perdenin arkasında açılır.
 * Linkler ve tarayıcının geri/ileri tuşları aynı yoldan geçer.
 */
export function PageTransition() {
  const { i18n } = useTranslation();
  const blocker = useBlocker(isPageChange);
  const blockerRef = useRef(blocker);
  const syncRef = useRef<(() => void) | null>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const lineRef = useRef<HTMLDivElement>(null);
  const topRef = useRef<HTMLDivElement>(null);
  const bottomRef = useRef<HTMLDivElement>(null);
  const [targetPathname, setTargetPathname] = useState('/');

  // Perde kalkarken blocker boşa düşer, hedef sayfa bilgisi burada saklanır.
  if (blocker.state === 'blocked' && blocker.location.pathname !== targetPathname) {
    setTargetPathname(blocker.location.pathname);
  }

  useGSAP(
    (_context, contextSafe) => {
      const root = rootRef.current;
      const line = lineRef.current;
      const top = topRef.current;
      const bottom = bottomRef.current;
      if (!root || !line || !top || !bottom || !contextSafe) return;

      let phase: Phase = 'idle';
      const isReduced = () => window.matchMedia(REDUCED_MOTION_QUERY).matches;
      // Harfler (ana sayfada logo) hedef değiştikçe yeniden çizildiği için her seferinde güncel liste alınır.
      const getChars = () => gsap.utils.toArray<HTMLElement>(`.${styles.char}`, root);
      const getLabelStagger = (charCount: number) =>
        ({ each: getLabelStaggerEach(charCount), from: 'center' }) as const;

      const handleCovered = () => {
        phase = 'covered';
        sync();
      };

      const handleLeft = () => {
        gsap.set(root, { autoAlpha: 0 });
        delete document.documentElement.dataset.pageCurtain;
        phase = 'idle';
        sync();
      };

      const enter = () => {
        phase = 'entering';
        const chars = getChars();
        const reduced = isReduced();
        // Yeni sayfa giriş animasyonu, perde ayrılmaya başladıktan biraz sonrasına kadar bekler.
        const introDelay = reduced
          ? MOTION.curtainHold + MOTION.fast
          : MOTION.curtainHold + getOpenAt(chars.length) + MOTION.curtainReveal;
        document.documentElement.dataset.pageCurtain = String(introDelay);

        if (reduced) {
          gsap.set(line, { autoAlpha: 0 });
          gsap.set([top, bottom], { scaleY: 1, yPercent: 0 });
          gsap.set(chars, { yPercent: 0 });
          gsap.to(root, { autoAlpha: 1, duration: MOTION.fast, ease: 'none', onComplete: handleCovered });
          return;
        }

        const tl = gsap
          .timeline({ defaults: { ease: MOTION.ease }, onComplete: handleCovered })
          .set(root, { autoAlpha: 1 })
          .set([top, bottom], { scaleY: 0, yPercent: 0 })
          // 1. Hat: ekranın ortasından soldan sağa akım geçer.
          .fromTo(line, { scaleX: 0, autoAlpha: 1 }, { scaleX: 1, duration: MOTION.curtainLine })
          // 2. Kapanma: iki yarı hattan dışa doğru büyür.
          .to([top, bottom], { scaleY: 1, duration: MOTION.curtain }, MOTION.curtainLine * 0.85)
          .set(line, { autoAlpha: 0 });

        if (chars.length > 0) {
          tl.fromTo(
            chars,
            { yPercent: 110 },
            { yPercent: 0, duration: MOTION.curtainLabel, stagger: getLabelStagger(chars.length) },
            MOTION.curtainLine * 0.85 + MOTION.curtainLabelDelay,
          );
        }
      };

      const leave = () => {
        phase = 'leaving';

        if (isReduced()) {
          gsap.to(root, {
            autoAlpha: 0,
            duration: MOTION.fast,
            delay: MOTION.curtainHold,
            ease: 'none',
            onComplete: handleLeft,
          });
          return;
        }

        const chars = getChars();
        const tl = gsap.timeline({
          defaults: { ease: MOTION.ease },
          delay: MOTION.curtainHold,
          onComplete: handleLeft,
        });

        if (chars.length > 0) {
          tl.to(
            chars,
            { yPercent: -110, duration: MOTION.curtainLabel, stagger: getLabelStagger(chars.length) },
            0,
          );
        }

        // 3. Açılma: harfler çıkınca iki yarı kapı gibi ayrılır, yeni sayfa ortadan görünür.
        tl.to(top, { yPercent: -100, duration: MOTION.curtain }, getOpenAt(chars.length)).to(
          bottom,
          { yPercent: 100, duration: MOTION.curtain },
          '<',
        );
      };

      // Animasyon sürerken gelen yeni bir gezinmede en son hedefe gidilir.
      const sync = contextSafe(() => {
        const current = blockerRef.current;

        if (phase === 'idle' && current.state === 'blocked') enter();
        else if (phase === 'covered' && current.state === 'blocked') current.proceed();
        else if (phase === 'covered' && current.state === 'unblocked') leave();
      });

      syncRef.current = sync;
      return () => {
        syncRef.current = null;
      };
    },
    { scope: rootRef },
  );

  useEffect(() => {
    blockerRef.current = blocker;
    syncRef.current?.();
  }, [blocker]);

  useEffect(() => {
    // İlk hedef ana sayfa olduğunda yazı elemanı yoktur, font bilgisi token'lardan okunur.
    const rootStyle = getComputedStyle(document.documentElement);
    const fontFamily = rootStyle.getPropertyValue('--font-curtain').trim();
    const fontWeight = rootStyle.getPropertyValue('--weight-display').trim();
    if (!fontFamily) return;
    let isActive = true;

    document.fonts
      .load(`${fontWeight} 1em ${fontFamily}`, FONT_PRELOAD_GLYPHS)
      .then(() => {
        const shift = getCapCenterShift(`${fontWeight} 100px ${fontFamily}`);
        if (isActive && shift !== null) rootRef.current?.style.setProperty('--curtain-label-shift', `${shift}em`);
      })
      .catch(() => undefined);

    return () => {
      isActive = false;
    };
  }, []);

  const locale = getLocaleFromPathname(targetPathname);
  const targetRoute = stripLocale(targetPathname);
  const targetItem = [...NAV_ITEMS, ...SAMPLE_NAV_ITEMS].find(({ path }) => path === targetRoute);
  // Ana sayfaya dönüşte sayfa adı yerine logo görünür.
  const isHome = targetRoute === '/';
  const subpageLabelKey =
    getCorporateLabelKey(targetRoute) ?? getServiceLabelKey(targetRoute) ?? getProductLabelKey(targetRoute);
  const labelKey = subpageLabelKey ?? (targetItem && targetItem.path !== '/' ? targetItem.labelKey : null);
  const label = labelKey ? i18n.getFixedT(locale)(labelKey).toLocaleUpperCase(locale) : '';

  return (
    <div ref={rootRef} className={styles.curtain} aria-hidden="true">
      <div ref={topRef} className={styles.panelTop} />
      <div ref={bottomRef} className={styles.panelBottom} />
      <div ref={lineRef} className={styles.line} />
      <div className={styles.content}>
        {isHome ? (
          <div className={styles.logoMask}>
            <img
              className={`${styles.char} ${styles.logo}`}
              src={LOGO_FOR_DARK}
              width={LOGO_WIDTH}
              height={LOGO_HEIGHT}
              alt=""
            />
          </div>
        ) : (
          // Harfler kendi maskelerinden ortadan dışa doğru sırayla çıkar.
          <span className={styles.label}>
            {label.split(' ').map((word, wordIndex) => (
              <Fragment key={`${label}-${wordIndex}`}>
                {wordIndex > 0 && ' '}
                <span className={styles.word}>
                  {Array.from(word).map((char, charIndex) => (
                    <span key={charIndex} className={styles.mask}>
                      <span className={styles.char}>{char}</span>
                    </span>
                  ))}
                </span>
              </Fragment>
            ))}
          </span>
        )}
      </div>
    </div>
  );
}
