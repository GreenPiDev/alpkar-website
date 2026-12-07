// Birlikte çalışılan markalar. Logolar koyu zemin için tek renk (beyaz), kare ve saydam zeminlidir.
// Görsel ağırlıkları dosyaların içinde eşitlenmiştir, CSS'te ayrıca boyut ayarı gerekmez.
export const BRAND_LOGO_SIZE = 512;

export type Brand = {
  id: string;
  /** Marka adı özel isimdir, dile göre değişmez. */
  name: string;
  logo: string;
};

export const BRANDS: readonly Brand[] = [
  { id: 'schneider', name: 'Schneider Electric', logo: '/brands/schneider.webp' },
  { id: 'hes', name: 'HES Kablo', logo: '/brands/hes.webp' },
  { id: 'prysmian', name: 'Prysmian', logo: '/brands/prysmian.webp' },
  { id: 'ats', name: 'ATS Elektrik Pano', logo: '/brands/ats.webp' },
  { id: 'nexans', name: 'Nexans', logo: '/brands/nexans.webp' },
  { id: 'elko', name: 'Elko', logo: '/brands/elko.webp' },
  { id: 'raychem', name: 'Raychem', logo: '/brands/raychem.webp' },
  { id: 'beta', name: 'Beta Enerji', logo: '/brands/beta.webp' },
  { id: 'oznur', name: 'Öznur Kablo', logo: '/brands/oznur.webp' },
  { id: 'astor', name: 'Astor', logo: '/brands/astor.webp' },
  { id: 'inotel', name: 'inotel', logo: '/brands/inotel.webp' },
];
