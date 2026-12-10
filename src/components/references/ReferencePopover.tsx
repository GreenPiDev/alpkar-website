import type { Ref } from 'react';
import { useTranslation } from 'react-i18next';
import { REFERENCES_BY_REGION, type RegionKey } from '../../content/references';
import styles from './ReferencePopover.module.css';
import { useRegionText } from './useRegionText';

const pad = (value: number) => String(value).padStart(2, '0');

type ReferencePopoverProps = {
  ref?: Ref<HTMLDivElement>;
  id: string;
  region: RegionKey;
  /** `floating`: noktanın yanında açılan pencere (geniş ekran). `panel`: haritanın altında akan panel (telefon). */
  variant: 'floating' | 'panel';
  onClose: () => void;
  onPointerEnter?: () => void;
  onPointerLeave?: () => void;
};

/**
 * Bölgenin penceresi: hero başlığıyla aynı fontta bölge adı ve yanında proje sayısı, gerekiyorsa altında kısa bir not
 * (merkez ofis, yurt dışı), en altta bölgedeki projeler numaralı liste olarak. Uzun listeler pencerenin içinde kayar.
 */
export function ReferencePopover({
  ref,
  id,
  region,
  variant,
  onClose,
  onPointerEnter,
  onPointerLeave,
}: ReferencePopoverProps) {
  const { t, i18n } = useTranslation('references');
  const { name, meta } = useRegionText();
  const references = REFERENCES_BY_REGION.get(region) ?? [];
  const titleId = `${id}-title`;
  const regionMeta = meta(region);

  return (
    <div
      ref={ref}
      id={id}
      className={styles.popover}
      role="region"
      aria-labelledby={titleId}
      data-variant={variant}
      onPointerEnter={(event) => {
        if (event.pointerType === 'mouse') onPointerEnter?.();
      }}
      onPointerLeave={(event) => {
        if (event.pointerType === 'mouse') onPointerLeave?.();
      }}
    >
      <div className={styles.head}>
        <div className={styles.titleRow}>
          <h2 id={titleId} className={styles.title} tabIndex={-1} data-popover-title>
            {name(region).toLocaleUpperCase(i18n.language)}
          </h2>
          <p className={styles.count}>{t('map.projects', { count: references.length })}</p>
        </div>
        {regionMeta && <p className={styles.meta}>{regionMeta}</p>}
        <button type="button" className={styles.close} aria-label={t('map.close')} onClick={onClose}>
          <span className={styles.closeIcon} aria-hidden="true" />
        </button>
      </div>

      <ol className={styles.list} data-lenis-prevent>
        {references.map((reference, index) => (
          <li key={reference.key} className={styles.row}>
            <span className={styles.number} aria-hidden="true">
              {pad(index + 1)}
            </span>
            <span className={styles.name}>{t(`items.${reference.key}`)}</span>
          </li>
        ))}
      </ol>
    </div>
  );
}
