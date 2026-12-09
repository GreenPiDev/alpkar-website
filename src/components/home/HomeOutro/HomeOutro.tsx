import { useId, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useLocation } from 'react-router';
import { useGSAP } from '../../../animations/gsap';
import { riseIn } from '../../../animations/product';
import { drawLines, revealWordsOnScroll } from '../../../animations/reveal';
import { CONTACT_PHONE } from '../../../content/contact';
import { usePrefersReducedMotion } from '../../../hooks/useDevice';
import { useFitEm } from '../../../hooks/useFitEm';
import { getLocaleFromPathname, localizePath } from '../../../i18n/locale';
import { RichText } from '../../products/RichText';
import { RollArrow, RollText } from '../../ui/RollText/RollText';
import styles from './HomeOutro.module.css';

/**
 * Sayfanın kapanışı: kaynak sitenin kapanış sloganı sayfa genişliğini dolduran iki satır olarak yazılır,
 * altından "Akım" hattı soldan sağa çekilir. Hattın altında alt slogan, iletişim sayfasına bağlantı ve telefon.
 */
export function HomeOutro() {
  const { t } = useTranslation('home');
  const locale = getLocaleFromPathname(useLocation().pathname);
  const prefersReducedMotion = usePrefersReducedMotion();
  const rootRef = useRef<HTMLElement>(null);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const titleId = useId();

  // Başlık her genişlikte iki satırdır (satır sonu çeviride `<br>`), yazı boyu en uzun satırı genişliğe sığdırır.
  const title = t('outro.title');
  useFitEm(titleRef, title.split(/<br\s*\/?>/).map((line) => line.trim()));

  useGSAP(
    () => {
      const root = rootRef.current;
      if (prefersReducedMotion || !root) return;

      const heading = root.querySelector<HTMLElement>('[data-outro-title]');
      if (heading) revealWordsOnScroll(heading);

      const current = root.querySelector('[data-current]');
      if (current) drawLines([current], current);
      riseIn(Array.from(root.querySelectorAll('[data-rise]')), root.querySelector('[data-outro-bottom]') ?? root);
    },
    { scope: rootRef, dependencies: [prefersReducedMotion], revertOnUpdate: true },
  );

  return (
    <section ref={rootRef} className={styles.section} data-surface="light" aria-labelledby={titleId}>
      <div className={styles.titleBox}>
        <h2 ref={titleRef} id={titleId} className={styles.title} data-outro-title>
          <RichText text={title} />
        </h2>
      </div>

      <span className={styles.current} aria-hidden="true" data-current />

      <div className={styles.bottom} data-outro-bottom>
        <p className={styles.text} data-rise>
          {t('outro.text')}
        </p>

        <div className={styles.actions} data-rise>
          <Link className={styles.primaryLink} to={localizePath('/contact', locale)}>
            <RollText text={t('outro.contact')} />
            <span className={styles.linkArrow}>
              <RollArrow />
            </span>
          </Link>

          <a className={styles.phone} href={CONTACT_PHONE.href}>
            <span className={styles.phoneLabel}>{t('outro.call')}</span>
            <RollText text={CONTACT_PHONE.display} />
          </a>
        </div>
      </div>
    </section>
  );
}
