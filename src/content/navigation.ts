import type { ParseKeys } from 'i18next';

/**
 * Yollar dilden bağımsızdır ve her zaman İngilizcedir. Etiketler `labelKey` çevirisinden gelir.
 */
export const NAV_ITEMS = [
  { key: 'home', path: '/', labelKey: 'nav.items.home' },
  // "Kurumsal", "Hizmetlerimiz" ve "Ürünlerimiz"in sayfası yoktur: header'da açılır menüdür, yol alt sayfaların
  // adres köküdür (bkz. content/corporate.ts, content/services.ts, content/products.ts).
  { key: 'corporate', path: '/corporate', labelKey: 'nav.items.corporate' },
  { key: 'services', path: '/services', labelKey: 'nav.items.services' },
  { key: 'products', path: '/products', labelKey: 'nav.items.products' },
  { key: 'references', path: '/references', labelKey: 'nav.items.references' },
  { key: 'contact', path: '/contact', labelKey: 'nav.items.contact' },
] as const;

export const MAIN_CONTENT_ID = 'main';

/** Header'daki açılır menülerin (kurumsal, hizmetler, ürünler) bir satırı. Alt satırı olanlar yan pencere açar. */
export type NavMenuEntry = {
  key: string;
  path: string;
  labelKey: ParseKeys;
  /** Verilirse satırda adın altında kısa bir açıklama görünür. */
  descriptionKey?: ParseKeys;
  children: readonly NavMenuEntry[];
};
