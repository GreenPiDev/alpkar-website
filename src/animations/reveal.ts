import { gsap, MOTION, SplitText } from './gsap';

// Bölüm başlığı ekrana bu kadar girince açılır.
export const REVEAL_START = 'top 88%';

type RevealOptions = {
  /** Verilirse kaydırmayı beklemeden bu gecikmeyle açılır (sayfanın ilk ekranı için). */
  delay?: number;
};

/**
 * Yatay dizideki (dikey scroll'a bağlı yatay kayan şerit) öğeler için: tetik şeridin tween'ine göre ölçülür,
 * `start` yatay yazılır ("left 80%": öğenin sol kenarı ekran genişliğinin %80'ine gelince).
 */
export type ContainerScroll = {
  containerAnimation: gsap.core.Animation;
  start: string;
};

/** Başlık kelimeleri maskesinden çıkar. `useGSAP` içinde çağrılır, font ve dil değişiminde yeniden bölünür. */
export function revealWordsOnScroll(
  target: HTMLElement,
  { delay, container }: RevealOptions & { container?: ContainerScroll } = {},
) {
  SplitText.create(target, {
    type: 'words',
    mask: 'words',
    autoSplit: true,
    onSplit: (self) =>
      gsap.from(self.words, {
        yPercent: 130,
        duration: MOTION.slow,
        ease: MOTION.ease,
        stagger: MOTION.stagger,
        ...(delay === undefined
          ? { scrollTrigger: { trigger: target, start: REVEAL_START, once: true, ...container } }
          : { delay }),
      }),
  });
}

/**
 * Taşması kesilen bir kabın içindeki öğeler aşağıdan yukarı çıkar.
 * Öğelere CSS transition verilmemelidir, GSAP ile aynı özellikte çakışır.
 */
export function revealFromMask(targets: Element[], trigger: Element, { delay }: RevealOptions = {}) {
  if (targets.length === 0) return;

  gsap.from(targets, {
    yPercent: 110,
    duration: MOTION.slow,
    ease: MOTION.ease,
    stagger: MOTION.stagger,
    ...(delay === undefined ? { scrollTrigger: { trigger, start: REVEAL_START, once: true } } : { delay }),
  });
}

/** İnce ayırıcı çizgiler soldan sağa çizilir. */
export function drawLines(targets: Element[], trigger: Element, { delay }: RevealOptions = {}) {
  if (targets.length === 0) return;

  gsap.from(targets, {
    scaleX: 0,
    transformOrigin: '0% 50%',
    duration: MOTION.slow,
    ease: MOTION.ease,
    stagger: MOTION.stagger,
    ...(delay === undefined ? { scrollTrigger: { trigger, start: REVEAL_START, once: true } } : { delay }),
  });
}
