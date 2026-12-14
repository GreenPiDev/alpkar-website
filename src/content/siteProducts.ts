import { PRODUCT_GROUPS, type ProductGroup } from './products';

/**
 * Ana sayfadaki 3D şantiyede yer alan ürün grupları (`products.ts` anahtarları), menüdeki sırayla. Her biri sahnede
 * kendi bölgesinde kuruludur (`components/home/HomeHero/site/siteProducts.ts`): üstüne gelince adı imleçte görünür,
 * tıklanınca kamera oraya yaklaşır ve sağdan ürün grubunun penceresi açılır (kullanıcı isteği, Aralık 2026).
 */
export const SITE_PRODUCTS = [
  'transformers',
  'modularCells',
  'kiosks',
  'cables',
  'cableAccessories',
  'panels',
  'mvEquipment',
  'electricalSafety',
  'batteryRectifier',
] as const;

export type SiteProduct = (typeof SITE_PRODUCTS)[number];

export type SiteProductEntry = { key: SiteProduct; group: ProductGroup };

/** Şantiyede tıklanabilen gruplar: sitede gizlenmiş bir grup sahnede durur ama seçilemez. */
export const SITE_PRODUCT_ENTRIES: readonly SiteProductEntry[] = SITE_PRODUCTS.flatMap((key) => {
  const group = PRODUCT_GROUPS.find((item) => item.key === key);
  return group ? [{ key, group }] : [];
});
