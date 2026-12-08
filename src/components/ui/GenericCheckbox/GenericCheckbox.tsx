import type { ComponentPropsWithRef, ReactNode } from 'react';
import styles from './GenericCheckbox.module.css';

type GenericCheckboxProps = Omit<ComponentPropsWithRef<'input'>, 'type' | 'className' | 'size'> & {
  /** Çevrilmiş etiket. Kutunun yanında büyük yazıyla durur. */
  label: ReactNode;
  /** Etiketin altındaki açıklama, isteğe bağlıdır. */
  description?: ReactNode;
  /** Etiketten önce gösterilen kısa işaret, ör. "01". Ekran okuyucuya okunmaz. */
  marker?: ReactNode;
  /** `compact`: onay metinleri gibi uzun etiketler için küçük kutu ve gövde boyunda yazı. */
  size?: 'default' | 'compact';
  className?: string;
};

/**
 * Kare çerçeveli onay kutusu. İşaretlenince içini kutu rengiyle dolu bir kare kaplar, metin geri çekilir.
 * Renk `currentColor`'dan gelir, her zeminde çalışır. Gerçek `input` görünmez ama dokunma alanını kaplar,
 * klavye, form ve ekran okuyucu davranışı yereldir. Kontrollü (`checked` + `onChange`) veya kontrolsüz kullanılabilir,
 * `ref` input'a gider (react-hook-form'un `register` çıktısı doğrudan verilebilir).
 */
export function GenericCheckbox({
  label,
  description,
  marker,
  size = 'default',
  className = '',
  ...inputProps
}: GenericCheckboxProps) {
  const sizeClass = size === 'compact' ? styles.compact : '';

  return (
    <label className={`${styles.row} ${marker === undefined ? '' : styles.withMarker} ${sizeClass} ${className}`}>
      <input className={styles.input} type="checkbox" {...inputProps} />
      <span className={styles.box} aria-hidden="true" />
      {marker !== undefined && (
        <span className={styles.marker} aria-hidden="true">
          {marker}
        </span>
      )}
      <span className={styles.copy}>
        <span className={styles.label}>{label}</span>
        {description && <span className={styles.description}>{description}</span>}
      </span>
    </label>
  );
}
