import type { ParseKeys } from 'i18next';
import { type CSSProperties, useEffect, useId, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { NavLink, useLocation } from 'react-router';
import type { NavMenuEntry } from '../../../content/navigation';
import { getLocaleFromPathname, localizePath } from '../../../i18n/locale';
import styles from './NavDropdown.module.css';

// Fare menüden çıkınca kapanmadan önce kısa bir bekleme: çapraz harekette menü titremesin.
const CLOSE_DELAY_MS = 160;

type NavDropdownProps = {
  labelKey: ParseKeys;
  /** Açılan listenin ekran okuyucu adı. */
  menuLabelKey: ParseKeys;
  /** Alt sayfaların adres kökü (`/services`): bu kökün altındaki her sayfada düğme etkin görünür. */
  basePath: string;
  entries: readonly NavMenuEntry[];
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

function pad(value: number) {
  return String(value).padStart(2, '0');
}

/**
 * Kendi sayfası olmayan menü öğesi ("Kurumsal", "Hizmetlerimiz", "Ürünlerimiz"): üzerine gelince alt sayfalar açılır.
 * Satırlar numaralıdır ve ince çizgiyle ayrılır, açıklaması olan satırda adın altında kısa açıklama durur.
 * Alt satırı olanlar sağa yan pencere açar ve yalnızca onlarda ok vardır. Dokunma ve klavye için düğme olarak da çalışır.
 */
export function NavDropdown({ labelKey, menuLabelKey, basePath, entries }: NavDropdownProps) {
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
  const isSectionRoute = pathname.includes(`${basePath}/`);
  const hasDescriptions = entries.some((entry) => entry.descriptionKey);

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
        className={`${styles.link} ${isSectionRoute ? styles.active : ''}`}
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
        <ul className={`${styles.panel} ${hasDescriptions ? styles.withDescriptions : ''}`} aria-label={t(menuLabelKey)}>
          {entries.map((entry, index) => {
            const hasChildren = entry.children.length > 0;
            const isActive = activeKey === entry.key;
            return (
              <li
                key={entry.key}
                className={styles.item}
                style={{ '--index': index } as CSSProperties}
                onPointerEnter={() => setActiveKey(hasChildren ? entry.key : null)}
                onFocus={() => setActiveKey(hasChildren ? entry.key : null)}
              >
                <NavLink viewTransition className={styles.groupLink} to={localizePath(entry.path, locale)} data-active={isActive}>
                  <span className={styles.index} aria-hidden="true">
                    {pad(index + 1)}
                  </span>
                  <span className={styles.entryText}>
                    <span className={styles.entryLabel}>{t(entry.labelKey)}</span>
                    {entry.descriptionKey && <span className={styles.entryDescription}>{t(entry.descriptionKey)}</span>}
                  </span>
                  {/* Ok yalnızca yan pencere açan satırda durur; diğer satırlarda sayfaya gidildiği izlenimi bozulmasın. */}
                  {hasChildren && <ArrowIcon />}
                </NavLink>

                {hasChildren && (
                  <ul className={styles.flyout} data-open={isOpen && isActive} inert={!(isOpen && isActive)}>
                    {entry.children.map((child, childIndex) => (
                      <li key={child.key} style={{ '--index': childIndex } as CSSProperties}>
                        <NavLink viewTransition className={styles.childLink} to={localizePath(child.path, locale)}>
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
