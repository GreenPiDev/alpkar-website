import { useId, useRef } from 'react';
import { revealCharsOnScroll } from '../../animations/corporate';
import { useGSAP } from '../../animations/gsap';
import { riseIn } from '../../animations/product';
import { drawLines } from '../../animations/reveal';
import type { CorporateImage } from '../../content/corporateImages';
import { usePrefersReducedMotion } from '../../hooks/useDevice';
import { RichText } from '../products/RichText';
import { type CorporateValue, pad } from './corporateContent';
import { CorporateFigure } from './CorporateFigure';
import styles from './ValueArticle.module.css';

type ValueArticleProps = {
  id: string;
  value: CorporateValue;
  index: number;
  total: number;
  /** Değerin fotoğrafı. Geniş ekranda sırayla özet cümlesinin ya da açıklamanın altında durur. */
  image?: CorporateImage;
};

/**
 * Bir değer: adı sayfa genişliğinde büyük yazılır ve harfleri sırayla yükselir; altında değeri özetleyen
 * tek cümle (geniş ekranda solda) ve açıklaması (sağda); altlarında fotoğrafı sırayla bir solda bir sağda durur.
 * Değerler birbirinden çizgiyle ayrılır.
 */
export function ValueArticle({ id, value, index, total, image }: ValueArticleProps) {
  const prefersReducedMotion = usePrefersReducedMotion();
  const rootRef = useRef<HTMLElement>(null);
  const titleId = useId();

  useGSAP(
    () => {
      const root = rootRef.current;
      if (prefersReducedMotion || !root) return;

      const name = root.querySelector<HTMLElement>('[data-value-name]');
      if (name) revealCharsOnScroll(name);
      drawLines(Array.from(root.querySelectorAll('[data-value-line]')), root);
      root.querySelectorAll('[data-value-rise]').forEach((element) => riseIn([element], element));
    },
    { scope: rootRef, dependencies: [prefersReducedMotion], revertOnUpdate: true },
  );

  return (
    <section ref={rootRef} id={id} className={styles.article} data-surface="light" aria-labelledby={titleId}>
      <span className={styles.rule} aria-hidden="true" data-value-line />

      <header className={styles.head}>
        <p className={styles.code} aria-hidden="true" data-value-rise>
          <span className={styles.current}>{pad(index + 1)}</span>
          <span className={styles.total}>/{pad(total)}</span>
        </p>
        {/* Hero'daki dizinden atlanınca odak başlığa geçer. */}
        <h2 id={titleId} className={styles.name} tabIndex={-1} data-value-name>
          {value.name}
        </h2>
      </header>

      <div className={styles.body}>
        <p className={styles.motto} data-value-rise>
          <RichText text={value.motto} />
        </p>
        <p className={styles.text} data-value-rise>
          <RichText text={value.text} />
        </p>
        {image && (
          <CorporateFigure
            image={image}
            variant="frame"
            className={`${styles.figure} ${index % 2 === 0 ? styles.figureStart : styles.figureEnd}`}
          />
        )}
      </div>
    </section>
  );
}
