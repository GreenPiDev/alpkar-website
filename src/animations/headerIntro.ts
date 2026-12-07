import { getPageIntroDelay } from './pageIntro';
import { gsap, MOTION } from './gsap';

// Logo soldan, sağdaki öğeler sağdan gelir. Yalnızca transform ve opacity animasyonu yapılır.
const OFFSET = 72;

/** Header açılış animasyonu: `data-header-intro="start|end|top"` taşıyan öğeler kendi kenarlarından kayarak gelir. */
export function playHeaderIntro(scope: HTMLElement): void {
  const fromStart = scope.querySelectorAll('[data-header-intro="start"]');
  const fromTop = scope.querySelectorAll('[data-header-intro="top"]');
  const fromEnd = scope.querySelectorAll('[data-header-intro="end"]');
  const delay = getPageIntroDelay();

  const vars = {
    opacity: 0,
    duration: MOTION.slow,
    ease: MOTION.ease,
    delay,
    clearProps: 'transform,opacity',
  };
  gsap.from(fromStart, { ...vars, x: -OFFSET });
  gsap.from(fromTop, { ...vars, y: -OFFSET / 2 });
  gsap.from(fromEnd, { ...vars, x: OFFSET, delay: delay + MOTION.stagger });
}
