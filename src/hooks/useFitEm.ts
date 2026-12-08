import { type RefObject, useLayoutEffect } from 'react';

// Ölçüm farkları metni kenara değdirmesin diye küçük bir pay bırakılır.
const FIT_MARGIN = 1.03;

/** Metnin `em` cinsinden genişliği (harf aralığı dahil). */
function measureEm(context: CanvasRenderingContext2D, element: HTMLElement, text: string): number {
  const { fontSize, letterSpacing } = getComputedStyle(element);
  const spacingEm = letterSpacing === 'normal' ? 0 : parseFloat(letterSpacing) / parseFloat(fontSize);
  return context.measureText(text).width / 100 + Array.from(text).length * spacingEm;
}

/**
 * Tek satırlık metinlerin en genişinin `em` cinsinden genişliğini ölçer ve öğeye `--fit-em` olarak yazar.
 * CSS bununla yazı boyunu kabın genişliğine göre hesaplar, satırlar hiçbir genişlikte kırılmaz:
 * `font-size: min(var(--text-…), calc(100cqw / var(--fit-em)))` (kap `container-type: inline-size` taşır).
 * Satırlar `white-space: nowrap` ile yazılmalıdır.
 */
export function useFitEm(ref: RefObject<HTMLElement | null>, lines: readonly string[]) {
  const key = lines.join('\n');

  useLayoutEffect(() => {
    const element = ref.current;
    if (!element) return;

    let isCancelled = false;
    const texts = key.split('\n');
    const { fontWeight, fontFamily } = getComputedStyle(element);

    const applyFit = () => {
      const context = document.createElement('canvas').getContext('2d');
      if (!context || isCancelled) return;

      context.font = `${fontWeight} 100px ${fontFamily}`;
      const em = Math.max(...texts.map((text) => measureEm(context, element, text)));
      element.style.setProperty('--fit-em', String(em * FIT_MARGIN));
    };

    applyFit();
    // Doğrudan açılışta font sonradan iner, ölçüm gerçek fontla yenilenir.
    document.fonts.load(`${fontWeight} 1em ${fontFamily}`, key).then(applyFit, () => undefined);

    return () => {
      isCancelled = true;
    };
  }, [ref, key]);
}
