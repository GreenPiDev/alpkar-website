import type { ParseKeys } from 'i18next';
import type { ContactTopic } from '../forms/contactSchema';
import type { NavMenuEntry } from './navigation';

/**
 * Hizmetlerin dilden bağımsız yapısı. Slug'lar her iki dilde de İngilizcedir, sıra header menüsünün sırasıdır.
 * Etiketler `labelKey`, menüdeki kısa açıklamalar `descriptionKey` çevirisinden, sayfa gövdesi `services`
 * çeviri dosyasından gelir (anahtar: `key`). Kaynak: https://alpkarenerji.com.tr/ (2026-12-09 tarihinde alındı).
 *
 * Adresler: `/services/:slug`. `/services` adresinin kendisi bir sayfa değildir, yalnızca hizmet adreslerinin köküdür.
 */
export const SERVICES_BASE_PATH = '/services';

export type Service = {
  key: string;
  slug: string;
  labelKey: ParseKeys;
  descriptionKey: ParseKeys;
  /** Sayfanın sonundaki iletişim bağlantısı formda bu konuyu seçili getirir. */
  contactTopic: ContactTopic;
};

export const SERVICES: readonly Service[] = [
  {
    key: 'materialSupply',
    slug: 'material-supply',
    labelKey: 'nav.servicesMenu.items.materialSupply',
    descriptionKey: 'nav.servicesMenu.descriptions.materialSupply',
    contactTopic: 'supply',
  },
  {
    key: 'contracting',
    slug: 'contracting',
    labelKey: 'nav.servicesMenu.items.contracting',
    descriptionKey: 'nav.servicesMenu.descriptions.contracting',
    contactTopic: 'contracting',
  },
  {
    key: 'maintenanceRepair',
    slug: 'maintenance-and-repair',
    labelKey: 'nav.servicesMenu.items.maintenanceRepair',
    descriptionKey: 'nav.servicesMenu.descriptions.maintenanceRepair',
    contactTopic: 'maintenance',
  },
  {
    key: 'engineering',
    slug: 'engineering',
    labelKey: 'nav.servicesMenu.items.engineering',
    descriptionKey: 'nav.servicesMenu.descriptions.engineering',
    contactTopic: 'engineering',
  },
];

export function getServicePath(service: Service): string {
  return `${SERVICES_BASE_PATH}/${service.slug}`;
}

export function findService(slug: string): Service | null {
  return SERVICES.find((service) => service.slug === slug) ?? null;
}

/** Header'daki "Hizmetlerimiz" açılır menüsünün satırları. */
export const SERVICE_MENU: readonly NavMenuEntry[] = SERVICES.map((service) => ({
  key: service.key,
  path: getServicePath(service),
  labelKey: service.labelKey,
  descriptionKey: service.descriptionKey,
  children: [],
}));

/** Dil önekinden arındırılmış bir yol hizmet sayfasıysa onun menü etiketi anahtarı (sayfa geçişi perdesi için). */
export function getServiceLabelKey(route: string): ParseKeys | null {
  const [, base, slug] = route.split('/');
  if (`/${base}` !== SERVICES_BASE_PATH || !slug) return null;
  return findService(slug)?.labelKey ?? null;
}
