import { useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { HomeAbout } from '../components/home/HomeAbout/HomeAbout';
import { HomeHero } from '../components/home/HomeHero/HomeHero';
import { HomeOutro } from '../components/home/HomeOutro/HomeOutro';
import { HomeProducts } from '../components/home/HomeProducts/HomeProducts';
import { HomeServices } from '../components/home/HomeServices/HomeServices';
import { HomeWhy } from '../components/home/HomeWhy/HomeWhy';
import { SectionRail } from '../components/ui/SectionRail/SectionRail';
import styles from './HomePage.module.css';

function HomeView() {
  const { t } = useTranslation('home');
  const sequenceRef = useRef<HTMLDivElement>(null);

  // Rayın satırları bölümlerle aynı sıradadır.
  const railItems = [
    { key: 'about', label: t('about.label') },
    { key: 'services', label: t('services.label') },
    { key: 'why', label: t('why.label') },
    { key: 'products', label: t('products.label') },
  ];

  return (
    <>
      <HomeHero />

      <div ref={sequenceRef} className={styles.sections}>
        <HomeAbout withRail />
        <HomeServices withRail />
        <HomeWhy withRail />
        <HomeProducts withRail />
      </div>

      <SectionRail sequenceRef={sequenceRef} items={railItems} className={styles.rail} />

      <HomeOutro />
    </>
  );
}

/**
 * Ana sayfa (kendi hero'suyla başlar, PageHero kullanmaz). Bölüm sırası ve zeminleri:
 * koyu fotoğraflı slogan hero'su, açık zeminde marka bandı ve firma tanıtımı, açık zeminde hizmetler (tek hat şeması),
 * vurgu renginde "Neden Biz?", koyu zeminde ürün dizini, açık zeminde kapanış ve iletişim çağrısı.
 * İçerik kaynağı: https://alpkarenerji.com.tr/ ana sayfası, metinler `home` çevirisinde.
 */
export function HomePage() {
  const { i18n } = useTranslation();

  // Dil değişiminde sayfa baştan kurulur: SplitText ve ScrollTrigger'lar yeni metinle yenilenir.
  return <HomeView key={i18n.language} />;
}
