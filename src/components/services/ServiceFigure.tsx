import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { ServiceImage } from '../../content/serviceImages';
import { Lightbox } from '../ui/Lightbox/Lightbox';
import styles from './ServiceFigure.module.css';

type ServiceFigureProps = {
  image: ServiceImage;
  /** Görselin anlatımı: tam ekran düğmesinin erişilebilir adında ve tam ekran görünümde kullanılır. */
  alt: string;
  /** `cover`: hizmetin açılışındaki geniş görsel, `scope`: iş kolunun görseli. */
  variant: 'cover' | 'scope';
  className?: string;
};

/**
 * Hizmet sayfası görseli: bulunduğu bloğu kırpılarak kaplar, girişte üstünden vurgu renkli örtü çekilir
 * (`revealPlate`, ürün görselleriyle aynı hareket) ve tıklanınca tam ekran açılır. Atıf gereken görsellerde
 * yazar, lisans ve kaynak tam ekran görünümün altında gösterilir.
 */
export function ServiceFigure({ image, alt, variant, className = '' }: ServiceFigureProps) {
  const { t } = useTranslation('servicePage');
  const [isLightboxOpen, setIsLightboxOpen] = useState(false);

  return (
    <figure className={`${styles.figure} ${styles[variant]} ${className}`} data-plate>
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
            style={image.position ? { objectPosition: image.position } : undefined}
            src={image.src}
            width={image.width}
            height={image.height}
            alt=""
            loading="lazy"
            decoding="async"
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
          src={image.src}
          alt={alt}
          width={image.width}
          height={image.height}
          credit={image.credit}
          onClose={() => setIsLightboxOpen(false)}
        />
      )}
    </figure>
  );
}
