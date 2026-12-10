import { gsap } from './gsap';

// Etkin yatay dizilerin kayıtları: şeridi, şeridi kaydıran tween'e bağlar. Bölüm rayı, hero'daki atlamalar ve
// klavye odağı bir bölümün dikey scroll'daki karşılığını buradan bulur.
const tracks = new Map<HTMLElement, gsap.core.Tween>();

/**
 * Yan yana duran panelleri dikey scroll'a bağlar: kap ekranın tepesinde pin'lenir, şerit sola kayar, son panel
 * yerine oturunca sayfa dikey akışına döner. Scroll mesafesi yatay mesafeye eşittir (1:1), hareket parmağın ya da
 * tekerleğin hızını aynen izler. Tween doğrusaldır, içindeki öğeler `containerAnimation` olarak kullanabilir.
 *
 * Pin, sayfanın aşağısındaki ScrollTrigger'lardan sonra kurulabildiği için önce hesaplanır (`refreshPriority`),
 * böylece pin mesafesi alttaki bölümlerin başlangıcına eklenir.
 */
export function createHorizontalScroll(viewport: HTMLElement, track: HTMLElement) {
  const distance = () => Math.max(track.scrollWidth - viewport.clientWidth, 0);

  const tween = gsap.to(track, {
    x: () => -distance(),
    ease: 'none',
    scrollTrigger: {
      trigger: viewport,
      start: 'top top',
      end: () => `+=${distance()}`,
      pin: true,
      scrub: true,
      anticipatePin: 1,
      invalidateOnRefresh: true,
      refreshPriority: 1,
    },
  });
  tracks.set(track, tween);

  return {
    tween,
    dispose: () => {
      if (tracks.get(track) === tween) tracks.delete(track);
    },
  };
}

/**
 * Yatay dizideki bir öğenin bulunduğu panelin tam ekrana oturduğu dikey scroll konumu.
 * Öğe etkin bir yatay dizide değilse `null` döner (dikey akışta normal konumu geçerlidir).
 */
export function getHorizontalScrollTarget(element: Element): number | null {
  for (const [track, tween] of tracks) {
    if (!track.contains(element)) continue;

    const trigger = tween.scrollTrigger;
    const panel = Array.from(track.children).find((child) => child.contains(element));
    if (!trigger || !(panel instanceof HTMLElement)) return null;

    return Math.min(trigger.start + panel.offsetLeft, trigger.end);
  }

  return null;
}

/** Öğe, yatay dizide ilk panelden sonra mı duruyor (dikey konumu değil, yatay konumu belirleyici mi)? */
export function isHorizontallyOffset(element: Element): boolean {
  for (const track of tracks.keys()) {
    if (!track.contains(element)) continue;
    const panel = Array.from(track.children).find((child) => child.contains(element));
    return panel instanceof HTMLElement && panel.offsetLeft > 0;
  }

  return false;
}
