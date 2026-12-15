import { type KeyboardEvent, useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useLocation } from 'react-router';
import { PRODUCT_IMAGES } from '../../../../content/productImages';
import { getProductPath } from '../../../../content/products';
import type { SiteProduct, SiteProductEntry } from '../../../../content/siteProducts';
import { useIsMobilePortrait } from '../../../../hooks/useDevice';
import { getLocaleFromPathname, localizePath } from '../../../../i18n/locale';
import { readBlocks } from '../../../products/productBlocks';
import { RichText } from '../../../products/RichText';
import { RollArrow, RollText } from '../../../ui/RollText/RollText';
import type { FrameInset } from '../site/SiteCanvas';
import styles from './SiteProductPanel.module.css';

const NO_INSET: FrameInset = { right: 0, bottom: 0 };

type SiteProductPanelProps = {
  id: string;
  entries: readonly SiteProductEntry[];
  selected: SiteProduct | null;
  onClose: () => void;
  onNavigate: (key: SiteProduct) => void;
  /** Pencerenin sahneden kapladığı pay: kamera seçili grubu kalan alanın ortasına alır. */
  onInsetChange: (inset: FrameInset) => void;
};

function pad(value: number) {
  return String(value).padStart(2, '0');
}

/** Ürün sayfasının ilk paragrafı (`products` çeviri dosyası, sayfa gövdesi). */
function useLead(groupKey: string | null, isOpen: boolean) {
  const { i18n } = useTranslation();
  const [isReady, setIsReady] = useState(() => i18n.hasResourceBundle(i18n.language, 'products'));

  // Ürün metinleri uzun olduğu için ana pakette değil, pencere ilk açılınca ürün sayfasının parçasıyla iner.
  useEffect(() => {
    if (!isOpen || isReady) return;
    let cancelled = false;
    void import('../../../../i18n/products').then(() => {
      if (!cancelled) setIsReady(true);
    });
    return () => {
      cancelled = true;
    };
  }, [isOpen, isReady]);

  if (!isReady || !groupKey) return { isReady, lead: null };
  const blocks = readBlocks(i18n.getResource(i18n.language, 'products', `pages.${groupKey}.blocks`));
  const paragraph = blocks.find((block) => block.type === 'paragraph');
  return { isReady, lead: paragraph?.type === 'paragraph' ? paragraph.text : null };
}

/**
 * Şantiyede seçilen ürün grubunun penceresi. Geniş ekranda sağdan, dik telefonda alttan gelir. Koyu zemin, üst
 * kenarında vurgu renginde "akım" hattı (referans haritasının penceresiyle aynı dil): sıra numarası, grubun adı,
 * üretici görseli, ürün sayfasının ilk paragrafı, alt ürünlerin bağlantıları; altta ürün grubu sayfasına bağlantı ve
 * önceki/sonraki grup. Kapanırken son içeriğiyle çekilir. Açılınca odak başlığa geçer, Esc kapatır.
 */
export function SiteProductPanel({ id, entries, selected, onClose, onNavigate, onInsetChange }: SiteProductPanelProps) {
  const { t, i18n } = useTranslation('home');
  const { t: tCommon } = useTranslation();
  const locale = getLocaleFromPathname(useLocation().pathname);
  const isSheet = useIsMobilePortrait();
  const titleId = useId();
  const panelRef = useRef<HTMLElement>(null);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const isOpen = selected !== null;

  // Kapanırken son grubun içeriği yerinde kalır, pencere onunla çekilir.
  const [shown, setShown] = useState(selected);
  if (selected !== null && selected !== shown) setShown(selected);
  const index = entries.findIndex(({ key }) => key === shown);
  const entry = index >= 0 ? entries[index] : null;
  const { isReady, lead } = useLead(entry?.group.key ?? null, isOpen);

  // Kapalıyken açılınca odak başlığa geçer (gruptan gruba geçerken odak bulunduğu düğmede kalır).
  const wasOpen = useRef(false);
  useEffect(() => {
    if (isOpen && !wasOpen.current) titleRef.current?.focus({ preventScroll: true });
    wasOpen.current = isOpen;
  }, [isOpen]);

  // Pencerenin kapladığı pay: yerleşim değerleriyle (hareket sırasındaki dönüşüm sayılmaz) ölçülür.
  useLayoutEffect(() => {
    const panel = panelRef.current;
    const stage = panel?.offsetParent;
    if (!panel || !(stage instanceof HTMLElement)) return;
    const measure = () => {
      if (!isOpen) onInsetChange(NO_INSET);
      else if (isSheet) onInsetChange({ right: 0, bottom: Math.max(0, stage.clientHeight - panel.offsetTop) });
      else onInsetChange({ right: Math.max(0, stage.clientWidth - panel.offsetLeft), bottom: 0 });
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(panel);
    observer.observe(stage);
    return () => observer.disconnect();
  }, [isOpen, isSheet, onInsetChange]);

  const handleKeyDown = (event: KeyboardEvent<HTMLElement>) => {
    if (event.key !== 'Escape') return;
    event.stopPropagation();
    onClose();
  };

  const step = (offset: number) => {
    if (index < 0) return;
    onNavigate(entries[(index + offset + entries.length) % entries.length].key);
  };

  const group = entry?.group;
  const name = group ? tCommon(group.labelKey) : '';
  const cover = group?.cover ?? null;
  const coverMeta = cover ? PRODUCT_IMAGES[cover] : undefined;

  return (
    <aside
      ref={panelRef}
      id={id}
      className={styles.panel}
      data-open={isOpen}
      data-layout={isSheet ? 'sheet' : 'side'}
      aria-labelledby={titleId}
      inert={!isOpen}
      onKeyDown={handleKeyDown}
    >
      {group && (
        // Grup değişince içerik yeniden kurulur ve kısa bir girişle gelir.
        <div key={group.key} className={styles.content}>
          <header className={styles.head}>
            <p className={styles.meta}>
              <span className={styles.counter}>
                {t('hero.site.panel.counter', { current: pad(index + 1), total: pad(entries.length) })}
              </span>
              <span>{t('hero.site.panel.label')}</span>
            </p>
            <h2 ref={titleRef} id={titleId} className={styles.title} tabIndex={-1}>
              {name}
            </h2>
            <button type="button" className={styles.close} aria-label={t('hero.site.panel.close')} onClick={onClose}>
              <span className={styles.closeIcon} aria-hidden="true" />
            </button>
          </header>

          <div className={styles.body} data-lenis-prevent>
            {cover && (
              <figure className={styles.plate}>
                <img
                  className={styles.image}
                  src={cover}
                  width={coverMeta?.width}
                  height={coverMeta?.height}
                  alt={t('hero.site.panel.image', { name })}
                  decoding="async"
                />
              </figure>
            )}
            {lead ? (
              <p className={styles.lead}>
                <RichText text={lead} />
              </p>
            ) : (
              !isReady && (
                <p className={styles.loading} role="status">
                  {t('hero.site.panel.loading')}
                </p>
              )
            )}
            {group.children.length > 0 && (
              <section className={styles.children} aria-labelledby={`${titleId}-children`}>
                <h3 id={`${titleId}-children`} className={styles.childrenTitle}>
                  {t('hero.site.panel.products')}
                </h3>
                <ul className={styles.childList}>
                  {group.children.map((child) => (
                    <li key={child.key}>
                      <Link viewTransition className={styles.childLink} to={localizePath(getProductPath(group, child), locale)}>
                        <span className={styles.childName}>{tCommon(child.labelKey)}</span>
                        <RollArrow />
                      </Link>
                    </li>
                  ))}
                </ul>
              </section>
            )}
          </div>

          <footer className={styles.foot}>
            <Link viewTransition className={styles.cta} to={localizePath(getProductPath(group), locale)}>
              <RollText text={t('hero.site.panel.explore').toLocaleUpperCase(i18n.language)} />
              <RollArrow />
            </Link>
            <div className={styles.steps}>
              <button type="button" className={styles.step} aria-label={t('hero.site.panel.previous')} onClick={() => step(-1)}>
                <StepIcon direction="previous" />
              </button>
              <button type="button" className={styles.step} aria-label={t('hero.site.panel.next')} onClick={() => step(1)}>
                <StepIcon direction="next" />
              </button>
            </div>
          </footer>
        </div>
      )}
    </aside>
  );
}

function StepIcon({ direction }: { direction: 'previous' | 'next' }) {
  return (
    <svg className={styles.stepIcon} data-direction={direction} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M4 12h15M13 6l6 6-6 6" stroke="currentColor" strokeWidth="1.75" />
    </svg>
  );
}
