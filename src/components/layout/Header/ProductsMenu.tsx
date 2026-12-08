import { useEffect, useId, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { NavLink, useLocation } from 'react-router';
import { getProductPath, PRODUCT_GROUPS } from '../../../content/products';
import { getLocaleFromPathname, localizePath } from '../../../i18n/locale';
import styles from './ProductsMenu.module.css';

// Fare menüden çıkınca kapanmadan önce kısa bir bekleme: çapraz harekette menü titremesin.
const CLOSE_DELAY_MS = 160;

type ProductsMenuProps = {
  labelKey: 'nav.items.products';
};

function ChevronIcon() {
  return (
    <svg className={styles.chevron} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="m6 9 6 6 6-6" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function ArrowIcon() {
  return (
    <svg className={styles.arrow} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="m9 6 6 6-6 6" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/**
 * "Ürünlerimiz" menü öğesi. Kendi sayfası yoktur: üzerine gelince ürün grupları açılır,
 * alt grubu olanlar sağa yan pencere açar. Dokunma ve klavye için düğme olarak da çalışır.
 */
export function ProductsMenu({ labelKey }: ProductsMenuProps) {
  const { t } = useTranslation();
  const { pathname } = useLocation();
  const locale = getLocaleFromPathname(pathname);
  const panelId = useId();
  const rootRef = useRef<HTMLLIElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const closeTimerRef = useRef<number>(0);
  const [isOpen, setIsOpen] = useState(false);
  const [activeKey, setActiveKey] = useState<string | null>(null);
  const [previousPathname, setPreviousPathname] = useState(pathname);

  // Sayfa değişince menü render sırasında kapanır.
  if (pathname !== previousPathname) {
    setPreviousPathname(pathname);
    setIsOpen(false);
    setActiveKey(null);
  }

  const open = () => {
    window.clearTimeout(closeTimerRef.current);
    setIsOpen(true);
  };

  const close = () => {
    window.clearTimeout(closeTimerRef.current);
    setIsOpen(false);
    setActiveKey(null);
  };

  const closeSoon = () => {
    window.clearTimeout(closeTimerRef.current);
    closeTimerRef.current = window.setTimeout(close, CLOSE_DELAY_MS);
  };

  useEffect(() => () => window.clearTimeout(closeTimerRef.current), []);

  useEffect(() => {
    if (!isOpen) return;

    const handlePointerDown = (event: PointerEvent) => {
      if (event.target instanceof Node && !rootRef.current?.contains(event.target)) close();
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      close();
      triggerRef.current?.focus();
    };
    document.addEventListener('pointerdown', handlePointerDown);
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen]);

  const label = t(labelKey);
  const isProductRoute = pathname.includes('/products/');

  return (
    <li
      ref={rootRef}
      className={styles.root}
      onPointerEnter={(event) => {
        // Dokunmatikte tıklama kullanılır, fareyle üzerine gelince açılır.
        if (event.pointerType === 'mouse') open();
      }}
      onPointerLeave={(event) => {
        if (event.pointerType === 'mouse') closeSoon();
      }}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) close();
      }}
    >
      <button
        ref={triggerRef}
        type="button"
        className={`${styles.link} ${isProductRoute ? styles.active : ''}`}
        aria-expanded={isOpen}
        aria-controls={panelId}
        onClick={() => (isOpen ? close() : open())}
      >
        <span className={styles.roll}>
          <span>{label}</span>
          <span aria-hidden="true">{label}</span>
        </span>
        <ChevronIcon />
      </button>

      <div id={panelId} className={styles.dropdown} data-open={isOpen} inert={!isOpen} data-lenis-prevent>
        <ul className={styles.panel} aria-label={t('nav.productsMenu.label')}>
          {PRODUCT_GROUPS.map((group, index) => {
            const hasChildren = group.children.length > 0;
            const isActive = activeKey === group.key;
            return (
              <li
                key={group.key}
                className={styles.item}
                style={{ '--index': index } as React.CSSProperties}
                onPointerEnter={() => setActiveKey(hasChildren ? group.key : null)}
                onFocus={() => setActiveKey(hasChildren ? group.key : null)}
              >
                <NavLink className={styles.groupLink} to={localizePath(getProductPath(group), locale)} data-active={isActive}>
                  <span>{t(group.labelKey)}</span>
                  {hasChildren && <ArrowIcon />}
                </NavLink>

                {hasChildren && (
                  <ul className={styles.flyout} data-open={isOpen && isActive} inert={!(isOpen && isActive)}>
                    {group.children.map((child, childIndex) => (
                      <li key={child.key} style={{ '--index': childIndex } as React.CSSProperties}>
                        <NavLink className={styles.childLink} to={localizePath(getProductPath(group, child), locale)}>
                          {t(child.labelKey)}
                        </NavLink>
                      </li>
                    ))}
                  </ul>
                )}
              </li>
            );
          })}
        </ul>
      </div>
    </li>
  );
}
