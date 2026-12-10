import { gsap, MOTION } from './gsap';

/*
 * Footer her sayfanın sonunda durur ve sayfa yüksekliği görseller, fontlar ve lazy içerikle sonradan değişebilir.
 * ScrollTrigger'ın ölçtüğü konum eskiyebileceği için footer hareketleri IntersectionObserver ile tetiklenir:
 * öğe gerçekten görününce oynar, ölçüm gerekmez.
 */

// Öğe ekranın alt %12'lik payını geçince açılır (REVEAL_START ile aynı his).
const REVEAL_MARGIN = '0px 0px -12% 0px';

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

// Fotoğraf footer'a girerken bu ölçekten tam ölçeğe yaklaşır: izleyiciye doğru gelir.
const PHOTO_APPROACH_SCALE = 1.12;

type ApproachParts = {
  /** İlerlemenin ölçüldüğü footer. Sayfanın en sonundadır. */
  footer: HTMLElement;
  /** Yaklaşan fotoğraf. */
  photo: HTMLElement;
  /** Fotoğrafı başta tamamen kapatan, footer'a girdikçe kaybolan zemin rengi örtü. */
  cover: HTMLElement;
};

/**
 * Footer'a scroll ettikçe arka plan fotoğrafı karanlıktan aydınlanır ve izleyiciye doğru yaklaşır; geri scroll'da
 * aynı yoldan çekilir. İlerleme her karede footer'ın ekrandaki konumundan okunur: ScrollTrigger gibi önceden
 * ölçülen bir konuma dayanmadığı için sayfa yüksekliği sonradan değişse de eskimez. Footer ekran dışındayken
 * hiçbir şey hesaplanmaz. Footer'ın üst kenarı ekranın altına değince başlar, footer ekranı doldurunca
 * (ya da sayfa sonuna gelince) tamamlanır.
 */
export function approachPhoto({ footer, photo, cover }: ApproachParts): Cleanup {
  const timeline = gsap
    .timeline({ paused: true, defaults: { ease: 'none' } })
    .fromTo(photo, { scale: 1 }, { scale: PHOTO_APPROACH_SCALE }, 0)
    .fromTo(cover, { autoAlpha: 1 }, { autoAlpha: 0, ease: 'power1.out' }, 0);

  const update = () => {
    const { top, height } = footer.getBoundingClientRect();
    const viewport = window.innerHeight;
    const distance = Math.min(height, viewport);
    timeline.progress(gsap.utils.clamp(0, 1, (viewport - top) / distance));
  };
  update();

  const observer = new IntersectionObserver((entries) => {
    if (entries.some((entry) => entry.isIntersecting)) {
      update();
      gsap.ticker.add(update);
    } else gsap.ticker.remove(update);
  });
  observer.observe(footer);

  return () => {
    observer.disconnect();
    gsap.ticker.remove(update);
    timeline.kill();
  };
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
