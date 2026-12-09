import { useId, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { useGSAP } from '../../animations/gsap';
import { drawLines, revealFromMask, revealWordsOnScroll } from '../../animations/reveal';
import { usePrefersReducedMotion } from '../../hooks/useDevice';
import { RichText } from '../products/RichText';
import { pad } from './serviceContent';
import styles from './ServiceSectors.module.css';

type ServiceSectorsProps = {
  title: string;
  items: readonly string[];
  withRail: boolean;
};

/** Hizmet verilen sektörler: kart ızgarası yerine büyük yazılı, numaralı satırlar; her satır maskesinden yükselir. */
export function ServiceSectors({ title, items, withRail }: ServiceSectorsProps) {
  const { t, i18n } = useTranslation('servicePage');
  const prefersReducedMotion = usePrefersReducedMotion();
  const rootRef = useRef<HTMLElement>(null);
  const titleId = useId();

  useGSAP(
    () => {
      const root = rootRef.current;
      if (prefersReducedMotion || !root) return;

      const heading = root.querySelector<HTMLElement>('[data-sectors-title]');
      if (heading) revealWordsOnScroll(heading);
      drawLines(Array.from(root.querySelectorAll('[data-sectors-rule]')), root);

      const list = root.querySelector('[data-sectors-list]');
      if (list) {
        drawLines(Array.from(list.querySelectorAll('[data-line]')), list);
        revealFromMask(Array.from(list.querySelectorAll('[data-row]')), list);
      }
    },
    { scope: rootRef, dependencies: [prefersReducedMotion], revertOnUpdate: true },
  );

  return (
    <section
      ref={rootRef}
      className={`${styles.section} ${withRail ? styles.withRail : ''}`}
      data-surface="light"
      aria-labelledby={titleId}
    >
      <span className={styles.rule} aria-hidden="true" data-sectors-rule />

      <header className={styles.head}>
        <p className={styles.label}>{t('sectors.label').toLocaleUpperCase(i18n.language)}</p>
        <h2 id={titleId} className={styles.title} data-sectors-title>
          <RichText text={title} />
        </h2>
      </header>

      <ol className={styles.list} data-sectors-list>
        {items.map((item, index) => (
          <li key={index} className={styles.item}>
            <span className={styles.line} aria-hidden="true" data-line />
            <span className={styles.mask}>
              <span className={styles.row} data-row>
                <span className={styles.code} aria-hidden="true">
                  {pad(index + 1)}
                </span>
                <span className={styles.name}>
                  <RichText text={item} />
                </span>
              </span>
            </span>
          </li>
        ))}
      </ol>
    </section>
  );
}
