import { gsap, MOTION, SplitText } from './gsap';

/*
 * Footer her sayfanın sonunda durur ve sayfa yüksekliği görseller, fontlar ve lazy içerikle sonradan değişebilir.
 * ScrollTrigger'ın ölçtüğü konum eskiyebileceği için footer hareketleri IntersectionObserver ile tetiklenir:
 * öğe gerçekten görününce oynar, ölçüm gerekmez.
 */

// Öğe ekranın alt %12'lik payını geçince açılır (REVEAL_START ile aynı his).
const REVEAL_MARGIN = '0px 0px -12% 0px';

// Dalga şeridi ekranda bir döngüde bu kadar saniyede bir şerit genişliği kayar. Gerçek 50 Hz göze görünmez, yavaşlatılır.
const WAVE_LOOP = 7;
// Fare footer'ın üzerindeyken akış hızlanır: "yük" artar.
const WAVE_LOAD = 3;

type Cleanup = () => void;

/** Öğe ilk kez görününce `onVisible` bir kez çağrılır. */
function onceVisible(target: Element, onVisible: () => void): Cleanup {
  const observer = new IntersectionObserver(
    (entries) => {
      if (!entries.some((entry) => entry.isIntersecting)) return;
      observer.disconnect();
      onVisible();
    },
    { rootMargin: REVEAL_MARGIN },
  );
  observer.observe(target);
  return () => observer.disconnect();
}

type WaveParts = {
  /** Şerit: görünürlüğü ve fare etkileşimi buradan izlenir. */
  strip: HTMLElement;
  /** "Akım" hattı: önce soldan sağa çekilen düz çizgi. */
  line: HTMLElement;
  /** Dalgaların genliği (dikey ölçek). */
  amplitude: HTMLElement;
  /** Dalgaların yatay akışı: iki şerit genişliğindeki SVG yarısı kadar kayıp başa döner. */
  track: Element;
  /** Fareli cihazda üzerine gelince akışı hızlandıran alan. */
  hoverArea: HTMLElement | null;
};

/**
 * Sitenin "Akım" hattı footer'da alternatif akıma dönüşür: düz hat soldan sağa çekilir, ardından üç faz dalgası
 * hattın içinden genliğini alır ve akmaya başlar. Ekran dışındayken akış durur. `useGSAP` içinde çağrılır.
 */
export function energizeWaves({ strip, line, amplitude, track, hoverArea }: WaveParts): Cleanup {
  const flow = gsap.to(track, { xPercent: -50, duration: WAVE_LOOP, ease: 'none', repeat: -1, paused: true });

  gsap.set(line, { scaleX: 0, transformOrigin: '0% 50%' });
  gsap.set(amplitude, { scaleY: 0.04, autoAlpha: 0 });

  const energize = gsap
    .timeline({ paused: true })
    .to(line, { scaleX: 1, duration: MOTION.slow, ease: MOTION.ease })
    .to(amplitude, { autoAlpha: 1, duration: MOTION.fast, ease: 'none' })
    // Genlik bir kez taşıp yerine oturur: devreye alınan hattın ilk dalgalanması.
    .to(amplitude, { scaleY: 1, duration: MOTION.slow * 2, ease: 'elastic.out(1, 0.55)' }, '<')
    .to(line, { autoAlpha: 0, duration: MOTION.base, ease: 'none' }, '<+=0.1');

  const stopReveal = onceVisible(strip, () => {
    energize.play();
    flow.play();
  });

  // Akış yalnızca şerit ekrandayken çalışır.
  const flowObserver = new IntersectionObserver((entries) => {
    const isVisible = entries.some((entry) => entry.isIntersecting);
    if (isVisible && energize.progress() > 0) flow.play();
    else flow.pause();
  });
  flowObserver.observe(strip);

  const speedUp = () => gsap.to(flow, { timeScale: WAVE_LOAD, duration: MOTION.slow, ease: 'power2.out', overwrite: true });
  const slowDown = () => gsap.to(flow, { timeScale: 1, duration: MOTION.slow * 1.5, ease: 'power2.out', overwrite: true });
  hoverArea?.addEventListener('pointerenter', speedUp);
  hoverArea?.addEventListener('pointerleave', slowDown);

  return () => {
    stopReveal();
    flowObserver.disconnect();
    hoverArea?.removeEventListener('pointerenter', speedUp);
    hoverArea?.removeEventListener('pointerleave', slowDown);
  };
}

/**
 * Marka yazısının harfleri görününce sırayla maskesinden yükselir. Font yüklenince ya da genişlik değişince
 * metin yeniden bölünür; hareket oynamışsa yeni bölünen harfler doğrudan yerinde durur.
 */
export function riseWordmark(target: HTMLElement): Cleanup {
  let hasPlayed = false;
  let current: gsap.core.Tween | null = null;

  SplitText.create(target, {
    type: 'chars',
    mask: 'chars',
    autoSplit: true,
    onSplit: (self) => {
      const tween = gsap.from(self.chars, {
        yPercent: 110,
        duration: MOTION.slow * 1.25,
        ease: MOTION.ease,
        stagger: MOTION.stagger,
        paused: true,
      });
      if (hasPlayed) tween.progress(1);
      current = tween;
      return tween;
    },
  });

  return onceVisible(target, () => {
    hasPlayed = true;
    current?.play();
  });
}

/** Sütunlar görününce sırayla hafifçe yükselir. */
export function riseColumns(targets: Element[], trigger: Element): Cleanup {
  if (targets.length === 0) return () => undefined;

  const tween = gsap.from(targets, {
    autoAlpha: 0,
    y: 24,
    duration: MOTION.slow,
    ease: MOTION.ease,
    stagger: MOTION.stagger * 1.5,
    paused: true,
  });

  return onceVisible(trigger, () => tween.play());
}
