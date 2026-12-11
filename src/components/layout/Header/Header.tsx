import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, NavLink, useLocation } from 'react-router';
import { Flip, MOTION, useGSAP } from '../../../animations/gsap';
import { playHeaderIntro } from '../../../animations/headerIntro';
import { LOGO_FOR_DARK, LOGO_FOR_LIGHT, LOGO_HEIGHT, LOGO_WIDTH } from '../../../content/brand';
import { CORPORATE_BASE_PATH, CORPORATE_MENU } from '../../../content/corporate';
import { MAIN_CONTENT_ID, NAV_ITEMS } from '../../../content/navigation';
import { PRODUCT_MENU, PRODUCTS_BASE_PATH } from '../../../content/products';
import { SERVICE_MENU, SERVICES_BASE_PATH } from '../../../content/services';
import { REDUCED_MOTION_QUERY, useDevice, useIsNavCollapsed } from '../../../hooks/useDevice';
import { useHeaderSurface } from '../../../hooks/useHeaderSurface';
import { useScrollLock } from '../../../hooks/useSmoothScroll';
import { getLocaleFromPathname, localizePath } from '../../../i18n/locale';
import styles from './Header.module.css';
import { LanguageSwitch } from './LanguageSwitch';
import { MobileMenu } from './MobileMenu';
import { NavDropdown } from './NavDropdown';

const MOBILE_MENU_ID = 'mobile-menu';

// Geniş ekranda menü logonun iki yanına bölünür: ilk yarı solda, kalanı ve dil seçici sağda.
const NAV_START_COUNT = Math.ceil(NAV_ITEMS.length / 2);
// Sayfa bu kadar kaydırılınca header tek satıra iner, tepeye yaklaşınca eski düzenine döner.
const COMPACT_ENTER_Y = 80;
const COMPACT_LEAVE_Y = 24;
// Dar ekranda header aşağı kaydırınca gizlenir, yukarı kaydırınca geri gelir. Tepeye bu kadar yakınken hep görünür,
// küçük titreşimler yön sayılmasın diye en az bu kadar kaydırma beklenir.
const AUTO_HIDE_MIN_Y = 80;
const AUTO_HIDE_DELTA = 8;

export function Header() {
  const { t } = useTranslation();
  const { pathname } = useLocation();
  const locale = getLocaleFromPathname(pathname);
  const device = useDevice();
  const isNavCollapsed = useIsNavCollapsed();

  const headerRef = useRef<HTMLElement>(null);
  const toggleRef = useRef<HTMLButtonElement>(null);
  const [isCompact, setIsCompact] = useState(() => window.scrollY > COMPACT_ENTER_Y);
  const isHeaderCompact = isCompact && !isNavCollapsed;
  const sectionSurface = useHeaderSurface(headerRef, String(isHeaderCompact));
  const compactRef = useRef(isCompact);
  const flipStateRef = useRef<Flip.FlipState | null>(null);

  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [isMenuCovering, setIsMenuCovering] = useState(false);
  const [isScrolledAway, setIsScrolledAway] = useState(false);
  const [previousPathname, setPreviousPathname] = useState(pathname);
  // Menü açıkken veya geniş düzende header hiç gizlenmez.
  const isHeaderHidden = isScrolledAway && isNavCollapsed && !isMenuOpen;

  // Sayfa değişince veya geniş düzene geçilince menü render sırasında kapanır, header yeni sayfada görünür başlar.
  if (pathname !== previousPathname) {
    setPreviousPathname(pathname);
    setIsMenuOpen(false);
    setIsScrolledAway(false);
  }
  if (isMenuOpen && !isNavCollapsed) setIsMenuOpen(false);

  useScrollLock(isMenuOpen);

  // Sayfa bölümleri header yüksekliğini --header-height üzerinden okur, yerleşim tipi köke yazılır.
  useLayoutEffect(() => {
    const root = document.documentElement;
    if (isNavCollapsed) delete root.dataset.headerLayout;
    else root.dataset.headerLayout = 'stacked';
    return () => {
      delete root.dataset.headerLayout;
    };
  }, [isNavCollapsed]);

  // Kaydırma konumuna göre kompakt düzene geçilir. Geçişten önce konumlar Flip için kaydedilir.
  useEffect(() => {
    if (isNavCollapsed) return;

    const update = () => {
      const y = window.scrollY;
      const next = compactRef.current ? y > COMPACT_LEAVE_Y : y > COMPACT_ENTER_Y;
      if (next === compactRef.current) return;
      compactRef.current = next;
      if (headerRef.current && !window.matchMedia(REDUCED_MOTION_QUERY).matches) {
        flipStateRef.current = Flip.getState(headerRef.current.querySelectorAll('[data-flip]'));
      }
      setIsCompact(next);
    };

    update();
    window.addEventListener('scroll', update, { passive: true });
    return () => window.removeEventListener('scroll', update);
  }, [isNavCollapsed]);

  // Dar ekranda kaydırma yönü izlenir: aşağı inerken header yukarı çekilir, yukarı çıkarken geri gelir.
  useEffect(() => {
    if (!isNavCollapsed) return;

    let lastY = window.scrollY;
    const update = () => {
      const y = window.scrollY;
      // iOS'taki esneme payında konum negatife düşebilir, tepede header her zaman görünür.
      if (y <= AUTO_HIDE_MIN_Y) {
        lastY = y;
        setIsScrolledAway(false);
        return;
      }
      const delta = y - lastY;
      if (Math.abs(delta) < AUTO_HIDE_DELTA) return;
      lastY = y;
      setIsScrolledAway(delta > 0);
    };

    window.addEventListener('scroll', update, { passive: true });
    return () => window.removeEventListener('scroll', update);
  }, [isNavCollapsed]);

  useLayoutEffect(() => {
    const state = flipStateRef.current;
    flipStateRef.current = null;
    if (!state) return;
    Flip.from(state, { duration: MOTION.headerCompact, ease: MOTION.ease, scale: true, overwrite: true });
  }, [isHeaderCompact]);

  useEffect(() => {
    if (!isMenuOpen) return;

    const main = document.getElementById(MAIN_CONTENT_ID);
    main?.setAttribute('inert', '');

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      setIsMenuOpen(false);
      toggleRef.current?.focus();
    };
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      main?.removeAttribute('inert');
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isMenuOpen]);

  // Açılış animasyonu yalnızca site ilk yüklendiğinde çalışır (Header RootLayout'ta kalıcıdır).
  useGSAP(
    () => {
      if (window.matchMedia(REDUCED_MOTION_QUERY).matches || !headerRef.current) return;
      playHeaderIntro(headerRef.current);
    },
    { scope: headerRef },
  );

  const closeMenu = () => setIsMenuOpen(false);

  const renderNavItem = ({ key, path, labelKey }: (typeof NAV_ITEMS)[number]) => {
    if (key === 'corporate') {
      return (
        <NavDropdown
          key={key}
          labelKey={labelKey}
          menuLabelKey="nav.corporateMenu.label"
          basePath={CORPORATE_BASE_PATH}
          entries={CORPORATE_MENU}
        />
      );
    }
    if (key === 'services') {
      return (
        <NavDropdown
          key={key}
          labelKey={labelKey}
          menuLabelKey="nav.servicesMenu.label"
          basePath={SERVICES_BASE_PATH}
          entries={SERVICE_MENU}
        />
      );
    }
    if (key === 'products') {
      return (
        <NavDropdown
          key={key}
          labelKey={labelKey}
          menuLabelKey="nav.productsMenu.label"
          basePath={PRODUCTS_BASE_PATH}
          entries={PRODUCT_MENU}
        />
      );
    }
    const label = t(labelKey);
    return (
      <li key={key}>
        <NavLink
          className={({ isActive }) => `${styles.link} ${isActive ? styles.active : ''}`}
          to={localizePath(path, locale)}
          end={path === '/'}
        >
          <span className={styles.roll}>
            <span>{label}</span>
            <span aria-hidden="true">{label}</span>
          </span>
        </NavLink>
      </li>
    );
  };

  return (
    <header
      ref={headerRef}
      className={styles.header}
      data-surface={isMenuOpen || isMenuCovering ? 'dark' : sectionSurface}
      data-device={device}
      data-layout={isNavCollapsed ? 'inline' : 'stacked'}
      data-compact={isHeaderCompact}
      data-hidden={isHeaderHidden}
      // Klavyeyle header'a gelindiğinde gizliyse geri gelir.
      onFocus={() => setIsScrolledAway(false)}
    >
      <div className={styles.bar}>
        <Link
          className={styles.logo}
          data-header-intro={isNavCollapsed ? 'start' : 'top'}
          data-flip="logo"
          to={localizePath('/', locale)}
          aria-label={t('a11y.homeLink')}
          onClick={closeMenu}
        >
          <img className={`${styles.logoImage} ${styles.logoForDark}`} src={LOGO_FOR_DARK} width={LOGO_WIDTH} height={LOGO_HEIGHT} alt="" />
          <img className={`${styles.logoImage} ${styles.logoForLight}`} src={LOGO_FOR_LIGHT} width={LOGO_WIDTH} height={LOGO_HEIGHT} alt="" />
        </Link>

        {isNavCollapsed ? (
          <button
            ref={toggleRef}
            type="button"
            className={styles.toggle}
            data-header-intro="end"
            data-open={isMenuOpen}
            aria-expanded={isMenuOpen}
            aria-controls={MOBILE_MENU_ID}
            aria-label={t(isMenuOpen ? 'a11y.closeMenu' : 'a11y.openMenu')}
            onClick={() => setIsMenuOpen((open) => !open)}
          >
            <span className={styles.toggleLine} />
            <span className={styles.toggleLine} />
          </button>
        ) : (
          <nav className={styles.nav} aria-label={t('nav.label')}>
            <div className={`${styles.navGroup} ${styles.navStart}`} data-header-intro="start" data-flip="start">
              <ul className={styles.navList}>{NAV_ITEMS.slice(0, NAV_START_COUNT).map(renderNavItem)}</ul>
            </div>
            <div className={`${styles.navGroup} ${styles.navEnd}`} data-header-intro="end" data-flip="end">
              <ul className={styles.navList}>{NAV_ITEMS.slice(NAV_START_COUNT).map(renderNavItem)}</ul>
              <LanguageSwitch />
            </div>
          </nav>
        )}
      </div>

      {isNavCollapsed && (
        <MobileMenu
          id={MOBILE_MENU_ID}
          isOpen={isMenuOpen}
          onNavigate={closeMenu}
          onCoverChange={setIsMenuCovering}
        />
      )}
    </header>
  );
}
