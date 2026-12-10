import { useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { useGSAP } from '../../animations/gsap';
import { revealFromMask, revealWordsOnScroll } from '../../animations/reveal';
import { LOGO_FOR_DARK, LOGO_HEIGHT, LOGO_WIDTH } from '../../content/brand';
import { usePrefersReducedMotion } from '../../hooks/useDevice';
import { RichText } from '../products/RichText';
import type { CorporateClosing } from './corporateContent';
import styles from './CorporateStatement.module.css';

/**
 * Misyon ve vizyon sayfasının sonu (Hakkımızda ve Değerlerimiz'de kullanıcı kararıyla yok): firmanın kapanış cümlesi vurgu renkli zeminde imzalı bir beyan olarak okunur.
 * Beyan ortalıdır, altında beyaz logo imza olarak maskesinden yükselir (önündeki hat kullanıcı kararıyla kaldırıldı).
 */
export function CorporateStatement({ closing }: { closing: CorporateClosing }) {
  const { t } = useTranslation('corporatePage');
  const prefersReducedMotion = usePrefersReducedMotion();
  const rootRef = useRef<HTMLElement>(null);

  useGSAP(
    () => {
      const root = rootRef.current;
      if (prefersReducedMotion || !root) return;

      const text = root.querySelector<HTMLElement>('[data-statement-text]');
      if (text) revealWordsOnScroll(text);

      const signature = root.querySelector('[data-statement-signature]');
      if (signature) revealFromMask(Array.from(signature.querySelectorAll('[data-statement-logo]')), signature);
    },
    { scope: rootRef, dependencies: [prefersReducedMotion], revertOnUpdate: true },
  );

  return (
    <section ref={rootRef} className={styles.section} data-surface="dark" aria-label={t('statement.signature')}>
      <div className={styles.inner}>
        <p className={styles.text} data-statement-text>
          <RichText text={closing.text} />
        </p>

        <div className={styles.signature} data-statement-signature>
          <span className={styles.logoMask}>
            <img
              className={styles.logo}
              src={LOGO_FOR_DARK}
              width={LOGO_WIDTH}
              height={LOGO_HEIGHT}
              alt={t('statement.signature')}
              loading="lazy"
              decoding="async"
              data-statement-logo
            />
          </span>
        </div>
      </div>
    </section>
  );
}
