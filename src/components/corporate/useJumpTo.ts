import type { MouseEvent } from 'react';
import { usePrefersReducedMotion } from '../../hooks/useDevice';
import { useSmoothScroll } from '../../hooks/useSmoothScroll';

/**
 * Sayfa içi çapa bağlantısı: Lenis ile hedef bölüme kayar, odak bölümün başlığına geçer ki klavye ve ekran okuyucu
 * da oraya gelsin. Hedef bulunamazsa tarayıcının kendi çapa davranışı çalışır.
 */
export function useJumpTo() {
  const lenisRef = useSmoothScroll();
  const prefersReducedMotion = usePrefersReducedMotion();

  return (event: MouseEvent<HTMLAnchorElement>, targetId: string) => {
    const target = document.getElementById(targetId);
    if (!target) return;

    event.preventDefault();
    const title = target.querySelector<HTMLElement>('h2');
    const focusTitle = () => title?.focus({ preventScroll: true });
    if (lenisRef.current) lenisRef.current.scrollTo(target, { force: true, onComplete: focusTitle });
    else {
      target.scrollIntoView({ behavior: prefersReducedMotion ? 'auto' : 'smooth' });
      focusTitle();
    }
  };
}
