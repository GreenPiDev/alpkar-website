import { type MouseEvent, useCallback, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';
import { gsap, MOTION, useGSAP } from '../../../animations/gsap';
import { usePrefersReducedMotion } from '../../../hooks/useDevice';
import { useScrollLock } from '../../../hooks/useSmoothScroll';
import { RollText } from '../RollText/RollText';
import styles from './Lightbox.module.css';

const CLOSE_TIME_SCALE = 1.5;
// Küçük görseller tam ekranda gerçek boyutlarının en çok bu katına büyütülür; daha fazlası yalnızca bulanıklık getirir.
const SMALL_IMAGE_UPSCALE = 2.5;
// Sahnenin üst (kapatma düğmesi) ve alt boşluğunun toplamı, Lightbox.module.css'teki `.stage` dolgusuyla uyumlu.
const STAGE_BLOCK_PADDING = 'calc(var(--touch-target) + var(--space-md) * 2 + env(safe-area-inset-top) + env(safe-area-inset-bottom))';
// Atıf satırı varsa altta onun yüksekliği de ayrılır (`.withCredit`).
const CREDIT_BLOCK_SIZE = 'var(--touch-target)';

/** Görsel en-boy oranını koruyarak sahneye sığar ve gerçek boyutunun `SMALL_IMAGE_UPSCALE` katını geçmez. */
function getFitWidth(width: number, height: number, hasCredit: boolean) {
  const padding = hasCredit ? `${STAGE_BLOCK_PADDING} - ${CREDIT_BLOCK_SIZE}` : STAGE_BLOCK_PADDING;
  return `min(100%, ${width * SMALL_IMAGE_UPSCALE}px, calc((100dvh - ${padding}) * ${width / height}))`;
}

/** Serbest lisanslı görsellerde lisansın istediği atıf: yazar, lisans ve kaynak sayfası. */
export type ImageCredit = { author: string; license: string; source: string };

type LightboxProps = {
  src: string;
  alt: string;
  onClose: () => void;
  /** Küçük yazılı belgeler ekrana sığdırılmaz, gerçek boyutunda açılır ve kaydırılır. */
  isDocument?: boolean;
  /** Görselin piksel ölçüleri. Verilirse küçük görseller ekrana sığacak kadar (en çok `SMALL_IMAGE_UPSCALE` kat) büyütülür. */
  width?: number;
  height?: number;
  credit?: ImageCredit;
};

/**
 * Görseli tam ekran gösterir. Yapışık bölümlerdeki transform'lardan etkilenmemesi için `body` altına kurulur.
 * Yerel `dialog` kullanılmaz, üst katmana çıkıp özel imlecin altında kalırdı.
 */
export function Lightbox({ src, alt, onClose, isDocument = false, width, height, credit }: LightboxProps) {
  const { t, i18n } = useTranslation();
  const prefersReducedMotion = usePrefersReducedMotion();
  const rootRef = useRef<HTMLDivElement>(null);
  const curtainRef = useRef<HTMLDivElement>(null);
  const imageRef = useRef<HTMLImageElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const timelineRef = useRef<gsap.core.Timeline | null>(null);

  useScrollLock(true);

  // Perde hareketi burada da tekrar eder: siyah zemin alttan dolar, görsel üstüne oturur.
  useGSAP(
    () => {
      if (prefersReducedMotion || !curtainRef.current || !imageRef.current || !closeButtonRef.current) return;

      timelineRef.current = gsap
        .timeline({ defaults: { ease: MOTION.ease, duration: MOTION.base } })
        .from(curtainRef.current, { scaleY: 0 }, 0)
        .from(imageRef.current, { y: 48, autoAlpha: 0 }, MOTION.stagger * 2)
        // Gizli öğeye odak verilemediği için yalnızca opaklık değişir.
        .from(closeButtonRef.current, { opacity: 0 }, MOTION.stagger * 2);
    },
    { scope: rootRef },
  );

  const close = useCallback(() => {
    const timeline = timelineRef.current;
    if (!timeline || timeline.progress() === 0) {
      onClose();
      return;
    }

    timeline.eventCallback('onReverseComplete', onClose).timeScale(CLOSE_TIME_SCALE).reverse();
  }, [onClose]);

  // Odak pencerenin içinde kalır: kapatma düğmesi ve varsa atıftaki kaynak bağlantısı arasında döner.
  useEffect(() => {
    const previouslyFocused = document.activeElement;
    closeButtonRef.current?.focus({ preventScroll: true });

    return () => {
      if (previouslyFocused instanceof HTMLElement) previouslyFocused.focus({ preventScroll: true });
    };
  }, []);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') close();
      if (event.key !== 'Tab') return;

      event.preventDefault();
      const focusables = Array.from(rootRef.current?.querySelectorAll<HTMLElement>('button, a[href]') ?? []);
      if (focusables.length === 0) return;
      const index = focusables.indexOf(document.activeElement as HTMLElement);
      const step = event.shiftKey ? -1 : 1;
      focusables[(index + step + focusables.length) % focusables.length].focus({ preventScroll: true });
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [close]);

  // Görselin kendisine tıklamak kapatmaz, çevresindeki zemine tıklamak kapatır.
  const handleBackdropClick = (event: MouseEvent<HTMLDivElement>) => {
    if (event.target !== imageRef.current) close();
  };

  return createPortal(
    <div ref={rootRef} className={styles.root} role="dialog" aria-modal="true" aria-label={alt}>
      <div ref={curtainRef} className={styles.curtain} />

      <div
        className={`${styles.stage} ${isDocument ? styles.documentStage : ''} ${credit ? styles.withCredit : ''}`}
        onClick={handleBackdropClick}
        data-lenis-prevent={isDocument ? true : undefined}
      >
        <img
          ref={imageRef}
          className={`${styles.image} ${isDocument ? styles.documentImage : ''}`}
          src={src}
          alt={alt}
          width={width}
          height={height}
          style={
            !isDocument && width && height
              ? { inlineSize: getFitWidth(width, height, Boolean(credit)), blockSize: 'auto' }
              : undefined
          }
        />
      </div>

      {credit && (
        <p className={styles.credit}>
          <span>{t('imageCredit.author', { author: credit.author })}</span>
          <span>{t('imageCredit.license', { license: credit.license })}</span>
          <a className={styles.creditLink} href={credit.source} target="_blank" rel="noopener noreferrer">
            {t('imageCredit.source')}
          </a>
        </p>
      )}

      <button ref={closeButtonRef} className={styles.close} type="button" aria-label={t('a11y.close')} onClick={close}>
        <span className={styles.closeMark} aria-hidden="true" />
        <span className={styles.closeLabel}>
          <RollText text={t('a11y.close').toLocaleUpperCase(i18n.language)} />
        </span>
      </button>
    </div>,
    document.body,
  );
}
