import { useId, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useLocation } from 'react-router';
import { gsap, MOTION, useGSAP } from '../../../animations/gsap';
import { drawLines, revealFromMask, revealWordsOnScroll } from '../../../animations/reveal';
import { getProductPath, PRODUCT_GROUPS } from '../../../content/products';
import { useHasFinePointer, usePrefersReducedMotion } from '../../../hooks/useDevice';
import { getLocaleFromPathname, localizePath } from '../../../i18n/locale';
import { RollArrow } from '../../ui/RollText/RollText';
import styles from './HomeProducts.module.css';

// Önizlemenin imleçten ve ekran kenarından uzaklığı (px).
const PREVIEW_OFFSET = 32;

type PreviewApi = {
  move: (x: number, y: number) => void;
  show: (index: number) => void;
  hide: () => void;
};

/**
 * Koyu zeminde ürün grupları, büyük ve numaralı bir dizin olarak. Şablon kart ızgarası yerine tipografi:
 * her satır grubun adı ve (varsa) alt ürünleridir. Fareli cihazlarda satırın üzerine gelince grubun görseli
 * imleci yumuşakça izleyen bir önizlemede belirir; görseller ilk hover'da iner. Dokunmatik cihazlarda ve
 * hareket azaltma tercihinde önizleme yoktur, dizin tek başına çalışır.
 */
export function HomeProducts({ withRail = false }: { withRail?: boolean }) {
  const { t, i18n } = useTranslation('home');
  const locale = getLocaleFromPathname(useLocation().pathname);
  const prefersReducedMotion = usePrefersReducedMotion();
  const hasFinePointer = useHasFinePointer();
  const rootRef = useRef<HTMLElement>(null);
  const previewRef = useRef<HTMLDivElement>(null);
  const previewApiRef = useRef<PreviewApi | null>(null);
  const titleId = useId();
  const [isPreviewLoaded, setIsPreviewLoaded] = useState(false);
  const hasPreview = hasFinePointer && !prefersReducedMotion;

  useGSAP(
    () => {
      const root = rootRef.current;
      if (prefersReducedMotion || !root) return;

      const title = root.querySelector<HTMLElement>('[data-products-title]');
      if (title) revealWordsOnScroll(title);

      const index = root.querySelector('[data-index]');
      if (index) {
        drawLines(Array.from(index.querySelectorAll('[data-line]')), index);
        revealFromMask(Array.from(index.querySelectorAll('[data-row]')), index);
      }
    },
    { scope: rootRef, dependencies: [prefersReducedMotion], revertOnUpdate: true },
  );

  // Önizleme: imleci gecikmeyle izler, satırlar arasında görseller yumuşakça yer değiştirir.
  useGSAP(
    (_context, contextSafe) => {
      const preview = previewRef.current;
      if (!hasPreview || !preview || !contextSafe) return;

      gsap.set(preview, { yPercent: -50, autoAlpha: 0, scale: 0.85, transformOrigin: '0% 50%' });
      const xTo = gsap.quickTo(preview, 'x', { duration: MOTION.previewFollow, ease: 'power3' });
      const yTo = gsap.quickTo(preview, 'y', { duration: MOTION.previewFollow, ease: 'power3' });
      let isVisible = false;
      let currentIndex = -1;

      previewApiRef.current = {
        // İmlecin sağında durur, ekranın sağ kenarından taşmaz. Görünmezken yerine atlar, görünürken izler.
        move: (pointerX, y) => {
          const x = Math.min(pointerX + PREVIEW_OFFSET, window.innerWidth - preview.offsetWidth - PREVIEW_OFFSET);
          if (isVisible) {
            xTo(x);
            yTo(y);
          } else {
            xTo(x, x);
            yTo(y, y);
          }
        },
        show: contextSafe((index: number) => {
          if (index !== currentIndex) {
            preview.querySelectorAll<HTMLElement>('[data-preview-image]').forEach((image) => {
              gsap.to(image, {
                autoAlpha: Number(image.dataset.previewImage) === index ? 1 : 0,
                duration: MOTION.fast,
                overwrite: true,
              });
            });
            currentIndex = index;
          }
          if (!isVisible) {
            isVisible = true;
            gsap.to(preview, { autoAlpha: 1, scale: 1, duration: MOTION.base, ease: MOTION.ease, overwrite: 'auto' });
          }
        }),
        hide: contextSafe(() => {
          isVisible = false;
          gsap.to(preview, { autoAlpha: 0, scale: 0.85, duration: MOTION.base, ease: MOTION.ease, overwrite: 'auto' });
        }),
      };

      return () => {
        previewApiRef.current = null;
      };
    },
    { dependencies: [hasPreview], revertOnUpdate: true },
  );

  return (
    <section
      ref={rootRef}
      className={`${styles.section} ${withRail ? styles.withRail : ''}`}
      data-surface="dark"
      aria-labelledby={titleId}
    >
      <header className={styles.head}>
        <p className={styles.label}>{t('products.label').toLocaleUpperCase(i18n.language)}</p>
        <h2 id={titleId} className={styles.title} data-products-title>
          {t('products.title')}
        </h2>
        <p className={styles.count}>{t('products.count', { count: PRODUCT_GROUPS.length })}</p>
      </header>

      <ul
        className={styles.index}
        data-index
        onPointerEnter={(event) => {
          if (hasPreview && event.pointerType === 'mouse') setIsPreviewLoaded(true);
        }}
        onPointerMove={(event) => {
          if (event.pointerType === 'mouse') previewApiRef.current?.move(event.clientX, event.clientY);
        }}
        onPointerLeave={() => previewApiRef.current?.hide()}
      >
        {PRODUCT_GROUPS.map((group, index) => {
          const name = t(group.labelKey, { ns: 'common' });

          return (
            <li key={group.key} className={styles.row}>
              <span className={styles.line} aria-hidden="true" data-line />
              <Link
                className={styles.link}
                to={localizePath(getProductPath(group), locale)}
                aria-label={t('products.action', { product: name })}
                onPointerEnter={(event) => {
                  if (event.pointerType === 'mouse') previewApiRef.current?.show(index);
                }}
              >
                <span className={styles.mask}>
                  <span className={styles.rowInner} data-row>
                    <span className={styles.number} aria-hidden="true">
                      {String(index + 1).padStart(2, '0')}
                    </span>
                    <span className={styles.name}>{name}</span>
                    {group.children.length > 0 && (
                      <span className={styles.children}>
                        {group.children.map((child) => (
                          <span key={child.key} className={styles.child}>
                            {t(child.labelKey, { ns: 'common' })}
                          </span>
                        ))}
                      </span>
                    )}
                    <span className={styles.arrow}>
                      <RollArrow />
                    </span>
                  </span>
                </span>
              </Link>
            </li>
          );
        })}
      </ul>

      {hasPreview && (
        <div ref={previewRef} className={styles.preview} aria-hidden="true">
          {isPreviewLoaded &&
            PRODUCT_GROUPS.map((group, index) => {
              if (!group.cover) return null;
              // Önizleme kabı sabit oranlı ve imlecin üstünde yüzer: yerleşim kaymaz, ölçü gerekmez.
              return (
                <img
                  key={group.key}
                  className={styles.previewImage}
                  src={group.cover}
                  alt=""
                  decoding="async"
                  data-preview-image={index}
                />
              );
            })}
        </div>
      )}
    </section>
  );
}
