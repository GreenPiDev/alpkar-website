import { useEffect, useId, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { NavLink, useLocation } from 'react-router';
import { PRODUCT_GROUPS } from '../../../content/products';
import { getLocaleFromPathname, localizePath } from '../../../i18n/locale';
import styles from './ProductsMenu.module.css';

// Fare menüden çıkınca kapanmadan önce kısa bir bekleme: çapraz harekette menü titremesin.
const CLOSE_DELAY_MS = 160;

type ProductsMenuProps = {
  path: string;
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

/** "Ürünlerimiz" menü öğesi: üzerine gelince ürün grupları açılır, alt grubu olanlar sağa yan pencere açar. */
export function ProductsMenu({ path, labelKey }: ProductsMenuProps) {
  const { t } = useTranslation();
  const { pathname } = useLocation();
  const locale = getLocaleFromPathname(pathname);
  const panelId = useId();
  const rootRef = useRef<HTMLLIElement>(null);
  const toggleRef = useRef<HTMLButtonElement>(null);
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
      toggleRef.current?.focus();
    };
    document.addEventListener('pointerdown', handlePointerDown);
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen]);

  const label = t(labelKey);
  const productsPath = localizePath(path, locale);

  return (
    <li
      ref={rootRef}
      className={styles.root}
      onPointerEnter={(event) => {
        // Dokunmatikte açma düğmesi kullanılır, fareyle üzerine gelince açılır.
        if (event.pointerType === 'mouse') open();
      }}
      onPointerLeave={(event) => {
        if (event.pointerType === 'mouse') closeSoon();
      }}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) close();
      }}
    >
      <div className={styles.trigger}>
        <NavLink className={({ isActive }) => `${styles.link} ${isActive ? styles.active : ''}`} to={productsPath}>
          <span className={styles.roll}>
            <span>{label}</span>
            <span aria-hidden="true">{label}</span>
          </span>
        </NavLink>
        <button
          ref={toggleRef}
          type="button"
          className={styles.toggle}
          aria-expanded={isOpen}
          aria-controls={panelId}
          aria-label={t('nav.productsMenu.label')}
          onClick={() => (isOpen ? close() : open())}
        >
          <ChevronIcon />
        </button>
      </div>

      <div id={panelId} className={styles.dropdown} data-open={isOpen} inert={!isOpen} data-lenis-prevent>
        <ul className={styles.panel} aria-label={t('nav.productsMenu.label')}>
          {PRODUCT_GROUPS.map(({ key, slug, labelKey: groupLabelKey, children }, index) => {
            const hasChildren = children.length > 0;
            const isActive = activeKey === key;
            return (
              <li
                key={key}
                className={styles.item}
                style={{ '--index': index } as React.CSSProperties}
                onPointerEnter={() => setActiveKey(hasChildren ? key : null)}
                onFocus={() => setActiveKey(hasChildren ? key : null)}
              >
                <NavLink className={styles.groupLink} to={`${productsPath}#${slug}`} data-active={isActive}>
                  <span>{t(groupLabelKey)}</span>
                  {hasChildren && <ArrowIcon />}
                </NavLink>

                {hasChildren && (
                  <ul className={styles.flyout} data-open={isOpen && isActive} inert={!(isOpen && isActive)}>
                    {children.map(({ key: childKey, slug: childSlug, labelKey: childLabelKey }, childIndex) => (
                      <li key={childKey} style={{ '--index': childIndex } as React.CSSProperties}>
                        <NavLink className={styles.childLink} to={`${productsPath}#${childSlug}`}>
                          {t(childLabelKey)}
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
