import { type ReactNode, useRef } from 'react';
import { useGSAP } from '../../animations/gsap';
import { getPageIntroDelay } from '../../animations/pageIntro';
import { riseIn } from '../../animations/product';
import { revealWordsOnScroll } from '../../animations/reveal';
import { usePrefersReducedMotion } from '../../hooks/useDevice';
import { RichText } from '../products/RichText';
import styles from './CorporateIntro.module.css';

type CorporateIntroProps = {
  /** Sayfanın açılış beyanı: büyük yazılır, vurguları vurgu rengindedir. */
  lead: string;
  text: string;
  /** Beyan ile tamamlayıcı metin arasına giren içerik. */
  afterLead?: ReactNode;
  /** Beyanın altında, sayfanın dizini gibi ek içerik. */
  children?: ReactNode;
};

/**
 * Kurumsal sayfanın ilk ekranı (hero'nun içeriği): firmanın kendi cümlesiyle büyük bir açılış beyanı,
 * yanında onu tamamlayan kısa metin. Beyanın kelimeleri perde kalkınca sırayla maskesinden çıkar.
 */
export function CorporateIntro({ lead, text, afterLead, children }: CorporateIntroProps) {
  const prefersReducedMotion = usePrefersReducedMotion();
  const rootRef = useRef<HTMLDivElement>(null);

  useGSAP(
    () => {
      const root = rootRef.current;
      if (prefersReducedMotion || !root) return;

      const delay = getPageIntroDelay() + 0.15;
      const leadElement = root.querySelector<HTMLElement>('[data-intro-lead]');
      if (leadElement) revealWordsOnScroll(leadElement, { delay });
      riseIn(Array.from(root.querySelectorAll('[data-intro-rise]')), root, { delay: delay + 0.35 });
    },
    { scope: rootRef, dependencies: [prefersReducedMotion], revertOnUpdate: true },
  );

  return (
    <div ref={rootRef} className={styles.intro}>
      <div className={styles.text}>
        <p className={styles.lead} data-intro-lead>
          <RichText text={lead} />
        </p>
        {afterLead}
        <p className={styles.support} data-intro-rise>
          <RichText text={text} />
        </p>
      </div>
      {children}
    </div>
  );
}
