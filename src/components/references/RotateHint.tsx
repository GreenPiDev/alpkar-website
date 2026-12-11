import { useCallback, useEffect, useId, useRef } from 'react';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';
import { gsap, MOTION, useGSAP } from '../../animations/gsap';
import { getPageIntroDelay } from '../../animations/pageIntro';
import { usePrefersReducedMotion } from '../../hooks/useDevice';
import { useScrollLock } from '../../hooks/useSmoothScroll';
import styles from './RotateHint.module.css';

// İkondaki telefonun dönüş merkezi (SVG birimi) ve döndükten sonra yan duruşta bekleme süresi (sn).
const ICON_ORIGIN = '48 48';
const TURN_HOLD = 1.1;

type RotateHintProps = {
  /** Katman kapanma hareketi bitince çağrılır. */
  onDone: () => void;
};

/**
 * Dik telefonda referans haritası 90° çevrilmiş durur. Sayfaya girişte koyu bir katman ziyaretçiye telefonu yan
 * çevirmesini söyler (başlık ve ikon yeter, açıklama yoktur): çizgisel bir telefon, çevrilmesi gereken yöne (saatin tersine) dönüp bekler ve geri gelir.
 * "Anladım" düğmesi, katmanın herhangi bir yerine dokunmak ve Esc katmanı kapatır. Sayfa geçişindeki ya da `PageHero`'daki
 * transform'lardan etkilenmesin diye `body` altına kurulur.
 */
export function RotateHint({ onDone }: RotateHintProps) {
  const { t } = useTranslation('references');
  const prefersReducedMotion = usePrefersReducedMotion();
  const titleId = useId();
  const rootRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const isClosingRef = useRef(false);

  useScrollLock(true);

  // Zemin hemen belirir (perdeyle gelindiyse kapılar onun üstünde açılır), içerik perde kalkınca sırayla yükselir.
  // Ardından ikondaki telefon tekrar tekrar yan çevrilir.
  useGSAP(
    () => {
      const root = rootRef.current;
      if (prefersReducedMotion || !root) return;

      const delay = getPageIntroDelay();
      gsap.from(root, { opacity: 0, duration: MOTION.base, ease: MOTION.ease });
      // Düğme odaklanabilir kalsın diye yalnızca opaklık ve konum değişir (visibility değil).
      gsap.from(root.querySelectorAll('[data-hint-item]'), {
        opacity: 0,
        y: 24,
        duration: MOTION.slow,
        ease: MOTION.ease,
        stagger: MOTION.stagger * 2,
        delay,
      });

      const phone = root.querySelector('[data-hint-phone]');
      const arrow = root.querySelector('[data-hint-arrow]');
      if (!phone || !arrow) return;
      gsap
        .timeline({ repeat: -1, repeatDelay: TURN_HOLD, delay: delay + MOTION.slow, defaults: { ease: MOTION.ease } })
        .to(phone, { rotation: -90, svgOrigin: ICON_ORIGIN, duration: MOTION.slow * 1.25 })
        .to(arrow, { opacity: 0.25, duration: MOTION.base }, '<')
        .to(phone, { rotation: 0, svgOrigin: ICON_ORIGIN, duration: MOTION.slow * 1.25 }, `+=${TURN_HOLD}`)
        .to(arrow, { opacity: 1, duration: MOTION.base }, '<');
    },
    { scope: rootRef, dependencies: [prefersReducedMotion], revertOnUpdate: true },
  );

  const close = useCallback(() => {
    const root = rootRef.current;
    if (isClosingRef.current) return;
    isClosingRef.current = true;
    if (!root || prefersReducedMotion) {
      onDone();
      return;
    }
    gsap.to(root, { opacity: 0, duration: MOTION.base, ease: MOTION.ease, onComplete: onDone });
  }, [onDone, prefersReducedMotion]);

  // Odak katmanın tek düğmesindedir; kapanınca önceki öğeye döner.
  useEffect(() => {
    const previouslyFocused = document.activeElement;
    buttonRef.current?.focus({ preventScroll: true });

    return () => {
      if (previouslyFocused instanceof HTMLElement && previouslyFocused.isConnected) {
        previouslyFocused.focus({ preventScroll: true });
      }
    };
  }, []);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') close();
      if (event.key !== 'Tab') return;
      event.preventDefault();
      buttonRef.current?.focus({ preventScroll: true });
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [close]);

  return createPortal(
    <div
      ref={rootRef}
      className={styles.root}
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      onClick={close}
    >
      <div className={styles.content}>
        <svg className={styles.icon} viewBox="0 0 96 96" aria-hidden="true" data-hint-item>
          {/* Saatin tersine dönüşü gösteren kavisli ok. */}
          <g className={styles.arrow} data-hint-arrow>
            <path d="M78.6 22.3A40 40 0 0 0 17.4 22.3" />
            <path d="M24.2 20.5 17.4 22.3 18 15.3" />
          </g>
          <g className={styles.phone} data-hint-phone>
            <rect x="33" y="18" width="30" height="60" rx="5" />
            <path className={styles.phoneDetail} d="M44 23.5h8" />
          </g>
        </svg>

        <h2 id={titleId} className={styles.title} data-hint-item>
          {t('rotateHint.title')}
        </h2>

        <button ref={buttonRef} type="button" className={styles.action} onClick={close} data-hint-item>
          {t('rotateHint.action')}
        </button>
      </div>
    </div>,
    document.body,
  );
}
