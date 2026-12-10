import {
  type CSSProperties,
  type FocusEvent,
  type MouseEvent,
  type PointerEvent,
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';
import { useTranslation } from 'react-i18next';
import { REFERENCES_BY_REGION, type RegionKey } from '../../content/references';
import { MAP_VIEWBOX } from '../../content/turkeyDotMap';
import { useIsMobile } from '../../hooks/useDevice';
import { MAP_NODES, MAP_RATIO, type MapNode, nodeRadius, toPercentStyle } from './mapGeometry';
import { ReferenceMap } from './ReferenceMap';
import { ReferencePopover } from './ReferencePopover';
import { ReferenceStats } from './ReferenceStats';
import styles from './ReferenceExplorer.module.css';
import { useRegionText } from './useRegionText';

// İmleç bir noktaya bu kadar yaklaşınca (px, noktanın kenarından) o bölge açılır. Dokunmada pay daha geniştir.
const HOVER_REACH = 22;
const TAP_REACH = 30;
// İmleç noktadan ve pencereden çıkınca pencere bu kadar bekleyip kapanır (ms): pencereye geçerken kapanmasın diye.
const CLOSE_DELAY = 180;
// Pencereye giden yoldaki başka bir noktada imleç bu kadar durursa (ms) o noktaya geçilir.
const SWITCH_DELAY = 300;
// "Güvenli üçgen"in pencere kenarındaki payı (px): üçgen pencereden biraz geniş tutulur.
const SAFE_TRIANGLE_SLACK = 12;
// Pencerenin noktadan uzaklığı (px).
const POPOVER_GAP = 18;
// Telefonda harita küçüldüğü için noktalar büyütülür.
const MOBILE_NODE_SCALE = 1.7;

type Size = { width: number; height: number };
type Point = { x: number; y: number };

/** Nokta, üç köşesi verilen üçgenin içinde mi (kenar dahil)? */
function isInTriangle(p: Point, a: Point, b: Point, c: Point): boolean {
  const side = (u: Point, v: Point, w: Point) => (u.x - w.x) * (v.y - w.y) - (v.x - w.x) * (u.y - w.y);
  const d1 = side(p, a, b);
  const d2 = side(p, b, c);
  const d3 = side(p, c, a);
  const hasNegative = d1 < 0 || d2 < 0 || d3 < 0;
  const hasPositive = d1 > 0 || d2 > 0 || d3 > 0;
  return !(hasNegative && hasPositive);
}

/**
 * Referanslar sayfasının tamamı ilk ekrandadır: hero'nun altında kalan alanı dolduran "Şebeke haritası".
 * Bir noktanın üzerine gelince (dokunmatikte dokununca) yanında bölgenin penceresi açılır: adı, proje sayısı ve
 * projeleri. Noktalar küçük ve kimi yerde iç içe olduğu için hedef noktanın kendisi değil, imlece en yakın noktadır.
 * İmleç pencereye giderken yoldaki başka bir noktaya geçilmez ("güvenli üçgen", Ankara → Kırıkkale gibi). Tıklamak pencereyi sabitler. Klavyede her nokta bir düğmedir (odakla önizleme, Enter ile
 * pencereye geçiş, Esc ile kapanış). Telefonda pencere haritanın altında bir panel olarak açılır.
 */
export function ReferenceExplorer() {
  const { t } = useTranslation('references');
  const { name } = useRegionText();
  const isMobile = useIsMobile();
  const popoverId = useId();
  const rootRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const boxRef = useRef<HTMLDivElement>(null);
  const popoverRef = useRef<HTMLDivElement>(null);
  const closeTimerRef = useRef<number | undefined>(undefined);
  const switchTimerRef = useRef<number | undefined>(undefined);
  // İmlecin açık bölgenin üzerindeki son konumu: güvenli üçgenin tepesi.
  const anchorPointerRef = useRef<Point | null>(null);
  // Odak pencereden bölgenin düğmesine geri verilirken düğmenin odak önizlemesi pencereyi yeniden açmasın.
  const skipFocusOpenRef = useRef(false);
  const [boxSize, setBoxSize] = useState<Size | null>(null);
  const [active, setActive] = useState<RegionKey | null>(null);
  const [isPinned, setIsPinned] = useState(false);
  const nodeScale = isMobile ? MOBILE_NODE_SCALE : 1;

  // Harita, sahneye oranını bozmadan sığan en büyük boyutta çizilir.
  useLayoutEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;

    const fit = () => {
      const { clientWidth, clientHeight } = stage;
      const width = Math.min(clientWidth, clientHeight * MAP_RATIO);
      setBoxSize({ width, height: width / MAP_RATIO });
    };
    fit();
    const observer = new ResizeObserver(fit);
    observer.observe(stage);
    return () => observer.disconnect();
  }, []);

  /** Bekleyen kapanmayı ve bekleyen bölge geçişini iptal eder. */
  const cancelPending = useCallback(() => {
    window.clearTimeout(closeTimerRef.current);
    window.clearTimeout(switchTimerRef.current);
  }, []);

  const close = useCallback(() => {
    cancelPending();
    anchorPointerRef.current = null;
    setActive(null);
    setIsPinned(false);
  }, [cancelPending]);

  const scheduleClose = useCallback(() => {
    cancelPending();
    closeTimerRef.current = window.setTimeout(close, CLOSE_DELAY);
  }, [cancelPending, close]);

  useEffect(() => cancelPending, [cancelPending]);

  const open = useCallback(
    (region: RegionKey, pinned: boolean) => {
      cancelPending();
      setActive(region);
      setIsPinned(pinned);
    },
    [cancelPending],
  );

  /** Pencereyi kapatır ve odağı bölgenin düğmesine geri verir. */
  const closeAndReturnFocus = useCallback(
    (region: RegionKey) => {
      close();
      const button = rootRef.current?.querySelector<HTMLElement>(`[data-region-button="${region}"]`);
      if (!button) return;
      skipFocusOpenRef.current = true;
      button.focus();
      skipFocusOpenRef.current = false;
    },
    [close],
  );

  // Açık pencere Esc ile ya da sayfada başka bir yere tıklanınca kapanır; Esc'te odak bölgenin düğmesine döner.
  useEffect(() => {
    if (active === null) return;

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      if (rootRef.current?.contains(document.activeElement)) closeAndReturnFocus(active);
      else close();
    };
    const onPointerDown = (event: globalThis.PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) close();
    };
    document.addEventListener('keydown', onKeyDown);
    document.addEventListener('pointerdown', onPointerDown);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('pointerdown', onPointerDown);
    };
  }, [active, close, closeAndReturnFocus]);

  /** Ekran konumuna en yakın nokta: noktanın kenarına `reach` pikselden yakınsa. */
  const nearestNode = (clientX: number, clientY: number, reach: number): MapNode | null => {
    const box = boxRef.current?.getBoundingClientRect();
    if (!box) return null;
    const scale = box.width / MAP_VIEWBOX.width;

    let nearest: MapNode | null = null;
    let nearestGap = Infinity;
    for (const node of MAP_NODES) {
      const x = box.left + (node.point.x - MAP_VIEWBOX.x) * scale;
      const y = box.top + (node.point.y - MAP_VIEWBOX.y) * scale;
      const radius = (node.kind === 'province' ? nodeRadius(node.count) : 5) * nodeScale * scale;
      const gap = Math.hypot(clientX - x, clientY - y) - radius;
      if (gap < nearestGap) {
        nearest = node;
        nearestGap = gap;
      }
    }
    return nearestGap <= reach ? nearest : null;
  };

  /**
   * İmleç açık pencereye doğru mu gidiyor: son durduğu noktadan pencerenin yakın kenarına uzanan üçgenin içinde mi.
   * Telefonda pencere haritanın altında aktığı için üçgen kullanılmaz.
   */
  const isHeadingToPopover = (pointer: Point): boolean => {
    const anchor = anchorPointerRef.current;
    const popover = popoverRef.current;
    if (!anchor || !popover || isMobile) return false;

    const rect = popover.getBoundingClientRect();
    const edgeX = rect.left >= anchor.x ? rect.left + SAFE_TRIANGLE_SLACK : rect.right - SAFE_TRIANGLE_SLACK;
    return isInTriangle(
      pointer,
      anchor,
      { x: edgeX, y: rect.top - SAFE_TRIANGLE_SLACK },
      { x: edgeX, y: rect.bottom + SAFE_TRIANGLE_SLACK },
    );
  };

  const handlePointerMove = (event: PointerEvent<HTMLDivElement>) => {
    if (event.pointerType !== 'mouse') return;
    const pointer = { x: event.clientX, y: event.clientY };
    const node = nearestNode(pointer.x, pointer.y, HOVER_REACH);

    if (node && node.key === active) {
      anchorPointerRef.current = pointer;
      cancelPending();
      return;
    }

    // Pencereye giderken yoldaki noktalar pencereyi değiştirmez; imleç bir noktada durursa kısa süre sonra ona geçilir.
    if (active !== null && isHeadingToPopover(pointer)) {
      cancelPending();
      if (node) {
        switchTimerRef.current = window.setTimeout(() => {
          anchorPointerRef.current = pointer;
          open(node.key, false);
        }, SWITCH_DELAY);
      }
      return;
    }

    if (node) {
      anchorPointerRef.current = pointer;
      open(node.key, false);
    } else if (!isPinned) scheduleClose();
  };

  const handleStageClick = (event: MouseEvent<HTMLDivElement>) => {
    const node = nearestNode(event.clientX, event.clientY, TAP_REACH);
    if (!node) close();
    else if (node.key === active && isPinned) close();
    else open(node.key, true);
  };

  // Odak klavyeyle kökün dışındaki bir öğeye geçince pencere kapanır. Boşluğa tıklamada odak hedefi yoktur; dışarı
  // tıklamayı yukarıdaki `pointerdown` dinleyicisi kapatır, pencerenin içine tıklamak pencereyi kapatmaz.
  const handleBlur = (event: FocusEvent<HTMLDivElement>) => {
    const next = event.relatedTarget;
    if (next instanceof Node && !rootRef.current?.contains(next)) close();
  };

  // Pencere bölgenin yanına yerleşir: sağında yer yoksa solunda; dikeyde noktaya ortalanır, kökün içinde kalır.
  useLayoutEffect(() => {
    const popover = popoverRef.current;
    const root = rootRef.current;
    if (!popover || !root || active === null || isMobile) return;

    const anchor = root.querySelector<HTMLElement>(`[data-region-anchor="${active}"]`);
    if (!anchor) return;
    const rootRect = root.getBoundingClientRect();
    const anchorRect = anchor.getBoundingClientRect();
    const x = anchorRect.left + anchorRect.width / 2 - rootRect.left;
    const y = anchorRect.top + anchorRect.height / 2 - rootRect.top;
    const reach = anchorRect.width / 2 + POPOVER_GAP;

    popover.style.maxBlockSize = `${rootRect.height}px`;
    const { offsetWidth: width, offsetHeight: height } = popover;
    const fitsRight = x + reach + width <= rootRect.width;
    const left = fitsRight ? x + reach : Math.max(0, x - reach - width);
    const top = Math.min(Math.max(0, y - height / 2), rootRect.height - height);

    popover.style.left = `${left}px`;
    popover.style.top = `${Math.max(0, top)}px`;
  }, [active, isMobile, boxSize]);

  const regionButton = (region: RegionKey) => ({
    'aria-label': t('map.regionButton', { region: name(region), count: REFERENCES_BY_REGION.get(region)?.length ?? 0 }),
    'aria-expanded': active === region,
    'aria-controls': active === region ? popoverId : undefined,
    'data-region-button': region,
    onFocus: () => {
      if (!skipFocusOpenRef.current) open(region, isPinned && active === region);
    },
    // Klavyede Enter/boşluk: pencere sabitlenir ve odak pencerenin başlığına geçer.
    onClick: () => {
      open(region, true);
      requestAnimationFrame(() => popoverRef.current?.querySelector<HTMLElement>('[data-popover-title]')?.focus());
    },
  });

  const returnFocus = () => {
    if (active) closeAndReturnFocus(active);
  };

  return (
    <div ref={rootRef} className={styles.explorer} onBlur={handleBlur}>
      <div
        ref={stageRef}
        className={styles.stage}
        style={{ '--map-ratio': MAP_RATIO } as CSSProperties}
        role="group"
        aria-label={t('map.label')}
        onPointerMove={handlePointerMove}
        onPointerLeave={() => {
          if (!isPinned) scheduleClose();
        }}
        onClick={handleStageClick}
      >
        <div
          ref={boxRef}
          className={styles.box}
          style={boxSize ? { inlineSize: boxSize.width, blockSize: boxSize.height } : undefined}
        >
          <ReferenceMap activeRegion={active} nodeScale={nodeScale} />

          {/* Klavye ve ekran okuyucu için her nokta bir düğmedir; fare ve dokunma en yakın noktayı kullanır. */}
          {MAP_NODES.map((node) => (
            <button
              key={node.key}
              type="button"
              className={styles.nodeButton}
              style={toPercentStyle(node.point)}
              data-region-anchor={node.key}
              {...regionButton(node.key)}
            />
          ))}
        </div>
      </div>

      {/* Özet rakamlar haritanın boyutunu etkilemez: geniş ekranda sahnenin sağ alt köşesinde, akış dışında. */}
      <ReferenceStats className={styles.stats} />

      {isMobile && active !== null && (
        <ReferencePopover
          key={active}
          ref={popoverRef}
          id={popoverId}
          region={active}
          variant="panel"
          onClose={returnFocus}
        />
      )}


      {!isMobile && active !== null && (
        <ReferencePopover
          key={active}
          ref={popoverRef}
          id={popoverId}
          region={active}
          variant="floating"
          onClose={returnFocus}
          onPointerEnter={cancelPending}
          onPointerLeave={() => {
            if (!isPinned) scheduleClose();
          }}
        />
      )}
    </div>
  );
}
