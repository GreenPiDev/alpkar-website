import { useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useLocation } from 'react-router';
import { useGSAP } from '../../animations/gsap';
import { riseIn } from '../../animations/product';
import { revealFromMask, revealWordsOnScroll } from '../../animations/reveal';
import { CONTACT_PHONE } from '../../content/contact';
import { PRODUCT_IMAGES } from '../../content/productImages';
import { getNextProduct } from '../../content/products';
import { usePrefersReducedMotion } from '../../hooks/useDevice';
import { useFitEm } from '../../hooks/useFitEm';
import { getLocaleFromPathname, localizePath } from '../../i18n/locale';
import { RollArrow, RollText } from '../ui/RollText/RollText';
import { RichText } from './RichText';
import styles from './ProductOutro.module.css';

/**
 * Her ürün sayfasının kapanışı: açık zeminde teklif için iletişime çağrı, ardından koyu zeminde katalogda sıradaki ürüne geçiş.
 * Sıradaki ürünün adı sayfanın en büyük yazısıdır; sayfalar arasında bir katalog gibi ilerlenir.
 */
export function ProductOutro({ entryKey }: { entryKey: string }) {
  const { t } = useTranslation('productPage');
  const locale = getLocaleFromPathname(useLocation().pathname);
  const prefersReducedMotion = usePrefersReducedMotion();
  const rootRef = useRef<HTMLDivElement>(null);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const nameRef = useRef<HTMLSpanElement>(null);
  const next = getNextProduct(entryKey);
  const nextName = t(next.entry.labelKey, { ns: 'common' });
  const nextCover = next.entry.cover ?? next.group.cover;
  const nextMeta = nextCover ? PRODUCT_IMAGES[nextCover] : undefined;

  // Başlık her genişlikte iki satırdır (satır sonu çeviride `<br>`), ürün adı tek satırdır.
  // `<br>` önündeki boşluk ekran okuyucu metninde kelimeler birleşmesin diyedir, ölçümde atılır.
  // İkisinin de yazı boyu en uzun satırın sütuna sığacağı kadardır.
  const ctaTitle = t('cta.title');
  useFitEm(titleRef, ctaTitle.split(/<br\s*\/?>/).map((line) => line.trim()));
  useFitEm(nameRef, [nextName]);

  useGSAP(
    () => {
      const root = rootRef.current;
      if (prefersReducedMotion || !root) return;

      const title = root.querySelector<HTMLElement>('[data-outro-title]');
      if (title) revealWordsOnScroll(title);
      riseIn(Array.from(root.querySelectorAll('[data-outro-rise]')), root);

      const nextBlock = root.querySelector('[data-outro-next]');
      if (nextBlock) {
        revealFromMask(Array.from(nextBlock.querySelectorAll('[data-outro-row]')), nextBlock);
      }
    },
    { scope: rootRef, dependencies: [prefersReducedMotion], revertOnUpdate: true },
  );

  return (
    <div ref={rootRef}>
      <section className={styles.ctaSection} data-surface="light">
        <div className={styles.cta}>
          <div className={styles.titleBox}>
            <h2 ref={titleRef} className={styles.title} data-outro-title>
              <RichText text={ctaTitle} />
            </h2>
          </div>

          <div className={styles.side}>
            <p className={styles.text} data-outro-rise>
              {t('cta.text')}
            </p>

            <div className={styles.actions} data-outro-rise>
              <Link viewTransition className={styles.primary} to={localizePath('/contact', locale)}>
                <RollText text={t('cta.contact')} />
                <span className={styles.primaryArrow}>
                  <RollArrow />
                </span>
              </Link>

              <a className={styles.phone} href={CONTACT_PHONE.href}>
                <span className={styles.phoneLabel}>{t('cta.call')}</span>
                <RollText text={CONTACT_PHONE.display} />
              </a>
            </div>
          </div>
        </div>
      </section>

      <section className={styles.nextSection} data-surface="dark">
        <div className={styles.next} data-outro-next>
          <Link viewTransition
            className={styles.nextLink}
            to={localizePath(next.path, locale)}
            aria-label={t('next.action', { product: nextName })}
          >
            <span className={styles.mask}>
              <span className={styles.nextLabel} data-outro-row>
                {t('next.label')}
              </span>
            </span>

            <span className={styles.nextBody}>
              <span className={`${styles.mask} ${styles.nameFit}`}>
                <span ref={nameRef} className={styles.nextName} data-outro-row>
                  {nextName}
                </span>
              </span>

              {nextCover && (
                <span className={`${styles.nextCover} ${nextMeta?.kind === 'scene' ? styles.nextScene : ''}`}>
                  <img src={nextCover} width={nextMeta?.width} height={nextMeta?.height} alt="" loading="lazy" decoding="async" />
                </span>
              )}

              <span className={styles.nextArrow}>
                <RollArrow />
              </span>
            </span>
          </Link>
        </div>
      </section>
    </div>
  );
}
