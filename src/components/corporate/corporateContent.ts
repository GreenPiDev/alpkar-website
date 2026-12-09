import type { i18n as I18n } from 'i18next';
import type { CorporatePageKey } from '../../content/corporate';

/** Başlıklı madde (faaliyet alanı, "Neden biz" maddesi). Metinler `RichText` biçimindedir. */
export type CorporateItem = { title: string; text: string };

/** Sayfanın sonundaki beyan: imzalı kapanış cümlesi. */
export type CorporateClosing = { title?: string; text: string };

export type AboutContent = {
  lead: string;
  text: string;
  story: { title: string; statement: string; text: string };
  fields: { title: string; text: string; items: CorporateItem[] };
  strengths: { title: string; items: CorporateItem[] };
  compass: { vision: CorporateItem; mission: CorporateItem };
  closing: CorporateClosing;
};

/** Misyon ya da vizyon: açılış beyanı ve hedef listesi. */
export type CorporateChapter = {
  title: string;
  statement: string;
  listTitle: string;
  items: string[];
};

export type MissionVisionContent = {
  chapters: CorporateChapter[];
  closing: CorporateClosing;
};

/** Bir değer: adı, onu özetleyen tek cümle ve açıklaması. */
export type CorporateValue = { name: string; motto: string; text: string };

export type ValuesContent = {
  lead: string;
  text: string;
  items: CorporateValue[];
  closing: CorporateClosing;
};

type Guard<T> = (value: unknown) => value is T;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function isString(value: unknown): value is string {
  return typeof value === 'string';
}

function isArrayOf<T>(value: unknown, guard: Guard<T>): value is T[] {
  return Array.isArray(value) && value.every(guard);
}

// Verilen alanların hepsi metin olan bir nesne mi? Diğer alanlar ayrıca denetlenir.
function hasStrings(value: unknown, keys: readonly string[]): value is Record<string, unknown> {
  return isRecord(value) && keys.every((key) => isString(value[key]));
}

const isItem: Guard<CorporateItem> = (value): value is CorporateItem => hasStrings(value, ['title', 'text']);

const isClosing: Guard<CorporateClosing> = (value): value is CorporateClosing =>
  hasStrings(value, ['text']) && (value.title === undefined || isString(value.title));

const isChapter: Guard<CorporateChapter> = (value): value is CorporateChapter =>
  hasStrings(value, ['title', 'statement', 'listTitle']) && isArrayOf(value.items, isString);

const isValue: Guard<CorporateValue> = (value): value is CorporateValue => hasStrings(value, ['name', 'motto', 'text']);

const isAbout: Guard<AboutContent> = (value): value is AboutContent => {
  if (!hasStrings(value, ['lead', 'text'])) return false;
  const { story, fields, strengths, compass, closing } = value;
  return (
    hasStrings(story, ['title', 'statement', 'text']) &&
    hasStrings(fields, ['title', 'text']) &&
    isArrayOf(fields.items, isItem) &&
    hasStrings(strengths, ['title']) &&
    isArrayOf(strengths.items, isItem) &&
    isRecord(compass) &&
    isItem(compass.vision) &&
    isItem(compass.mission) &&
    isClosing(closing)
  );
};

const isMissionVision: Guard<MissionVisionContent> = (value): value is MissionVisionContent =>
  isRecord(value) && isArrayOf(value.chapters, isChapter) && isClosing(value.closing);

const isValues: Guard<ValuesContent> = (value): value is ValuesContent =>
  hasStrings(value, ['lead', 'text']) &&
  isArrayOf(value.items, isValue) &&
  isClosing(value.closing);

type CorporateContentMap = {
  about: AboutContent;
  missionVision: MissionVisionContent;
  values: ValuesContent;
};

const GUARDS: { [Key in CorporatePageKey]: Guard<CorporateContentMap[Key]> } = {
  about: isAbout,
  missionVision: isMissionVision,
  values: isValues,
};

/** Kurumsal sayfanın gövdesini aktif dilden okur. Yapısı bozuksa null döner (çeviri dosyası hatası). */
export function readCorporateContent<Key extends CorporatePageKey>(i18n: I18n, key: Key): CorporateContentMap[Key] | null {
  const value: unknown = i18n.getResource(i18n.language, 'corporate', `pages.${key}`);
  const guard: Guard<CorporateContentMap[Key]> = GUARDS[key];
  return guard(value) ? value : null;
}

export function pad(value: number): string {
  return String(value).padStart(2, '0');
}
