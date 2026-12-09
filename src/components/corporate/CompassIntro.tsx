import { useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { useGSAP } from '../../animations/gsap';
import { getPageIntroDelay } from '../../animations/pageIntro';
import { drawLines, revealFromMask, revealWordsOnScroll } from '../../animations/reveal';
import { usePrefersReducedMotion } from '../../hooks/useDevice';
import { RichText } from '../products/RichText';
import { toPlainText } from '../products/productLayout';
import { RollArrow } from '../ui/RollText/RollText';
import styles from './CompassIntro.module.css';
import { type CorporateChapter, pad } from './corporateContent';
import { useJumpTo } from './useJumpTo';

type CompassIntroProps = {
  chapters: readonly CorporateChapter[];
  /** Bölümlerin çapa adresleri, `chapters` ile aynı sırada. */
  chapterIds: readonly string[];
};

/**
 * Misyon ve vizyon sayfasının ilk ekranı: iki beyan yan yana, bugün ne için çalıştığımız ve yarın nereye gittiğimiz.
 * Her beyanın üstündeki numaralı ad, sayfada o bölümün hedef listesine atlatır.
 */
export function CompassIntro({ chapters, chapterIds }: CompassIntroProps) {
  const { t, i18n } = useTranslation('corporatePage');
  const prefersReducedMotion = usePrefersReducedMotion();
  const jumpTo = useJumpTo();
  const rootRef = useRef<HTMLElement>(null);

  useGSAP(
    () => {
      const root = rootRef.current;
      if (prefersReducedMotion || !root) return;

      const delay = getPageIntroDelay() + 0.15;
      drawLines(Array.from(root.querySelectorAll('[data-compass-line]')), root, { delay });
      revealFromMask(Array.from(root.querySelectorAll('[data-compass-head]')), root, { delay: delay + 0.1 });
      root
        .querySelectorAll<HTMLElement>('[data-compass-statement]')
        .forEach((statement, index) => revealWordsOnScroll(statement, { delay: delay + 0.25 + index * 0.2 }));
    },
    { scope: rootRef, dependencies: [prefersReducedMotion], revertOnUpdate: true },
  );

  return (
    <nav ref={rootRef} className={styles.compass} aria-label={t('intro.chapters')}>
      {chapters.map((chapter, index) => {
        const id = chapterIds[index];
        return (
          <div key={id} className={styles.pole}>
            <span className={styles.line} aria-hidden="true" data-compass-line />
            <a
              className={styles.head}
              href={`#${id}`}
              onClick={(event) => jumpTo(event, id)}
              aria-label={t('intro.jump', { title: toPlainText(chapter.title) })}
            >
              <span className={styles.mask}>
                <span className={styles.headInner} data-compass-head>
                  <span className={styles.code}>{pad(index + 1)}</span>
                  <span className={styles.label}>{toPlainText(chapter.title).toLocaleUpperCase(i18n.language)}</span>
                  <span className={styles.arrow}>
                    <RollArrow />
                  </span>
                </span>
              </span>
            </a>
            <p className={styles.statement} data-compass-statement>
              <RichText text={chapter.statement} />
            </p>
          </div>
        );
      })}
    </nav>
  );
}
