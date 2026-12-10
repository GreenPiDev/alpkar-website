import { useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { useGSAP } from '../../animations/gsap';
import { getPageIntroDelay } from '../../animations/pageIntro';
import { riseIn } from '../../animations/product';
import { usePrefersReducedMotion } from '../../hooks/useDevice';
import styles from './ReferencesIntro.module.css';

/**
 * Belgenin konusu (modüler hücreler ve monoblok beton köşkler) ve açılış cümlesi. Harita büyük görünsün diye şu an
 * sayfada kullanılmıyor (kullanıcı kararı); ileride uygun bir yere yerleştirilmek üzere duruyor.
 */
export function ReferencesIntro() {
  const { t, i18n } = useTranslation('references');
  const prefersReducedMotion = usePrefersReducedMotion();
  const rootRef = useRef<HTMLDivElement>(null);

  useGSAP(
    () => {
      const root = rootRef.current;
      if (prefersReducedMotion || !root) return;

      const delay = getPageIntroDelay() + 0.15;
      riseIn(Array.from(root.querySelectorAll('[data-intro-text]')), root, { delay });
    },
    { scope: rootRef, dependencies: [prefersReducedMotion], revertOnUpdate: true },
  );

  return (
    <div ref={rootRef} className={styles.intro}>
      <div className={styles.text}>
        <p className={styles.label} data-intro-text>
          {t('intro.label').toLocaleUpperCase(i18n.language)}
        </p>
        <p className={styles.lead} data-intro-text>
          {t('intro.lead')}
        </p>
      </div>
    </div>
  );
}
