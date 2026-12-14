import type { RefObject } from 'react';
import { useTranslation } from 'react-i18next';
import type { SiteProduct, SiteProductEntry } from '../../../../content/siteProducts';
import styles from './SiteLabels.module.css';

type SiteLabelsProps = {
  entries: readonly SiteProductEntry[];
  /** Adı görünen grup (telefondaki tur); null: hiçbiri. */
  active: SiteProduct | null;
  /** Tuval her karede etiketi grubun ad noktasına taşır (`SiteCanvas`). */
  labelsRef: RefObject<Map<SiteProduct, HTMLElement>>;
};

/**
 * Sahnede grubun üstünde duran adlar: telefonda fare olmadığı için gruplar sırayla kendiliğinden vurgulanır, o an
 * vurgulanan grubun adı üstünde yazar (Ergü'deki turun karşılığı). Süs: adlar butonlarda zaten yazıyor. Fareli
 * cihazda gösterilmez, ad imlecin yanında yazar.
 */
export function SiteLabels({ entries, active, labelsRef }: SiteLabelsProps) {
  const { i18n } = useTranslation();
  const { t: tCommon } = useTranslation();

  const register = (key: SiteProduct) => (element: HTMLSpanElement | null) => {
    if (element) labelsRef.current.set(key, element);
    else labelsRef.current.delete(key);
  };

  return (
    <div className={styles.labels} aria-hidden="true">
      {entries.map(({ key, group }) => (
        <span key={key} ref={register(key)} className={styles.anchor} data-offscreen data-active={active === key}>
          <span className={styles.label}>{tCommon(group.labelKey).toLocaleUpperCase(i18n.language)}</span>
        </span>
      ))}
    </div>
  );
}
