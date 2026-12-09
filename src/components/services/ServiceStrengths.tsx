import { useId, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { useGSAP } from '../../animations/gsap';
import { riseIn } from '../../animations/product';
import { drawLines, revealWordsOnScroll } from '../../animations/reveal';
import { usePrefersReducedMotion } from '../../hooks/useDevice';
import { RichText } from '../products/RichText';
import type { ServiceContent } from './serviceContent';
import styles from './ServiceStrengths.module.css';

type ServiceStrengthsProps = {
  strengths: ServiceContent['strengths'];
  closing: ServiceContent['closing'];
  withRail: boolean;
};

/**
 * Koyu zeminde hizmetin çalışma ilkeleri ve sayfanın kapanış cümlesi. Maddeler ince çizgilerle ayrılan satırlardır;
 * başlıklı maddelerde başlık solda, açıklama sağdadır. Başlıksız maddeler (bakım sayfası) büyük yazıyla tek parça okunur.
 */
export function ServiceStrengths({ strengths, closing, withRail }: ServiceStrengthsProps) {
  const { t, i18n } = useTranslation('servicePage');
  const prefersReducedMotion = usePrefersReducedMotion();
  const rootRef = useRef<HTMLElement>(null);
  const titleId = useId();

  useGSAP(
    () => {
      const root = rootRef.current;
      if (prefersReducedMotion || !root) return;

      root.querySelectorAll<HTMLElement>('[data-strengths-title]').forEach((title) => revealWordsOnScroll(title));
      root.querySelectorAll('[data-line]').forEach((element) => drawLines([element], element));
      root.querySelectorAll('[data-rise]').forEach((element) => riseIn([element], element));
    },
    { scope: rootRef, dependencies: [prefersReducedMotion], revertOnUpdate: true },
  );

  return (
    <section
      ref={rootRef}
      className={`${styles.section} ${withRail ? styles.withRail : ''}`}
      data-surface="dark"
      aria-labelledby={titleId}
    >
      <header className={styles.head}>
        <p className={styles.label}>{t('strengths.label').toLocaleUpperCase(i18n.language)}</p>
        <h2 id={titleId} className={styles.title} data-strengths-title>
          <RichText text={strengths.title} />
        </h2>
      </header>

      <div className={styles.body}>
        <ul className={styles.list}>
          {strengths.items.map((item, index) => (
            <li key={index} className={`${styles.item} ${item.title ? '' : styles.plain}`}>
              <span className={styles.line} aria-hidden="true" data-line />
              <span className={styles.mark} aria-hidden="true" data-line />
              {item.title && (
                <h3 className={styles.itemTitle} data-rise>
                  <RichText text={item.title} />
                </h3>
              )}
              <p className={styles.itemText} data-rise>
                <RichText text={item.text} />
              </p>
            </li>
          ))}
        </ul>

        <div className={styles.closing}>
          {closing.title && (
            <h3 className={styles.closingTitle} data-strengths-title>
              <RichText text={closing.title} />
            </h3>
          )}
          <p className={styles.closingText} data-rise>
            <RichText text={closing.text} />
          </p>
        </div>
      </div>
    </section>
  );
}
