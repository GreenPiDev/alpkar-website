import { type ReactNode, useId, useRef } from 'react';
import { useGSAP } from '../../animations/gsap';
import { riseIn } from '../../animations/product';
import { drawLines, revealFromMask, revealWordsOnScroll } from '../../animations/reveal';
import { usePrefersReducedMotion } from '../../hooks/useDevice';
import { RichText } from '../products/RichText';
import { pad } from './corporateContent';
import styles from './CorporateSection.module.css';

type CorporateSectionProps = {
  /** Sayfa içi çapa (hero'daki dizin bu adrese atlar). */
  id?: string;
  surface: 'light' | 'dark';
  title: string;
  /** Başlığın altındaki kısa açıklama. */
  intro?: string;
  /** Verilirse başlığın üstünde büyük, ince bir bölüm numarası durur (misyon 01, vizyon 02). */
  number?: number;
  /** Misyon ve vizyon gibi tek kelimelik bölüm adları büyük yazılır. */
  isTitleLarge?: boolean;
  /** Sayfada bölüm rayı varsa masaüstünde sağda onun için yer bırakılır. */
  withRail: boolean;
  /** Bir önceki bölümle aynı zeminde devam ediyorsa üstte ayırıcı çizgi çizilir. */
  hasRule?: boolean;
  children: ReactNode;
};

/**
 * Kurumsal sayfaların ortak bölüm kalıbı. Geniş ekranda solda yapışık başlık sütunu, sağda içerik; dar ekranda
 * başlık içeriğin üstündedir. İçerikteki `data-rise` öğeleri yükselerek, `data-line` çizgileri soldan sağa çizilerek
 * kendi konumlarına gelince açılır.
 */
export function CorporateSection({
  id,
  surface,
  title,
  intro,
  number,
  isTitleLarge = false,
  withRail,
  hasRule = false,
  children,
}: CorporateSectionProps) {
  const prefersReducedMotion = usePrefersReducedMotion();
  const rootRef = useRef<HTMLElement>(null);
  const titleId = useId();

  useGSAP(
    () => {
      const root = rootRef.current;
      if (prefersReducedMotion || !root) return;

      const heading = root.querySelector<HTMLElement>('[data-section-title]');
      if (heading) revealWordsOnScroll(heading);
      revealFromMask(Array.from(root.querySelectorAll('[data-section-number]')), root);
      drawLines(Array.from(root.querySelectorAll('[data-section-rule]')), root);

      // Uzun bölümlerde her öğe kendi konumuna gelince açılır.
      root.querySelectorAll('[data-rise]').forEach((element) => riseIn([element], element));
      root.querySelectorAll('[data-line]').forEach((element) => drawLines([element], element));
    },
    { scope: rootRef, dependencies: [prefersReducedMotion], revertOnUpdate: true },
  );

  return (
    <section
      ref={rootRef}
      id={id}
      className={`${styles.section} ${withRail ? styles.withRail : ''}`}
      data-surface={surface}
      aria-labelledby={titleId}
    >
      {hasRule && <span className={styles.rule} aria-hidden="true" data-section-rule />}

      <header className={styles.head}>
        {number !== undefined && (
          <span className={styles.numberMask} aria-hidden="true">
            <span className={styles.number} data-section-number>
              {pad(number)}
            </span>
          </span>
        )}
        {/* Hero'daki dizinden atlanınca odak başlığa geçer. */}
        <h2
          id={titleId}
          className={`${styles.title} ${isTitleLarge ? styles.titleLarge : ''}`}
          tabIndex={-1}
          data-section-title
        >
          <RichText text={title} />
        </h2>
        {intro && (
          <p className={styles.intro} data-rise>
            <RichText text={intro} />
          </p>
        )}
      </header>

      <div className={styles.body}>{children}</div>
    </section>
  );
}
