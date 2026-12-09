import { useId, useMemo, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useLocation } from 'react-router';
import { energizeWaves, riseColumns, riseWordmark } from '../../../animations/footer';
import { useGSAP } from '../../../animations/gsap';
import { BRAND_WORDMARK } from '../../../content/brand';
import {
  CONTACT_ADDRESS_LINES,
  CONTACT_COMPANY_NAME,
  CONTACT_COORDINATES,
  CONTACT_EMAIL,
  CONTACT_MAP_URL,
  CONTACT_PHONE,
  CONTACT_SOCIAL,
} from '../../../content/contact';
import { FOOTER_COLUMNS, GRID_FREQUENCY_HZ, GRID_PHASES } from '../../../content/footer';
import { MAIN_CONTENT_ID } from '../../../content/navigation';
import { useHasFinePointer, usePrefersReducedMotion } from '../../../hooks/useDevice';
import { useFitEm } from '../../../hooks/useFitEm';
import { useSmoothScroll } from '../../../hooks/useSmoothScroll';
import { getLocaleFromPathname, localizePath, stripLocale } from '../../../i18n/locale';
import { RollArrow, RollText } from '../../ui/RollText/RollText';
import styles from './Footer.module.css';
import { PhaseWave } from './PhaseWave';
import { useOfficeTime } from './useOfficeTime';

/**
 * Her sayfanın sonu ("Uç"): sitenin "Akım" hattı burada alternatif akıma dönüşür. Üstte üç faz dalgası şebeke
 * frekansı ve Ankara'nın yerel saatiyle durur; ortada iletişim ve site dizini; en altta sayfa genişliğini dolduran
 * marka yazısı. Yalnızca `RootLayout` içinde durur, sayfalara eklenmez.
 */
export function Footer() {
  const { t } = useTranslation();
  const { pathname } = useLocation();
  const locale = getLocaleFromPathname(pathname);
  const currentPath = stripLocale(pathname);
  const lenisRef = useSmoothScroll();
  const prefersReducedMotion = usePrefersReducedMotion();
  const hasFinePointer = useHasFinePointer();
  const rootRef = useRef<HTMLElement>(null);
  const wordmarkRef = useRef<HTMLParagraphElement>(null);
  const contactTitleId = useId();
  const time = useOfficeTime(locale);

  useFitEm(wordmarkRef, [BRAND_WORDMARK]);

  const coordinates = useMemo(() => {
    const format = new Intl.NumberFormat(locale, { minimumFractionDigits: 4, maximumFractionDigits: 4 });
    return t('footer.coordinates', { lat: format.format(CONTACT_COORDINATES.lat), lng: format.format(CONTACT_COORDINATES.lng) });
  }, [locale, t]);

  useGSAP(
    () => {
      const root = rootRef.current;
      if (prefersReducedMotion || !root) return;

      const strip = root.querySelector<HTMLElement>('[data-wave-strip]');
      const line = root.querySelector<HTMLElement>('[data-wave-line]');
      const amplitude = root.querySelector<HTMLElement>('[data-wave-amplitude]');
      const track = root.querySelector('[data-wave-track]');
      const index = root.querySelector('[data-footer-index]');
      const wordmark = wordmarkRef.current;

      const cleanups = [
        strip && line && amplitude && track
          ? energizeWaves({ strip, line, amplitude, track, hoverArea: hasFinePointer ? root : null })
          : null,
        index ? riseColumns(Array.from(root.querySelectorAll('[data-footer-column]')), index) : null,
        wordmark ? riseWordmark(wordmark) : null,
      ];

      return () => cleanups.forEach((cleanup) => cleanup?.());
    },
    { scope: rootRef, dependencies: [prefersReducedMotion, hasFinePointer], revertOnUpdate: true },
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
      <div className={styles.meter} data-wave-strip>
        <div className={styles.meterLabels}>
          <p className={styles.frequency}>
            <span className={styles.phases} aria-hidden="true">
              {GRID_PHASES.map((phase) => (
                <span key={phase} className={styles.phase} data-phase={phase}>
                  {phase}
                </span>
              ))}
            </span>
            <span className={styles.meterLabel}>{t('footer.frequencyLabel')}</span>
            <span className={styles.meterValue}>{t('footer.frequency', { value: GRID_FREQUENCY_HZ })}</span>
          </p>

          <p className={styles.clock}>
            <span className={styles.meterLabel}>{t('footer.localTime')}</span>
            <time className={styles.meterValue} dateTime={time.iso}>
              {time.parts.map((part, partIndex) =>
                part.type === 'literal' && part.value.includes(':') ? (
                  // Saniyede bir yanıp sönen ayraç: saat canlıdır.
                  <span key={partIndex} className={styles.clockTick}>
                    {part.value}
                  </span>
                ) : (
                  <span key={partIndex}>{part.value}</span>
                ),
              )}
            </time>
          </p>
        </div>

        <PhaseWave />
      </div>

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
                <a className={styles.socialLink} href={href} target="_blank" rel="noreferrer">
                  <RollText text={name} />
                  <RollArrow />
                  <span className={styles.srOnly}>{t('footer.newTab')}</span>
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
                <span className={styles.columnCount} aria-hidden="true">
                  {String(entries.length).padStart(2, '0')}
                </span>
              </h2>
              <ul className={styles.links}>
                {entries.map((entry) => {
                  const current = isCurrent(entry.path);
                  return (
                    <li key={entry.key}>
                      <Link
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

      <div className={styles.wordmarkBox}>
        <p ref={wordmarkRef} className={styles.wordmark} aria-hidden="true">
          {BRAND_WORDMARK}
        </p>
      </div>

      <div className={styles.bottom}>
        <p className={styles.copyright}>
          {t('footer.copyright', { year: String(time.year), company: CONTACT_COMPANY_NAME })}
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
      </div>
    </footer>
  );
}
