import type { ImageCredit } from '../components/ui/Lightbox/Lightbox';

/**
 * Ürün görsellerinin piksel ölçüleri, türü ve atfı. Kaydırırken yerleşim kaymasın (CLS) diye `width`/`height` buradan verilir.
 * Görseller üretici ürün fotoğraflarıdır: kullanıcı isteğiyle saha fotoğrafı kullanılmaz. Beyaz zemine oturtulmuş, kenarları
 * kırpılmış ve eşit kenar payı verilmiştir; 900 px'ten küçükler 2 kat büyütüldü.
 * Transformatörler üreticilerin sitelerinden (müşterinin gösterdiği kaynaklar, Aralık 2026): kuru tip ve grup kapağı
 * Eltaş (eltas.com.tr), yağlı tipler (dağıtım, hermetik, genleşme depolu) Astor (astoras.com.tr). Beta'nın sitesinde
 * yazısız, beyaz zeminli ürün görseli yok. Diğerleri firmanın kataloğundan (Alpkar Katalog 2.pdf, Aralık 2026).
 * `cutout`: beyaz zeminli ürün görseli, bloğun içine sığdırılır (kırpılmaz).
 * `scene`: ortamında çekilmiş fotoğraf, bulunduğu bloğu kırpılarak kaplar ve renkleri kurumsal palete yaklaştırılır.
 * `credit`: lisansın istediği atıf, tam ekran görünümde gösterilir.
 * Yeni görsel eklenince buraya da eklenir: `sips -g pixelWidth -g pixelHeight <dosya>`.
 */
export type ProductImageKind = 'scene' | 'cutout';

export type ProductImageMeta = { width: number; height: number; kind: ProductImageKind; credit?: ImageCredit };

export const PRODUCT_IMAGES: Readonly<Record<string, ProductImageMeta>> = {
  '/products/battery-rectifier-group/cover.webp': { width: 409, height: 730, kind: 'cutout' },
  '/products/battery-rectifier-group/rectifier-open.webp': { width: 519, height: 723, kind: 'cutout' },
  '/products/cable-accessories/bushing-boots.webp': { width: 538, height: 428, kind: 'cutout' },
  '/products/cable-accessories/cover.webp': { width: 538, height: 748, kind: 'cutout' },
  '/products/cable-accessories/joint.webp': { width: 1002, height: 158, kind: 'cutout' },
  '/products/cables/cover.webp': { width: 390, height: 624, kind: 'cutout' },
  '/products/kiosks/monoblock-concrete-kiosks/cover.webp': { width: 966, height: 561, kind: 'cutout' },
  '/products/kiosks/precast-concrete-kiosks/cover.webp': { width: 1004, height: 685, kind: 'cutout' },
  '/products/kiosks/sheet-metal-kiosks/cover.webp': { width: 964, height: 616, kind: 'cutout' },
  '/products/modular-cells/air-insulated-modular-cells/cover.webp': { width: 988, height: 942, kind: 'cutout' },
  '/products/modular-cells/gas-insulated-modular-cells/cover.webp': { width: 1114, height: 1041, kind: 'cutout' },
  '/products/modular-cells/metal-clad-cells/cover.webp': { width: 1055, height: 1470, kind: 'cutout' },
  '/products/mv-equipment/arresters.webp': { width: 643, height: 691, kind: 'cutout' },
  '/products/mv-equipment/cover.webp': { width: 1012, height: 722, kind: 'cutout' },
  '/products/mv-equipment/insulators.webp': { width: 390, height: 692, kind: 'cutout' },
  '/products/safety-and-protection/electrical-safety-equipment/cover.webp': { width: 454, height: 580, kind: 'cutout' },
  '/products/safety-and-protection/electrical-safety-equipment/insulating-mat.webp': { width: 423, height: 447, kind: 'cutout' },
  '/products/safety-and-protection/electrical-safety-equipment/underground-warning-tape.webp': { width: 590, height: 244, kind: 'cutout' },
  '/products/safety-and-protection/electrical-safety-equipment/warning-tape.webp': { width: 304, height: 298, kind: 'cutout' },
  '/products/transformers/cast-resin-dry-type-transformers/cover.webp': { width: 885, height: 1057, kind: 'cutout' },
  '/products/transformers/conservator-transformers/cover.webp': { width: 1098, height: 1258, kind: 'cutout' },
  '/products/transformers/cover.webp': { width: 1060, height: 827, kind: 'cutout' },
  '/products/transformers/distribution-transformers/cover.webp': { width: 1004, height: 1284, kind: 'cutout' },
  '/products/transformers/hermetic-transformers/cover.webp': { width: 1288, height: 1242, kind: 'cutout' },
};
