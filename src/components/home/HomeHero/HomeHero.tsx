import { lazy, Suspense, useEffect, useId, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { getPageIntroDelay } from '../../../animations/pageIntro';
import { FOOTER_PHOTO, heroPhotoSrc, heroPhotoSrcSet } from '../../../content/homeImages';
import { useIsMobile, usePrefersReducedMotion } from '../../../hooks/useDevice';
import { BrandMarquee } from '../BrandMarquee/BrandMarquee';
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
 * Çözünürlük üst sınırı. Masaüstünde 1: 1.5'te geniş ekranda piksel sayısı 2.25 katına çıkıyor, hero'dan aşağı
 * kaydırırken ekran kartı sayfanın birleştirmesine yetişemiyordu (Ergü'deki çözümle aynı). Kenarları MSAA düzeltir.
 * Telefonun piksel oranı 3 olduğundan 1'de bulanık kalır, 1.75'te durulur; zayıf cihazda 1.25. Kareler yetişmezse
 * SiteCanvas düşürür.
 */
function getMaxDpr(isMobile: boolean, quality: SiteQuality) {
  if (!isMobile) return 1;
  return quality === 'low' ? 1.25 : 1.75;
}

/**
 * Ana sayfanın açılışı: ekranı kaplayan, etkileşimli 3D gece şantiyesi (`site/`). Enerji üretim ve iletim tesisinin
 * yapım hâli: güneş tarlası, rüzgâr türbini, kablo kanalı, şalt binası, trafo, şalt sahası ve enerji nakil hattı;
 * hatlarda vurgu renginde akım akar. Sahne sürüklenerek çevrilir; öğeler tıklanmaz, üzerlerine gelince bir şey çıkmaz,
 * işler (vinç yük taşır, trafo devreye girer…) kendiliğinden ve aralıklarla olur. Tekerlek sahneye yakınlaştırmaz.
 * Firma adı ve sloganı ekranda görünmez, ekran okuyucu ve arama motoru için `h1`'de durur.
 * WebGL yoksa gece trafo merkezi fotoğrafı gösterilir. Alt kenarda marka bandı durur.
 */
export function HomeHero() {
  const { t } = useTranslation('home');
  const titleId = useId();
  const stageRef = useRef<HTMLDivElement>(null);
  const isMobile = useIsMobile();
  const reducedMotion = usePrefersReducedMotion();
  const [quality] = useState(getQuality);
  const [introDelay] = useState(getPageIntroDelay);
  const [isReady, setIsReady] = useState(false);
  const [hasFailed, setHasFailed] = useState(false);
  const [isOnScreen, setIsOnScreen] = useState(true);

  // Hero ekrandan çıkınca sahne hiç çizilmez (sekme arka plandayken tarayıcı zaten durdurur).
  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;
    const observer = new IntersectionObserver(([entry]) => setIsOnScreen(entry.isIntersecting), { threshold: 0 });
    observer.observe(stage);
    return () => observer.disconnect();
  }, []);

  return (
    <section className={styles.hero} aria-labelledby={titleId}>
      {/* İmleç burada karışımsız çizilir: tuvalin üstündeki karışım kaydırmayı takıltıyordu (CustomCursor). */}
      <div ref={stageRef} className={styles.stage} data-surface="dark" data-cursor-blend="off">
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
              />
            </Suspense>
          </div>
        )}
        <div className={styles.shade} aria-hidden="true" />

        {/* Firma adı ve sloganı ekranda görünmez (kullanıcı isteği), sayfa başlığı olarak ekran okuyucu ve arama motoru için durur. */}
        <h1 id={titleId} className={styles.srOnly}>
          <span>{t('hero.company')}</span> <span>{t('hero.tagline')}</span>
        </h1>

      </div>

      <BrandMarquee className={styles.marquee} data-surface="light" />
    </section>
  );
}
