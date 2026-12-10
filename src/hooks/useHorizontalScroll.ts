import { type RefObject, useState } from 'react';
import { useGSAP } from '../animations/gsap';
import { createHorizontalScroll, getHorizontalScrollTarget } from '../animations/horizontal';
import { useSmoothScroll } from './useSmoothScroll';

/**
 * `enabled` iken kaptaki panelleri dikey scroll'a bağlı yatay diziye çevirir ve yatay tween'i döndürür
 * (içerideki bölümler `containerAnimation` olarak kullanır). Kapalıyken `null` döner, paneller dikey akar.
 *
 * Klavye odağı ekran dışındaki bir panele girince sayfa o panelin konumuna kayar: kap `overflow: clip` olduğu
 * için tarayıcı odaklanan öğeyi kendisi görünür hale getiremez.
 */
export function useHorizontalScroll(
  viewportRef: RefObject<HTMLElement | null>,
  trackRef: RefObject<HTMLElement | null>,
  enabled: boolean,
): gsap.core.Tween | null {
  const lenisRef = useSmoothScroll();
  const [animation, setAnimation] = useState<gsap.core.Tween | null>(null);

  useGSAP(
    () => {
      const viewport = viewportRef.current;
      const track = trackRef.current;
      if (!enabled || !viewport || !track) return;

      const { tween, dispose } = createHorizontalScroll(viewport, track);
      setAnimation(tween);

      const revealFocused = (event: FocusEvent) => {
        if (!(event.target instanceof Element)) return;
        const target = getHorizontalScrollTarget(event.target);
        if (target === null || Math.abs(window.scrollY - target) < 2) return;

        const lenis = lenisRef.current;
        if (lenis) lenis.scrollTo(target, { immediate: true, force: true });
        else window.scrollTo(0, target);
      };
      viewport.addEventListener('focusin', revealFocused);

      return () => {
        viewport.removeEventListener('focusin', revealFocused);
        dispose();
        setAnimation(null);
      };
    },
    { dependencies: [enabled], revertOnUpdate: true },
  );

  return animation;
}
