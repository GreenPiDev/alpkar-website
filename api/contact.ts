/**
 * İletişim formu: isteği tarayıcıdaki şemayla yeniden doğrular, mesajı Resend ile firmaya e-posta olarak gönderir.
 * Veri hiçbir yerde saklanmaz.
 *
 * Ortam değişkenleri (Vercel > Project > Settings > Environment Variables):
 * - RESEND_API_KEY: Resend API anahtarı.
 * - CONTACT_TO_EMAIL: Mesajların gideceği adres. Birden fazlaysa virgülle ayrılır.
 * - CONTACT_FROM_EMAIL: Gönderen, Resend'de doğrulanmış alan adından olmalı. Örn: "Alpkar Enerji <form@alanadi.com.tr>".
 */
import { contactRequestSchema, type ContactResponse } from '../src/forms/contactSchema.js';
import trContact from '../src/locales/tr/contact.json' with { type: 'json' };

const RESEND_ENDPOINT = 'https://api.resend.com/emails';
// Form alanlarının sınırları toplamının rahatça üstünde, kötü niyetli büyük gövdeleri keser.
const MAX_BODY_LENGTH = 20_000;

function reply(status: number, body: ContactResponse, headers?: Record<string, string>): Response {
  return Response.json(body, { status, headers });
}

/** `{{ad}}` biçimindeki yer tutucuları doldurur. Sunucuda i18next yüklenmez. */
function interpolate(template: string, values: Record<string, string>): string {
  return template.replace(/\{\{(\w+)\}\}/g, (match, key: string) => values[key] ?? match);
}

// E-postayı firma okur, bu yüzden etiketler formun dilinden bağımsız olarak Türkçedir.
const { fields, topics, consent } = trContact.form;

export default {
  async fetch(request: Request): Promise<Response> {
    if (request.method !== 'POST') return reply(405, { ok: false, error: 'method' }, { Allow: 'POST' });

    const { RESEND_API_KEY, CONTACT_TO_EMAIL, CONTACT_FROM_EMAIL } = process.env;
    if (!RESEND_API_KEY || !CONTACT_TO_EMAIL || !CONTACT_FROM_EMAIL) {
      console.error('İletişim formu: RESEND_API_KEY, CONTACT_TO_EMAIL veya CONTACT_FROM_EMAIL tanımlı değil.');
      return reply(500, { ok: false, error: 'config' });
    }

    const raw = await request.text();
    if (raw.length > MAX_BODY_LENGTH) return reply(413, { ok: false, error: 'payload' });

    let payload: unknown;
    try {
      payload = JSON.parse(raw);
    } catch {
      return reply(400, { ok: false, error: 'payload' });
    }

    const parsed = contactRequestSchema.safeParse(payload);
    if (!parsed.success) return reply(400, { ok: false, error: 'validation' });

    const data = parsed.data;
    // Bot tuzağı doluysa bot başarılı sansın, e-posta gönderilmez.
    if (data.website !== '') return reply(200, { ok: true });

    const topic = data.topic ? topics[data.topic] : null;
    const text = [
      `${trContact.form.topicLegend}: ${topic ?? '-'}`,
      `${fields.name.label}: ${data.name}`,
      `${fields.company.label}: ${data.company || '-'}`,
      `${fields.email.label}: ${data.email}`,
      `${fields.phone.label}: ${data.phone || '-'}`,
      `${trContact.mail.language}: ${data.locale.toUpperCase()}`,
      '',
      `${fields.message.label}:`,
      data.message,
      '',
      `✓ ${consent}`,
    ].join('\n');

    const response = await fetch(RESEND_ENDPOINT, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${RESEND_API_KEY}`,
        'Content-Type': 'application/json',
        // Aynı gönderim tekrarlanırsa Resend ikinci e-postayı göndermez.
        'Idempotency-Key': `contact/${data.submissionId}`,
      },
      body: JSON.stringify({
        from: CONTACT_FROM_EMAIL,
        to: CONTACT_TO_EMAIL.split(',').map((address) => address.trim()),
        // "Yanıtla" doğrudan formu dolduran kişiye gider.
        reply_to: [data.email],
        subject: topic
          ? interpolate(trContact.mail.subject, { topic, name: data.name })
          : interpolate(trContact.mail.subjectNoTopic, { name: data.name }),
        text,
      }),
    });

    if (!response.ok) {
      console.error(`İletişim formu: Resend ${response.status} döndü.`, await response.text());
      return reply(502, { ok: false, error: 'delivery' });
    }

    return reply(200, { ok: true });
  },
};
