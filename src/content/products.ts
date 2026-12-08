import type { ParseKeys } from 'i18next';

/**
 * Ürün grupları dilden bağımsızdır, slug'lar İngilizcedir. Etiketler `labelKey` çevirisinden gelir.
 * Ürün grubu sayfaları henüz yok: bağlantılar `/products#<slug>` bağlantı çapasına gider.
 */
export type ProductGroup = {
  key: string;
  slug: string;
  labelKey: ParseKeys;
  children: readonly { key: string; slug: string; labelKey: ParseKeys }[];
};

export const PRODUCT_GROUPS: readonly ProductGroup[] = [
  {
    key: 'transformers',
    slug: 'transformers',
    labelKey: 'nav.productsMenu.groups.transformers',
    children: [
      { key: 'distributionTransformers', slug: 'distribution-transformers', labelKey: 'nav.productsMenu.items.distributionTransformers' },
      { key: 'castResinTransformers', slug: 'cast-resin-dry-type-transformers', labelKey: 'nav.productsMenu.items.castResinTransformers' },
    ],
  },
  {
    key: 'modularCells',
    slug: 'modular-cells',
    labelKey: 'nav.productsMenu.groups.modularCells',
    children: [
      { key: 'gasInsulatedCells', slug: 'gas-insulated-modular-cells', labelKey: 'nav.productsMenu.items.gasInsulatedCells' },
      { key: 'airInsulatedCells', slug: 'air-insulated-modular-cells', labelKey: 'nav.productsMenu.items.airInsulatedCells' },
    ],
  },
  {
    key: 'kiosks',
    slug: 'kiosks',
    labelKey: 'nav.productsMenu.groups.kiosks',
    children: [
      { key: 'monoblockKiosks', slug: 'monoblock-metal-kiosks', labelKey: 'nav.productsMenu.items.monoblockKiosks' },
      { key: 'precastKiosks', slug: 'precast-concrete-kiosks', labelKey: 'nav.productsMenu.items.precastKiosks' },
      { key: 'sheetMetalKiosks', slug: 'sheet-metal-kiosks', labelKey: 'nav.productsMenu.items.sheetMetalKiosks' },
    ],
  },
  { key: 'cables', slug: 'cables', labelKey: 'nav.productsMenu.groups.cables', children: [] },
  { key: 'cableAccessories', slug: 'cable-accessories', labelKey: 'nav.productsMenu.groups.cableAccessories', children: [] },
  { key: 'panels', slug: 'panels', labelKey: 'nav.productsMenu.groups.panels', children: [] },
  { key: 'mvEquipment', slug: 'mv-equipment', labelKey: 'nav.productsMenu.groups.mvEquipment', children: [] },
  {
    key: 'safetyProtection',
    slug: 'safety-and-protection',
    labelKey: 'nav.productsMenu.groups.safetyProtection',
    children: [
      { key: 'electricalSafety', slug: 'electrical-safety-equipment', labelKey: 'nav.productsMenu.items.electricalSafety' },
      { key: 'earthingLightning', slug: 'earthing-and-lightning-protection', labelKey: 'nav.productsMenu.items.earthingLightning' },
    ],
  },
  { key: 'conductors', slug: 'conductors', labelKey: 'nav.productsMenu.groups.conductors', children: [] },
  { key: 'instrumentTransformers', slug: 'current-and-voltage-transformers', labelKey: 'nav.productsMenu.groups.instrumentTransformers', children: [] },
  { key: 'batteryRectifier', slug: 'battery-rectifier-group', labelKey: 'nav.productsMenu.groups.batteryRectifier', children: [] },
];
