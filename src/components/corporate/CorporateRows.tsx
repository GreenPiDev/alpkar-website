import { Link, useLocation } from 'react-router';
import { getLocaleFromPathname, localizePath } from '../../i18n/locale';
import { RichText } from '../products/RichText';
import { RollArrow } from '../ui/RollText/RollText';
import { pad } from './corporateContent';
import styles from './CorporateRows.module.css';

export type CorporateRow = {
  title?: string;
  text: string;
  /** Verilirse satırın tamamı bu dilden bağımsız yola bağlanır ve sonunda ok durur. */
  path?: string;
  /** Bağlantının ekran okuyucu adı. */
  linkLabel?: string;
};

type CorporateRowsProps = {
  items: readonly CorporateRow[];
  /**
   * `rows`: ince çizgilerle ayrılan föy satırları (geniş ekranda başlık solda, açıklama sağda).
   * `columns`: geniş ekranda iki sütuna yayılan maddeler (başlık açıklamanın üstünde).
   */
  layout?: 'rows' | 'columns';
  /** `false` ise satır başındaki sıra numarası gösterilmez, metin satırın başından başlar. */
  numbered?: boolean;
};

/**
 * Kurumsal sayfalardaki maddeler: faaliyet alanları, "Neden biz" (numaralı), misyon ve vizyon hedefleri (numarasız).
 * Başlıksız maddelerde metin büyük yazılır; metinde vurgu varsa vurgu tam renkte, gerisi soluk okunur.
 */
export function CorporateRows({ items, layout = 'rows', numbered = true }: CorporateRowsProps) {
  const locale = getLocaleFromPathname(useLocation().pathname);
  const hasLinks = items.some((item) => item.path);

  return (
    <ol className={`${styles.list} ${layout === 'columns' ? styles.columns : ''} ${hasLinks ? styles.linked : ''} ${numbered ? '' : styles.plain}`}>
      {items.map((item, index) => {
        // Bağlantı içinde başlık ve paragraf kullanılmaz, satırın adı bağlantının adıdır.
        const TitleTag = item.path ? 'span' : 'h3';
        const TextTag = item.path ? 'span' : 'p';
        const content = (
          <>
            {numbered && (
              <span className={styles.code} aria-hidden="true">
                {pad(index + 1)}
              </span>
            )}
            {item.title ? (
              <>
                <TitleTag className={styles.title}>
                  <RichText text={item.title} />
                </TitleTag>
                <TextTag className={styles.text}>
                  <RichText text={item.text} />
                </TextTag>
              </>
            ) : (
              <TextTag className={styles.statement}>
                <RichText text={item.text} />
              </TextTag>
            )}
            {hasLinks && (
              <span className={styles.arrow} aria-hidden="true">
                {item.path && <RollArrow />}
              </span>
            )}
          </>
        );

        return (
          <li key={index} className={styles.item}>
            <span className={styles.line} aria-hidden="true" data-line />
            {item.path ? (
              <Link viewTransition
                className={`${styles.row} ${styles.link}`}
                to={localizePath(item.path, locale)}
                aria-label={item.linkLabel}
                data-rise
              >
                {content}
              </Link>
            ) : (
              <div className={styles.row} data-rise>
                {content}
              </div>
            )}
          </li>
        );
      })}
    </ol>
  );
}
