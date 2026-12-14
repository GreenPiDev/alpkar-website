import '../i18n/products';
import { useMemo, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { Navigate, useLocation, useParams } from 'react-router';
import { PageHero } from '../components/layout/PageHero/PageHero';
import type { ProductBlock } from '../components/products/productBlocks';
import { ProductIntro } from '../components/products/ProductIntro';
import { buildProductLayout, getFigureNumbers, toPlainText } from '../components/products/productLayout';
import { ProductOutro } from '../components/products/ProductOutro';
import { ProductRange } from '../components/products/ProductRange';
import { ProductSection } from '../components/products/ProductSection';
import { SectionRail } from '../components/ui/SectionRail/SectionRail';
import { findProduct, type ProductChild, type ProductGroup } from '../content/products';
import { getLocaleFromPathname, localizePath } from '../i18n/locale';
import styles from './ProductPage.module.css';

// Bu sayıdan az bölümü olan sayfada bölüm rayı gereksizdir.
const RAIL_MIN_SECTIONS = 3;

/** Sayfa gövdesi: gizli bloklar çıkarılır. */
function readBlocks(value: unknown): ProductBlock[] {
  return Array.isArray(value) ? (value as ProductBlock[]).filter((block) => !block.hidden) : [];
}

type ProductViewProps = {
  group: ProductGroup;
  child: ProductChild | undefined;
  entry: ProductChild;
};

function ProductView({ group, child, entry }: ProductViewProps) {
  const { t, i18n } = useTranslation('productPage');
  const sequenceRef = useRef<HTMLDivElement>(null);
  const product = t(entry.labelKey, { ns: 'common' });

  // Dil değişince görünüm baştan kurulduğu için (ProductPage'deki `key`) dil bağımlılık olarak gerekmez.
  const layout = useMemo(
    () => buildProductLayout(readBlocks(i18n.getResource(i18n.language, 'products', `pages.${entry.key}.blocks`))),
    [entry.key, i18n],
  );
  const plateSrc = layout.plate ?? entry.cover;
  const figures = useMemo(() => getFigureNumbers(layout, plateSrc), [layout, plateSrc]);
  const hasRange = !child && group.children.length > 0;
  const hasRail = layout.sections.length >= RAIL_MIN_SECTIONS;

  return (
    <>
      <PageHero title={product} className={styles.hero}>
        <ProductIntro
          group={group}
          child={child}
          product={product}
          layout={layout}
          plateSrc={plateSrc}
        />
      </PageHero>

      {hasRange && <ProductRange group={group} />}

      {layout.sections.length > 0 && (
        <div ref={sequenceRef} className={styles.sections}>
          {layout.sections.map((section, index) => (
            <ProductSection
              key={index}
              section={section}
              index={index}
              product={product}
              figures={figures}
              withRail={hasRail}
            />
          ))}
        </div>
      )}

      {hasRail && (
        <SectionRail
          sequenceRef={sequenceRef}
          items={layout.sections.map((section, index) => ({
            key: String(index),
            label: section.title ? toPlainText(section.title) : t('overview'),
          }))}
        />
      )}

      <ProductOutro entryKey={entry.key} />
    </>
  );
}

/**
 * Ürün sayfası: `/products/:slug` ve `/products/:slug/:childSlug`. Bir katalog föyü gibi kurulur:
 * hero'da künye, açılış metni ve ürün levhası; alt ürünü olan grupta ürün dizini; ardından numaralı bölümler
 * ve koyu zeminde teklif çağrısıyla sıradaki ürün. İçerik `products` çevirisindeki blok listesinden türetilir.
 */
export function ProductPage() {
  const { slug = '', childSlug } = useParams();
  const { i18n } = useTranslation();
  const locale = getLocaleFromPathname(useLocation().pathname);
  const product = findProduct(slug, childSlug);

  if (!product) return <Navigate to={localizePath('/', locale)} replace />;

  // Ürünler arası geçişte ve dil değişiminde sayfa baştan kurulur: SplitText ve ScrollTrigger'lar yeni metinle yenilenir.
  return <ProductView key={`${product.entry.key}-${i18n.language}`} {...product} />;
}
