// Birlikte çalışılan markalar. Logolar koyu zemin için tek renk (beyaz), kare ve saydam zeminlidir.
// Görsel ağırlıkları dosyaların içinde eşitlenmiştir, CSS'te ayrıca boyut ayarı gerekmez.
// Renkli sürümler (`public/brands/color/`) tek renkli logonun birebir aynı çizimidir, yalnızca parçaları markanın
// renkleriyle boyanmıştır, bu yüzden hover'da şekil değişmez, logo renklenir. Renkler
// `design-assets/brands/color-source/` altındaki orijinal logolardan örneklendi. Açık zemin içindir.
export const BRAND_LOGO_SIZE = 512;

export type Brand = {
  id: string;
  /** Marka adı özel isimdir, dile göre değişmez. */
  name: string;
  logo: string;
  /** Hover'da görünen, aynı çizimin marka renkleriyle boyanmış hali. Verilmezse hover tek renk kalır. */
  logoColor?: string;
};

export const BRANDS: readonly Brand[] = [
  { id: 'schneider', name: 'Schneider Electric', logo: '/brands/schneider.webp', logoColor: '/brands/color/schneider.webp' },
  { id: 'hes', name: 'HES Kablo', logo: '/brands/hes.webp', logoColor: '/brands/color/hes.webp' },
  { id: 'prysmian', name: 'Prysmian', logo: '/brands/prysmian.webp', logoColor: '/brands/color/prysmian.webp' },
  { id: 'ats', name: 'ATS Elektrik Pano', logo: '/brands/ats.webp', logoColor: '/brands/color/ats.webp' },
  { id: 'nexans', name: 'Nexans', logo: '/brands/nexans.webp', logoColor: '/brands/color/nexans.webp' },
  { id: 'elko', name: 'Elko', logo: '/brands/elko.webp', logoColor: '/brands/color/elko.webp' },
  { id: 'raychem', name: 'Raychem', logo: '/brands/raychem.webp', logoColor: '/brands/color/raychem.webp' },
  { id: 'beta', name: 'Beta Enerji', logo: '/brands/beta.webp', logoColor: '/brands/color/beta.webp' },
  { id: 'oznur', name: 'Öznur Kablo', logo: '/brands/oznur.webp', logoColor: '/brands/color/oznur.webp' },
  { id: 'astor', name: 'Astor', logo: '/brands/astor.webp', logoColor: '/brands/color/astor.webp' },
  { id: 'inotel', name: 'inotel', logo: '/brands/inotel.webp', logoColor: '/brands/color/inotel.webp' },
];
