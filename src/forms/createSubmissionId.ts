/**
 * Gönderim kimliği olarak RFC 4122 sürüm 4 UUID üretir (sunucuda Resend'in tekrar gönderim anahtarıdır).
 * `crypto.randomUUID` yalnızca güvenli bağlamda (HTTPS, localhost) ve iOS 15.4 sonrasında vardır:
 * telefondan yerel ağ adresiyle açılan geliştirme sunucusunda tanımsızdır. `getRandomValues` her bağlamda bulunur.
 */
export function createSubmissionId(): string {
  if (typeof crypto.randomUUID === 'function') return crypto.randomUUID();

  const bytes = crypto.getRandomValues(new Uint8Array(16));
  // Sürüm (4) ve varyant (10xx) bitleri.
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}
