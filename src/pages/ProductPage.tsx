import '../i18n/products';
import { useTranslation } from 'react-i18next';
import { Link, Navigate, useLocation, useParams } from 'react-router';
import { PageHero } from '../components/layout/PageHero/PageHero';
import type { ProductBlock } from '../components/products/productBlocks';
import { RichText } from '../components/products/RichText';
import { findProduct, getProductPath } from '../content/products';
import { getLocaleFromPathname, localizePath } from '../i18n/locale';
import styles from './ProductPage.module.css';

function readBlocks(value: unknown): ProductBlock[] {
  return Array.isArray(value) ? (value as ProductBlock[]) : [];
}

/**
 * Ürün sayfası: `/products/:slug` ve `/products/:slug/:childSlug`.
 * Alt ürünü olan grup sayfası alt ürünlerin listesini, diğerleri kaynak sitedeki içeriği gösterir.
 * Stil işi sonraya bırakıldı: yapı ve veri tamam, görünüm geçici.
 */
export function ProductPage() {
  const { slug = '', childSlug } = useParams();
  const { t, i18n } = useTranslation();
  const locale = getLocaleFromPathname(useLocation().pathname);
  const product = findProduct(slug, childSlug);

  if (!product) return <Navigate to={localizePath('/', locale)} replace />;

  const { group, child, entry } = product;
  const blocks = readBlocks(i18n.getResource(i18n.language, 'products', `pages.${entry.key}.blocks`));

  return (
    <>
      <PageHero title={t(entry.labelKey)} />
      <section className={styles.content} data-surface="light" aria-label={t(entry.labelKey)}>
        {!child && group.children.length > 0 && (
          <ul className={styles.children}>
            {group.children.map((item) => (
              <li key={item.key}>
                <Link to={localizePath(getProductPath(group, item), locale)}>
                  {item.cover && <img src={item.cover} alt="" loading="lazy" />}
                  <span>{t(item.labelKey)}</span>
                </Link>
              </li>
            ))}
          </ul>
        )}

        {blocks.map((block, index) => {
          switch (block.type) {
            case 'heading': {
              const Tag = `h${Math.min(Math.max(block.level, 2), 6)}` as 'h2';
              return (
                <Tag key={index}>
                  <RichText text={block.text} />
                </Tag>
              );
            }
            case 'paragraph':
              return (
                <p key={index}>
                  <RichText text={block.text} />
                </p>
              );
            case 'list': {
              const List = block.ordered ? 'ol' : 'ul';
              return (
                <List key={index}>
                  {block.items.map((item, itemIndex) => (
                    <li key={itemIndex}>
                      <RichText text={item} />
                    </li>
                  ))}
                </List>
              );
            }
            case 'image':
              return block.src ? (
                <img key={index} className={styles.image} src={block.src} alt={block.alt || t(entry.labelKey)} loading="lazy" />
              ) : null;
            case 'divider':
              return <hr key={index} />;
          }
        })}
      </section>
    </>
  );
}
