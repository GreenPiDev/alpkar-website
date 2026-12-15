import { useId, useMemo, useRef, useState } from 'react';
import { Trans, useTranslation } from 'react-i18next';
import { Link, useLocation } from 'react-router';
import { approachPhoto, riseColumns } from '../../../animations/footer';
import { useGSAP } from '../../../animations/gsap';
import {
  CONTACT_ADDRESS_LINES,
  CONTACT_COMPANY_NAME,
  CONTACT_COORDINATES,
  CONTACT_EMAIL,
  CONTACT_MAP_URL,
  CONTACT_PHONE,
  CONTACT_SOCIAL,
} from '../../../content/contact';
import { LOGO_FOR_DARK, LOGO_HEIGHT, LOGO_WIDTH } from '../../../content/brand';
import { FOOTER_COLUMNS } from '../../../content/footer';
import { FOOTER_PHOTO, HERO_PHOTO_WIDTHS, heroPhotoSrc, heroPhotoSrcSet } from '../../../content/homeImages';
import { MAIN_CONTENT_ID } from '../../../content/navigation';
import { usePrefersReducedMotion } from '../../../hooks/useDevice';
import { useSmoothScroll } from '../../../hooks/useSmoothScroll';
import { getLocaleFromPathname, localizePath, stripLocale } from '../../../i18n/locale';
import { RollArrow, RollText } from '../../ui/RollText/RollText';
import { SocialIcon } from '../../ui/SocialIcon/SocialIcon';
import styles from './Footer.module.css';

/**
 * Her sayfanın sonu: gece trafo merkezi fotoğrafının önünde iletişim ve site dizini, büyük slogan satırı, en altta telif satırı,
 * koordinatlar, "Başa dön" ve sağ altta logo. Fotoğraf footer'a scroll ettikçe karanlıktan aydınlanıp izleyiciye yaklaşır.
 * Yalnızca `RootLayout` içinde durur, sayfalara eklenmez.
 */
// Telif yılı: bileşen kurulurken bir kez okunur, sayfa açıkken yıl dönmesi önemsizdir.
const currentYear = () => new Date().getFullYear();

export function Footer() {
  const { t } = useTranslation();
  const { pathname } = useLocation();
  const locale = getLocaleFromPathname(pathname);
  const currentPath = stripLocale(pathname);
  const lenisRef = useSmoothScroll();
  const prefersReducedMotion = usePrefersReducedMotion();
  const rootRef = useRef<HTMLElement>(null);
  const contactTitleId = useId();
  const [year] = useState(currentYear);

  const coordinates = useMemo(() => {
    const format = new Intl.NumberFormat(locale, { minimumFractionDigits: 4, maximumFractionDigits: 4 });
    return t('footer.coordinates', { lat: format.format(CONTACT_COORDINATES.lat), lng: format.format(CONTACT_COORDINATES.lng) });
  }, [locale, t]);

  useGSAP(
    () => {
      const root = rootRef.current;
      if (prefersReducedMotion || !root) return;

      const photo = root.querySelector<HTMLElement>('[data-footer-photo]');
      const cover = root.querySelector<HTMLElement>('[data-footer-cover]');
      const index = root.querySelector('[data-footer-index]');

      const cleanups = [
        photo && cover ? approachPhoto({ footer: root, photo, cover }) : null,
        index ? riseColumns(Array.from(root.querySelectorAll('[data-footer-column]')), index) : null,
      ];

      return () => cleanups.forEach((cleanup) => cleanup?.());
    },
    { scope: rootRef, dependencies: [prefersReducedMotion], revertOnUpdate: true },
  );

  const isCurrent = (path: string) => currentPath === path || currentPath.startsWith(`${path}/`);

  const scrollToTop = () => {
    const main = document.getElementById(MAIN_CONTENT_ID);
    // Odak sayfanın başına taşınır: klavyeyle gezinen kullanıcı footer'da kalmaz.
    const focusMain = () => main?.focus({ preventScroll: true });
    const lenis = lenisRef.current;
    if (lenis) lenis.scrollTo(0, { force: true, immediate: prefersReducedMotion, onComplete: focusMain });
    else {
      window.scrollTo({ top: 0, behavior: prefersReducedMotion ? 'auto' : 'smooth' });
      focusMain();
    }
  };

  return (
    <footer ref={rootRef} className={styles.footer} data-surface="dark">
      {/* Ana sayfa hero'sunun fotoğraf dizisinden (src/content/homeImages.ts). Süstür, metin taşımaz. */}
      <div className={styles.backdrop} aria-hidden="true">
        <img
          className={styles.photo}
          src={heroPhotoSrc(FOOTER_PHOTO)}
          srcSet={heroPhotoSrcSet(FOOTER_PHOTO)}
          sizes="100vw"
          width={HERO_PHOTO_WIDTHS[1]}
          height={Math.round(HERO_PHOTO_WIDTHS[1] / FOOTER_PHOTO.ratio)}
          style={{ objectPosition: FOOTER_PHOTO.position }}
          alt=""
          loading="lazy"
          decoding="async"
          data-footer-photo
        />
        <span className={styles.scrim} />
        <span className={styles.cover} data-footer-cover />
      </div>

      {/* Lisansın (CC BY-SA) istediği atıf: footer'ın sağ üst köşesinde küçük. */}
      <p className={styles.credit}>
        <a className={styles.creditLink} href={FOOTER_PHOTO.credit.source} target="_blank" rel="noopener noreferrer">
          {t('imageCredit.line', { author: FOOTER_PHOTO.credit.author, license: FOOTER_PHOTO.credit.license })}
        </a>
      </p>

      <div className={styles.index} data-footer-index>
        <section className={styles.contact} aria-labelledby={contactTitleId} data-footer-column>
          <h2 id={contactTitleId} className={styles.columnTitle}>
            {t('nav.items.contact')}
          </h2>

          <a className={styles.phone} href={CONTACT_PHONE.href}>
            <span className={styles.channelLabel}>{t('footer.phone')}</span>
            <RollText text={CONTACT_PHONE.display} />
          </a>

          {CONTACT_EMAIL && (
            <a className={styles.channel} href={`mailto:${CONTACT_EMAIL}`}>
              <span className={styles.channelLabel}>{t('footer.email')}</span>
              <RollText text={CONTACT_EMAIL} />
            </a>
          )}

          <a className={styles.address} href={CONTACT_MAP_URL} target="_blank" rel="noreferrer">
            <span className={styles.channelLabel}>{t('footer.address')}</span>
            <span className={styles.addressBody}>
              <span className={styles.addressLines}>
                {CONTACT_ADDRESS_LINES.map((line) => (
                  <span key={line}>{line}</span>
                ))}
                <span>{t('footer.country')}</span>
              </span>
              <RollArrow />
            </span>
            <span className={styles.srOnly}>{t('footer.addressAction')}</span>
          </a>

          <ul className={styles.social}>
            {CONTACT_SOCIAL.map(({ key, name, href }) => (
              <li key={key}>
                <a
                  className={styles.socialLink}
                  href={href}
                  target="_blank"
                  rel="noreferrer"
                  aria-label={t('footer.socialAction', { network: name })}
                >
                  {/* İki kopya: hover'da ilki yukarı çıkar, vurgu renkli ikincisi alttan gelir. */}
                  <span className={styles.socialIcon} aria-hidden="true">
                    <SocialIcon network={key} />
                    <SocialIcon network={key} />
                  </span>
                </a>
              </li>
            ))}
          </ul>
        </section>

        <nav className={styles.directory} aria-label={t('footer.navLabel')}>
          {FOOTER_COLUMNS.map(({ key, labelKey, entries }) => (
            <div key={key} className={styles.column} data-column={key} data-footer-column>
              <h2 className={styles.columnTitle}>
                {t(labelKey)}
              </h2>
              <ul className={styles.links}>
                {entries.map((entry) => {
                  const current = isCurrent(entry.path);
                  return (
                    <li key={entry.key}>
                      <Link viewTransition
                        className={styles.link}
                        to={localizePath(entry.path, locale)}
                        aria-current={current ? 'page' : undefined}
                      >
                        <span className={styles.linkText}>{t(entry.labelKey)}</span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </nav>
      </div>

      {/* Firmanın katalogdaki imzası: logonun altındaki slogan, burada footer'ın kapanış satırı. */}
      <p className={styles.slogan}>
        <Trans t={t} i18nKey="footer.slogan" components={{ accent: <span className={styles.sloganAccent} /> }} />
      </p>

      <div className={styles.bottom}>
        <p className={styles.copyright}>
          {t('footer.copyright', { year: String(year), company: CONTACT_COMPANY_NAME })}
        </p>
        <p className={styles.coordinates}>{coordinates}</p>
        <button type="button" className={styles.backToTop} onClick={scrollToTop}>
          <RollText text={t('footer.backToTop')} />
          <span className={styles.upArrow} aria-hidden="true">
            <svg viewBox="0 0 24 24" fill="none">
              <path d="M12 20V5M5 11l7-7 7 7" stroke="currentColor" strokeWidth="1.75" />
            </svg>
            <svg viewBox="0 0 24 24" fill="none">
              <path d="M12 20V5M5 11l7-7 7 7" stroke="currentColor" strokeWidth="1.75" />
            </svg>
          </span>
        </button>
        {/* Koyu zemin sürümü: yazısı beyaz. Header'daki gibi ana sayfaya götürür. */}
        <Link viewTransition className={styles.logo} to={localizePath('/', locale)} aria-label={t('a11y.homeLink')}>
          <img className={styles.logoImage} src={LOGO_FOR_DARK} width={LOGO_WIDTH} height={LOGO_HEIGHT} alt="" loading="lazy" decoding="async" />
        </Link>
      </div>
    </footer>
  );
}
