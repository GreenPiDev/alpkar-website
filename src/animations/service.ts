import { gsap, MOTION } from './gsap';

// Bara, bölümün üst kenarı ekranın bu yüksekliğine gelince dolmaya başlar ve alt kenarı aynı yere gelince dolmuş olur.
const BUS_LINE = 'top 62%';
const BUS_END = 'bottom 62%';

/**
 * Hero'daki tek hat şeması: önce bara çekilir, ardından her koldaki hat baradan iner, bağlantı noktası belirir
 * ve etiketler maskesinden çıkar. Çizgiler iki eksende birden ölçeklenir: CSS'teki `transform-origin` ile
 * yatay düzende (geniş ekran) baradan aşağı, dikey düzende (dar ekran) baradan sağa doğru çizilir.
 * Kalınlık yalnızca 1–2 px olduğu için iki eksenli ölçekleme gözle tek yönlü çizim gibi görünür.
 */
export function drawDiagram(scope: Element, delay: number) {
  const bus = scope.querySelector('[data-diagram-bus]');
  const drops = Array.from(scope.querySelectorAll('[data-diagram-drop]'));
  const nodes = Array.from(scope.querySelectorAll('[data-diagram-node]'));
  const labels = Array.from(scope.querySelectorAll('[data-diagram-label]'));
  const timeline = gsap.timeline({ delay, defaults: { ease: MOTION.ease } });

  if (bus) timeline.from(bus, { scaleX: 0, scaleY: 0, duration: MOTION.slow * 1.4 }, 0);
  timeline.from(drops, { scaleX: 0, scaleY: 0, duration: MOTION.base, stagger: MOTION.stagger * 2 }, MOTION.slow * 0.6);
  timeline.from(nodes, { scale: 0, duration: MOTION.base, stagger: MOTION.stagger * 2 }, MOTION.slow * 0.6 + MOTION.base * 0.6);
  timeline.from(labels, { yPercent: 110, duration: MOTION.slow, stagger: MOTION.stagger }, MOTION.slow * 0.75);

  return timeline;
}

/**
 * Bölümün solundaki bara, okundukça yukarıdan aşağı vurgu rengiyle dolar (kaydırmaya bağlı, pin yok).
 * Bölümün bağlantı noktası bara ona ulaşınca "enerjilenir".
 */
export function energizeBus(section: Element) {
  const fill = section.querySelector('[data-bus-fill]');
  const node = section.querySelector('[data-bus-node]');

  if (fill) {
    gsap.fromTo(
      fill,
      { scaleY: 0 },
      { scaleY: 1, ease: 'none', scrollTrigger: { trigger: section, start: BUS_LINE, end: BUS_END, scrub: true } },
    );
  }
  if (node) {
    gsap.from(node, {
      scale: 0,
      duration: MOTION.base,
      ease: MOTION.ease,
      scrollTrigger: { trigger: section, start: BUS_LINE, once: true },
    });
  }
}
