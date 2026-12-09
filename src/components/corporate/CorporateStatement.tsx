import { useId, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { useGSAP } from '../../animations/gsap';
import { riseIn } from '../../animations/product';
import { drawLines, revealFromMask, revealWordsOnScroll } from '../../animations/reveal';
import { LOGO_FOR_DARK, LOGO_HEIGHT, LOGO_WIDTH } from '../../content/brand';
import { usePrefersReducedMotion } from '../../hooks/useDevice';
import { RichText } from '../products/RichText';
import type { CorporateClosing } from './corporateContent';
import styles from './CorporateStatement.module.css';

/**
 * Her kurumsal sayfanın sonu: firmanın kapanış cümlesi vurgu renkli zeminde imzalı bir beyan olarak okunur.
 * Altındaki hat, sayfa geçişindeki "Akım" hattı gibi soldan sağa çekilir ve beyaz logo imza olarak belirir.
 */
export function CorporateStatement({ closing }: { closing: CorporateClosing }) {
  const { t } = useTranslation('corporatePage');
  const prefersReducedMotion = usePrefersReducedMotion();
  const rootRef = useRef<HTMLElement>(null);
  const titleId = useId();

  useGSAP(
    () => {
      const root = rootRef.current;
      if (prefersReducedMotion || !root) return;

      const text = root.querySelector<HTMLElement>('[data-statement-text]');
      if (text) revealWordsOnScroll(text);
      riseIn(Array.from(root.querySelectorAll('[data-statement-rise]')), root);

      const signature = root.querySelector('[data-statement-signature]');
      if (signature) {
        drawLines(Array.from(signature.querySelectorAll('[data-statement-line]')), signature);
        revealFromMask(Array.from(signature.querySelectorAll('[data-statement-logo]')), signature);
      }
    },
    { scope: rootRef, dependencies: [prefersReducedMotion], revertOnUpdate: true },
  );

  // Başlık yoksa bölümün adı beyanın kendisidir.
  const labelProps = closing.title ? { 'aria-labelledby': titleId } : { 'aria-label': t('statement.signature') };

  return (
    <section ref={rootRef} className={styles.section} data-surface="dark" {...labelProps}>
      <div className={styles.inner}>
        {closing.title && (
          <h2 id={titleId} className={styles.title} data-statement-rise>
            <RichText text={closing.title} />
          </h2>
        )}

        <p className={styles.text} data-statement-text>
          <RichText text={closing.text} />
        </p>

        <div className={styles.signature} data-statement-signature>
          <span className={styles.line} aria-hidden="true" data-statement-line />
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
