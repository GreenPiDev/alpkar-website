import { CORPORATE_MENU } from './corporate';
import { NAV_ITEMS, type NavMenuEntry } from './navigation';
import { PRODUCT_MENU } from './products';
import { SERVICE_MENU } from './services';

/**
 * Footer'daki dalga şeridi: Türkiye şebekesi üç fazlı ve 50 Hz'dir. Faz adları uluslararası gösterimdir, çevrilmez.
 */
export const GRID_FREQUENCY_HZ = 50;
export const GRID_PHASES = ['L1', 'L2', 'L3'] as const;

/** Firmanın bulunduğu saat dilimi: footer'da Ankara'nın yerel saati gösterilir. */
export const OFFICE_TIME_ZONE = 'Europe/Istanbul';

const referencesItem = NAV_ITEMS.find(({ key }) => key === 'references');

/**
 * Footer dizininin sütunları. Satırlar header menüleriyle aynı kaynaktan gelir; ürünlerde yalnızca gruplar listelenir.
 * Referanslar ayrı bir menü olmadığı için kurumsal sütunun sonundadır.
 */
export const FOOTER_COLUMNS: readonly { key: string; labelKey: 'nav.corporateMenu.label' | 'nav.servicesMenu.label' | 'nav.productsMenu.label'; entries: readonly NavMenuEntry[] }[] = [
  {
    key: 'corporate',
    labelKey: 'nav.corporateMenu.label',
    entries: referencesItem
      ? [...CORPORATE_MENU, { key: referencesItem.key, path: referencesItem.path, labelKey: referencesItem.labelKey, children: [] }]
      : CORPORATE_MENU,
  },
  { key: 'services', labelKey: 'nav.servicesMenu.label', entries: SERVICE_MENU },
  { key: 'products', labelKey: 'nav.productsMenu.label', entries: PRODUCT_MENU },
];
