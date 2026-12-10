import { Fragment, type MouseEvent, useId, useLayoutEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { gsap, MOTION, ScrollTrigger, useGSAP } from '../../../animations/gsap';
import { energizeHeading, riseWords } from '../../../animations/home';
import { getHorizontalScrollTarget } from '../../../animations/horizontal';
import { getPageIntroDelay } from '../../../animations/pageIntro';
import { riseIn } from '../../../animations/product';
import { HERO_PHOTOS, heroPhotoSrc, heroPhotoSrcSet } from '../../../content/homeImages';
import { usePrefersReducedMotion } from '../../../hooks/useDevice';
import { useSmoothScroll } from '../../../hooks/useSmoothScroll';
import { BrandMarquee } from '../BrandMarquee/BrandMarquee';
import styles from './HomeHero.module.css';

type Word = { text: string; muted: boolean };

/** Slogan çevirisini kelimelere ayırır. `<em>` içindeki kelimeler ikinci tonda (soluk) yazılır. */
function splitSlogan(title: string): Word[] {
  const words: Word[] = [];
  let muted = false;

  for (const part of title.split(/(<\/?em>)/)) {
    if (part === '<em>') muted = true;
    else if (part === '</em>') muted = false;
    else for (const text of part.split(/\s+/)) if (text) words.push({ text, muted });
  }

  return words;
}

function pad(value: number) {
  return String(value).padStart(2, '0');
}

type Controller = {
  goTo: (index: number) => void;
  step: (delta: 1 | -1) => void;
  setFocusHeld: (isHeld: boolean) => void;
};

type Transition = 'rise' | 'slide';

/** Sloganın indiği bölüm: sayfadaki id'si ve ekran okuyucuya söylenen adı. */
export type HeroTarget = { key: string; label: string };

/** Parmak veya fare bu kadar oynamadan çekişin yönü (yatay/dikey) belirlenmez. */
const AXIS_LOCK = 6;
/** Bırakınca geçiş için gereken çekiş: ekran genişliğinin bu oranı, en fazla SWIPE_MAX piksel. */
const SWIPE_RATIO = 0.2;
const SWIPE_MAX = 96;
/** Hızlı fiske: bu sürede bu kadarlık çekiş de yeterlidir. */
const FLICK_DISTANCE = 24;
const FLICK_TIME = 250;
/** Fotoğraf, kaydığı çerçevenin içinde ters yöne bu oranda kayar: yazıdan yavaş akar, derinlik verir. */
const PHOTO_PARALLAX = 0.5;
/** Etkin fotoğraf bu ölçekten 1'e, slogan süresi boyunca yavaşça yaklaşır. */
const PHOTO_ZOOM = 1.08;

/**
 * Ana sayfanın açılışı: açık zeminde, ekranı kaplayan dev slogan. Kaynak sitedeki dört slogan kendiliğinden
 * değişirken kelime maskelerinden yükselip yukarı çıkarak yer değiştirir. Kullanıcı geçişlerinde sloganlar
 * yatay kayar: sürüklerken parmağı/fareyi birebir izler, sıradaki slogan çekilen yönün karşısından gelir.
 * Sloganların altındaki ince hatlar "Akım"ın vurgu rengiyle dolarak sıradaki slogana kalan süreyi gösterir.
 * Önceki/sonraki slogana yan kenarlardaki oklarla, hatlara basarak, dokunmatikte kaydırarak, masaüstünde
 * tıklayıp sürükleyerek geçilir. Klavye odağı karuseldeyken, sürüklerken ve hero ekran dışındayken süre işlemez.
 * Hareket azaltma tercihinde sloganlar kendiliğinden değişmez, anında geçilir.
 * Her sloganın alt metni, aynı sıradaki bölüme inen bir bağlantıdır ("Hat"): dört slogan sayfanın dört bölümünün
 * manşetidir, sayaçtaki 01–04 bölüm rayındaki 01–04 ile aynıdır. Bölüm adı yalnızca fareyle üzerine gelince ve
 * klavye odağında görünür: alt metin söner, yerine bölümün adı alttan yükselir. Varışta bölümün ana başlığı ya da beyanı akım gelmiş gibi yanar (`energizeHeading`), odak bölüm başlığına geçer.
 * Alt kenarda marka bandı durur.
 */
export function HomeHero({ targets = [] }: { targets?: readonly HeroTarget[] }) {
  const { t, i18n } = useTranslation('home');
  const prefersReducedMotion = usePrefersReducedMotion();
  const lenisRef = useSmoothScroll();
  const rootRef = useRef<HTMLElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const controllerRef = useRef<Controller | null>(null);
  const titleId = useId();
  const [active, setActive] = useState(0);
  // İlk fotoğraf inene kadar diğerleri istenmez, en büyük içerik boyaması (LCP) onunla yarışmasın.
  const [arePhotosQueued, setArePhotosQueued] = useState(false);

  const slides = t('hero.slides', { returnObjects: true });
  const total = slides.length;

  /*
   * Geniş ekranda alt metin tek satırdır ve sağ ucu, sloganın son satırındaki son kelimenin sağ ucuyla hizalanır.
   * Satır kırılması yazı boyuna ve ekrana bağlı olduğu için CSS ile bulunamaz: son kelimenin bitişi ölçülür,
   * alt metnin soldan payı (`--text-offset`) buna göre verilir. offset* değerleri transform'dan etkilenmez,
   * kayan ya da yükselen sloganlarda da doğru ölçülür. Alt metin satırdan uzunsa pay sıfırdır, soldan başlar.
   * Dar ekranda CSS bu değişkeni kullanmaz.
   */
  useLayoutEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const slideElements = Array.from(root.querySelectorAll<HTMLElement>('[data-slide]'));

    const align = () => {
      slideElements.forEach((slide) => {
        const masks = slide.querySelectorAll<HTMLElement>('[data-mask]');
        const lastWord = masks[masks.length - 1];
        const text = slide.querySelector<HTMLElement>('[data-slide-text]');
        if (!lastWord || !text) return;
        const lineEnd = lastWord.offsetLeft + lastWord.offsetWidth;
        slide.style.setProperty('--text-offset', `${Math.max(0, lineEnd - text.offsetWidth)}px`);
      });
    };

    align();
    const observer = new ResizeObserver(align);
    slideElements.forEach((slide) => observer.observe(slide));
    let isActive = true;
    // Yazı tipi inince kelime genişlikleri değişir.
    void document.fonts.ready.then(() => {
      if (isActive) align();
    });

    return () => {
      isActive = false;
      observer.disconnect();
    };
  }, [i18n.language]);

  useGSAP(
    (_context, contextSafe) => {
      const root = rootRef.current;
      const stage = stageRef.current;
      if (!root || !stage || !contextSafe) return;

      const slideElements = Array.from(root.querySelectorAll<HTMLElement>('[data-slide]'));
      const fills = Array.from(root.querySelectorAll<HTMLElement>('[data-fill]'));
      const wordsOf = (slide: Element) => Array.from(slide.querySelectorAll('[data-word]'));
      const textOf = (slide: Element) => slide.querySelector('[data-slide-text]');
      const frames = Array.from(root.querySelectorAll<HTMLElement>('[data-photo]'));
      const imageOf = (index: number) => frames[index]?.querySelector<HTMLElement>('[data-photo-image]') ?? null;
      const count = slideElements.length;

      // Slogan, fotoğraf çerçevesi ve çerçevedeki fotoğraf birlikte yerleşir; fotoğraf ters yönde yavaş kayar.
      const place = (index: number, x: number) => {
        gsap.set([slideElements[index], frames[index]].filter(Boolean), { x });
        const image = imageOf(index);
        if (image) gsap.set(image, { x: -x * PHOTO_PARALLAX });
      };

      const show = (index: number, isVisible: boolean) =>
        gsap.set([slideElements[index], frames[index]].filter(Boolean), { autoAlpha: isVisible ? 1 : 0 });

      // Etkin fotoğrafın yavaş yaklaşması (Ken Burns), yalnızca transform.
      const zoomIn = (index: number) => {
        const image = imageOf(index);
        if (!image || prefersReducedMotion) return;
        gsap.fromTo(
          image,
          { scale: PHOTO_ZOOM },
          { scale: 1, duration: MOTION.heroSlide + MOTION.heroSwap, ease: 'none', overwrite: 'auto' },
        );
      };

      let current = 0;
      let isFocusHeld = false;
      let isDragHeld = false;
      let isInView = true;
      let timer: gsap.core.Tween | null = null;
      let swap: gsap.core.Timeline | null = null;

      slideElements.forEach((_slide, index) => show(index, index === 0));

      const syncTimer = () => timer?.paused(isFocusHeld || isDragHeld || !isInView);

      // Geçen sloganların hattı dolu, sıradakilerin boş durur; etkin hat süre boyunca dolar.
      const startTimer = () => {
        timer?.kill();
        timer = null;
        fills.forEach((fill, index) => gsap.set(fill, { scaleX: index < current ? 1 : 0 }));

        if (prefersReducedMotion) {
          gsap.set(fills[current], { scaleX: 1 });
          return;
        }

        timer = gsap.to(fills[current], {
          scaleX: 1,
          duration: MOTION.heroSlide,
          ease: 'none',
          paused: true,
          onComplete: () => goTo((current + 1) % count, 1),
        });
        syncTimer();
      };

      // Kullanıcı geçişinde sloganların kaydığı mesafe: hero'nun tamamı, böylece giden slogan kenardan tamamen çıkar.
      const slideDistance = () => root.clientWidth;

      /**
       * direction 1: ileri, -1: geri.
       * rise: kelimeler maskeden çıkar (ileride yukarı, geride aşağı), yenileri karşıdan gelir.
       * slide: giden slogan çekiş yönüne kayar, gelen karşı kenardan girer; sürüklemeden devralınırsa
       * sloganların o anki konumundan sürer.
       */
      const goTo = contextSafe(
        (next: number, direction: 1 | -1 = next > current ? 1 : -1, transition: Transition = 'rise') => {
          if (next === current || !slideElements[next]) return;

          const previous = current;
          const from = slideElements[previous];
          const to = slideElements[next];
          const fromFrame = frames[previous];
          const toFrame = frames[next];
          const fromImage = imageOf(previous);
          const toImage = imageOf(next);
          swap?.progress(1);
          current = next;
          setActive(next);

          if (prefersReducedMotion) {
            show(previous, false);
            place(previous, 0);
            show(next, true);
            place(next, 0);
            startTimer();
            return;
          }

          if (transition === 'slide') {
            const distance = slideDistance();
            // Gelen slogan sürüklemeyle görünür hale gelmediyse karşı kenarda başlar.
            if (Number(gsap.getProperty(to, 'opacity')) === 0) place(next, distance * direction);
            const remaining = Math.min(1, Math.abs(Number(gsap.getProperty(to, 'x'))) / distance);
            const duration = Math.max(MOTION.base, MOTION.slow * remaining);
            const outgoing = [from, fromFrame].filter(Boolean);
            const incoming = [to, toFrame].filter(Boolean);

            swap = gsap
              .timeline({ defaults: { ease: MOTION.easeSwipe, duration } })
              .set(incoming, { autoAlpha: 1 }, 0)
              .to(outgoing, { x: -distance * direction }, 0)
              .to(incoming, { x: 0 }, 0)
              .add(() => {
                place(previous, 0);
                show(previous, false);
              });
            if (fromImage) swap.to(fromImage, { x: distance * direction * PHOTO_PARALLAX }, 0);
            if (toImage) swap.to(toImage, { x: 0 }, 0);

            zoomIn(next);
            startTimer();
            return;
          }

          const exit = -115 * direction;
          const stagger = (each: number) => ({ each, from: direction > 0 ? ('start' as const) : ('end' as const) });
          const enterAt = MOTION.heroSwap * 0.35;
          swap = gsap
            .timeline({ defaults: { ease: MOTION.ease } })
            .to(wordsOf(from), { yPercent: exit, duration: MOTION.heroSwap * 0.7, stagger: stagger(MOTION.stagger) }, 0)
            .to(textOf(from), { autoAlpha: 0, duration: MOTION.heroSwap * 0.5 }, 0)
            .set(to, { autoAlpha: 1 }, enterAt)
            .fromTo(
              wordsOf(to),
              { yPercent: -exit },
              { yPercent: 0, duration: MOTION.heroSwap, stagger: stagger(MOTION.stagger * 1.4) },
              enterAt,
            )
            .fromTo(
              textOf(to),
              { autoAlpha: 0, y: 12 * direction },
              { autoAlpha: 1, y: 0, duration: MOTION.heroSwap },
              enterAt + 0.15,
            )
            // Eski slogan gizlendikten sonra bir sonraki gelişi için yerine döner.
            .set(from, { autoAlpha: 0 })
            .set(wordsOf(from), { yPercent: 0 })
            .set(textOf(from), { autoAlpha: 1 });

          // Fotoğraflar üst üste erir: gelen çerçeve üste alınır, giden altında görünür kalır.
          if (fromFrame && toFrame) {
            frames.forEach((frame) => gsap.set(frame, { zIndex: frame === toFrame ? 2 : frame === fromFrame ? 1 : 0 }));
            swap
              .fromTo(toFrame, { autoAlpha: 0 }, { autoAlpha: 1, duration: MOTION.heroSwap * 1.2 }, 0.1)
              .set(fromFrame, { autoAlpha: 0 });
          }

          zoomIn(next);
          startTimer();
        },
      );

      const wrap = (index: number) => (index + count) % count;
      const step = (delta: 1 | -1) => goTo(wrap(current + delta), delta, 'slide');

      controllerRef.current = {
        goTo: (index) => goTo(index, index > current ? 1 : -1, 'slide'),
        step,
        setFocusHeld: (value) => {
          isFocusHeld = value;
          syncTimer();
        },
      };

      /*
       * Kaydırma ve sürükleme. Dikey kaydırma tarayıcıda kalır (touch-action: pan-y). Yatay çekişte etkin slogan
       * parmağı birebir izler, çekilen yönün karşısındaki komşu slogan da kenardan ona eşlik eder.
       */
      let drag: { id: number; x: number; y: number; time: number; axis: 'x' | 'y' | null } | null = null;
      let neighbor: number | null = null;

      const neighborIndex = (dx: number) => wrap(current + (dx < 0 ? 1 : -1));

      const hideNeighbor = () => {
        if (neighbor !== null && neighbor !== current) {
          show(neighbor, false);
          place(neighbor, 0);
        }
        neighbor = null;
      };

      const finishDrag = (pointerId: number) => {
        drag = null;
        delete stage.dataset.dragging;
        if (stage.hasPointerCapture(pointerId)) stage.releasePointerCapture(pointerId);
        isDragHeld = false;
      };

      const onPointerDown = (event: PointerEvent) => {
        if (drag || !event.isPrimary || event.button !== 0) return;
        if (event.target instanceof Element && event.target.closest('button, a')) return;
        // Farede yazı seçimi ve sürükleme hayaleti başlamasın.
        if (event.pointerType === 'mouse') event.preventDefault();
        // Süren geçiş varsa sonuna atlanır, çekiş sloganların durağan halinden başlar.
        swap?.progress(1);
        drag = { id: event.pointerId, x: event.clientX, y: event.clientY, time: event.timeStamp, axis: null };
        stage.setPointerCapture(event.pointerId);
        isDragHeld = true;
        syncTimer();
      };

      const onPointerMove = contextSafe((event: PointerEvent) => {
        if (!drag || event.pointerId !== drag.id) return;
        const dx = event.clientX - drag.x;
        const dy = event.clientY - drag.y;

        if (!drag.axis) {
          if (Math.abs(dx) < AXIS_LOCK && Math.abs(dy) < AXIS_LOCK) return;
          drag.axis = Math.abs(dx) > Math.abs(dy) ? 'x' : 'y';
          // Dikey çekiş karuselin işi değil: fare bırakılır, dokunmatikte tarayıcı kaydırır.
          if (drag.axis === 'y') {
            finishDrag(event.pointerId);
            syncTimer();
            return;
          }
          stage.dataset.dragging = '';
        }

        if (prefersReducedMotion) return;

        const next = neighborIndex(dx);
        if (next !== neighbor) {
          hideNeighbor();
          if (next !== current) {
            neighbor = next;
            show(next, true);
            const image = imageOf(next);
            if (image) gsap.set(image, { scale: PHOTO_ZOOM });
          }
        }
        const distance = slideDistance();
        place(current, dx);
        if (neighbor !== null) place(neighbor, dx + (dx < 0 ? distance : -distance));
      });

      const endDrag = contextSafe((event: PointerEvent, isCancelled: boolean) => {
        if (!drag || event.pointerId !== drag.id) return;
        const { axis } = drag;
        const dx = event.clientX - drag.x;
        const elapsed = event.timeStamp - drag.time;
        finishDrag(event.pointerId);

        const distance = Math.abs(dx);
        const threshold = Math.min(slideDistance() * SWIPE_RATIO, SWIPE_MAX);
        const isSwipe = distance >= threshold || (distance >= FLICK_DISTANCE && elapsed < FLICK_TIME);

        if (!isCancelled && axis === 'x' && isSwipe) {
          // Sola çekiş sonraki, sağa çekiş önceki slogan; geçiş sloganların bırakıldığı yerden sürer.
          neighbor = null;
          goTo(neighborIndex(dx), dx < 0 ? 1 : -1, 'slide');
          return;
        }

        // Yeterli çekiş yoksa slogan yerine, komşusu kenarına döner.
        const back = neighbor;
        neighbor = null;
        if (axis === 'x' && !prefersReducedMotion) {
          const edge = dx < 0 ? slideDistance() : -slideDistance();
          const image = imageOf(current);
          swap = gsap
            .timeline({ defaults: { ease: MOTION.easeSwipe, duration: MOTION.base } })
            .to([slideElements[current], frames[current]].filter(Boolean), { x: 0 }, 0);
          if (image) swap.to(image, { x: 0 }, 0);
          if (back !== null) {
            const backImage = imageOf(back);
            swap.to([slideElements[back], frames[back]].filter(Boolean), { x: edge }, 0);
            if (backImage) swap.to(backImage, { x: -edge * PHOTO_PARALLAX }, 0);
            swap.add(() => {
              show(back, false);
              place(back, 0);
            });
          }
        }
        syncTimer();
      });

      const onPointerUp = (event: PointerEvent) => endDrag(event, false);
      // Tarayıcı kaydırmayı devralınca çekiş iptal olur.
      const onPointerCancel = (event: PointerEvent) => endDrag(event, true);

      stage.addEventListener('pointerdown', onPointerDown);
      stage.addEventListener('pointermove', onPointerMove);
      stage.addEventListener('pointerup', onPointerUp);
      stage.addEventListener('pointercancel', onPointerCancel);

      const removeDrag = () => {
        stage.removeEventListener('pointerdown', onPointerDown);
        stage.removeEventListener('pointermove', onPointerMove);
        stage.removeEventListener('pointerup', onPointerUp);
        stage.removeEventListener('pointercancel', onPointerCancel);
        delete stage.dataset.dragging;
        controllerRef.current = null;
      };

      // Hero ekran dışındayken süre işlemez.
      ScrollTrigger.create({
        trigger: root,
        start: 'top bottom',
        end: 'bottom top',
        onToggle: (self) => {
          isInView = self.isActive;
          syncTimer();
        },
      });

      if (prefersReducedMotion) {
        startTimer();
        return removeDrag;
      }

      // Açılış: fotoğraf belirip yaklaşırken ilk slogan kelime kelime yükselir, üst satır, oklar ve kontroller belirir,
      // ardından süre başlar.
      const delay = getPageIntroDelay();
      if (frames[0]) gsap.from(frames[0], { autoAlpha: 0, duration: MOTION.slow, delay, ease: MOTION.ease });
      zoomIn(0);
      const firstSlide = slideElements[0];
      if (firstSlide) {
        riseWords(wordsOf(firstSlide), { delay });
        const firstText = textOf(firstSlide);
        if (firstText) riseIn([firstText], root, { delay: delay + 0.35 });
      }
      riseIn(Array.from(root.querySelectorAll('[data-hero-rise]')), root, { delay: delay + 0.2 });
      gsap.delayedCall(delay + MOTION.slow, startTimer);

      return removeDrag;
    },
    { scope: rootRef, dependencies: [prefersReducedMotion], revertOnUpdate: true },
  );

  // Slogandan bölüme iniş: Lenis ile kayılır, varışta bölümün başlığı yanar ve odak bölüm başlığına geçer.
  const jumpTo = (event: MouseEvent<HTMLAnchorElement>, id: string) => {
    const section = document.getElementById(id);
    if (!section) return;
    event.preventDefault();

    const arrive = () => {
      section.querySelector<HTMLElement>('h2')?.focus({ preventScroll: true });
      const heading = section.querySelector<HTMLElement>('[data-arrival]');
      if (heading && !prefersReducedMotion) energizeHeading(heading);
    };

    // Yatay dizideki bölümün hedefi, panelinin tam ekrana oturduğu dikey konumdur.
    const horizontalTarget = getHorizontalScrollTarget(section);
    const lenis = lenisRef.current;
    if (lenis) {
      lenis.scrollTo(horizontalTarget ?? section, { force: true, immediate: prefersReducedMotion, onComplete: arrive });
    } else {
      if (horizontalTarget === null) section.scrollIntoView({ behavior: prefersReducedMotion ? 'auto' : 'smooth' });
      else window.scrollTo({ top: horizontalTarget, behavior: prefersReducedMotion ? 'auto' : 'smooth' });
      arrive();
    }
  };

  // Klavye odağı karuseldeki düğmelere girince geçiş bekler, çıkınca kaldığı yerden sürer.
  const holdFocus = (isHeld: boolean) => controllerRef.current?.setFocusHeld(isHeld);

  return (
    <section ref={rootRef} className={styles.hero} aria-labelledby={titleId}>
      <div
        ref={stageRef}
        className={styles.stage}
        data-surface="dark"
        onFocus={(event) => holdFocus(event.target instanceof Element && event.target.matches(':focus-visible'))}
        onBlur={() => holdFocus(false)}
      >
        {/* Sloganların temsilî fotoğrafları. Anlamı sloganlar taşır, fotoğraflar süs sayılır. */}
        <div className={styles.photos} aria-hidden="true">
          {HERO_PHOTOS.slice(0, total).map((photo, index) => {
            const isFirst = index === 0;
            const isRequested = isFirst || arePhotosQueued;
            return (
              <div key={photo.name} className={styles.photoFrame} data-photo>
                <img
                  className={styles.photo}
                  src={isRequested ? heroPhotoSrc(photo) : undefined}
                  srcSet={isRequested ? heroPhotoSrcSet(photo) : undefined}
                  sizes="(max-aspect-ratio: 3/2) 150vh, 100vw"
                  width={1920}
                  height={Math.round(1920 / photo.ratio)}
                  alt=""
                  style={{ objectPosition: photo.position }}
                  fetchPriority={isFirst ? 'high' : 'low'}
                  decoding="async"
                  draggable={false}
                  onLoad={isFirst ? () => setArePhotosQueued(true) : undefined}
                  onError={isFirst ? () => setArePhotosQueued(true) : undefined}
                  data-photo-image
                />
              </div>
            );
          })}
          <div className={styles.scrim} />
        </div>

        {/* Firma adı ve sloganı ekranda görünmez (kullanıcı isteği), sayfa başlığı olarak ekran okuyucu ve arama motoru için durur. */}
        <h1 id={titleId} className={styles.srOnly}>
          <span>{t('hero.company')}</span> <span>{t('hero.tagline')}</span>
        </h1>

        <div className={styles.slides} role="group" aria-label={t('hero.carousel.label')}>
          {/* Kendiliğinden dönerken her değişim okunmaz (APG carousel deseni). */}
          <div className={styles.slideStack} aria-live={prefersReducedMotion ? 'polite' : 'off'}>
            {slides.map((slide, index) => (
              <div
                key={index}
                className={styles.slide}
                role="group"
                aria-label={t('hero.carousel.slide', { current: index + 1, total })}
                aria-hidden={index !== active}
                data-slide
              >
                <p className={styles.slogan}>
                  {splitSlogan(slide.title).map((word, wordIndex) => (
                    <Fragment key={wordIndex}>
                      {wordIndex > 0 && ' '}
                      <span className={styles.mask} data-mask>
                        <span className={`${styles.word} ${word.muted ? styles.muted : ''}`} data-word>
                          {word.text}
                        </span>
                      </span>
                    </Fragment>
                  ))}
                </p>
                {targets[index] ? (
                  <a
                    className={`${styles.slideText} ${styles.jump}`}
                    href={`#${targets[index].key}`}
                    tabIndex={index === active ? undefined : -1}
                    onClick={(event) => jumpTo(event, targets[index].key)}
                    data-slide-text
                  >
                    <span className={styles.jumpText}>{slide.text}</span>
                    {/* Görünmez birleştirici, ok satır başına tek başına düşmesin. */}
                    {'\u2060'}
                    <span className={styles.jumpIcon} aria-hidden="true">
                      {[0, 1].map((copy) => (
                        <svg key={copy} className={styles.jumpArrow} viewBox="0 0 24 24" fill="none">
                          <path d="M12 4v16m-6-6 6 6 6-6" stroke="currentColor" strokeWidth="1.75" />
                        </svg>
                      ))}
                    </span>
                    {/* Fareyle üzerine gelince (ve klavye odağında) alt metin, inilecek bölümün adına döner. */}
                    <span className={styles.jumpTarget} aria-hidden="true">
                      <span className={styles.jumpTargetText}>
                        {targets[index].label}
                      </span>
                    </span>
                    <span className={styles.srOnly}>{t('hero.carousel.jump', { section: targets[index].label })}</span>
                  </a>
                ) : (
                  <p className={styles.slideText} data-slide-text>
                    {slide.text}
                  </p>
                )}
              </div>
            ))}
          </div>
        </div>

        <div className={styles.controls} data-hero-rise>
          <p className={styles.counter} aria-hidden="true">
            <span className={styles.counterCurrent}>{pad(active + 1)}</span>
            <span className={styles.counterTotal}>/{pad(total)}</span>
          </p>

          <ol className={styles.segments}>
            {slides.map((_slide, index) => (
              <li key={index}>
                <button
                  className={styles.segment}
                  type="button"
                  aria-label={t('hero.carousel.goTo', { index: index + 1 })}
                  aria-current={index === active ? 'true' : undefined}
                  onClick={() => controllerRef.current?.goTo(index)}
                >
                  <span className={styles.track}>
                    <span className={styles.fill} data-fill />
                  </span>
                </button>
              </li>
            ))}
          </ol>
        </div>

        {/* Yan kenarların ortasında önceki/sonraki okları: görünen ok kenar boşluğunda, dokunma alanı 44 px. */}
        {([-1, 1] as const).map((delta) => (
          <button
            key={delta}
            className={`${styles.arrow} ${delta < 0 ? styles.arrowPrev : styles.arrowNext}`}
            type="button"
            aria-label={delta < 0 ? t('hero.carousel.previous') : t('hero.carousel.next')}
            onClick={() => controllerRef.current?.step(delta)}
            data-hero-rise
          >
            <span className={styles.arrowGlyph}>
              <svg className={styles.arrowIcon} viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <path d="M20 12H4m6-6-6 6 6 6" stroke="currentColor" strokeWidth="1.5" />
              </svg>
            </span>
          </button>
        ))}

        {HERO_PHOTOS[active] && (
          <p className={styles.credit} data-hero-rise>
            <a className={styles.creditLink} href={HERO_PHOTOS[active].credit.source} target="_blank" rel="noopener noreferrer">
              {t('hero.carousel.credit', {
                author: HERO_PHOTOS[active].credit.author,
                license: HERO_PHOTOS[active].credit.license,
              })}
            </a>
          </p>
        )}
      </div>

      <BrandMarquee className={styles.marquee} data-surface="light" />
    </section>
  );
}
