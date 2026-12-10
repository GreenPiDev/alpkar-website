import { gsap, MOTION } from './gsap';
import { type ContainerScroll, REVEAL_START } from './reveal';

type RevealOptions = {
  /** Verilirse kaydırmayı beklemeden bu gecikmeyle oynar (sayfanın ilk ekranı için). */
  delay?: number;
  /** Öğe yatay dizideyse tetik şeridin hareketine göre ölçülür. */
  container?: ContainerScroll;
};

function trigger(element: Element, { delay, container }: RevealOptions) {
  return delay === undefined
    ? { scrollTrigger: { trigger: element, start: REVEAL_START, once: true, ...container } }
    : { delay };
}

/**
 * Ürün görseli: vurgu renkli örtü sağa doğru çekilir, görsel yerine oturur.
 * Örtü, sayfa geçişindeki "Akım" hattının rengini ve yönünü tekrarlar.
 */
export function revealPlate(plate: Element, options: RevealOptions = {}) {
  const curtain = plate.querySelector('[data-plate-curtain]');
  const image = plate.querySelector('[data-plate-image]');
  const timeline = gsap.timeline({ defaults: { ease: MOTION.ease }, ...trigger(plate, options) });

  if (curtain) timeline.fromTo(curtain, { scaleX: 1 }, { scaleX: 0, duration: MOTION.slow * 1.2 }, 0);
  if (image) timeline.from(image, { scale: 1.12, duration: MOTION.slow * 1.6 }, 0);

  return timeline;
}

/** Liste ve paragraf gibi akan öğeler: aşağıdan hafifçe yükselerek belirir. */
export function riseIn(targets: Element[], triggerElement: Element, options: RevealOptions = {}) {
  if (targets.length === 0) return;

  gsap.from(targets, {
    autoAlpha: 0,
    y: 20,
    duration: MOTION.slow,
    ease: MOTION.ease,
    stagger: MOTION.stagger * 0.8,
    ...trigger(triggerElement, options),
  });
}
