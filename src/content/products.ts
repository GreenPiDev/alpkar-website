import type { ParseKeys } from 'i18next';
import type { NavMenuEntry } from './navigation';

/**
 * Ürün kataloğunun dilden bağımsız yapısı. Slug'lar her iki dilde de İngilizcedir.
 * Etiketler `labelKey` çevirisinden, sayfa gövdesi `products` çeviri dosyasından gelir (anahtar: `key`).
 * Görseller `public/products/` altındadır. Kaynak: https://alpkarenerji.com.tr/ (2026-12-08 tarihinde alındı).
 *
 * Adresler: `/products/:slug` ve alt ürünü olanlarda `/products/:slug/:childSlug`.
 * `/products` adresinin kendisi bir sayfa değildir, yalnızca ürün adreslerinin kökü olarak kullanılır.
 */
export const PRODUCTS_BASE_PATH = '/products';

export type ProductChild = {
  key: string;
  slug: string;
  labelKey: ParseKeys;
  /** Kaynak sitede görseli olmayan ürünlerde null. */
  cover: string | null;
};

export type ProductGroup = ProductChild & {
  children: readonly ProductChild[];
};

export const PRODUCT_GROUPS: readonly ProductGroup[] = [
  {
    key: 'transformers',
    slug: 'transformers',
    labelKey: 'nav.productsMenu.groups.transformers',
    cover: '/products/transformers/cover.webp',
    children: [
      { key: 'distributionTransformers', slug: 'distribution-transformers', labelKey: 'nav.productsMenu.items.distributionTransformers', cover: '/products/transformers/distribution-transformers/cover.webp' },
      { key: 'castResinTransformers', slug: 'cast-resin-dry-type-transformers', labelKey: 'nav.productsMenu.items.castResinTransformers', cover: '/products/transformers/cast-resin-dry-type-transformers/cover.webp' },
    ],
  },
  {
    key: 'modularCells',
    slug: 'modular-cells',
    labelKey: 'nav.productsMenu.groups.modularCells',
    cover: '/products/modular-cells/cover.webp',
    children: [
      { key: 'gasInsulatedCells', slug: 'gas-insulated-modular-cells', labelKey: 'nav.productsMenu.items.gasInsulatedCells', cover: '/products/modular-cells/gas-insulated-modular-cells/cover.webp' },
      { key: 'airInsulatedCells', slug: 'air-insulated-modular-cells', labelKey: 'nav.productsMenu.items.airInsulatedCells', cover: '/products/modular-cells/air-insulated-modular-cells/cover.webp' },
    ],
  },
  {
    key: 'kiosks',
    slug: 'kiosks',
    labelKey: 'nav.productsMenu.groups.kiosks',
    cover: '/products/kiosks/cover.webp',
    children: [
      { key: 'monoblockKiosks', slug: 'monoblock-concrete-kiosks', labelKey: 'nav.productsMenu.items.monoblockKiosks', cover: '/products/kiosks/monoblock-concrete-kiosks/cover.webp' },
      { key: 'precastKiosks', slug: 'precast-concrete-kiosks', labelKey: 'nav.productsMenu.items.precastKiosks', cover: '/products/kiosks/precast-concrete-kiosks/cover.webp' },
      { key: 'sheetMetalKiosks', slug: 'sheet-metal-kiosks', labelKey: 'nav.productsMenu.items.sheetMetalKiosks', cover: '/products/kiosks/sheet-metal-kiosks/cover.webp' },
    ],
  },
  {
    key: 'cables',
    slug: 'cables',
    labelKey: 'nav.productsMenu.groups.cables',
    cover: '/products/cables/cover.webp',
    children: [],
  },
  {
    key: 'cableAccessories',
    slug: 'cable-accessories',
    labelKey: 'nav.productsMenu.groups.cableAccessories',
    cover: '/products/cable-accessories/cover.webp',
    children: [],
  },
  {
    key: 'panels',
    slug: 'panels',
    labelKey: 'nav.productsMenu.groups.panels',
    cover: '/products/panels/cover.webp',
    children: [],
  },
  {
    key: 'mvEquipment',
    slug: 'mv-equipment',
    labelKey: 'nav.productsMenu.groups.mvEquipment',
    cover: '/products/mv-equipment/cover.webp',
    children: [],
  },
  {
    key: 'safetyProtection',
    slug: 'safety-and-protection',
    labelKey: 'nav.productsMenu.groups.safetyProtection',
    cover: '/products/safety-and-protection/cover.webp',
    children: [
      { key: 'electricalSafety', slug: 'electrical-safety-equipment', labelKey: 'nav.productsMenu.items.electricalSafety', cover: null },
      { key: 'earthingLightning', slug: 'earthing-and-lightning-protection', labelKey: 'nav.productsMenu.items.earthingLightning', cover: null },
    ],
  },
  {
    key: 'conductors',
    slug: 'conductors',
    labelKey: 'nav.productsMenu.groups.conductors',
    cover: '/products/conductors/cover.webp',
    children: [],
  },
  {
    key: 'instrumentTransformers',
    slug: 'current-and-voltage-transformers',
    labelKey: 'nav.productsMenu.groups.instrumentTransformers',
    cover: '/products/current-and-voltage-transformers/cover.webp',
    children: [],
  },
  {
    key: 'batteryRectifier',
    slug: 'battery-rectifier-group',
    labelKey: 'nav.productsMenu.groups.batteryRectifier',
    cover: '/products/battery-rectifier-group/cover.webp',
    children: [],
  },
];

export function getProductPath(group: ProductChild, child?: ProductChild): string {
  return child ? `${PRODUCTS_BASE_PATH}/${group.slug}/${child.slug}` : `${PRODUCTS_BASE_PATH}/${group.slug}`;
}

/** Header'daki "Ürünlerimiz" açılır menüsünün satırları: gruplar ve alt ürünleri. */
export const PRODUCT_MENU: readonly NavMenuEntry[] = PRODUCT_GROUPS.map((group) => ({
  key: group.key,
  path: getProductPath(group),
  labelKey: group.labelKey,
  children: group.children.map((child) => ({
    key: child.key,
    path: getProductPath(group, child),
    labelKey: child.labelKey,
    children: [],
  })),
}));

/** URL parçalarından ürünü bulur: `/products/kiosks/sheet-metal-kiosks` → { group, child }. */
export function findProduct(groupSlug: string, childSlug?: string) {
  const group = PRODUCT_GROUPS.find(({ slug }) => slug === groupSlug);
  if (!group) return null;
  if (childSlug === undefined) return { group, child: undefined, entry: group };
  const child = group.children.find(({ slug }) => slug === childSlug);
  return child ? { group, child, entry: child } : null;
}

export type ProductEntry = {
  group: ProductGroup;
  child: ProductChild | undefined;
  entry: ProductChild;
  path: string;
};

/** Menü sırasıyla tüm ürün sayfaları: her grup, ardından alt ürünleri. "Sıradaki ürün" bağlantısı bu sırayı izler. */
export const PRODUCT_SEQUENCE: readonly ProductEntry[] = PRODUCT_GROUPS.flatMap((group) => [
  { group, child: undefined, entry: group, path: getProductPath(group) },
  ...group.children.map((child) => ({ group, child, entry: child, path: getProductPath(group, child) })),
]);

/** Sıradaki ürün sayfası. Sonuncudan sonra başa döner. */
export function getNextProduct(entryKey: string): ProductEntry {
  const index = PRODUCT_SEQUENCE.findIndex(({ entry }) => entry.key === entryKey);
  return PRODUCT_SEQUENCE[(index + 1) % PRODUCT_SEQUENCE.length];
}

/** Dil önekinden arındırılmış bir yol ürün sayfasıysa onun menü etiketi anahtarı (sayfa geçişi perdesi için). */
export function getProductLabelKey(route: string): ParseKeys | null {
  const [, base, groupSlug, childSlug] = route.split('/');
  if (`/${base}` !== PRODUCTS_BASE_PATH || !groupSlug) return null;
  return findProduct(groupSlug, childSlug)?.entry.labelKey ?? null;
}
