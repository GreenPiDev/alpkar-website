/**
 * DOM öğesi olmayan tıklanabilir yüzeyler (ör. 3D sahnedeki nesneler) için imlecin tıklanabilir hali.
 * İmleç normalde altındaki öğeye bakar; tuvalin içindeki nesneyi bilemediği için durum bu olayla bildirilir.
 */
export const CURSOR_INTERACTIVE_EVENT = 'cursor:interactive';

export function setCursorInteractive(isInteractive: boolean) {
  window.dispatchEvent(new CustomEvent<boolean>(CURSOR_INTERACTIVE_EVENT, { detail: isInteractive }));
}
