import { CONTACT_COORDINATES } from './contact';
import type { GeoPoint } from './turkeyDotMap';

/**
 * Referanslar. Kaynak: firmanın "Hücre - Köşk Referans Genel" belgesi ("Referanslarımızdan bazıları: modüler hücreler
 * ve monoblok beton köşkler", Aralık 2026'da kullanıcı verdi). Belgedeki üç sayfada tekrar eden projeler birleştirildi
 * (kullanıcı kararı). Sıra belgedeki ilk geçiş sırasıdır. Proje adları `references:items.<key>` çevirisindedir.
 *
 * İl, belgede yazıyorsa oradan alınır; yazmıyorsa adındaki ilçe ya da ilden türetildi (kullanıcı kararı, ör. Kuşadası →
 * Aydın). Yeri belirlenemeyenler `unlocated` grubundadır. Belgede ili İstanbul yazan ama ilçesi başka ilde olan
 * projeler (Dilovası, Çerkezköy, Velimeşe) belgedeki gibi bırakıldı; firmayla doğrulanmalı.
 */

/** Haritada noktası olan iller. Konum il merkezidir (yaklaşık), il içindeki proje yeri değildir. */
export const PROVINCES = {
  ankara: { lat: 39.93, lng: 32.86 },
  istanbul: { lat: 41.01, lng: 28.98 },
  izmir: { lat: 38.42, lng: 27.14 },
  tekirdag: { lat: 40.98, lng: 27.51 },
  manisa: { lat: 38.61, lng: 27.43 },
  eskisehir: { lat: 39.78, lng: 30.52 },
  aydin: { lat: 37.85, lng: 27.85 },
  balikesir: { lat: 39.65, lng: 27.88 },
  diyarbakir: { lat: 37.91, lng: 40.24 },
  hatay: { lat: 36.2, lng: 36.16 },
  kutahya: { lat: 39.42, lng: 29.98 },
  konya: { lat: 37.87, lng: 32.48 },
  kastamonu: { lat: 41.38, lng: 33.78 },
  sivas: { lat: 39.75, lng: 37.02 },
  ardahan: { lat: 41.11, lng: 42.7 },
  siirt: { lat: 37.93, lng: 41.94 },
  kocaeli: { lat: 40.77, lng: 29.94 },
  osmaniye: { lat: 37.07, lng: 36.25 },
  malatya: { lat: 38.35, lng: 38.31 },
  edirne: { lat: 41.68, lng: 26.56 },
  kirikkale: { lat: 39.85, lng: 33.51 },
} as const satisfies Record<string, GeoPoint>;

export type ProvinceKey = keyof typeof PROVINCES;

/**
 * Yurt dışı projelerin ülkeleri. Konum yalnızca haritadan çıkan hattın yönü içindir: Lubumbashi'de havalimanı,
 * diğerlerinde proje yeri belgede olmadığı için başkent.
 */
export const ABROAD_COUNTRIES = {
  turkmenistan: { lat: 37.95, lng: 58.38 },
  drCongo: { lat: -11.59, lng: 27.53 },
  bosnia: { lat: 43.86, lng: 18.41 },
} as const satisfies Record<string, GeoPoint>;

export type CountryKey = keyof typeof ABROAD_COUNTRIES;

/** Merkez ofis: haritadaki bütün hatlar buradan çıkar. */
export const HEADQUARTERS: GeoPoint = CONTACT_COORDINATES;
export const HEADQUARTERS_PROVINCE: ProvinceKey = 'ankara';

export type ReferenceRegion =
  | { kind: 'province'; province: ProvinceKey }
  | { kind: 'abroad'; country: CountryKey }
  | { kind: 'unlocated' };

const province = (key: ProvinceKey): ReferenceRegion => ({ kind: 'province', province: key });
const abroad = (country: CountryKey): ReferenceRegion => ({ kind: 'abroad', country });
const UNLOCATED: ReferenceRegion = { kind: 'unlocated' };

export const REFERENCES = [
  // Belgenin 1. sayfası
  { key: 'erkeCelik', region: province('izmir') },
  { key: 'sincanToki', region: province('ankara') },
  { key: 'scoda', region: province('tekirdag') },
  { key: 'baski', region: province('balikesir') },
  { key: 'etaGes', region: province('diyarbakir') },
  { key: 'mehmetcikFoundation', region: province('istanbul') },
  { key: 'derbentKayakoyGes', region: province('kutahya') },
  { key: 'palmixSaray', region: province('ankara') },
  { key: 'turkmenistan', region: abroad('turkmenistan') },
  { key: 'rksMotorFactory', region: province('istanbul') },
  { key: 'kobimsConcrete', region: province('ankara') },
  { key: 'lubumbashiAirport', region: abroad('drCongo') },
  { key: 'cafetur', region: province('tekirdag') },
  { key: 'bossaGes', region: province('konya') },
  { key: 'silvanGes', region: province('diyarbakir') },
  { key: 'hadimkoyDm', region: province('istanbul') },
  { key: 'dilovasiFoundry', region: province('istanbul') },
  { key: 'dijitalport', region: province('istanbul') },
  { key: 'pasifikFactory', region: province('ankara') },
  { key: 'tekirdagFoundry', region: province('tekirdag') },
  { key: 'biserGes', region: abroad('bosnia') },
  // 2. sayfa (1. sayfadakiler çıkarıldı)
  { key: 'etimesgutAirport', region: province('ankara') },
  { key: 'keskinogluGes', region: province('izmir') },
  { key: 'mamakAdsm', region: province('ankara') },
  { key: 'rksMotorAyedas', region: province('istanbul') },
  { key: 'tosyaDm', region: province('kastamonu') },
  { key: 'velimeseTm', region: province('istanbul') },
  { key: 'gelisimUniversity', region: province('istanbul') },
  { key: 'dentalHospital', region: province('aydin') },
  { key: 'salihliTreatment', region: province('manisa') },
  { key: 'gesEnhDm', region: province('eskisehir') },
  { key: 'toggTm', region: province('sivas') },
  { key: 'kusadasiHotel', region: province('aydin') },
  { key: 'posofBotas', region: province('ardahan') },
  { key: 'kizilayBloodCentre', region: province('ankara') },
  { key: 'inkosaToki', region: province('hatay') },
  { key: 'sultanGes', region: province('eskisehir') },
  // 3. sayfa (öncekilerde geçenler çıkarıldı)
  { key: 'siirtAirport', region: province('siirt') },
  { key: 'ermadenGes', region: province('manisa') },
  { key: 'kocOto', region: province('istanbul') },
  { key: 'cedidToki', region: province('kocaeli') },
  { key: 'selcukAquapark', region: province('izmir') },
  { key: 'kirikhanToki', region: province('hatay') },
  { key: 'oedasDm', region: UNLOCATED },
  { key: 'edvanFactory', region: province('balikesir') },
  { key: 'manisaGes', region: province('manisa') },
  { key: 'bahceEnh', region: province('osmaniye') },
  { key: 'malatyaToki', region: province('malatya') },
  { key: 'engineerBattalion', region: province('izmir') },
  { key: 'sereflikochisarFeed', region: province('ankara') },
  { key: 'kesanPumping', region: province('edirne') },
  { key: 'kirikkaleGes', region: province('kirikkale') },
  { key: 'osymTm', region: province('ankara') },
  { key: 'bahcesehirTm', region: province('istanbul') },
  { key: 'nokselGes', region: UNLOCATED },
  { key: 'kinikGes', region: province('izmir') },
  { key: 'sanusGes', region: province('ankara') },
  { key: 'eskisehirOsb', region: province('eskisehir') },
  { key: 'merkezAnkara', region: province('ankara') },
] as const satisfies readonly { key: string; region: ReferenceRegion }[];

export type Reference = (typeof REFERENCES)[number];
export type ReferenceKey = Reference['key'];

/** Haritadaki bölge: il, yurt dışındaki ülke ya da konumu belirtilmeyenler. */
export type RegionKey = ProvinceKey | CountryKey | 'unlocated';

export function getRegionKey(region: ReferenceRegion): RegionKey {
  if (region.kind === 'province') return region.province;
  if (region.kind === 'abroad') return region.country;
  return 'unlocated';
}

export function isProvinceKey(key: RegionKey): key is ProvinceKey {
  return key in PROVINCES;
}

export function isCountryKey(key: RegionKey): key is CountryKey {
  return key in ABROAD_COUNTRIES;
}

/** Bölgenin referansları, belgedeki sırayla. */
export const REFERENCES_BY_REGION: ReadonlyMap<RegionKey, readonly Reference[]> = (() => {
  const groups = new Map<RegionKey, Reference[]>();
  for (const reference of REFERENCES) {
    const key = getRegionKey(reference.region);
    groups.set(key, [...(groups.get(key) ?? []), reference]);
  }
  return groups;
})();

/** Referans bulunan il sayısı ve (Türkiye dahil) ülke sayısı. */
export function countRegions() {
  const provinces = new Set<ProvinceKey>();
  const countries = new Set<string>();
  for (const { region } of REFERENCES) {
    if (region.kind === 'province') {
      provinces.add(region.province);
      countries.add('turkey');
    } else if (region.kind === 'abroad') countries.add(region.country);
  }
  return { provinces: provinces.size, countries: countries.size };
}
