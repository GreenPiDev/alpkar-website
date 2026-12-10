import { useId, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { useGSAP } from '../../../animations/gsap';
import { riseIn } from '../../../animations/product';
import { drawLines, revealWordsOnScroll } from '../../../animations/reveal';
import { usePrefersReducedMotion } from '../../../hooks/useDevice';
import { RichText } from '../../products/RichText';
import styles from './HomeWhy.module.css';

/**
 * Sayfanın tek vurgu renkli bölümü: "Neden Biz?". Kısa ve yüksek sesli bir beyan, altında iki gerekçe.
 * Vurgu zemini header için koyu sayılır, bölüm rayı üstünde düz renge geçer (`data-rail-solid`).
 */
export function HomeWhy({ withRail = false, id }: { withRail?: boolean; id?: string }) {
  const { t } = useTranslation('home');
  const prefersReducedMotion = usePrefersReducedMotion();
  const rootRef = useRef<HTMLElement>(null);
  const titleId = useId();
  const points = t('why.points', { returnObjects: true });

  useGSAP(
    () => {
      const root = rootRef.current;
      if (prefersReducedMotion || !root) return;

      const statement = root.querySelector<HTMLElement>('[data-why-statement]');
      if (statement) revealWordsOnScroll(statement);

      const list = root.querySelector('[data-why-points]');
      if (list) {
        drawLines(Array.from(list.querySelectorAll('[data-line]')), list);
        riseIn(Array.from(list.querySelectorAll('[data-rise]')), list);
      }
    },
    { scope: rootRef, dependencies: [prefersReducedMotion], revertOnUpdate: true },
  );

  return (
    <section
      ref={rootRef}
      id={id}
      className={`${styles.section} ${withRail ? styles.withRail : ''}`}
      data-surface="dark"
      data-rail-solid
      aria-labelledby={titleId}
    >
      {/* Bölümün adı yalnızca ekran okuyucu için; bölüm beyanla açılır. */}
      <h2 id={titleId} className={styles.srOnly} tabIndex={-1}>
        {t('why.label')}
      </h2>

      <p className={styles.statement} data-why-statement data-arrival>
        <RichText text={t('why.statement')} />
      </p>

      <ul className={styles.points} data-why-points>
        {points.map((point, index) => (
          <li key={index} className={styles.point}>
            <span className={styles.line} aria-hidden="true" data-line />
            <p className={styles.pointText} data-rise>
              {point}
            </p>
          </li>
        ))}
      </ul>
    </section>
  );
}
