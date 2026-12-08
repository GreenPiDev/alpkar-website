/** `products` çeviri dosyasındaki sayfa gövdesi blokları. Metinler `RichText` biçimindedir. */
export type ProductBlock =
  | { type: 'heading'; level: 1 | 2 | 3 | 4 | 5 | 6; text: string }
  | { type: 'paragraph'; text: string }
  | { type: 'list'; ordered: boolean; items: string[] }
  | { type: 'image'; src: string; alt: string; align: 'left' | 'right' | 'none' }
  | { type: 'divider' };
