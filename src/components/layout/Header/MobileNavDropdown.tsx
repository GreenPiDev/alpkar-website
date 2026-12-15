import type { ParseKeys } from 'i18next';
import { type CSSProperties, useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { NavLink, useLocation } from 'react-router';
import type { NavMenuEntry } from '../../../content/navigation';
import { getLocaleFromPathname, localizePath } from '../../../i18n/locale';
import menuStyles from './MobileMenu.module.css';
import styles from './MobileNavDropdown.module.css';

type MobileNavDropdownProps = {
  labelKey: ParseKeys;
  entries: readonly NavMenuEntry[];
  onNavigate: () => void;
};

function ChevronIcon() {
  return (
    <svg className={styles.chevron} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="m6 9 6 6 6-6" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function pad(value: number) {
  return String(value).padStart(2, '0');
}

/** Mobil menüde kendi sayfası olmayan öğe ("Kurumsal", "Hizmetlerimiz", "Ürünlerimiz"): alt sayfaları numaralı satırlarla açan akordeon, alt satırı olanlar ikinci seviyede açılır. */
export function MobileNavDropdown({ labelKey, entries, onNavigate }: MobileNavDropdownProps) {
  const { t } = useTranslation();
  const locale = getLocaleFromPathname(useLocation().pathname);
  const panelId = useId();
  const [isOpen, setIsOpen] = useState(false);
  const [openGroup, setOpenGroup] = useState<string | null>(null);

  const handleNavigate = () => {
    setIsOpen(false);
    setOpenGroup(null);
    onNavigate();
  };

  return (
    <li>
      <div className={menuStyles.item}>
        <button
          type="button"
          className={`${menuStyles.link} ${styles.rowButton}`}
          aria-expanded={isOpen}
          aria-controls={panelId}
          onClick={() => setIsOpen((open) => !open)}
        >
          <span className={menuStyles.reveal} data-menu-reveal>
            {t(labelKey)}
          </span>
          <ChevronIcon />
        </button>
      </div>

      <div id={panelId} className={styles.collapse} data-open={isOpen} inert={!isOpen}>
        <div className={styles.panel}>
          <ul className={styles.groups}>
            {entries.map((entry, index) => {
              const { key, children } = entry;
              const hasChildren = children.length > 0;
              const isGroupOpen = openGroup === key;
              const childPanelId = `${panelId}-${key}`;
              return (
                <li key={key} className={styles.group} style={{ '--index': index } as CSSProperties}>
                  <div className={styles.groupRow}>
                    <NavLink viewTransition className={styles.groupLink} to={localizePath(entry.path, locale)} onClick={handleNavigate}>
                      <span className={styles.index} aria-hidden="true">
                        {pad(index + 1)}
                      </span>
                      {t(entry.labelKey)}
                    </NavLink>
                    {hasChildren && (
                      <button
                        type="button"
                        className={styles.toggle}
                        aria-expanded={isGroupOpen}
                        aria-controls={childPanelId}
                        aria-label={t(entry.labelKey)}
                        onClick={() => setOpenGroup(isGroupOpen ? null : key)}
                      >
                        <ChevronIcon />
                      </button>
                    )}
                  </div>

                  {hasChildren && (
                    <div id={childPanelId} className={styles.collapse} data-open={isOpen && isGroupOpen} inert={!(isOpen && isGroupOpen)}>
                      <div className={styles.panel}>
                        <ul className={styles.children}>
                          {children.map((child) => (
                            <li key={child.key}>
                              <NavLink viewTransition className={styles.childLink} to={localizePath(child.path, locale)} onClick={handleNavigate}>
                                {t(child.labelKey)}
                              </NavLink>
                            </li>
                          ))}
                        </ul>
                      </div>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      </div>
    </li>
  );
}
