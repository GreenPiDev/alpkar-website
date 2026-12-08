import { useId, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { useGSAP } from '../../animations/gsap';
import { revealPlate, riseIn } from '../../animations/product';
import { drawLines, revealFromMask, revealWordsOnScroll } from '../../animations/reveal';
import { usePrefersReducedMotion } from '../../hooks/useDevice';
import type { ProductBlock } from './productBlocks';
import {
  type ProductListBlock,
  type ProductSectionData,
  type ProductSectionGroup,
  toPlainText,
} from './productLayout';
import { ProductPlate } from './ProductPlate';
import { RichText } from './RichText';
import styles from './ProductSection.module.css';

// Sıralı ve kısa listeler (ör. köşkün bölümleri) yan yana adımlar olarak dizilir.
const STEPS_MAX_ITEMS = 4;
// Uzun ama kısa maddeli listeler geniş ekranda iki sütuna bölünür.
const COLUMNS_MIN_ITEMS = 6;
const COLUMNS_MAX_ITEM_LENGTH = 72;

function pad(value: number) {
  return String(value).padStart(2, '0');
}

function ProductList({ block }: { block: ProductListBlock }) {
  const List = block.ordered ? 'ol' : 'ul';

  if (block.ordered && block.items.length <= STEPS_MAX_ITEMS) {
    return (
      <ol className={styles.steps}>
        {block.items.map((item, index) => (
          <li key={index} className={styles.step} data-rise>
            <span className={styles.stepNumber} aria-hidden="true">
              {pad(index + 1)}
            </span>
            <span className={styles.stepText}>
              <RichText text={item} />
            </span>
          </li>
        ))}
      </ol>
    );
  }

  const hasColumns =
    block.items.length >= COLUMNS_MIN_ITEMS &&
    block.items.every((item) => toPlainText(item).length <= COLUMNS_MAX_ITEM_LENGTH);

  return (
    <List className={`${styles.list} ${hasColumns ? styles.columns : ''}`}>
      {block.items.map((item, index) => (
        <li key={index} className={styles.row}>
          <span className={styles.rowRule} aria-hidden="true" data-line />
          <span className={styles.code} aria-hidden="true">
            {pad(index + 1)}
          </span>
          <span className={styles.rowText} data-rise>
            <RichText text={item} />
          </span>
        </li>
      ))}
    </List>
  );
}

type BlockContext = { product: string; figures: ReadonlyMap<string, number> };

function Block({ block, context }: { block: ProductBlock; context: BlockContext }) {
  switch (block.type) {
    case 'paragraph':
      return (
        <p className={styles.paragraph} data-rise>
          <RichText text={block.text} />
        </p>
      );
    case 'list':
      return <ProductList block={block} />;
    case 'image':
      return (
        <ProductPlate
          src={block.src}
          number={context.figures.get(block.src) ?? 1}
          product={context.product}
          variant="inline"
        />
      );
    // Başlıklar grup başlığı olarak, ayırıcılar bölüm sınırı olarak zaten işlendi.
    case 'heading':
    case 'divider':
      return null;
  }
}

function Group({ group, context }: { group: ProductSectionGroup; context: BlockContext }) {
  const images = group.blocks.filter((block) => block.type === 'image');
  const others = group.blocks.filter((block) => block.type !== 'image');
  const heading = group.heading && (
    <h3 className={styles.subhead} data-rise>
      <RichText text={group.heading} />
    </h3>
  );

  // Hem görsel hem metin varsa görsel metnin yanında küçük (4:3) durur.
  if (images.length > 0 && others.length > 0) {
    return (
      <div className={`${styles.group} ${styles.media}`}>
        <div className={styles.mediaFigures}>
          {images.map((block) => (
            <ProductPlate
              key={block.src}
              src={block.src}
              number={context.figures.get(block.src) ?? 1}
              product={context.product}
              variant="compact"
            />
          ))}
        </div>
        <div className={styles.mediaText}>
          {heading}
          {others.map((block, index) => (
            <Block key={index} block={block} context={context} />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className={styles.group}>
      {heading}
      {group.blocks.map((block, index) => (
        <Block key={index} block={block} context={context} />
      ))}
    </div>
  );
}

type ProductSectionProps = {
  section: ProductSectionData;
  index: number;
  product: string;
  figures: ReadonlyMap<string, number>;
  /** Sayfada bölüm rayı varsa masaüstünde sağda onun için yer bırakılır. */
  withRail: boolean;
};

/**
 * Ürün föyünün bir bölümü: solda yapışık bölüm numarası ve adı, sağda maddeler.
 * Yalnızca bir iki paragraftan oluşan bölümler (kapanış metinleri gibi) büyük yazıyla bir beyan olarak dizilir.
 */
export function ProductSection({ section, index, product, figures, withRail }: ProductSectionProps) {
  const { t } = useTranslation('productPage');
  const prefersReducedMotion = usePrefersReducedMotion();
  const rootRef = useRef<HTMLElement>(null);
  const titleId = useId();
  const context: BlockContext = { product, figures };

  const blocks = section.groups.flatMap((group) => group.blocks);
  const isStatement =
    section.groups.length === 1 &&
    section.groups[0].heading === null &&
    blocks.length <= 2 &&
    blocks.every((block) => block.type === 'paragraph');

  useGSAP(
    () => {
      const root = rootRef.current;
      if (prefersReducedMotion || !root) return;

      const title = root.querySelector<HTMLElement>('[data-section-title]');
      if (title) revealWordsOnScroll(title);
      revealFromMask(Array.from(root.querySelectorAll('[data-section-number]')), root);
      drawLines(Array.from(root.querySelectorAll('[data-section-rule]')), root);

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
      className={`${styles.section} ${isStatement ? styles.statement : ''} ${withRail ? styles.withRail : ''}`}
      data-surface="light"
      aria-labelledby={titleId}
    >
      {/* İlk bölüm hero'dan ayırıcı çizgi olmadan devam eder, sonrakiler birbirinden çizgiyle ayrılır. */}
      {index > 0 && <span className={styles.rule} aria-hidden="true" data-section-rule />}

      <header className={styles.head}>
        <span className={styles.numberMask} aria-hidden="true">
          <span className={styles.number} data-section-number>
            {pad(index + 1)}
          </span>
        </span>
        <h2 id={titleId} className={styles.title} data-section-title>
          {section.title ? <RichText text={section.title} /> : t('overview')}
        </h2>
      </header>

      <div className={styles.body}>
        {section.groups.map((group, groupIndex) => (
          <Group key={groupIndex} group={group} context={context} />
        ))}
      </div>
    </section>
  );
}
