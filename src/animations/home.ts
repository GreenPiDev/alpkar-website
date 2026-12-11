import { gsap, SplitText } from './gsap';

/**
 * Metin, kaydırdıkça kelime kelime "enerjilenir": sönük başlayan kelimeler sırayla tam renge çıkar.
 * Kaydırmaya bağlıdır (scrub), geri kaydırınca söner. Yalnızca opaklık değişir.
 * `useGSAP` içinde çağrılır, font yüklenince ve genişlik değişince yeniden bölünür.
 */
export function illuminateWordsOnScroll(target: HTMLElement) {
  SplitText.create(target, {
    type: 'words',
    autoSplit: true,
    onSplit: (self) =>
      gsap.fromTo(
        self.words,
        { opacity: 0.18 },
        {
          opacity: 1,
          ease: 'none',
          stagger: 0.1,
          scrollTrigger: { trigger: target, start: 'top 82%', end: 'bottom 52%', scrub: true },
        },
      ),
  });
}

type CurrentScroll = {
  containerAnimation: gsap.core.Animation;
  start: string;
  end: () => string;
};

/**
 * Tek hat şemasında akım: düğümler sırayla yanar, aralarındaki hat dolar. Kaydırmaya bağlıdır.
 * Hat dolgusu `--fill` değişkeniyle çizilir (CSS yöne göre `scaleX` ya da `scaleY` uygular),
 * böylece aynı zaman çizelgesi yatay ve dikey şemada çalışır. Şema yatay dizideyse `container` verilir,
 * akım şeridin kaymasıyla ilerler.
 */
export function runCurrentOnScroll(nodes: Element[], segments: Element[], trigger: Element, container?: CurrentScroll) {
  if (nodes.length === 0) return;

  const timeline = gsap.timeline({
    defaults: { ease: 'none' },
    scrollTrigger: { trigger, start: 'top 70%', end: 'bottom 75%', scrub: true, ...container },
  });

  nodes.forEach((node, index) => {
    timeline.fromTo(node, { scale: 0, opacity: 0 }, { scale: 1, opacity: 1, duration: 0.25 });
    const segment = segments[index];
    if (segment) timeline.fromTo(segment, { '--fill': 0 }, { '--fill': 1, duration: 1 });
  });

  return timeline;
}
