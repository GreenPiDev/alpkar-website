import { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { NavLink, useLocation } from 'react-router';
import { getProductPath, PRODUCT_GROUPS } from '../../../content/products';
import { getLocaleFromPathname, localizePath } from '../../../i18n/locale';
import menuStyles from './MobileMenu.module.css';
import styles from './MobileProducts.module.css';

type MobileProductsProps = {
  labelKey: 'nav.items.products';
  onNavigate: () => void;
};

function ChevronIcon() {
  return (
    <svg className={styles.chevron} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="m6 9 6 6 6-6" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/** Mobil menüde "Ürünlerimiz": ürün gruplarını açan akordeon, alt grubu olanlar ikinci seviyede açılır. */
export function MobileProducts({ labelKey, onNavigate }: MobileProductsProps) {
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
        <ul className={styles.groups}>
          {PRODUCT_GROUPS.map((group, index) => {
            const { key, labelKey: groupLabelKey, children } = group;
            const hasChildren = children.length > 0;
            const isGroupOpen = openGroup === key;
            const childPanelId = `${panelId}-${key}`;
            return (
              <li key={key} className={styles.group} style={{ '--index': index } as React.CSSProperties}>
                <div className={styles.groupRow}>
                  <NavLink className={styles.groupLink} to={localizePath(getProductPath(group), locale)} onClick={handleNavigate}>
                    {t(groupLabelKey)}
                  </NavLink>
                  {hasChildren && (
                    <button
                      type="button"
                      className={styles.toggle}
                      aria-expanded={isGroupOpen}
                      aria-controls={childPanelId}
                      aria-label={t(groupLabelKey)}
                      onClick={() => setOpenGroup(isGroupOpen ? null : key)}
                    >
                      <ChevronIcon />
                    </button>
                  )}
                </div>

                {hasChildren && (
                  <div id={childPanelId} className={styles.collapse} data-open={isOpen && isGroupOpen} inert={!(isOpen && isGroupOpen)}>
                    <ul className={styles.children}>
                      {children.map((child) => (
                        <li key={child.key}>
                          <NavLink className={styles.childLink} to={localizePath(getProductPath(group, child), locale)} onClick={handleNavigate}>
                            {t(child.labelKey)}
                          </NavLink>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      </div>
    </li>
  );
}
