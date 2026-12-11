import { lazy, Suspense, useEffect, useId, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { getPageIntroDelay } from '../../../animations/pageIntro';
import { FOOTER_PHOTO, heroPhotoSrc, heroPhotoSrcSet } from '../../../content/homeImages';
import { useHasFinePointer, useIsMobile, usePrefersReducedMotion } from '../../../hooks/useDevice';
import { BrandMarquee } from '../BrandMarquee/BrandMarquee';
import type { HotspotId } from './site/siteConfig';
import type { SiteQuality } from './site/siteScene';
import styles from './HomeHero.module.css';

// three.js ve sahne ana pakete girmez, ayrı parça olarak iner.
const SiteCanvas = lazy(() => import('./site/SiteCanvas'));

interface NavigatorWithMemory extends Navigator {
  deviceMemory?: number;
}

/** Zayıf cihazda (az bellek veya az çekirdek) zemin dokuları ve çözünürlük küçülür. */
function getQuality(): SiteQuality {
  const memory = (navigator as NavigatorWithMemory).deviceMemory ?? 8;
  const cores = navigator.hardwareConcurrency || 8;
  return memory <= 4 || cores <= 4 ? 'low' : 'high';
}

/**
 * Çözünürlük üst sınırı. Sahnenin malzemeleri ışıksız ve ucuz olduğu için masaüstünde 1.5'e kadar net çizilir;
 * telefonun piksel oranı 3 olduğundan 1.75'te durulur, zayıf cihazda 1.25. Kareler yetişmezse SiteCanvas düşürür.
 */
function getMaxDpr(isMobile: boolean, quality: SiteQuality) {
  if (quality === 'low') return 1.25;
  return isMobile ? 1.75 : 1.5;
}

/**
 * Ana sayfanın açılışı: ekranı kaplayan, etkileşimli 3D gece şantiyesi (`site/`). Enerji üretim ve iletim tesisinin
 * yapım hâli: güneş tarlası, rüzgâr türbini, kablo kanalı, şalt binası, trafo, şalt sahası ve enerji nakil hattı;
 * hatlarda vurgu renginde akım akar. Sahne sürüklenerek çevrilir, öğeler tıklanınca canlanır (vinç yük taşır,
 * trafo enerjilenir…), üstüne gelince adı ve eylemi yazan etiket çıkar. Tekerlek sahneye yakınlaştırmaz, sayfa kayar.
 * Firma adı ve sloganı ekranda görünmez, ekran okuyucu ve arama motoru için `h1`'de durur.
 * WebGL yoksa gece trafo merkezi fotoğrafı gösterilir. Alt kenarda marka bandı durur.
 */
export function HomeHero() {
  const { t } = useTranslation('home');
  const titleId = useId();
  const stageRef = useRef<HTMLDivElement>(null);
  const labelRef = useRef<HTMLParagraphElement>(null);
  const isMobile = useIsMobile();
  const hasFinePointer = useHasFinePointer();
  const reducedMotion = usePrefersReducedMotion();
  const [quality] = useState(getQuality);
  const [introDelay] = useState(getPageIntroDelay);
  const [isReady, setIsReady] = useState(false);
  const [hasFailed, setHasFailed] = useState(false);
  const [isOnScreen, setIsOnScreen] = useState(true);
  const [hasInteracted, setHasInteracted] = useState(false);
  // Etiket söndükten sonra da son öğenin adı kalır, solarken metin boşalmaz.
  const [labelId, setLabelId] = useState<HotspotId | null>(null);
  const [isLabelVisible, setIsLabelVisible] = useState(false);

  // Hero ekrandan çıkınca sahne hiç çizilmez (sekme arka plandayken tarayıcı zaten durdurur).
  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;
    const observer = new IntersectionObserver(([entry]) => setIsOnScreen(entry.isIntersecting), { threshold: 0 });
    observer.observe(stage);
    return () => observer.disconnect();
  }, []);

  const showLabel = (id: HotspotId | null) => {
    if (id) setLabelId(id);
    setIsLabelVisible(id !== null);
  };

  return (
    <section className={styles.hero} aria-labelledby={titleId}>
      <div ref={stageRef} className={styles.stage} data-surface="dark">
        {hasFailed ? (
          <img
            className={styles.fallback}
            src={heroPhotoSrc(FOOTER_PHOTO)}
            srcSet={heroPhotoSrcSet(FOOTER_PHOTO)}
            sizes="100vw"
            alt=""
            style={{ objectPosition: FOOTER_PHOTO.position }}
            decoding="async"
          />
        ) : (
          <div className={styles.canvas} data-ready={isReady}>
            <Suspense fallback={null}>
              <SiteCanvas
                active={isOnScreen}
                quality={quality}
                maxDpr={getMaxDpr(isMobile, quality)}
                reducedMotion={reducedMotion}
                introDelay={introDelay}
                onReady={() => setIsReady(true)}
                onError={() => setHasFailed(true)}
                onLabel={showLabel}
                onInteract={() => setHasInteracted(true)}
                labelRef={labelRef}
              />
            </Suspense>
          </div>
        )}
        <div className={styles.shade} aria-hidden="true" />

        {/* Firma adı ve sloganı ekranda görünmez (kullanıcı isteği), sayfa başlığı olarak ekran okuyucu ve arama motoru için durur. */}
        <h1 id={titleId} className={styles.srOnly}>
          <span>{t('hero.company')}</span> <span>{t('hero.tagline')}</span>
        </h1>

        {/* Sahnedeki öğenin adı ve eylemi; konumu her karede öğenin ekrandaki yerinden verilir. Süs: sahne aria-hidden. */}
        <p ref={labelRef} className={styles.label} data-visible={isLabelVisible} aria-hidden="true">
          {labelId && (
            <>
              <span className={styles.labelName}>{t(`hero.site.items.${labelId}.name`)}</span>
              <span className={styles.labelAction}>{t(`hero.site.items.${labelId}.action`)}</span>
            </>
          )}
        </p>

        {!hasFailed && (
          <p className={styles.hint} data-visible={isReady && !hasInteracted} aria-hidden="true">
            <svg className={styles.hintIcon} viewBox="0 0 24 24" fill="none">
              <path d="M8 12H3m0 0 3-3m-3 3 3 3m10-3h5m0 0-3-3m3 3-3 3" stroke="currentColor" strokeWidth="1.5" />
            </svg>
            {hasFinePointer ? t('hero.site.hintPointer') : t('hero.site.hintTouch')}
          </p>
        )}
      </div>

      <BrandMarquee className={styles.marquee} data-surface="light" />
    </section>
  );
}
