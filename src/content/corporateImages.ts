import type { ParseKeys } from 'i18next';
import type { ImageCredit } from '../components/ui/Lightbox/Lightbox';

/**
 * Kurumsal sayfaların fotoğrafları: piksel ölçüleri (CLS için), `alt` çeviri anahtarı ve atıf.
 * Temsilî serbest lisanslı fotoğraflardır (Aralık 2026), Alpkar'ın kendi tesisleri ya da ekibi değildir; firmanın kendi
 * fotoğrafları gelince aynı adla değiştirilip burası güncellenir. Kaynaklar: Wikimedia Commons ve rawpixel (CC0).
 * `credit`: CC BY-SA lisansının istediği atıf, görselin altında küçük bir satırda gösterilir. CC0 görsellerde yoktur.
 * Ölçüler: `sips -g pixelWidth -g pixelHeight <dosya>`.
 */
export type CorporateImage = {
  src: string;
  width: number;
  height: number;
  altKey: ParseKeys<'corporatePage'>;
  credit?: ImageCredit;
};

function commons(file: string): string {
  return `https://commons.wikimedia.org/wiki/File:${file}`;
}

export const CORPORATE_IMAGES = {
  aboutBand: {
    src: '/corporate/about-band.webp',
    width: 1920,
    height: 1440,
    altKey: 'images.aboutBand',
    credit: { author: 'Jurikon', license: 'CC BY-SA 4.0', source: commons('Energia_sunset_or_sunrise%3F.jpg') },
  },
  aboutStory: { src: '/corporate/about-story.webp', width: 1024, height: 683, altKey: 'images.aboutStory' },
  aboutTeam: {
    src: '/corporate/about-team.webp',
    width: 1440,
    height: 958,
    altKey: 'images.aboutTeam',
    credit: { author: 'Unique koncept', license: 'CC BY-SA 4.0', source: commons('Electricity_workers.jpg') },
  },
  aboutWind: { src: '/corporate/about-wind.webp', width: 1024, height: 618, altKey: 'images.aboutWind' },
  mission: { src: '/corporate/mission-substation.webp', width: 1024, height: 746, altKey: 'images.mission' },
  vision: { src: '/corporate/vision-wind.webp', width: 1024, height: 684, altKey: 'images.vision' },
  reliability: {
    src: '/corporate/value-reliability.webp',
    width: 1440,
    height: 900,
    altKey: 'images.reliability',
    credit: {
      author: 'ClwydianRanger',
      license: 'CC BY-SA 4.0',
      source: commons(
        'Moel_Wnion_-_an_electric_pylon_in_an_SSSI%2C_a_Special_Areas_of_Conservation_and_a_National_Nature_Reserves_64.jpg',
      ),
    },
  },
  quality: { src: '/corporate/value-quality.webp', width: 1024, height: 683, altKey: 'images.quality' },
  innovation: {
    src: '/corporate/value-innovation.webp',
    width: 1440,
    height: 961,
    altKey: 'images.innovation',
    credit: {
      author: 'Simon Mannweiler',
      license: 'CC BY-SA 4.0',
      source: commons('Leitwarte_Kraftwerk_Weiher_2016_(01).jpg'),
    },
  },
  customer: { src: '/corporate/value-customer.webp', width: 1024, height: 683, altKey: 'images.customer' },
  sustainability: {
    src: '/corporate/value-sustainability.webp',
    width: 1440,
    height: 958,
    altKey: 'images.sustainability',
  },
  teamwork: {
    src: '/corporate/value-teamwork.webp',
    width: 1440,
    height: 840,
    altKey: 'images.teamwork',
    credit: { author: 'FranHogan', license: 'CC BY-SA 4.0', source: commons('Boquete_Linemen.jpg') },
  },
} as const satisfies Record<string, CorporateImage>;

/** Misyon ve vizyon bölümlerinin fotoğrafları, bölüm sırasıyla. */
export const CHAPTER_IMAGES: readonly CorporateImage[] = [CORPORATE_IMAGES.mission, CORPORATE_IMAGES.vision];

/** Değerlerin fotoğrafları, çevirideki değer sırasıyla. */
export const VALUE_IMAGES: readonly CorporateImage[] = [
  CORPORATE_IMAGES.reliability,
  CORPORATE_IMAGES.quality,
  CORPORATE_IMAGES.innovation,
  CORPORATE_IMAGES.customer,
  CORPORATE_IMAGES.sustainability,
  CORPORATE_IMAGES.teamwork,
];
