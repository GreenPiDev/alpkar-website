import type { ParseKeys } from 'i18next';
import type { NavMenuEntry } from './navigation';

/**
 * Kurumsal sayfaların dilden bağımsız yapısı. Slug'lar her iki dilde de İngilizcedir, sıra header menüsünün sırasıdır.
 * Etiketler `labelKey` çevirisinden, sayfa gövdesi `corporate` çeviri dosyasından gelir (anahtar: `key`).
 * Kaynak: https://alpkarenerji.com.tr/ (`/hakkimizda`, `/misyon-ve-vizyon`, `/degerlerimiz`; 2026-12-09 tarihinde alındı).
 *
 * Adresler: `/corporate/:slug`. `/corporate` adresinin kendisi bir sayfa değildir, yalnızca kurumsal adreslerin köküdür.
 */
export const CORPORATE_BASE_PATH = '/corporate';

export type CorporatePageKey = 'about' | 'missionVision' | 'values';

export type CorporatePage = {
  key: CorporatePageKey;
  slug: string;
  labelKey: ParseKeys;
};

export const CORPORATE_PAGES: readonly CorporatePage[] = [
  { key: 'about', slug: 'about', labelKey: 'nav.corporateMenu.items.about' },
  { key: 'missionVision', slug: 'mission-and-vision', labelKey: 'nav.corporateMenu.items.missionVision' },
  { key: 'values', slug: 'values', labelKey: 'nav.corporateMenu.items.values' },
];

/**
 * Hakkımızda sayfasındaki faaliyet alanlarının karşılık geldiği hizmet sayfaları (sırası çevirideki sırayla aynı).
 * Karşılığı olan satır o hizmete bağlanır; "Enerji üretim ve dağıtım çözümleri"nin ayrı bir hizmet sayfası yoktur.
 */
export const ABOUT_FIELD_SERVICES: readonly (string | null)[] = [
  'material-supply',
  null,
  'engineering',
  'maintenance-and-repair',
  'contracting',
];

export function getCorporatePath(page: CorporatePage): string {
  return `${CORPORATE_BASE_PATH}/${page.slug}`;
}

export function findCorporatePage(slug: string): CorporatePage | null {
  return CORPORATE_PAGES.find((page) => page.slug === slug) ?? null;
}

export function getCorporatePageByKey(key: CorporatePageKey): CorporatePage {
  const page = CORPORATE_PAGES.find((item) => item.key === key);
  if (!page) throw new Error(`Tanımsız kurumsal sayfa: ${key}`);
  return page;
}

/** Header'daki "Kurumsal" açılır menüsünün satırları. */
export const CORPORATE_MENU: readonly NavMenuEntry[] = CORPORATE_PAGES.map((page) => ({
  key: page.key,
  path: getCorporatePath(page),
  labelKey: page.labelKey,
  children: [],
}));

/** Dil önekinden arındırılmış bir yol kurumsal sayfaysa onun menü etiketi anahtarı (sayfa geçişi perdesi için). */
export function getCorporateLabelKey(route: string): ParseKeys | null {
  const [, base, slug] = route.split('/');
  if (`/${base}` !== CORPORATE_BASE_PATH || !slug) return null;
  return findCorporatePage(slug)?.labelKey ?? null;
}
