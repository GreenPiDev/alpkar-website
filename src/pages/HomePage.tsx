import { useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { HomeAbout } from '../components/home/HomeAbout/HomeAbout';
import { HomeHero } from '../components/home/HomeHero/HomeHero';
import { HomeProducts } from '../components/home/HomeProducts/HomeProducts';
import { HomeServices } from '../components/home/HomeServices/HomeServices';
import { HomeWhy } from '../components/home/HomeWhy/HomeWhy';
import { SectionRail } from '../components/ui/SectionRail/SectionRail';
import { useIsSingleScreen, usePrefersReducedMotion } from '../hooks/useDevice';
import { useHorizontalScroll } from '../hooks/useHorizontalScroll';
import styles from './HomePage.module.css';

function HomeView() {
  const { t } = useTranslation('home');
  const sequenceRef = useRef<HTMLDivElement>(null);
  const pairRef = useRef<HTMLDivElement>(null);
  const pairTrackRef = useRef<HTMLDivElement>(null);

  // Tanıtım ve hizmetler tek ekran kipinde yatay dizidir: dikey scroll bölümleri sola kaydırır, ardından sayfa
  // dikey sürer. Telefonda, dikey tablette ve hareket azaltma tercihinde iki bölüm dikey akar.
  const isSingleScreen = useIsSingleScreen();
  const prefersReducedMotion = usePrefersReducedMotion();
  const isPairHorizontal = isSingleScreen && !prefersReducedMotion;
  const pairAnimation = useHorizontalScroll(pairRef, pairTrackRef, isPairHorizontal);

  // Rayın satırları bölümlerle aynı sıradadır. Anahtarlar bölümlerin id'sidir: hero'daki her slogan sıradaki bölüme iner.
  const railItems = [
    { key: 'about', label: t('about.label') },
    { key: 'services', label: t('services.label') },
    { key: 'why', label: t('why.label') },
    { key: 'products', label: t('products.label') },
  ];

  return (
    <>
      <HomeHero targets={railItems} />

      <div ref={sequenceRef} className={styles.sections}>
        <div ref={pairRef} className={styles.pair} data-horizontal={isPairHorizontal || undefined}>
          <div ref={pairTrackRef} className={styles.pairTrack} data-rail-group>
            <HomeAbout id="about" withRail />
            <HomeServices id="services" withRail containerAnimation={pairAnimation} />
          </div>
        </div>
        <HomeWhy id="why" withRail />
        <HomeProducts id="products" withRail />
      </div>

      {/* Yatay dizi kurulunca ya da kalkınca ray bölüm konumlarını baştan ölçer. */}
      <SectionRail
        key={pairAnimation ? 'horizontal' : 'vertical'}
        sequenceRef={sequenceRef}
        items={railItems}
        className={styles.rail}
      />
    </>
  );
}

/**
 * Ana sayfa (kendi hero'suyla başlar, PageHero kullanmaz). Bölüm sırası ve zeminleri:
 * koyu fotoğraflı slogan hero'su, açık zeminde marka bandı ve firma tanıtımı, açık zeminde hizmetler (tek hat şeması;
 * tanıtımla birlikte geniş ekranda dikey scroll'a bağlı yatay dizi),
 * vurgu renginde "Neden Biz?", koyu zeminde ürün dizini; ardından footer (kapanış bölümü kullanıcı kararıyla kaldırıldı).
 * İçerik kaynağı: https://alpkarenerji.com.tr/ ana sayfası, metinler `home` çevirisinde.
 */
export function HomePage() {
  const { i18n } = useTranslation();

  // Dil değişiminde sayfa baştan kurulur: SplitText ve ScrollTrigger'lar yeni metinle yenilenir.
  return <HomeView key={i18n.language} />;
}
