/**
 * DOM öğesi olmayan tıklanabilir yüzeyler (ana sayfadaki 3D şantiyenin ürün grupları) özel imlece bu olaylarla haber
 * verir. İmleç normalde altındaki öğeye bakar; tuvalin içindeki nesneyi bilemediği için durum buradan bildirilir.
 */
export const CURSOR_INTERACTIVE_EVENT = 'cursor:interactive';

/** İmleç tıklanabilir öğenin üstündeymiş gibi büyür (vurgu renkli halka). */
export function setCursorInteractive(isInteractive: boolean) {
  window.dispatchEvent(new CustomEvent<boolean>(CURSOR_INTERACTIVE_EVENT, { detail: isInteractive }));
}

/** İmlecin yanında kısa bir etiket (üstüne gelinen ürün grubunun adı). null etiketi kaldırır. */
export const CURSOR_LABEL_EVENT = 'cursor:label';

export function setCursorLabel(text: string | null) {
  window.dispatchEvent(new CustomEvent<string | null>(CURSOR_LABEL_EVENT, { detail: text }));
}
