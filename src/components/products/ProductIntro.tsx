import { useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useLocation } from 'react-router';
import { useGSAP } from '../../animations/gsap';
import { getPageIntroDelay } from '../../animations/pageIntro';
import { revealPlate, riseIn } from '../../animations/product';
import { drawLines, revealFromMask, revealWordsOnScroll } from '../../animations/reveal';
import { getProductPath, PRODUCT_GROUPS, type ProductChild, type ProductGroup } from '../../content/products';
import { usePrefersReducedMotion } from '../../hooks/useDevice';
import { getLocaleFromPathname, localizePath } from '../../i18n/locale';
import { RollArrow, RollText } from '../ui/RollText/RollText';
import type { ProductLayout } from './productLayout';
import { ProductPlate } from './ProductPlate';
import { RichText } from './RichText';
import styles from './ProductIntro.module.css';

function pad(value: number) {
  return String(value).padStart(2, '0');
}

type ProductIntroProps = {
  group: ProductGroup;
  child: ProductChild | undefined;
  product: string;
  layout: ProductLayout;
  /** Girişteki görsel, yoksa sayfanın kapağı. */
  plateSrc: string | null;
};

/**
 * Ürün sayfasının ilk ekranı (hero'nun içeriği): solda ürün görseli, sağda katalog künyesi ve açılış metni.
 * Geniş ekranda görsel sol kenara, fotoğrafa ve bölümün altına eşit payla yaklaşır, bölümün yüksekliğini kaplar. Dar ekranda künyenin hemen altında, kenardan kenaradır.
 */
export function ProductIntro({ group, child, product, layout, plateSrc }: ProductIntroProps) {
  const { t, i18n } = useTranslation('productPage');
  const locale = getLocaleFromPathname(useLocation().pathname);
  const prefersReducedMotion = usePrefersReducedMotion();
  const scopeRef = useRef<HTMLDivElement>(null);
  const upper = (text: string) => text.toLocaleUpperCase(i18n.language);

  const groupName = t(group.labelKey, { ns: 'common' });
  const groupIndex = PRODUCT_GROUPS.indexOf(group) + 1;
  const childIndex = child ? group.children.indexOf(child) + 1 : 0;

  useGSAP(
    () => {
      const scope = scopeRef.current;
      if (prefersReducedMotion || !scope) return;

      const delay = getPageIntroDelay() + 0.15;
      revealFromMask(Array.from(scope.querySelectorAll('[data-intro-row]')), scope, { delay });
      drawLines(Array.from(scope.querySelectorAll('[data-intro-line]')), scope, { delay });

      const eyebrow = scope.querySelector<HTMLElement>('[data-intro-eyebrow]');
      if (eyebrow) revealWordsOnScroll(eyebrow, { delay: delay + 0.1 });
      riseIn(Array.from(scope.querySelectorAll('[data-intro-text]')), scope, { delay: delay + 0.3 });

      const plate = scope.querySelector('[data-plate]');
      if (plate) revealPlate(plate, { delay });
    },
    { scope: scopeRef, dependencies: [prefersReducedMotion], revertOnUpdate: true },
  );

  return (
    <div ref={scopeRef} className={`${styles.intro} ${plateSrc ? '' : styles.noPlate}`}>
      {/* Künye: grup sayfasında grubun katalogdaki sırası, alt üründe gruba dönüş ve serideki sırası. */}
      <div className={styles.meta}>
        <span className={styles.metaLine} aria-hidden="true" data-intro-line />
        <span className={styles.mask}>
          {child ? (
            <Link viewTransition
              className={`${styles.back} ${styles.maskInner}`}
              to={localizePath(getProductPath(group), locale)}
              aria-label={t('meta.backToGroup', { group: groupName })}
              data-intro-row
            >
              <span className={styles.backArrow}>
                <RollArrow />
              </span>
              <RollText text={upper(groupName)} />
            </Link>
          ) : (
            <span className={`${styles.metaLabel} ${styles.maskInner}`} data-intro-row>
              {upper(t('meta.group'))}
            </span>
          )}
        </span>
        {/* Sıra bilgisi görsel bir künyedir; ekran okuyucu "03/11"i tarih gibi okumasın diye gizlenir. */}
        <span className={styles.mask} aria-hidden="true">
          <span className={`${styles.index} ${styles.maskInner}`} data-intro-row>
            {child && <span className={styles.metaLabel}>{upper(t('meta.series'))}</span>}
            <span className={styles.indexValue}>
              {pad(child ? childIndex : groupIndex)}
              <span className={styles.indexTotal}>/{pad(child ? group.children.length : PRODUCT_GROUPS.length)}</span>
            </span>
          </span>
        </span>
      </div>

      {plateSrc && <ProductPlate className={styles.plate} src={plateSrc} number={1} product={product} variant="hero" />}

      <div className={styles.text}>
        {layout.eyebrow && (
          <h2 className={styles.eyebrow} data-intro-eyebrow>
            <RichText text={layout.eyebrow} />
          </h2>
        )}
        {layout.lead && (
          <p
            className={`${styles.lead} ${layout.lead.includes('<strong>') ? '' : styles.leadPlain}`}
            data-intro-text
          >
            <RichText text={layout.lead} />
          </p>
        )}
        {layout.support.map((text, index) => (
          <p key={index} className={styles.support} data-intro-text>
            <RichText text={text} />
          </p>
        ))}
      </div>
    </div>
  );
}
