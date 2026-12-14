/**
 * İletişim bilgileri dilden bağımsızdır ve tek kaynaktan gelir.
 * Kaynak: firmanın mevcut sitesindeki iletişim sayfası (alpkarenerji.com.tr, Aralık 2026).
 */

export const CONTACT_PHONE = {
  display: '+90 506 580 40 89',
  href: 'tel:+905065804089',
} as const;

/** WhatsApp sohbeti: firma telefonuyla aynı numara (kullanıcı verdi, Aralık 2026). */
export const CONTACT_WHATSAPP_URL = `https://wa.me/${CONTACT_PHONE.href.replace(/\D/g, '')}`;

/** Firmanın kataloğu (müşteri gönderdi, Aralık 2026). Yalnızca Türkçe sürümü var. */
export const CATALOG_PDF_URL = '/catalog/alpkar-enerji-catalog.pdf';

/** Firmanın genel iletişim e-postası (kullanıcı verdi, Aralık 2026). */
export const CONTACT_EMAIL: string | null = 'info@alpkarenerji.com.tr';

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

/** Adres kartına tıklanınca yeni sekmede açılan Google Haritalar bağlantısı. */
export const CONTACT_MAP_URL = `https://www.google.com/maps/search/?api=1&query=${CONTACT_COORDINATES.lat},${CONTACT_COORDINATES.lng}`;

/**
 * Sosyal medya hesapları. Ağ adları marka adıdır, çevrilmez.
 * LinkedIn bağlantısı firma sayfası değil, firma yetkilisinin kişisel profilidir (kullanıcı verdi, Aralık 2026).
 */
export const CONTACT_SOCIAL = [
  { key: 'instagram', name: 'Instagram', href: 'https://www.instagram.com/alpkar_enerji/' },
  { key: 'linkedin', name: 'LinkedIn', href: 'https://www.linkedin.com/in/or%C3%A7un-alp-24925760/' },
] as const;

export type ContactSocialKey = (typeof CONTACT_SOCIAL)[number]['key'];

/** Google Haritalar'ın anahtarsız gömme adresi: koordinatı ortalar ve işaretler. Etiketler aktif dilde. */
export function getMapEmbedUrl(language: string): string {
  return `https://www.google.com/maps?q=${CONTACT_COORDINATES.lat},${CONTACT_COORDINATES.lng}&hl=${language}&z=16&output=embed`;
}
