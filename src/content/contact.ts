/**
 * İletişim bilgileri dilden bağımsızdır ve tek kaynaktan gelir.
 * Kaynak: firmanın mevcut sitesindeki iletişim sayfası (alpkarenerji.com.tr, Aralık 2026).
 */

export const CONTACT_PHONE = {
  display: '+90 506 580 40 89',
  href: 'tel:+905065804089',
} as const;

/** Mevcut sitede e-posta adresi yok. Firma bildirene kadar sayfada `[YER TUTUCU]` görünür. */
export const CONTACT_EMAIL: string | null = null;

/** Adres, mevcut sitedeki yazımıyla satırlara bölünmüştür. Ülke adı çeviriden gelir. */
export const CONTACT_ADDRESS_LINES = [
  'İvedik Organize Sanayi Bölgesi Mahallesi',
  '1440. Cadde, Köşe İvedik İş Merkezi',
  'No: 1/63-227',
  'Yenimahalle / Ankara',
] as const;

/**
 * Mevcut sitedeki Google Haritalar gömülü haritasının merkezi.
 * Pinin binanın girişine tam oturduğu yayından önce firmayla doğrulanmalı.
 */
export const CONTACT_COORDINATES = { lat: 39.985867, lng: 32.732803 } as const;

/** Marka adı çevrilmez: haritadaki kartta ve harita uygulamalarındaki işarette görünür. */
export const CONTACT_COMPANY_NAME = 'Alpkar Enerji';

export const CONTACT_MAP_LINKS = [
  {
    key: 'google',
    href: `https://www.google.com/maps/search/?api=1&query=${CONTACT_COORDINATES.lat},${CONTACT_COORDINATES.lng}`,
  },
  {
    key: 'apple',
    href: `https://maps.apple.com/?ll=${CONTACT_COORDINATES.lat},${CONTACT_COORDINATES.lng}&q=${encodeURIComponent(CONTACT_COMPANY_NAME)}`,
  },
] as const;


/**
 * Sosyal medya hesapları. Ağ adları marka adıdır, çevrilmez.
 * LinkedIn bağlantısı firma sayfası değil, firma yetkilisinin kişisel profilidir (kullanıcı verdi, Aralık 2026).
 */
export const CONTACT_SOCIAL = [
  { key: 'instagram', name: 'Instagram', href: 'https://www.instagram.com/alpkar_enerji/' },
  { key: 'linkedin', name: 'LinkedIn', href: 'https://www.linkedin.com/in/or%C3%A7un-alp-24925760/' },
] as const;

/** Google Haritalar'ın anahtarsız gömme adresi: koordinatı ortalar ve işaretler. Etiketler aktif dilde. */
export function getMapEmbedUrl(language: string): string {
  return `https://www.google.com/maps?q=${CONTACT_COORDINATES.lat},${CONTACT_COORDINATES.lng}&hl=${language}&z=16&output=embed`;
}
