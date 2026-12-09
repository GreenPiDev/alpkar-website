import { gsap, MOTION, SplitText } from './gsap';
import { REVEAL_START } from './reveal';

/**
 * Değer adı gibi tek satırlık büyük sözcükler: harfler kendi maskelerinden sırayla yükselir.
 * `useGSAP` içinde çağrılır, font ve dil değişiminde yeniden bölünür.
 */
export function revealCharsOnScroll(target: HTMLElement) {
  SplitText.create(target, {
    type: 'words,chars',
    mask: 'chars',
    autoSplit: true,
    onSplit: (self) =>
      gsap.from(self.chars, {
        yPercent: 115,
        duration: MOTION.slow,
        ease: MOTION.ease,
        stagger: MOTION.stagger * 0.5,
        scrollTrigger: { trigger: target, start: REVEAL_START, once: true },
      }),
  });
}

/**
 * Fotoğraf kaydırıldıkça çerçevesinin içinde biraz yavaş kayar (parallax). Görsel, CSS'te çerçeveden taşacak kadar
 * yüksek tutulur (`--parallax-overflow`). Yalnızca geniş ekranda çağrılır; mobilde doğal kaydırma korunur.
 */
export function parallaxImage(frame: Element, image: Element) {
  gsap.fromTo(
    image,
    { yPercent: -6 },
    {
      yPercent: 6,
      ease: 'none',
      scrollTrigger: { trigger: frame, start: 'top bottom', end: 'bottom top', scrub: true },
    },
  );
}
