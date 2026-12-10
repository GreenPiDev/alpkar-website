import { useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { parallaxImage } from '../../animations/corporate';
import { useGSAP } from '../../animations/gsap';
import { revealPlate } from '../../animations/product';
import type { CorporateImage } from '../../content/corporateImages';
import { useIsMobile, useIsTabletPortrait, usePrefersReducedMotion } from '../../hooks/useDevice';
import styles from './CorporateFigure.module.css';

type CorporateFigureProps = {
  image: CorporateImage;
  /**
   * `cover`: bölümün zemini, bölümü kaplar ve üzerindeki metin okunsun diye koyulaştırılır (`CorporateSection` `backdrop`).
   * `wide`: içerik genişliğinde geniş oran, `frame`: sütun içinde 4:3.
   */
  variant: 'cover' | 'wide' | 'frame';
  className?: string;
};

/**
 * Kurumsal sayfalardaki fotoğraf: bulunduğu çerçeveyi kırpılarak kaplar. Ekrana girince vurgu renkli örtü,
 * sayfa geçişindeki "Akım" hattı gibi sağa doğru çekilir; geniş ekranda fotoğraf çerçevesinin içinde hafifçe kayar.
 * CC BY-SA fotoğraflarda lisansın istediği atıf altta küçük bir satırdadır.
 */
export function CorporateFigure({ image, variant, className = '' }: CorporateFigureProps) {
  const { t } = useTranslation('corporatePage');
  const prefersReducedMotion = usePrefersReducedMotion();
  const isMobile = useIsMobile();
  const isTabletPortrait = useIsTabletPortrait();
  const hasParallax = !isMobile && !isTabletPortrait;
  const rootRef = useRef<HTMLElement>(null);

  useGSAP(
    () => {
      const root = rootRef.current;
      if (prefersReducedMotion || !root) return;

      const frame = root.querySelector('[data-plate]');
      if (!frame) return;
      revealPlate(frame);

      const parallaxTarget = root.querySelector('[data-parallax]');
      if (hasParallax && parallaxTarget) parallaxImage(frame, parallaxTarget);
    },
    { scope: rootRef, dependencies: [prefersReducedMotion, hasParallax], revertOnUpdate: true },
  );

  return (
    <figure ref={rootRef} className={`${styles.figure} ${styles[variant]} ${className}`}>
      <div className={styles.frame} data-plate>
        {/* Parallax ve örtü hareketi ayrı öğelerde çalışır: biri kaydırmaya bağlı, diğeri bir kez oynar. */}
        <div className={styles.parallax} data-parallax>
          <img
            className={styles.image}
            src={image.src}
            width={image.width}
            height={image.height}
            alt={t(image.altKey)}
            loading="lazy"
            decoding="async"
            data-plate-image
          />
        </div>
        <span className={styles.curtain} aria-hidden="true" data-plate-curtain />
      </div>

      {image.credit && (
        <figcaption className={styles.credit}>
          <a className={styles.creditLink} href={image.credit.source} target="_blank" rel="noopener noreferrer">
            {t('figure.credit', { author: image.credit.author, license: image.credit.license })}
          </a>
        </figcaption>
      )}
    </figure>
  );
}
