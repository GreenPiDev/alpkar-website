import { useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { useGSAP } from '../../animations/gsap';
import { getPageIntroDelay } from '../../animations/pageIntro';
import { revealFromMask } from '../../animations/reveal';
import { countRegions, REFERENCES } from '../../content/references';
import { usePrefersReducedMotion } from '../../hooks/useDevice';
import styles from './ReferenceStats.module.css';

const REGION_COUNTS = countRegions();

/**
 * Özet rakamlar (proje, il, ülke), listeden sayılır. Haritanın boyutunu etkilemesin diye haritanın sahnesinin köşesinde
 * akış dışında durur (telefonda haritanın altında); işaretçiyi almaz, haritadaki hover'ı engellemez.
 */
export function ReferenceStats({ className = '' }: { className?: string }) {
  const { t, i18n } = useTranslation('references');
  const prefersReducedMotion = usePrefersReducedMotion();
  const rootRef = useRef<HTMLDListElement>(null);
  const numberFormat = new Intl.NumberFormat(i18n.language);

  const stats = [
    { key: 'projects', value: REFERENCES.length, label: t('stats.projects') },
    { key: 'provinces', value: REGION_COUNTS.provinces, label: t('stats.provinces') },
    { key: 'countries', value: REGION_COUNTS.countries, label: t('stats.countries') },
  ];

  useGSAP(
    () => {
      const root = rootRef.current;
      if (prefersReducedMotion || !root) return;
      revealFromMask(Array.from(root.querySelectorAll('[data-stat]')), root, { delay: getPageIntroDelay() + 0.6 });
    },
    { scope: rootRef, dependencies: [prefersReducedMotion], revertOnUpdate: true },
  );

  return (
    <dl ref={rootRef} className={`${styles.stats} ${className}`} aria-label={t('stats.label')}>
      {stats.map(({ key, value, label }) => (
        <div key={key} className={styles.stat}>
          <dt className={styles.label}>
            <span className={styles.mask}>
              <span className={styles.maskInner} data-stat>
                {label}
              </span>
            </span>
          </dt>
          <dd className={styles.value}>
            <span className={styles.mask}>
              <span className={styles.maskInner} data-stat>
                {numberFormat.format(value)}
              </span>
            </span>
          </dd>
        </div>
      ))}
    </dl>
  );
}
