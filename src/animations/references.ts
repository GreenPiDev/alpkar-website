import { gsap, MOTION } from './gsap';

type Point = { x: number; y: number };

const svgOrigin = ({ x, y }: Point) => `${x} ${y}`;

// Akım dalgası: bir parçanın yanıp sönme süresi ve en yüksek opaklığı, parlamanın parça başına ilerleme süresi
// (uzun hatta dalga daha uzun sürer, hız sabittir), iki dalga arasındaki bekleme aralığı (sn).
const PULSE_GLOW = 0.9;
const PULSE_PEAK = 0.85;
const PULSE_STEP = 0.07;
const PULSE_MIN_TRAVEL = 0.6;
const PULSE_PAUSE = [1.5, 4.5] as const;

type MapParts = {
  dots: Element | null;
  halos: Element[];
  lines: Element[];
  nodes: Element[];
  labels: Element[];
};

/**
 * Haritanın girişi (sayfanın ilk ekranı, perde kalkınca): nokta ızgarası belirir, hatlar merkez ofisten (`origin`)
 * illere doğru sırayla uzanır, il noktaları büyüyerek oturur, bölge ışıkları yanar. Yalnızca transform ve opaklık.
 */
export function drawMapIn(origin: Point, delay: number, { dots, halos, lines, nodes, labels }: MapParts) {
  const timeline = gsap.timeline({ delay, defaults: { ease: MOTION.ease } });

  if (dots) timeline.from(dots, { autoAlpha: 0, duration: MOTION.slow }, 0);
  if (lines.length > 0) {
    timeline.from(lines, { scale: 0, svgOrigin: svgOrigin(origin), duration: MOTION.slow, stagger: 0.03 }, 0.15);
  }
  if (nodes.length > 0) {
    timeline.from(
      nodes,
      { scale: 0, transformOrigin: '50% 50%', duration: MOTION.base, stagger: 0.03, ease: 'back.out(2)' },
      0.35,
    );
  }
  if (halos.length > 0) {
    timeline.from(
      halos,
      { autoAlpha: 0, scale: 0.4, transformOrigin: '50% 50%', duration: MOTION.slow, stagger: 0.03 },
      0.5,
    );
  }
  if (labels.length > 0) timeline.from(labels, { autoAlpha: 0, duration: MOTION.base, stagger: MOTION.stagger }, 0.6);

  return timeline;
}

/**
 * Akım dalgası: hattın parçaları merkez ofisten uca sırayla hafifçe yanıp söner, ince hat boyunca yumuşak bir
 * parlama ilerler. Her hat kendi aralığıyla, rastgele zamanda tekrar eder. Yalnızca opaklık.
 * Dönen zaman çizelgeleri ekran dışındayken durdurulur.
 */
export function pulseLines(lines: Element[][], startDelay: number) {
  return lines.map((segments) => {
    const travel = Math.max(PULSE_MIN_TRAVEL, segments.length * PULSE_STEP);
    const timeline = gsap.timeline({
      repeat: -1,
      repeatDelay: gsap.utils.random(...PULSE_PAUSE),
      delay: startDelay + gsap.utils.random(0, PULSE_PAUSE[1]),
    });

    timeline.to(segments, {
      keyframes: { opacity: [0, PULSE_PEAK, 0], ease: 'sine.inOut' },
      duration: PULSE_GLOW,
      stagger: { amount: travel },
      ease: 'none',
    });

    return timeline;
  });
}

/**
 * Açılan bölge: hattı merkez ofisten yeniden çekilir, ışığı büyüyerek parlar. Yarıda kalan çizimler önce tamamlanır.
 */
export function highlightRegion(
  allLines: Element[],
  activeLines: Element[],
  activeHalos: Element[],
  origin: Point,
) {
  gsap.killTweensOf(allLines);
  gsap.set(allLines, { scale: 1, svgOrigin: svgOrigin(origin) });

  if (activeLines.length > 0) {
    gsap.fromTo(
      activeLines,
      { scale: 0 },
      { scale: 1, svgOrigin: svgOrigin(origin), duration: MOTION.slow, ease: MOTION.ease, stagger: MOTION.stagger },
    );
  }
  if (activeHalos.length > 0) {
    gsap.fromTo(
      activeHalos,
      { scale: 0.55 },
      { scale: 1, transformOrigin: '50% 50%', duration: MOTION.slow * 1.2, ease: MOTION.ease, overwrite: 'auto' },
    );
  }
}
