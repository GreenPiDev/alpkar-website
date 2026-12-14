import { type RefObject, useEffect, useLayoutEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { gsap, useGSAP } from '../../../../animations/gsap';
import type { SiteProduct, SiteProductEntry } from '../../../../content/siteProducts';
import { useIsMobile, usePrefersReducedMotion } from '../../../../hooks/useDevice';
import styles from './SiteBar.module.css';

/** Telefondaki bandın hızı (piksel/sn). */
const MARQUEE_SPEED = 38;

type SiteBarProps = {
  entries: readonly SiteProductEntry[];
  selected: SiteProduct | null;
  /** Ürün grubu penceresinin kimliği (`aria-controls`). */
  panelId: string;
  /** Seçili butona yeniden basınca seçim kalkar (null). */
  onSelect: (key: SiteProduct | null) => void;
  /** Fareyle üstüne gelince ya da klavye odağında grup, ayrılınca null: sahnede grup vurgulanır. */
  onPreview: (key: SiteProduct | null) => void;
  /** Telefondaki turun o an vurguladığı grup: butonu da aynı biçimde yanar. */
  tourKey: SiteProduct | null;
  /** Bant akarken grupları, bantta görünür ve sağdan girmekte olandan başlayarak sıralayan işlev (tur sırayı buradan alır). */
  rankRef: RefObject<(() => SiteProduct[]) | null>;
  /** Asıl (klavyeyle erişilen) butonlar: pencere kapanınca odak buraya döner. */
  buttonsRef: RefObject<Map<SiteProduct, HTMLButtonElement>>;
};

/**
 * Şantiyedeki ürün gruplarının butonları: sahnenin alt kenarında, sağa yaslı tek satır. Tek hat şeması gibi
 * çizilir (hizmet sayfalarının dili, Ergü'deki kutulu butonlardan ayrışsın diye; kullanıcı isteği, 14 Aralık 2026):
 * boydan boya bir bara, her grup üstünde bir fider düğümü, düğümün üstünde sıra kodu, altında adı. Fareyle üstüne gelince grup sahnede vurgulanır, tıklayınca seçilir (pencere açılır), seçiliye yeniden
 * basınca kapanır. Dar ekranda satır yatay kayar; telefonda butonlar bant gibi sürekli sola akar, parmak basılıyken
 * durur (hareket azaltmada kayan satır kalır).
 */
export function SiteBar({ entries, selected, panelId, onSelect, onPreview, tourKey, rankRef, buttonsRef }: SiteBarProps) {
  const { t, i18n } = useTranslation('home');
  const { t: tCommon } = useTranslation();
  const isMobile = useIsMobile();
  const reducedMotion = usePrefersReducedMotion();
  const rootRef = useRef<HTMLDivElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const isMarquee = isMobile && !reducedMotion;

  // Bant: aynı butonlar iki kez yan yana durur, iz yarı genişliği kadar sola kayıp başa sarar, dikiş görünmez.
  // Yalnızca transform. Parmak basılıyken bant durur, bırakınca devam eder.
  useGSAP(
    () => {
      const track = trackRef.current;
      if (!isMarquee || !track) return;
      const tween = gsap.to(track, { xPercent: -50, duration: track.scrollWidth / 2 / MARQUEE_SPEED, ease: 'none', repeat: -1 });
      const pause = () => tween.pause();
      const resume = () => tween.resume();
      track.addEventListener('pointerdown', pause);
      window.addEventListener('pointerup', resume);
      window.addEventListener('pointercancel', resume);
      return () => {
        track.removeEventListener('pointerdown', pause);
        window.removeEventListener('pointerup', resume);
        window.removeEventListener('pointercancel', resume);
      };
    },
    { scope: trackRef, dependencies: [isMarquee, i18n.language] },
  );

  // Tur sırası bantla eşlenir: bandın %65'ine en yakın buton önce gelir (buton yanarken sola kayıp çıkana kadar bir
  // süre görünür kalır). Bantta tam görünmeyen gruplar sona gider.
  useEffect(() => {
    const track = trackRef.current;
    if (!isMarquee || !track) return;
    rankRef.current = () => {
      const view = track.parentElement?.getBoundingClientRect();
      if (!view) return entries.map(({ key }) => key);
      const anchor = view.left + view.width * 0.65;
      const distances = new Map<SiteProduct, number>();
      track.querySelectorAll<HTMLElement>('button[data-key]').forEach((button) => {
        const box = button.getBoundingClientRect();
        const hidden = box.left < view.left || box.right > view.right ? 1e4 : 0;
        const key = button.dataset.key as SiteProduct;
        distances.set(key, Math.min(distances.get(key) ?? Infinity, Math.abs(box.left + box.width / 2 - anchor) + hidden));
      });
      return [...distances.entries()].sort((a, b) => a[1] - b[1]).map(([key]) => key);
    };
    return () => {
      rankRef.current = null;
    };
  }, [isMarquee, rankRef, entries]);

  // Şeridin yüksekliği sahneye yazılır: geniş ekranda pencere şeridin üstünde biter (tek ya da iki satır).
  useLayoutEffect(() => {
    const root = rootRef.current;
    const stage = root?.parentElement;
    if (!root || !stage) return;
    const observer = new ResizeObserver(() => stage.style.setProperty('--site-bar-space', `${root.offsetHeight}px`));
    observer.observe(root);
    return () => {
      observer.disconnect();
      stage.style.removeProperty('--site-bar-space');
    };
  }, []);

  const register = (key: SiteProduct, copy: boolean) => (element: HTMLButtonElement | null) => {
    if (copy) return;
    if (element) buttonsRef.current.set(key, element);
    else buttonsRef.current.delete(key);
  };

  const renderItems = (copy: boolean) =>
    entries.map(({ key, group }, index) => {
      // Butonda kısa ad (tek satıra sığsın), ekran okuyucuya ve pencereye tam ad.
      const name = tCommon(group.labelKey);
      const short = t(`hero.site.bar.${key}`);
      return (
        <li key={key}>
          <button
            ref={register(key, copy)}
            type="button"
            className={styles.button}
            aria-label={name}
            aria-expanded={selected === key}
            aria-controls={panelId}
            data-key={key}
            data-tour={tourKey === key}
            // Bandın ikinci kopyası yalnızca görsel devamdır: ekran okuyucu ve klavye için tek set yeter.
            tabIndex={copy ? -1 : undefined}
            onClick={() => onSelect(selected === key ? null : key)}
            onPointerEnter={(event) => event.pointerType === 'mouse' && onPreview(key)}
            onPointerLeave={(event) => event.pointerType === 'mouse' && onPreview(null)}
            onFocus={(event) => event.currentTarget.matches(':focus-visible') && onPreview(key)}
            onBlur={() => onPreview(null)}
          >
            {/* Kısa ad büyük harfle görünür, ekran okuyucuya `aria-label` tam adı olağan yazımıyla okur. */}
            <span className={styles.code} aria-hidden="true">
              {String(index + 1).padStart(2, '0')}
            </span>
            <span className={styles.node} aria-hidden="true" />
            <span className={styles.name} aria-hidden="true">
              {short.toLocaleUpperCase(i18n.language)}
            </span>
          </button>
        </li>
      );
    });

  return (
    <div ref={rootRef} className={styles.root}>
      {isMarquee ? (
        <div className={styles.marquee}>
          <div ref={trackRef} className={styles.track}>
            <ul className={styles.group} role="group" aria-label={t('hero.site.products')}>
              {renderItems(false)}
            </ul>
            <ul className={styles.group} aria-hidden="true">
              {renderItems(true)}
            </ul>
          </div>
        </div>
      ) : (
        <ul className={styles.list} role="group" aria-label={t('hero.site.products')}>
          {renderItems(false)}
        </ul>
      )}
    </div>
  );
}
