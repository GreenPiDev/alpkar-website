import { type PointerEvent, useId, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useLocation } from 'react-router';
import { gsap, MOTION, useGSAP } from '../../animations/gsap';
import { drawLines, revealFromMask, revealWordsOnScroll } from '../../animations/reveal';
import { PRODUCT_IMAGES } from '../../content/productImages';
import { getProductPath, type ProductGroup } from '../../content/products';
import { useHasFinePointer, usePrefersReducedMotion } from '../../hooks/useDevice';
import { getLocaleFromPathname, localizePath } from '../../i18n/locale';
import { RollArrow } from '../ui/RollText/RollText';
import styles from './ProductRange.module.css';

function pad(value: number) {
  return String(value).padStart(2, '0');
}

/**
 * Grup sayfasındaki alt ürünler: kart ızgarası yerine büyük, numaralı bir dizin.
 * Farede satırın üzerine gelince ürünün levhası imleci izler. Dokunmatikte levha satırın içinde küçük durur.
 */
export function ProductRange({ group }: { group: ProductGroup }) {
  const { t, i18n } = useTranslation('productPage');
  const locale = getLocaleFromPathname(useLocation().pathname);
  const prefersReducedMotion = usePrefersReducedMotion();
  const hasFinePointer = useHasFinePointer();
  const rootRef = useRef<HTMLElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const previewRef = useRef<HTMLDivElement>(null);
  const moveRef = useRef<{ x: gsap.QuickToFunc; y: gsap.QuickToFunc } | null>(null);
  // Levha göründüğü ilk anda imlecin yerine konur, köşeden uçarak gelmez.
  const isPlacedRef = useRef(false);
  const [activeIndex, setActiveIndex] = useState<number | null>(null);
  const titleId = useId();

  const activeCover = activeIndex === null ? null : group.children[activeIndex]?.cover;

  useGSAP(
    () => {
      const root = rootRef.current;
      if (!root) return;

      // Önizleme imleci biraz geriden izler. Hareket azaltma tercihinde doğrudan konumlanır.
      if (previewRef.current) {
        const duration = prefersReducedMotion ? 0 : MOTION.slow;
        moveRef.current = {
          x: gsap.quickTo(previewRef.current, 'x', { duration, ease: 'power3' }),
          y: gsap.quickTo(previewRef.current, 'y', { duration, ease: 'power3' }),
        };
      }

      if (prefersReducedMotion) return;

      const title = root.querySelector<HTMLElement>('[data-range-title]');
      if (title) revealWordsOnScroll(title);
      drawLines(Array.from(root.querySelectorAll('[data-range-line]')), root);
      revealFromMask(Array.from(root.querySelectorAll('[data-range-row]')), root);
    },
    { scope: rootRef, dependencies: [prefersReducedMotion, hasFinePointer], revertOnUpdate: true },
  );

  const handlePointerMove = (event: PointerEvent<HTMLDivElement>) => {
    const list = listRef.current;
    if (!list || !moveRef.current || event.pointerType !== 'mouse') return;

    const bounds = list.getBoundingClientRect();
    const x = event.clientX - bounds.left;
    const y = event.clientY - bounds.top;
    if (!isPlacedRef.current && previewRef.current) {
      gsap.set(previewRef.current, { x, y });
      isPlacedRef.current = true;
    }
    moveRef.current.x(x);
    moveRef.current.y(y);
  };

  const handlePointerLeave = () => {
    setActiveIndex(null);
    isPlacedRef.current = false;
  };

  return (
    <section ref={rootRef} className={styles.range} data-surface="light" aria-labelledby={titleId}>
      <header className={styles.head}>
        <h2 id={titleId} className={styles.title} data-range-title>
          {t('range.title')}
        </h2>
        <p className={styles.count}>
          {t('range.count', { count: group.children.length }).toLocaleUpperCase(i18n.language)}
        </p>
      </header>

      <div
        ref={listRef}
        className={styles.listWrap}
        onPointerMove={hasFinePointer ? handlePointerMove : undefined}
        onPointerLeave={handlePointerLeave}
      >
        <ol className={`${styles.list} ${activeIndex !== null ? styles.hasActive : ''}`}>
          {group.children.map((child, index) => {
            const meta = child.cover ? PRODUCT_IMAGES[child.cover] : undefined;

            return (
              <li key={child.key} className={`${styles.item} ${activeIndex === index ? styles.active : ''}`}>
                <span className={styles.line} aria-hidden="true" data-range-line />
                <Link viewTransition
                  className={styles.link}
                  to={localizePath(getProductPath(group, child), locale)}
                  onPointerEnter={(event) => {
                    if (event.pointerType === 'mouse') setActiveIndex(index);
                  }}
                >
                  <span className={styles.mask}>
                    <span className={styles.row} data-range-row>
                      <span className={styles.code} aria-hidden="true">
                        {pad(index + 1)}
                      </span>
                      <span className={styles.name}>{t(child.labelKey, { ns: 'common' })}</span>
                      {child.cover && (
                        <span className={styles.thumb} aria-hidden="true">
                          <img src={child.cover} width={meta?.width} height={meta?.height} alt="" loading="lazy" decoding="async" />
                        </span>
                      )}
                      <span className={styles.arrow} aria-hidden="true">
                        <RollArrow />
                      </span>
                    </span>
                  </span>
                </Link>
              </li>
            );
          })}
        </ol>

        {/* İmleci izleyen levha: yalnızca farede. Görseller üst üste durur, etkin olan görünür. */}
        {hasFinePointer && (
          <div ref={previewRef} className={styles.preview} aria-hidden="true">
            <div className={`${styles.previewPlate} ${activeCover ? styles.previewVisible : ''}`}>
              {group.children.map((child) =>
                child.cover ? (
                  <img
                    key={child.key}
                    className={`${styles.previewImage} ${child.cover === activeCover ? styles.previewImageActive : ''}`}
                    src={child.cover}
                    alt=""
                    loading="lazy"
                    decoding="async"
                  />
                ) : null,
              )}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
