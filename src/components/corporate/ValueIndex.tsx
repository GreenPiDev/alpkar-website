import { useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { useGSAP } from '../../animations/gsap';
import { getPageIntroDelay } from '../../animations/pageIntro';
import { drawLines, revealFromMask } from '../../animations/reveal';
import { usePrefersReducedMotion } from '../../hooks/useDevice';
import { toPlainText } from '../products/productLayout';
import { type CorporateValue, pad } from './corporateContent';
import { useJumpTo } from './useJumpTo';
import styles from './ValueIndex.module.css';

type ValueIndexProps = {
  values: readonly CorporateValue[];
  /** Değer bölümlerinin çapa adresleri, `values` ile aynı sırada. */
  valueIds: readonly string[];
};

/**
 * Değerler sayfasının hero'sundaki dizin: altı değer, numaralarıyla tek bir akan satır dizisi olarak okunur.
 * Her ad sayfada o değerin bölümüne atlatır; farede üzerine gelinmeyen adlar geri çekilir.
 */
export function ValueIndex({ values, valueIds }: ValueIndexProps) {
  const { t } = useTranslation('corporatePage');
  const prefersReducedMotion = usePrefersReducedMotion();
  const jumpTo = useJumpTo();
  const rootRef = useRef<HTMLElement>(null);

  useGSAP(
    () => {
      const root = rootRef.current;
      if (prefersReducedMotion || !root) return;

      const delay = getPageIntroDelay() + 0.5;
      drawLines(Array.from(root.querySelectorAll('[data-index-line]')), root, { delay });
      revealFromMask(Array.from(root.querySelectorAll('[data-index-item]')), root, { delay: delay + 0.1 });
    },
    { scope: rootRef, dependencies: [prefersReducedMotion], revertOnUpdate: true },
  );

  return (
    <nav ref={rootRef} className={styles.index} aria-label={t('values.index')}>
      <span className={styles.line} aria-hidden="true" data-index-line />
      <ol className={styles.list}>
        {values.map((value, index) => {
          const id = valueIds[index];
          const name = toPlainText(value.name);
          return (
            <li key={id} className={styles.item}>
              <a
                className={styles.link}
                href={`#${id}`}
                onClick={(event) => jumpTo(event, id)}
                aria-label={t('intro.jump', { title: name })}
              >
                <span className={styles.mask}>
                  <span className={styles.inner} data-index-item>
                    <span className={styles.code} aria-hidden="true">
                      {pad(index + 1)}
                    </span>
                    <span className={styles.name}>{name}</span>
                  </span>
                </span>
              </a>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
