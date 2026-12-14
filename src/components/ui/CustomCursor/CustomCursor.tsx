import { useRef } from 'react';
import { gsap, useGSAP } from '../../../animations/gsap';
import { REDUCED_MOTION_QUERY, useHasFinePointer } from '../../../hooks/useDevice';
import { CURSOR_INTERACTIVE_EVENT, CURSOR_LABEL_EVENT } from './cursorEvents';
import styles from './CustomCursor.module.css';

const INTERACTIVE_SELECTOR = 'a, button, [role="button"], label, summary';
// Vurgu renkli bölümlerde difference karışımı imleci soluk bir camgöbeğine çevirir, vurgu renkli halka da kaybolur.
// Orada nokta ve halkanın üstüne color-dodge kopyaları açılır: kırmızı zeminde imleç beyaz, beyaz yazının
// üstünde siyah görünür.
const ACCENT_SURFACE_SELECTOR = '[data-tone="accent"]';
// Bu öğeler kendi pikselini çizer, arkalarındaki zeminin rengi imlecin altındaki rengi göstermez.
const OPAQUE_MEDIA_SELECTOR = 'img, picture, video, canvas, iframe';
// Bu zeminlerde (`data-cursor-blend="off"`, ana sayfanın 3D hero'su; zemin koyu) imleç karışımsız, düz beyaz çizilir:
// sürekli çizilen WebGL tuvalinin üstündeki karışım her karede tam ekran birleştirme istiyor, kaydırmayı takıltıyordu.
const PLAIN_SURFACE_SELECTOR = '[data-cursor-blend="off"]';
const HIDE_NATIVE_CURSOR_CLASS = 'has-custom-cursor';
// Halkalar büyük halleriyle çizilir, normalde küçültülür. Tersi olursa büyürken bulanıklaşır.
const RING_REST_SCALE = 0.72;
// Etiketin imleçten uzaklığı (büyümüş halkanın dışında) ve ekran kenarında bırakılan pay (px).
const LABEL_OFFSET = 34;
const LABEL_EDGE_MARGIN = 16;

/** `var(--color-accent)` değerini hesaplanmış `rgb(...)` biçimine çevirir, `backgroundColor` ile karşılaştırılabilsin. */
function resolveAccentColor() {
  const probe = document.createElement('span');
  probe.style.color = 'var(--color-accent)';
  probe.style.display = 'none';
  document.body.append(probe);
  const color = getComputedStyle(probe).color;
  probe.remove();
  return color;
}

function isTransparent(color: string) {
  return color === 'transparent' || /^rgba\(.*,\s*0\)$/.test(color);
}

/** İmlecin altındaki görünen zemin vurgu rengi mi: ilk dolu arka plana kadar yukarı çıkılır. */
function isOnAccentSurface(target: Element | null, accentColor: string) {
  if (!target) return false;
  if (target.closest(ACCENT_SURFACE_SELECTOR)) return true;

  for (let element: Element | null = target; element; element = element.parentElement) {
    if (element.matches(OPAQUE_MEDIA_SELECTOR)) return false;
    const style = getComputedStyle(element);
    if (style.backgroundImage !== 'none') return false;
    if (!isTransparent(style.backgroundColor)) return style.backgroundColor === accentColor;
  }

  return false;
}

/** `quickTo`, iki özelliğe açılan `scale` kısayolunu çalıştırmaz, eksenler ayrı ayrı sürülür. */
function quickScale(element: HTMLElement, duration: number, ease: string) {
  const scaleX = gsap.quickTo(element, 'scaleX', { duration, ease });
  const scaleY = gsap.quickTo(element, 'scaleY', { duration, ease });

  return (value: number) => {
    scaleX(value);
    scaleY(value);
  };
}

function CursorElements() {
  const dotRef = useRef<HTMLDivElement>(null);
  const ringRef = useRef<HTMLDivElement>(null);
  const accentRingRef = useRef<HTMLDivElement>(null);
  const dotBoostRef = useRef<HTMLDivElement>(null);
  const ringBoostRef = useRef<HTMLDivElement>(null);
  const labelRef = useRef<HTMLDivElement>(null);

  useGSAP(() => {
    const dot = dotRef.current;
    const ring = ringRef.current;
    const accentRing = accentRingRef.current;
    const dotBoost = dotBoostRef.current;
    const ringBoost = ringBoostRef.current;
    const label = labelRef.current;
    if (!dot || !ring || !accentRing || !dotBoost || !ringBoost || !label) return;

    const isReduced = window.matchMedia(REDUCED_MOTION_QUERY).matches;
    const dotDuration = isReduced ? 0.001 : 0.1;
    const ringDuration = isReduced ? 0.001 : 0.4;
    const ease = 'power3.out';

    gsap.set([dot, dotBoost, ring, ringBoost, accentRing], { xPercent: -50, yPercent: -50 });
    gsap.set([ring, ringBoost, accentRing], { scale: RING_REST_SCALE });

    const fade = (element: HTMLElement) => gsap.quickTo(element, 'opacity', { duration: 0.2, ease: 'none' });
    const dotOpacity = fade(dot);
    const ringOpacity = fade(ring);
    const accentRingOpacity = fade(accentRing);
    const dotBoostOpacity = fade(dotBoost);
    const ringBoostOpacity = fade(ringBoost);

    // Nokta ve kopyası aynı konumda ilerler, kopya bir piksel bile kaysa kenarda renkli saçak kalır.
    const dotTrackers = [dot, dotBoost].map((element) => ({
      x: gsap.quickTo(element, 'x', { duration: dotDuration, ease }),
      y: gsap.quickTo(element, 'y', { duration: dotDuration, ease }),
    }));

    // Halkalar aynı konum ve ölçekte ilerler, yalnızca görünürlükleri değişir.
    const ringTrackers = [ring, ringBoost, accentRing].map((element) => ({
      x: gsap.quickTo(element, 'x', { duration: ringDuration, ease }),
      y: gsap.quickTo(element, 'y', { duration: ringDuration, ease }),
      scale: quickScale(element, 0.35, ease),
    }));

    // Etiket noktayı biraz gecikmeyle izler; sağ kenarda imlecin soluna geçer.
    gsap.set(label, { yPercent: -50 });
    const labelX = gsap.quickTo(label, 'x', { duration: dotDuration * 2, ease });
    const labelY = gsap.quickTo(label, 'y', { duration: dotDuration * 2, ease });
    const labelOpacity = gsap.quickTo(label, 'opacity', { duration: isReduced ? 0.001 : 0.2, ease: 'none' });
    let hasLabel = false;
    let labelWidth = 0;

    const placeLabel = (jump: boolean) => {
      const fitsRight = lastX + LABEL_OFFSET + labelWidth + LABEL_EDGE_MARGIN <= window.innerWidth;
      const x = fitsRight ? lastX + LABEL_OFFSET : lastX - LABEL_OFFSET - labelWidth;
      label.classList.toggle(styles.labelFlipped, !fitsRight);
      if (jump) {
        labelX(x, x);
        labelY(lastY, lastY);
      } else {
        labelX(x);
        labelY(lastY);
      }
    };

    const accentColor = resolveAccentColor();
    let isVisible = false;
    let isInteractive = false;
    // Altındaki öğe tıklanabilir mi, ve tuval gibi bir yüzey "tıklanabilir nesne üstündeyim" dedi mi.
    let isTargetInteractive = false;
    let isForcedInteractive = false;
    let isPressed = false;
    let isOnAccent = false;
    let lastX = -1;
    let lastY = -1;
    let scrollFrame = 0;

    /**
     * Zemin değişimi geçişsiz uygulanır (`isSurfaceChange`): kopyalar yavaşça açılırsa sınırda kısa bir an
     * camgöbeği görünür. Vurgu zemininde tıklanabilir alanda da karışımlı halka büyür, vurgu renkli halka
     * orada kaybolacağı için açılmaz.
     */
    const updateAppearance = (isSurfaceChange = false) => {
      const ringScale = (isInteractive ? 1 : RING_REST_SCALE) * (isPressed ? 0.8 : 1);
      const showRing = isVisible && (!isInteractive || isOnAccent);
      const set = (tween: gsap.QuickToFunc, value: number) =>
        isSurfaceChange ? tween(value, value) : tween(value);

      dotOpacity(isVisible ? 1 : 0);
      set(ringOpacity, showRing ? 1 : 0);
      set(accentRingOpacity, isVisible && isInteractive && !isOnAccent ? 1 : 0);
      set(dotBoostOpacity, isVisible && isOnAccent ? 1 : 0);
      set(ringBoostOpacity, showRing && isOnAccent ? 1 : 0);
      ringTrackers.forEach((tracker) => tracker.scale(ringScale));
      labelOpacity(isVisible && hasLabel ? 1 : 0);
    };

    const updateSurface = (target: Element | null) => {
      const plain = target !== null && target.closest(PLAIN_SURFACE_SELECTOR) !== null;
      dot.classList.toggle(styles.noBlend, plain);
      ring.classList.toggle(styles.noBlend, plain);

      const onAccent = isOnAccentSurface(target, accentColor);
      if (onAccent === isOnAccent) return;
      isOnAccent = onAccent;
      updateAppearance(true);
    };

    const setVisible = (visible: boolean) => {
      isVisible = visible;
      updateAppearance();
    };

    const handlePointerMove = (event: PointerEvent) => {
      const { clientX: x, clientY: y } = event;
      lastX = x;
      lastY = y;

      // Görünmez imleç yeniden belirirken eski konumdan süzülmesin.
      if (!isVisible) {
        dotTrackers.forEach((tracker) => {
          tracker.x(x, x);
          tracker.y(y, y);
        });
        ringTrackers.forEach((tracker) => {
          tracker.x(x, x);
          tracker.y(y, y);
        });
        setVisible(true);
        return;
      }

      dotTrackers.forEach((tracker) => {
        tracker.x(x);
        tracker.y(y);
      });
      ringTrackers.forEach((tracker) => {
        tracker.x(x);
        tracker.y(y);
      });
      if (hasLabel) placeLabel(false);
    };

    const syncInteractive = () => {
      const interactive = isTargetInteractive || isForcedInteractive;
      if (interactive === isInteractive) return;
      isInteractive = interactive;
      updateAppearance();
    };

    const handlePointerOver = (event: PointerEvent) => {
      const target = event.target instanceof Element ? event.target : null;
      isTargetInteractive = target !== null && target.closest(INTERACTIVE_SELECTOR) !== null;

      updateSurface(target);
      syncInteractive();
    };

    const handleForcedInteractive = (event: Event) => {
      isForcedInteractive = event instanceof CustomEvent && event.detail === true;
      syncInteractive();
    };

    const handleLabel = (event: Event) => {
      const text = event instanceof CustomEvent && typeof event.detail === 'string' ? event.detail : null;
      if (text) {
        label.textContent = text;
        labelWidth = label.offsetWidth;
        placeLabel(!hasLabel);
      }
      hasLabel = text !== null;
      updateAppearance();
    };

    const handlePointerPress = (pressed: boolean) => {
      isPressed = pressed;
      updateAppearance();
    };
    const handlePointerDown = () => handlePointerPress(true);
    const handlePointerUp = () => handlePointerPress(false);
    const handleLeave = () => setVisible(false);

    // İmleç durduğu halde sayfa kayınca altındaki zemin değişir, pointerover bunu bildirmez.
    const handleScroll = () => {
      if (scrollFrame || lastX < 0) return;
      scrollFrame = requestAnimationFrame(() => {
        scrollFrame = 0;
        updateSurface(document.elementFromPoint(lastX, lastY));
      });
    };

    const root = document.documentElement;
    root.classList.add(HIDE_NATIVE_CURSOR_CLASS);
    window.addEventListener('pointermove', handlePointerMove, { passive: true });
    window.addEventListener('pointerover', handlePointerOver, { passive: true });
    window.addEventListener('pointerdown', handlePointerDown, { passive: true });
    window.addEventListener('pointerup', handlePointerUp, { passive: true });
    root.addEventListener('mouseleave', handleLeave);
    window.addEventListener('scroll', handleScroll, { passive: true });
    window.addEventListener(CURSOR_INTERACTIVE_EVENT, handleForcedInteractive);
    window.addEventListener(CURSOR_LABEL_EVENT, handleLabel);

    return () => {
      window.removeEventListener(CURSOR_INTERACTIVE_EVENT, handleForcedInteractive);
      window.removeEventListener(CURSOR_LABEL_EVENT, handleLabel);
      cancelAnimationFrame(scrollFrame);
      window.removeEventListener('scroll', handleScroll);
      root.classList.remove(HIDE_NATIVE_CURSOR_CLASS);
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerover', handlePointerOver);
      window.removeEventListener('pointerdown', handlePointerDown);
      window.removeEventListener('pointerup', handlePointerUp);
      root.removeEventListener('mouseleave', handleLeave);
    };
  });

  return (
    <>
      {/* Kopyalar karıştıkları öğenin hemen ardından gelir, onun sonucunu zemin olarak görmeleri gerekir. */}
      <div ref={ringRef} className={styles.ring} aria-hidden="true" />
      <div ref={ringBoostRef} className={`${styles.ring} ${styles.boost}`} aria-hidden="true" />
      <div ref={accentRingRef} className={styles.accentRing} aria-hidden="true" />
      <div ref={dotRef} className={styles.dot} aria-hidden="true" />
      <div ref={dotBoostRef} className={`${styles.dot} ${styles.boost}`} aria-hidden="true" />
      {/* Süs: etiketin metni (ürün grubunun adı) tuvalin işaretçi düğmelerinde ekran okuyucuya zaten okunur. */}
      <div ref={labelRef} className={styles.label} aria-hidden="true" />
    </>
  );
}

/** Yalnızca fare kullanan cihazlarda çalışır, dokunmatikte hiç render edilmez. */
export function CustomCursor() {
  return useHasFinePointer() ? <CursorElements /> : null;
}
