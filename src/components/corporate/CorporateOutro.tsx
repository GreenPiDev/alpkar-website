import { useId, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useLocation } from 'react-router';
import { useGSAP } from '../../animations/gsap';
import { drawLines, revealFromMask } from '../../animations/reveal';
import { CORPORATE_PAGES, type CorporatePage, getCorporatePath } from '../../content/corporate';
import { usePrefersReducedMotion } from '../../hooks/useDevice';
import { getLocaleFromPathname, localizePath } from '../../i18n/locale';
import { RollArrow } from '../ui/RollText/RollText';
import { pad } from './corporateContent';
import styles from './CorporateOutro.module.css';

/**
 * Kurumsal sayfaların kapanışı: koyu zeminde diğer iki kurumsal sayfa. Sayfalar menüdeki numaralarını korur,
 * farede üzerine gelinmeyen satır geri çekilir.
 */
export function CorporateOutro({ page }: { page: CorporatePage }) {
  const { t } = useTranslation('corporatePage');
  const locale = getLocaleFromPathname(useLocation().pathname);
  const prefersReducedMotion = usePrefersReducedMotion();
  const rootRef = useRef<HTMLElement>(null);
  const titleId = useId();
  const others = CORPORATE_PAGES.filter(({ key }) => key !== page.key);

  useGSAP(
    () => {
      const root = rootRef.current;
      if (prefersReducedMotion || !root) return;

      drawLines(Array.from(root.querySelectorAll('[data-line]')), root);
      revealFromMask(Array.from(root.querySelectorAll('[data-outro-row]')), root);
    },
    { scope: rootRef, dependencies: [prefersReducedMotion], revertOnUpdate: true },
  );

  return (
    <section ref={rootRef} className={styles.section} data-surface="dark" aria-labelledby={titleId}>
      <h2 id={titleId} className={styles.label}>
        {t('others.label')}
      </h2>

      <ul className={styles.list}>
        {others.map((other) => {
          const name = t(other.labelKey, { ns: 'common' });
          return (
            <li key={other.key} className={styles.item}>
              <span className={styles.line} aria-hidden="true" data-line />
              <Link
                className={styles.link}
                to={localizePath(getCorporatePath(other), locale)}
                aria-label={t('others.action', { page: name })}
              >
                <span className={styles.mask}>
                  <span className={styles.row} data-outro-row>
                    <span className={styles.code} aria-hidden="true">
                      {pad(CORPORATE_PAGES.indexOf(other) + 1)}
                    </span>
                    <span className={styles.name}>{name}</span>
                    <span className={styles.arrow}>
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
  );
}
