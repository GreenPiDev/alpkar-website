import type { i18n as I18n } from 'i18next';

/** Kapsamdaki bir iş kolu: başlık, açıklama, kalemler ve isteğe bağlı sonuç cümlesi. Metinler `RichText` biçimindedir. */
export type ServiceScope = {
  title: string;
  text: string;
  items: string[];
  note?: string;
};

/** "Neden biz" maddesi. Kaynakta bazı sayfaların maddeleri başlıksızdır. */
export type ServiceStrength = {
  title?: string;
  text: string;
};

/** `services` çeviri dosyasındaki bir hizmet sayfasının gövdesi. */
export type ServiceContent = {
  lead: string;
  context: { title: string; text: string };
  scope: ServiceScope[];
  /** Yalnızca malzeme tedarikinde: hizmet verilen sektörler. */
  sectors?: { title: string; items: string[] };
  strengths: { title: string; items: ServiceStrength[] };
  closing: { title?: string; text: string };
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function isStringArray(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((item) => typeof item === 'string');
}

function isScope(value: unknown): value is ServiceScope {
  return (
    isRecord(value) &&
    typeof value.title === 'string' &&
    typeof value.text === 'string' &&
    isStringArray(value.items) &&
    (value.note === undefined || typeof value.note === 'string')
  );
}

function isStrength(value: unknown): value is ServiceStrength {
  return isRecord(value) && typeof value.text === 'string' && (value.title === undefined || typeof value.title === 'string');
}

function isServiceContent(value: unknown): value is ServiceContent {
  if (!isRecord(value)) return false;
  const { lead, context, scope, sectors, strengths, closing } = value;
  return (
    typeof lead === 'string' &&
    isRecord(context) &&
    typeof context.title === 'string' &&
    typeof context.text === 'string' &&
    Array.isArray(scope) &&
    scope.every(isScope) &&
    (sectors === undefined || (isRecord(sectors) && typeof sectors.title === 'string' && isStringArray(sectors.items))) &&
    isRecord(strengths) &&
    typeof strengths.title === 'string' &&
    Array.isArray(strengths.items) &&
    strengths.items.every(isStrength) &&
    isRecord(closing) &&
    typeof closing.text === 'string' &&
    (closing.title === undefined || typeof closing.title === 'string')
  );
}

/** Hizmet sayfasının gövdesini aktif dilden okur. Yapısı bozuksa null döner (çeviri dosyası hatası). */
export function readServiceContent(i18n: I18n, key: string): ServiceContent | null {
  const value: unknown = i18n.getResource(i18n.language, 'services', `pages.${key}`);
  return isServiceContent(value) ? value : null;
}

export function pad(value: number): string {
  return String(value).padStart(2, '0');
}

/** Kapsam bölümünün adres çapası: `#scope-1`. Hero'daki şema bu adreslere atlar. */
export function getScopeId(index: number): string {
  return `scope-${index + 1}`;
}
