import { lazy, Suspense, useCallback, useEffect, useId, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { getPageIntroDelay } from '../../../animations/pageIntro';
import { FOOTER_PHOTO, heroPhotoSrc, heroPhotoSrcSet } from '../../../content/homeImages';
import { SITE_PRODUCT_ENTRIES, type SiteProduct } from '../../../content/siteProducts';
import { useIsMobile, useIsMobilePortrait, usePrefersReducedMotion } from '../../../hooks/useDevice';
import { setCursorInteractive, setCursorLabel } from '../../ui/CustomCursor/cursorEvents';
import { BrandMarquee } from '../BrandMarquee/BrandMarquee';
import type { FrameInset } from './site/SiteCanvas';
import type { SiteQuality } from './site/siteScene';
import { SiteBar } from './SiteBar/SiteBar';
import { SiteLabels } from './SiteLabels/SiteLabels';
import { SiteProductPanel } from './SiteProductPanel/SiteProductPanel';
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

/** Sahnenin açılış hareketi (kameranın yaklaşması), ms: telefondaki tur bundan sonra başlar. */
const INTRO_MS = 2600;
/**
 * Telefondaki tur (ms): ilk vurgudan önce bekleme, bir grubun yanık kalışı, iki vurgu arası boşluk, parmak
 * çekildikten sonra tura dönmeden önce bekleme, dönüşte ilk vurgudan önce bekleme (Ergü'deki değerler).
 */
const TOUR_START_MS = 2500;
const TOUR_ON_MS = 2200;
const TOUR_GAP_MS = 500;
const TOUR_IDLE_MS = 1500;
const TOUR_RESUME_MS = 500;
const NO_INSET: FrameInset = { right: 0, bottom: 0 };
const isSiteProduct = (key: SiteProduct | null) => key !== null && SITE_PRODUCT_ENTRIES.some((entry) => entry.key === key);

/**
 * Ana sayfanın açılışı: ekranı kaplayan, etkileşimli 3D gece şantiyesi (`site/`). Enerji iletim ve dağıtım tesisinin
 * yapım hâli; firmanın ana ürün gruplarının hepsi sahnede kendi bölgesinde durur (transformatörler, OG hücreleri,
 * köşkler, kablolar, kablo ekipmanları, panolar, OG ekipmanları, elektriksel güvenlik, akü ve redresör). Fareyle bir
 * grubun üstüne gelince adı imleçte yazar, grup aydınlanır; tıklayınca kamera gruba yaklaşır, gerisi kararır ve
 * sağdan (dik telefonda alttan) grubun penceresi açılır, oradan ürün sayfalarına gidilir. Gruplar alt kenardaki
 * butonlarla da seçilir (Ergü'deki lokasyon şeridi gibi); telefonda butonlar bant gibi akar, fare olmadığı için gruplar
 * sırayla kendiliğinden vurgulanır ve adları üstlerinde yazar (tur), parmak değince tur durur. Sahne sürüklenerek çevrilir, işler kendiliğinden olur; tekerlek sahneye yakınlaştırmaz.
 * Firma adı ve sloganı ekranda görünmez, ekran okuyucu ve arama motoru için `h1`'de durur.
 * WebGL yoksa gece trafo merkezi fotoğrafı gösterilir. Alt kenarda marka bandı durur.
 */
export function HomeHero() {
  const { t } = useTranslation('home');
  const { t: tCommon, i18n } = useTranslation();
  const titleId = useId();
  const panelId = useId();
  const stageRef = useRef<HTMLDivElement>(null);
  const isMobile = useIsMobile();
  const reducedMotion = usePrefersReducedMotion();
  const [quality] = useState(getQuality);
  const [introDelay] = useState(getPageIntroDelay);
  const [isReady, setIsReady] = useState(false);
  const [hasFailed, setHasFailed] = useState(false);
  const [isOnScreen, setIsOnScreen] = useState(true);
  const isSheet = useIsMobilePortrait();

  // Ürün grupları: seçili olan (pencere açık), tuvalde fareyle üstünde durulan, butonda fareyle ya da klavyeyle
  // önizlenen ve telefondaki turun vurguladığı. Buton önizlemesi önceliklidir.
  const [selected, setSelected] = useState<SiteProduct | null>(null);
  const [canvasHover, setCanvasHover] = useState<SiteProduct | null>(null);
  const [barPreview, setBarPreview] = useState<SiteProduct | null>(null);
  const [tourPreview, setTourPreview] = useState<SiteProduct | null>(null);
  const highlighted = barPreview ?? canvasHover ?? tourPreview;
  const [inset, setInset] = useState<FrameInset>(NO_INSET);
  const [isIntroDone, setIsIntroDone] = useState(false);
  const labelsRef = useRef(new Map<SiteProduct, HTMLElement>());
  const buttonsRef = useRef(new Map<SiteProduct, HTMLButtonElement>());
  const rankRef = useRef<(() => SiteProduct[]) | null>(null);
  const updateInset = useCallback(
    (next: FrameInset) =>
      setInset((current) => (Math.abs(current.right - next.right) < 1 && Math.abs(current.bottom - next.bottom) < 1 ? current : next)),
    [],
  );

  // Sahne hazır olunca açılış hareketinin bitişi.
  useEffect(() => {
    if (!isReady) return;
    const timer = window.setTimeout(() => setIsIntroDone(true), reducedMotion ? 0 : introDelay * 1000 + INTRO_MS);
    return () => window.clearTimeout(timer);
  }, [isReady, reducedMotion, introDelay]);

  // Tur: telefonda, seçili grup yokken, sahne ekrandayken ve parmak değmiyorken her grup sırayla bir süre yanar,
  // kısa bir aradan sonra sıradaki yanar. Parmak basılıyken (sürükleme dahil) durur; bırakınca kısa süre sonra sürer.
  const [isTouching, setIsTouching] = useState(false);
  const touchTimer = useRef(0);
  const pauseTour = useCallback(() => {
    window.clearTimeout(touchTimer.current);
    setIsTouching(true);
  }, []);
  useEffect(() => {
    const release = () => {
      window.clearTimeout(touchTimer.current);
      touchTimer.current = window.setTimeout(() => setIsTouching(false), TOUR_IDLE_MS);
    };
    window.addEventListener('pointerup', release);
    window.addEventListener('pointercancel', release);
    return () => {
      window.removeEventListener('pointerup', release);
      window.removeEventListener('pointercancel', release);
      window.clearTimeout(touchTimer.current);
    };
  }, []);
  const hasToured = useRef(false);
  const isTourActive = isMobile && !reducedMotion && !hasFailed && isIntroDone && isOnScreen && !selected && !isTouching;
  useEffect(() => {
    if (!isTourActive) return;
    let last: SiteProduct | null = null;
    let timer = 0;
    const show = () => {
      // Sıra bandın akışından gelir: bantta görünür ve sağdan girmekte olan grup yanar, art arda aynısı olmaz.
      const ranked = rankRef.current?.() ?? SITE_PRODUCT_ENTRIES.map(({ key }) => key);
      const key = ranked.find((candidate) => candidate !== last) ?? SITE_PRODUCT_ENTRIES[0].key;
      last = key;
      setTourPreview(key);
      timer = window.setTimeout(hide, TOUR_ON_MS);
    };
    const hide = () => {
      setTourPreview(null);
      timer = window.setTimeout(show, TOUR_GAP_MS);
    };
    timer = window.setTimeout(show, hasToured.current ? TOUR_RESUME_MS : TOUR_START_MS);
    hasToured.current = true;
    return () => {
      window.clearTimeout(timer);
      setTourPreview(null);
    };
  }, [isTourActive]);

  // Fareyle üstünde durulan grubun adı imlecin yanında yazar, imleç tıklanabilir hâle geçer.
  useEffect(() => {
    const group = SITE_PRODUCT_ENTRIES.find(({ key }) => key === canvasHover)?.group;
    setCursorInteractive(group !== undefined);
    setCursorLabel(group ? tCommon(group.labelKey).toLocaleUpperCase(i18n.language) : null);
  }, [canvasHover, tCommon, i18n.language]);
  useEffect(
    () => () => {
      setCursorInteractive(false);
      setCursorLabel(null);
    },
    [],
  );

  const handleHover = useCallback((key: SiteProduct | null) => setCanvasHover(isSiteProduct(key) ? key : null), []);
  // Tuvalde boşluğa tıklamak pencereyi kapatır; gruba tıklamak onu seçer.
  const handlePick = useCallback((key: SiteProduct | null) => setSelected(isSiteProduct(key) ? key : null), []);

  /** Pencereyi kapatır; odak penceredeyse grubun butonuna döner (klavyeyle kalınan yerden sürülür). */
  const closePanel = useCallback(() => {
    const active = document.activeElement;
    const panel = document.getElementById(panelId);
    if (selected && panel && active && panel.contains(active)) buttonsRef.current.get(selected)?.focus({ preventScroll: true });
    setSelected(null);
  }, [panelId, selected]);

  // Esc, odak sayfanın gövdesindeyken de (tuvale tıklanmışken) pencereyi kapatır.
  useEffect(() => {
    if (!selected) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || event.defaultPrevented) return;
      const active = document.activeElement;
      if (active && active !== document.body && !stageRef.current?.contains(active)) return;
      closePanel();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [selected, closePanel]);

  // Dik telefonda alttan açılan pencerenin üstüne sol alttaki hızlı iletişim düğmeleri binmesin (QuickActions).
  useEffect(() => {
    if (!selected || !isSheet) return;
    const root = document.documentElement;
    root.dataset.sitePanel = 'sheet';
    return () => {
      delete root.dataset.sitePanel;
    };
  }, [selected, isSheet]);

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
      <div ref={stageRef} className={styles.stage} data-surface="dark" data-cursor-blend="off" onPointerDown={pauseTour}>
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
                selected={selected}
                highlighted={highlighted}
                inset={inset}
                onHover={handleHover}
                onPick={handlePick}
                labelsRef={labelsRef}
              />
            </Suspense>
          </div>
        )}
        <div className={styles.shade} aria-hidden="true" />

        {!hasFailed && (
          <>
            <SiteLabels entries={SITE_PRODUCT_ENTRIES} active={tourPreview} labelsRef={labelsRef} />
            <SiteBar
              entries={SITE_PRODUCT_ENTRIES}
              selected={selected}
              panelId={panelId}
              onSelect={setSelected}
              onPreview={setBarPreview}
              tourKey={tourPreview}
              rankRef={rankRef}
              buttonsRef={buttonsRef}
            />
            <SiteProductPanel
              id={panelId}
              entries={SITE_PRODUCT_ENTRIES}
              selected={selected}
              onClose={closePanel}
              onNavigate={setSelected}
              onInsetChange={updateInset}
            />
          </>
        )}

        {/* Firma adı ve sloganı ekranda görünmez (kullanıcı isteği), sayfa başlığı olarak ekran okuyucu ve arama motoru için durur. */}
        <h1 id={titleId} className={styles.srOnly}>
          <span>{t('hero.company')}</span> <span>{t('hero.tagline')}</span>
        </h1>

      </div>

      <BrandMarquee className={styles.marquee} data-surface="light" />
    </section>
  );
}
