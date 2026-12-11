import type { ImageCredit } from '../components/ui/Lightbox/Lightbox';

/**
 * Sitenin temsilî fotoğraf dizisi (alacakaranlıktan geceye). Ana sayfa hero'su artık 3D şantiyedir; dizinin ilki
 * `PageHero` bandında, ikincisi footer'da ve WebGL olmayan cihazlarda hero'nun yedeğinde kullanılır.
 * Temsilî serbest lisanslı fotoğraflardır (Wikimedia Commons, Aralık 2026), Alpkar'ın kendi tesisleri değildir;
 * firmanın kendi fotoğrafları gelince aynı adla değiştirilip burası güncellenir.
 * Her fotoğraf üç genişlikte WebP'dir (`HERO_PHOTO_WIDTHS`): `public/home/<name>-<genişlik>.webp`.
 * `ratio`: genişlik / yükseklik. `position`: dar ve dikey ekranda kırpılırken korunacak odak (object-position).
 * `credit`: CC BY ve CC BY-SA lisanslarının istediği atıf.
 */
export type HeroPhoto = {
  name: string;
  ratio: number;
  position: string;
  credit: ImageCredit;
};

export const HERO_PHOTO_WIDTHS = [1280, 1920, 2560] as const;

function commons(file: string): string {
  return `https://commons.wikimedia.org/wiki/File:${file}`;
}

export const HERO_PHOTOS: readonly HeroPhoto[] = [
  // Güçlü Enerji, Kesintisiz Gelecek: alacakaranlıkta 110 kV uç direği.
  {
    name: 'hero-pylon-dusk',
    ratio: 1920 / 1280,
    position: '66% 50%',
    credit: { author: 'Dennis Loose', license: 'CC BY-SA 2.0', source: commons('Endmast_110_kV_Dortmund_DE_2016.jpg') },
  },
  // Verimli Sistemler, Maksimum Performans: gece aydınlatılmış trafo merkezi.
  {
    name: 'hero-substation-night',
    ratio: 1920 / 1440,
    position: '55% 50%',
    credit: {
      author: 'Unnerving duck',
      license: 'CC BY-SA 4.0',
      source: commons('Substation_in_V%C3%A4%C3%A4ksy_at_night.jpg'),
    },
  },
  // Teknoloji ile Geleceği Aydınlatıyoruz: enerji hatlarının ardında gece ışıklarıyla şehir.
  {
    name: 'hero-city-night',
    ratio: 1920 / 1280,
    position: '50% 50%',
    credit: {
      author: 'Tony Webster',
      license: 'CC BY-SA 4.0',
      source: commons('Downtown_Minneapolis_and_Power_Lines_at_night_15188621413.jpg'),
    },
  },
  // Enerjinizi Güvene Alın: gün doğumunda direğin çelik gövdesi.
  {
    name: 'hero-pylon-dawn',
    ratio: 1920 / 1280,
    position: '50% 50%',
    credit: {
      author: 'Jacqueline Koster',
      license: 'CC BY 2.0',
      source: commons('Electricity_pylons_at_sunrise_2012.jpg'),
    },
  },
];

export function heroPhotoSrcSet(photo: HeroPhoto): string {
  return HERO_PHOTO_WIDTHS.map((width) => `/home/${photo.name}-${width}.webp ${width}w`).join(', ');
}

export function heroPhotoSrc(photo: HeroPhoto): string {
  return `/home/${photo.name}-1920.webp`;
}

/**
 * Ana sayfa dışındaki sayfaların `PageHero` bandı: alacakaranlıktaki direk. Bant geniş ve alçak olduğu için
 * yatay travers ve hatların sadeliği kırpmaya en iyi dayanan kare budur; açık gökyüzü beyaz başlığa sakin zemin olur.
 * `position`: geniş ekranda travers ve hatlar banda girsin, ağaç çizgisi altta kalsın.
 */
export const PAGE_HERO_PHOTO: HeroPhoto = { ...HERO_PHOTOS[0], position: '66% 56%' };

/**
 * Footer'ın arka planı: gece aydınlatılmış trafo merkezi. Firmanın asıl işidir ve gece karesi koyu footer'a doğal
 * zemin olur. Footer'da metin her yere yayıldığı için fotoğraf koyu bir örtünün altında kalır.
 */
export const FOOTER_PHOTO: HeroPhoto = HERO_PHOTOS[1];
