import { useId, useRef } from 'react';
import { useGSAP } from '../../animations/gsap';
import { revealPlate, riseIn } from '../../animations/product';
import { drawLines, revealFromMask, revealWordsOnScroll } from '../../animations/reveal';
import { energizeBus } from '../../animations/service';
import type { ServiceImage } from '../../content/serviceImages';
import { usePrefersReducedMotion } from '../../hooks/useDevice';
import { RichText } from '../products/RichText';
import { toPlainText } from '../products/productLayout';
import { ServiceFigure } from './ServiceFigure';
import { getScopeId, pad, type ServiceScope } from './serviceContent';
import styles from './ServiceScopeSection.module.css';

type ServiceScopeSectionProps = {
  scope: ServiceScope;
  index: number;
  image?: ServiceImage;
  /** Sayfada bölüm rayı varsa masaüstünde sağda onun için yer bırakılır. */
  withRail: boolean;
};

/**
 * Kapsamdaki bir iş kolu. Solda bölümler boyunca kesintisiz uzanan bara okundukça vurgu rengiyle dolar,
 * bölümün bağlantı noktası geniş ekranda başlıkla birlikte yapışık kalıp bara üzerinde ilerler.
 * Kalemler "1.1, 1.2" gibi kola bağlı kodlarla numaralanır. Varsa iş kolunun görseli başlığın altında durur.
 */
export function ServiceScopeSection({ scope, index, image, withRail }: ServiceScopeSectionProps) {
  const prefersReducedMotion = usePrefersReducedMotion();
  const rootRef = useRef<HTMLElement>(null);
  const titleId = useId();
  const number = index + 1;

  useGSAP(
    () => {
      const root = rootRef.current;
      if (prefersReducedMotion || !root) return;

      energizeBus(root);
      const title = root.querySelector<HTMLElement>('[data-scope-title]');
      if (title) revealWordsOnScroll(title);
      revealFromMask(Array.from(root.querySelectorAll('[data-scope-number]')), root);
      drawLines(Array.from(root.querySelectorAll('[data-scope-rule]')), root);

      // Uzun bölümlerde her öğe kendi konumuna gelince açılır.
      root.querySelectorAll('[data-rise]').forEach((element) => riseIn([element], element));
      root.querySelectorAll('[data-line]').forEach((element) => drawLines([element], element));
      root.querySelectorAll('[data-plate]').forEach((plate) => revealPlate(plate));
    },
    { scope: rootRef, dependencies: [prefersReducedMotion], revertOnUpdate: true },
  );

  return (
    <section
      ref={rootRef}
      id={getScopeId(index)}
      className={`${styles.section} ${withRail ? styles.withRail : ''}`}
      data-surface="light"
      aria-labelledby={titleId}
    >
      <span className={styles.bus} aria-hidden="true">
        <span className={styles.busFill} data-bus-fill />
      </span>

      {/* İlk bölüm hero'dan ayırıcı çizgi olmadan devam eder, sonrakiler birbirinden çizgiyle ayrılır. */}
      {index > 0 && <span className={styles.rule} aria-hidden="true" data-scope-rule />}

      <header className={styles.head}>
        <span className={styles.node} aria-hidden="true">
          <span className={styles.nodeCore} data-bus-node />
        </span>
        <span className={styles.numberMask} aria-hidden="true">
          <span className={styles.number} data-scope-number>
            {pad(number)}
          </span>
        </span>
        {/* Hero'daki şemadan atlanınca odak buraya gelir. */}
        <h2 id={titleId} className={styles.title} tabIndex={-1} data-scope-title>
          <RichText text={scope.title} />
        </h2>
        {/* Geniş ekranda başlıkla birlikte yapışık kalır, dar ekranda başlık ile metin arasındadır. */}
        {image && <ServiceFigure className={styles.figure} image={image} alt={toPlainText(scope.title)} variant="scope" />}
      </header>

      <div className={styles.body}>
        <p className={styles.text} data-rise>
          <RichText text={scope.text} />
        </p>

        <ul className={styles.list}>
          {scope.items.map((item, itemIndex) => (
            <li key={itemIndex} className={styles.row}>
              <span className={styles.rowRule} aria-hidden="true" data-line />
              <span className={styles.code} aria-hidden="true">
                {number}.{itemIndex + 1}
              </span>
              <span className={styles.rowText} data-rise>
                <RichText text={item} />
              </span>
            </li>
          ))}
        </ul>

        {scope.note && (
          <p className={styles.note} data-rise>
            <RichText text={scope.note} />
          </p>
        )}
      </div>
    </section>
  );
}
