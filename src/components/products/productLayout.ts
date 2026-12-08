import type { ProductBlock } from './productBlocks';

export type ProductImageBlock = Extract<ProductBlock, { type: 'image' }>;
export type ProductListBlock = Extract<ProductBlock, { type: 'list' }>;

/** Bölüm içindeki alt başlıklı parça. Alt başlıksız parçada `heading` null'dır. */
export type ProductSectionGroup = {
  heading: string | null;
  blocks: ProductBlock[];
};

export type ProductSectionData = {
  /** Başlıksız bölüm (çoğunlukla girişin devamı) arayüzde "Genel bakış" adını alır. */
  title: string | null;
  groups: ProductSectionGroup[];
};

export type ProductLayout = {
  /** Sayfanın başındaki başlık: hero'da sayfa adının altındaki cümle olur. */
  eyebrow: string | null;
  lead: string | null;
  /** Girişi sürdüren paragraflar. */
  support: string[];
  /** Girişteki ilk ürün görseli. Yoksa sayfa kapak görselini kullanır. */
  plate: string | null;
  sections: ProductSectionData[];
};

const TAG = /<[^>]+>/g;

/** Rich text etiketlerini atar: bölüm rayı ve ölçümler için düz metin. */
export function toPlainText(text: string): string {
  return text.replace(TAG, '').replace(/\s+/g, ' ').trim();
}

function toGroups(blocks: ProductBlock[]): ProductSectionGroup[] {
  const groups: ProductSectionGroup[] = [];

  for (const block of blocks) {
    if (block.type === 'heading') {
      groups.push({ heading: block.text, blocks: [] });
      continue;
    }
    if (groups.length === 0) groups.push({ heading: null, blocks: [] });
    groups[groups.length - 1].blocks.push(block);
  }

  return groups.filter((group) => group.heading !== null || group.blocks.length > 0);
}

/**
 * Kaynak sitedeki düz blok listesini sayfa düzenine çevirir. Metinlere dokunmaz, yalnızca gruplar:
 * - Baştaki başlık, ilk paragraf ve onu izleyen paragraflar hero'ya geçer. Girişteki ilk görsel ürün levhası olur.
 * - Kalan bloklar ayırıcılardan ve en üst seviye başlıklardan bölümlere ayrılır. Bölümün ilk başlığı bölüm adıdır,
 *   sonraki başlıklar bölüm içinde alt başlık olur.
 */
export function buildProductLayout(source: readonly ProductBlock[]): ProductLayout {
  let index = 0;
  let eyebrow: string | null = null;
  let lead: string | null = null;

  const first = source[index];
  if (first?.type === 'heading') {
    eyebrow = first.text;
    index += 1;
  }
  const second = source[index];
  if (second?.type === 'paragraph') {
    lead = second.text;
    index += 1;
  }

  const rest = source.slice(index);

  // Giriş bölgesi ilk başlığa, listeye veya ayırıcıya kadardır. Oradaki ilk görsel levhaya taşınır.
  let plate: string | null = null;
  for (let position = 0; position < rest.length; position += 1) {
    const block = rest[position];
    if (block.type === 'heading' || block.type === 'list' || block.type === 'divider') break;
    if (block.type === 'image' && block.src) {
      plate = block.src;
      rest.splice(position, 1);
      break;
    }
  }

  const support: string[] = [];
  while (rest[0]?.type === 'paragraph') {
    const block = rest.shift();
    if (block?.type === 'paragraph') support.push(block.text);
  }

  const headingLevels = rest.flatMap((block) => (block.type === 'heading' ? [block.level] : []));
  const topLevel = headingLevels.length > 0 ? Math.min(...headingLevels) : Number.POSITIVE_INFINITY;

  const raw: { title: string | null; blocks: ProductBlock[] }[] = [];
  let current: (typeof raw)[number] | null = null;

  for (const block of rest) {
    if (block.type === 'divider') {
      current = null;
      continue;
    }
    if (block.type === 'image' && !block.src) continue;

    const isEmpty = current !== null && current.title === null && current.blocks.length === 0;

    if (block.type === 'heading' && (current === null || isEmpty)) {
      if (current === null) {
        current = { title: null, blocks: [] };
        raw.push(current);
      }
      current.title = block.text;
      continue;
    }

    // Ayırıcı olmayan sayfalarda en üst seviye başlık yeni bölüm açar.
    if (block.type === 'heading' && block.level <= topLevel) {
      current = { title: block.text, blocks: [] };
      raw.push(current);
      continue;
    }

    if (current === null) {
      current = { title: null, blocks: [] };
      raw.push(current);
    }
    current.blocks.push(block);
  }

  const sections = raw
    .filter((section) => section.blocks.length > 0 || section.title !== null)
    .map(({ title, blocks }) => ({ title, groups: toGroups(blocks) }));

  return { eyebrow, lead, support, plate, sections };
}

/** Görsellerin sayfadaki sırası: levha 1, gövdedeki görseller onu izler. Şekil numaraları buradan gelir. */
export function getFigureNumbers(layout: ProductLayout, plateSrc: string | null): Map<string, number> {
  const numbers = new Map<string, number>();
  if (plateSrc) numbers.set(plateSrc, 1);

  for (const section of layout.sections) {
    for (const group of section.groups) {
      for (const block of group.blocks) {
        if (block.type === 'image' && !numbers.has(block.src)) numbers.set(block.src, numbers.size + 1);
      }
    }
  }

  return numbers;
}
