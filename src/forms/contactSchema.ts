// Ağaç sallanabilen küçük arayüz: sayfa paketine tam zod'dan belirgin biçimde az yük getirir.
import * as z from 'zod/mini';

/**
 * İletişim formunun doğrulama kuralları. Tarayıcıdaki form ve `api/contact.ts` aynı şemayı kullanır.
 * Hata mesajları metin değil koddur, ekrandaki karşılığı `contact.form.errors.*` çevirisinden gelir.
 * Bu dosya sunucuda da çalıştığı için yalnızca `zod`'a bağımlıdır.
 */

/** Konular firmanın hizmet başlıklarıdır. Etiketleri `contact.form.topics.*` çevirisindedir. */
export const CONTACT_TOPICS = ['supply', 'contracting', 'maintenance', 'engineering', 'other'] as const;

export const CONTACT_LIMITS = {
  nameMin: 2,
  nameMax: 100,
  companyMax: 120,
  emailMax: 200,
  phoneMax: 30,
  messageMin: 20,
  messageMax: 4000,
} as const;

export const CONTACT_LOCALES = ['tr', 'en'] as const;

export type ContactErrorCode =
  | 'nameRequired'
  | 'nameTooLong'
  | 'companyTooLong'
  | 'emailRequired'
  | 'emailInvalid'
  | 'emailTooLong'
  | 'phoneInvalid'
  | 'messageTooShort'
  | 'messageTooLong'
  | 'consentRequired';

// Ad, e-posta konusu satırına girer, satır sonu kabul edilmez.
const SINGLE_LINE = /^[^\r\n]*$/;
// Rakam, boşluk ve yaygın ayırıcılar. Rakam sayısı ayrıca kontrol edilir.
const PHONE_CHARS = /^\+?[\d\s().-]+$/;
const PHONE_MIN_DIGITS = 7;

function error(code: ContactErrorCode) {
  return { error: code };
}

function isValidPhone(value: string): boolean {
  if (value === '') return true;
  return PHONE_CHARS.test(value) && value.replace(/\D/g, '').length >= PHONE_MIN_DIGITS;
}

// `z.trim()` değeri değiştirdiği için her zaman ilk kontroldür.
export const contactFormSchema = z.object({
  // Konu isteğe bağlıdır. Hiç seçilmeyen radyo grubu `null` verir.
  topic: z.nullish(z.enum(CONTACT_TOPICS)),
  name: z
    .string()
    .check(
      z.trim(),
      z.minLength(CONTACT_LIMITS.nameMin, error('nameRequired')),
      z.maxLength(CONTACT_LIMITS.nameMax, error('nameTooLong')),
      z.regex(SINGLE_LINE, error('nameRequired')),
    ),
  company: z
    .string()
    .check(
      z.trim(),
      z.maxLength(CONTACT_LIMITS.companyMax, error('companyTooLong')),
      z.regex(SINGLE_LINE, error('companyTooLong')),
    ),
  email: z.pipe(
    z
      .string()
      .check(
        z.trim(),
        z.minLength(1, error('emailRequired')),
        z.maxLength(CONTACT_LIMITS.emailMax, error('emailTooLong')),
      ),
    z.email(error('emailInvalid')),
  ),
  phone: z
    .string()
    .check(
      z.trim(),
      z.maxLength(CONTACT_LIMITS.phoneMax, error('phoneInvalid')),
      z.refine(isValidPhone, error('phoneInvalid')),
    ),
  message: z
    .string()
    .check(
      z.trim(),
      z.minLength(CONTACT_LIMITS.messageMin, error('messageTooShort')),
      z.maxLength(CONTACT_LIMITS.messageMax, error('messageTooLong')),
    ),
  consent: z.literal(true, error('consentRequired')),
});

/** Sunucuya giden istek: form alanları, formun dili, tekrar gönderimi önleyen kimlik ve bot tuzağı alanı. */
export const contactRequestSchema = z.extend(contactFormSchema, {
  locale: z.enum(CONTACT_LOCALES),
  submissionId: z.uuid(),
  // İnsanlar görmez, botlar doldurur. Doluysa mesaj sessizce düşürülür.
  website: z.string().check(z.maxLength(200)),
});

export type ContactFormInput = z.input<typeof contactFormSchema>;
export type ContactFormValues = z.output<typeof contactFormSchema>;
export type ContactRequest = z.input<typeof contactRequestSchema>;
export type ContactTopic = (typeof CONTACT_TOPICS)[number];

/** Sunucunun yanıtı. Hata kodu yalnızca kayıt içindir, kullanıcıya tek bir genel mesaj gösterilir. */
export type ContactResponse = { ok: true } | { ok: false; error: 'method' | 'config' | 'payload' | 'validation' | 'delivery' };
