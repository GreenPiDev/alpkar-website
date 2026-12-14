/**
 * `products` çeviri dosyasındaki sayfa gövdesi blokları. Metinler `RichText` biçimindedir.
 * `hidden: true` taşıyan blok gösterilmez ama dosyada saklanır (katalogda olmayan bölümler, firma isterse geri gelir).
 */
export type ProductBlock = { hidden?: boolean } & (
  | { type: 'heading'; level: 1 | 2 | 3 | 4 | 5 | 6; text: string }
  | { type: 'paragraph'; text: string }
  | { type: 'list'; ordered: boolean; items: string[] }
  | { type: 'image'; src: string; alt: string; align: 'left' | 'right' | 'none' }
  | { type: 'divider' }
);

/** Çeviri kaynağından okunan sayfa gövdesi: gizli bloklar çıkarılır. */
export function readBlocks(value: unknown): ProductBlock[] {
  return Array.isArray(value) ? (value as ProductBlock[]).filter((block) => !block.hidden) : [];
}
