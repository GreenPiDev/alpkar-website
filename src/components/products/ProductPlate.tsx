import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { PRODUCT_IMAGES } from '../../content/productImages';
import { Lightbox } from '../ui/Lightbox/Lightbox';
import styles from './ProductPlate.module.css';

type ProductPlateProps = {
  src: string;
  /** Sayfadaki görsel sırası: ekran okuyucu metninde kullanılır. */
  number: number;
  /** Ürün adı: `alt` metninde kullanılır. */
  product: string;
  /** `hero`: girişte bloğun yüksekliğini kaplar, `inline`: içerik genişliğinde, `compact`: metnin yanında küçük. */
  variant: 'hero' | 'inline' | 'compact';
  className?: string;
};

function formatNumber(number: number) {
  return String(number).padStart(2, '0');
}

/**
 * Ürün görseli: her yerde bulunduğu bloğu kırpılarak kaplar ve tıklanınca tam ekran açılır.
 * Ürün görselleri ayrıca standartlaştırılacak (ölçek ve oran), kaplama düzeni buna göre kuruldu.
 */
export function ProductPlate({ src, number, product, variant, className = '' }: ProductPlateProps) {
  const { t } = useTranslation('productPage');
  const [isLightboxOpen, setIsLightboxOpen] = useState(false);
  const meta = PRODUCT_IMAGES[src];
  const alt = t('figure.alt', { product, number: formatNumber(number) });
  const sceneClass = meta?.kind === 'scene' ? styles.scene : '';

  return (
    <figure className={`${styles.plate} ${styles[variant]} ${sceneClass} ${className}`} data-plate>
      <div className={styles.stage}>
        {/* Erişilebilir ad düğmede, görselin kendi `alt`ı boştur. */}
        <button
          className={styles.zoom}
          type="button"
          aria-label={t('figure.open', { title: alt })}
          onClick={() => setIsLightboxOpen(true)}
        >
          <img
            className={styles.image}
            src={src}
            width={meta?.width}
            height={meta?.height}
            alt=""
            loading={variant === 'hero' ? 'eager' : 'lazy'}
            decoding="async"
            fetchPriority={variant === 'hero' ? 'high' : undefined}
            data-plate-image
          />
          <span className={styles.zoomHint} aria-hidden="true">
            <span className={styles.zoomPlus} />
            {t('figure.zoom')}
          </span>
        </button>
        {/* Giriş hareketinde görselin üstünden çekilen örtü. */}
        <span className={styles.curtain} aria-hidden="true" data-plate-curtain />
      </div>

      {isLightboxOpen && (
        <Lightbox
          src={src}
          alt={alt}
          width={meta?.width}
          height={meta?.height}
          credit={meta?.credit}
          onClose={() => setIsLightboxOpen(false)}
        />
      )}
    </figure>
  );
}
