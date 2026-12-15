import { useId, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useLocation } from 'react-router';
import { useGSAP } from '../../animations/gsap';
import { riseIn } from '../../animations/product';
import { drawLines, revealFromMask, revealWordsOnScroll } from '../../animations/reveal';
import { CONTACT_PHONE } from '../../content/contact';
import { getServicePath, type Service, SERVICES } from '../../content/services';
import { usePrefersReducedMotion } from '../../hooks/useDevice';
import { useFitEm } from '../../hooks/useFitEm';
import { getLocaleFromPathname, localizePath } from '../../i18n/locale';
import { RichText } from '../products/RichText';
import { RollArrow, RollText } from '../ui/RollText/RollText';
import { pad } from './serviceContent';
import styles from './ServiceOutro.module.css';

/**
 * Her hizmet sayfasının kapanışı: açık zeminde teklif çağrısı (iletişim formu bu hizmetin konusu seçili açılır),
 * ardından koyu zeminde diğer üç hizmet. Hizmetler menüdeki numaralarını her yerde korur.
 */
export function ServiceOutro({ service }: { service: Service }) {
  const { t } = useTranslation('servicePage');
  const locale = getLocaleFromPathname(useLocation().pathname);
  const prefersReducedMotion = usePrefersReducedMotion();
  const rootRef = useRef<HTMLDivElement>(null);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const othersTitleId = useId();
  const others = SERVICES.filter(({ key }) => key !== service.key);

  // Başlık her genişlikte iki satırdır (satır sonu çeviride `<br>`). `<br>` önündeki boşluk ekran okuyucu
  // metninde kelimeler birleşmesin diyedir, ölçümde atılır. Yazı boyu en uzun satırın sütuna sığacağı kadardır.
  const ctaTitle = t('cta.title');
  useFitEm(titleRef, ctaTitle.split(/<br\s*\/?>/).map((line) => line.trim()));

  useGSAP(
    () => {
      const root = rootRef.current;
      if (prefersReducedMotion || !root) return;

      const title = root.querySelector<HTMLElement>('[data-outro-title]');
      if (title) revealWordsOnScroll(title);
      riseIn(Array.from(root.querySelectorAll('[data-outro-rise]')), root);

      const othersList = root.querySelector('[data-outro-others]');
      if (othersList) {
        drawLines(Array.from(othersList.querySelectorAll('[data-line]')), othersList);
        revealFromMask(Array.from(othersList.querySelectorAll('[data-outro-row]')), othersList);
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
              <Link viewTransition
                className={styles.primary}
                to={`${localizePath('/contact', locale)}?topic=${service.contactTopic}`}
              >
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

      <section className={styles.othersSection} data-surface="dark" aria-labelledby={othersTitleId}>
        <h2 id={othersTitleId} className={styles.othersLabel}>
          {t('others.label')}
        </h2>

        <ul className={styles.others} data-outro-others>
          {others.map((other) => {
            const name = t(other.labelKey, { ns: 'common' });
            return (
              <li key={other.key} className={styles.other}>
                <span className={styles.line} aria-hidden="true" data-line />
                <Link viewTransition
                  className={styles.otherLink}
                  to={localizePath(getServicePath(other), locale)}
                  aria-label={t('others.action', { service: name })}
                >
                  <span className={styles.mask}>
                    <span className={styles.otherRow} data-outro-row>
                      <span className={styles.otherCode} aria-hidden="true">
                        {pad(SERVICES.indexOf(other) + 1)}
                      </span>
                      <span className={styles.otherName}>{name}</span>
                      <span className={styles.otherDescription}>{t(other.descriptionKey, { ns: 'common' })}</span>
                      <span className={styles.otherArrow}>
                        <RollArrow />
                      </span>
                    </span>
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      </section>
    </div>
  );
}
