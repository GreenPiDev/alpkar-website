// Birlikte çalışılan markalar. Logolar koyu zemin için tek renk (beyaz), kare ve saydam zeminlidir.
// Görsel ağırlıkları dosyaların içinde eşitlenmiştir, CSS'te ayrıca boyut ayarı gerekmez.
// Renkli sürümler (`public/brands/color/`) tek renkli logonun birebir aynı çizimidir, yalnızca parçaları markanın
// renkleriyle boyanmıştır, bu yüzden hover'da şekil değişmez, logo renklenir. Renkler
// `design-assets/brands/color-source/` altındaki orijinal logolardan örneklendi. Açık zemin içindir.
// ABB, Hasçelik, Alce ve Esit firma kataloğundaki vektör çizimden; Eltaş ve Europower resmî sitelerindeki logodan
// (Europower'ın renkli sürümü beyaz logonun parçalarının katalogdaki renklerle boyanmasıdır). Alce'nin sloganı ve
// Eltaş'ın alt yazısı küçük boyda okunmadığı için alınmadı.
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
  // Firma kataloğundaki çözüm ortakları listesinden eklenenler (Aralık 2026).
  { id: 'abb', name: 'ABB', logo: '/brands/abb.webp', logoColor: '/brands/color/abb.webp' },
  { id: 'europower', name: 'Europower Enerji', logo: '/brands/europower.webp', logoColor: '/brands/color/europower.webp' },
  { id: 'eltas', name: 'Eltaş', logo: '/brands/eltas.webp', logoColor: '/brands/color/eltas.webp' },
  { id: 'hascelik', name: 'Hasçelik', logo: '/brands/hascelik.webp', logoColor: '/brands/color/hascelik.webp' },
  { id: 'alce', name: 'Alce', logo: '/brands/alce.webp', logoColor: '/brands/color/alce.webp' },
  { id: 'esit', name: 'Esit', logo: '/brands/esit.webp', logoColor: '/brands/color/esit.webp' },
];
