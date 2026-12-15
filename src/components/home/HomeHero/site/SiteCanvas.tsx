import { type RefObject, useEffect, useRef } from 'react';
import * as THREE from 'three';
import { CAMERA, EXPOSURE, FOCUS, FRAME_RATE, SKY, type SiteProduct } from './siteConfig';
import { createSite, initialDetailLevel, type Site, type SiteDetailLevel, type SiteProductSpot, type SiteQuality } from './siteScene';

/** Sahnenin sağdan (geniş ekranda pencere) ve alttan (telefonda pencere) kaplanan kısmı, piksel. */
export type FrameInset = { right: number; bottom: number };

export type SiteCanvasProps = {
  /** Hero ekrandaysa çizilir; değilse döngü tamamen durur. */
  active: boolean;
  quality: SiteQuality;
  /** Çözünürlük (piksel oranı) üst sınırı. */
  maxDpr: number;
  reducedMotion: boolean;
  /** Açılış hareketinin beklemesi (sn). */
  introDelay: number;
  onReady: () => void;
  /** WebGL yok ya da bağlam kayboldu: hero yedek görünüme geçer. */
  onError: () => void;
  /** Seçili ürün grubu: kamera ona yaklaşır, gerisi kararır. */
  selected: SiteProduct | null;
  /** Vurgulanan grup (fareyle üstünde ya da işaretçisi odakta). */
  highlighted: SiteProduct | null;
  /** Pencerenin kapladığı pay: sahnenin ortası kalan alanın ortasına kayar. */
  inset: FrameInset;
  /** Fare bir grubun üstüne gelince (null: boşluğa). Yalnızca farede. */
  onHover: (key: SiteProduct | null) => void;
  /** Tıklama ya da dokunma: grup ya da boşluk (null). Sürükleme tıklama sayılmaz. */
  onPick: (key: SiteProduct | null) => void;
  /** Grupların sahne içi adları: her çizilen karede grubun ad noktasına taşınır. */
  labelsRef: RefObject<Map<SiteProduct, HTMLElement>>;
};

/** Bu kadar oynamadan sürükleme başlamaz (px). */
const DRAG_THRESHOLD = 6;
/** Fareyle dikey sürüklemede piksel başına eğim (derece). */
const DRAG_PITCH = 0.08;
/**
 * Sayfa kayarken çizim durur, son kaydırma olayından bu kadar sonra (ms) sürer. Kayarken sahne son karesiyle sayfayla
 * birlikte kayar; çizim ana iş parçacığını (Lenis kaydırması orada) ve ekran kartını (sayfanın birleştirmesi) paylaşmaz.
 */
const SCROLL_PAUSE_MS = 180;

const easeOutCubic = (t: number) => 1 - (1 - t) ** 3;
const easeInOut = (t: number) => t * t * (3 - 2 * t);

/** Işının çarptığı en yakın grup (seçim kutularıyla). */
function pickSpot(ray: THREE.Ray, spots: readonly SiteProductSpot[], point: THREE.Vector3) {
  let best: SiteProduct | null = null;
  let bestDistance = Infinity;
  for (const spot of spots) {
    for (const box of spot.hits) {
      if (!ray.intersectBox(box, point)) continue;
      const distance = point.distanceTo(ray.origin);
      if (distance < bestDistance) {
        bestDistance = distance;
        best = spot.key;
      }
    }
  }
  return best;
}

/**
 * Şantiyenin tuvali. React Three Fiber yerine doğrudan three: tek tuval, tek sahne, kare döngüsü tamamen burada.
 * - Kare hızı: boşta 30, sürüklerken 60 (yüksek yenileme hızlı ekranda da). Ekran dışında, arka plandaki sekmede,
 *   sayfa kayarken ve hareket azaltmada (etkileşim yokken) hiç çizilmez.
 * - Kalite bekçisi: kareler hedefin belirgin gerisinde kalırsa önce çözünürlük (1'e kadar), sonra yüzey ayrıntısı ve
 *   toz, en son yakın plan ayrıntı katmanı kapanır. Geri açılmaz (açılıp kapanıp titremesin).
 * - Fare tekerleği yakalanmaz: sayfa her zaman kayar, sahneye yakınlaşma yoktur.
 * - Yatay sürükleme sahneyi çevirir (dokunmatikte de); dikey parmak hareketi sayfayı kaydırır (touch-action: pan-y).
 * - Ürün grupları (kullanıcı isteği, Aralık 2026): farede üstüne gelinen grup bildirilir (adı imleçte yazar), tıklama ya da
 *   dokunma grubu seçer. Seçilince kamera gruba süzülür, grubun çerçevesi pencerenin bıraktığı alana sığar; seçim
 *   kalkınca açılış bakışına döner. Sürükleme seçimdeyken de sahneyi grubun çevresinde çevirir.
 * - Sahnedeki işler kendiliğinden, aralıklarla olur (`siteScene.ts`).
 */
export default function SiteCanvas(props: SiteCanvasProps) {
  const hostRef = useRef<HTMLDivElement>(null);
  const propsRef = useRef(props);
  const controlRef = useRef<{
    setActive: (active: boolean) => void;
    setMaxDpr: (maxDpr: number) => void;
    refresh: () => void;
  } | null>(null);

  useEffect(() => {
    propsRef.current = props;
  });

  useEffect(() => {
    controlRef.current?.setActive(props.active);
  }, [props.active]);

  // Çözünürlük sınırı değişince sahne yeniden kurulmaz, yalnızca tuval yeniden boyutlanır.
  useEffect(() => {
    controlRef.current?.setMaxDpr(props.maxDpr);
  }, [props.maxDpr]);

  // Seçim, vurgu ya da pencere payı değişince kare istenir (hareket azaltmada döngü ancak o zaman çizer).
  useEffect(() => {
    controlRef.current?.refresh();
  }, [props.selected, props.highlighted, props.inset]);

  const { quality, reducedMotion } = props;

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    const callbacks = () => propsRef.current;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: false,
        stencil: false,
        // Sahne hafif: dizüstünde harici ekran kartını uyandırıp ısıtmasın.
        powerPreference: 'low-power',
      });
    } catch {
      callbacks().onError();
      return;
    }
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 0;
    renderer.setClearColor(SKY.fog);
    const canvas = renderer.domElement;
    canvas.setAttribute('aria-hidden', 'true');
    Object.assign(canvas.style, { display: 'block', width: '100%', height: '100%', touchAction: 'pan-y' });
    host.append(canvas);

    const camera = new THREE.PerspectiveCamera(CAMERA.fov[0], 1, 1, 1200);
    const target = new THREE.Vector3(...CAMERA.target);
    let site: Site | null = null;
    let disposed = false;

    // --- Boyut ve çözünürlük -------------------------------------------------------------------------------
    let width = 1;
    let height = 1;
    let projectionDirty = true;
    let pixelRatio = Math.min(window.devicePixelRatio || 1, callbacks().maxDpr);
    const resize = () => {
      width = Math.max(1, host.clientWidth);
      height = Math.max(1, host.clientHeight);
      renderer.setPixelRatio(pixelRatio);
      renderer.setSize(width, height, false);
      projectionDirty = true;
      needsRender = true;
    };

    // --- Kamera ----------------------------------------------------------------------------------------------
    const rig = {
      yaw: 0,
      pitch: 0,
      velocity: 0,
      parallaxX: 0,
      parallaxY: 0,
      goalX: 0,
      goalY: 0,
      lastInteraction: -Infinity,
      swayWeight: 0,
    };
    let clock = 0;
    let introStart = Infinity;
    const mountedAt = performance.now();

    // Odak: seçili grubun çerçevesi. amount, açılış bakışından gruba geçişin oranı (0..1); grubun hedefi ve uzaklığı
    // ayrıca süzülür, böylece bir gruptan ötekine doğrudan geçilir. offset, pencerenin kapladığı payın yarısı (px).
    const heroTarget = new THREE.Vector3(...CAMERA.target);
    const focus = { amount: 0, target: new THREE.Vector3(), distance: 40, ready: false, offsetX: 0, offsetY: 0 };
    const focusGoal = new THREE.Vector3();
    const focusSize = new THREE.Vector3();
    let appliedOffset = { x: 0, y: 0 };

    /** Grubun çerçevesini, pencerenin bıraktığı alana `FOCUS.fill` oranında sığdıran uzaklık. */
    const fitDistance = (spot: SiteProductSpot, fov: number, aspect: number) => {
      const { inset } = callbacks();
      const size = spot.focus.getSize(focusSize);
      const radius = 0.5 * Math.hypot(size.x, size.y * 0.8, size.z);
      const tanV = Math.tan(THREE.MathUtils.degToRad(fov / 2));
      const usableX = Math.max(0.35, (width - inset.right) / width);
      const usableY = Math.max(0.35, (height - inset.bottom) / height);
      return Math.max(FOCUS.minDistance, radius / (Math.min(tanV * aspect * usableX, tanV * usableY) * FOCUS.fill));
    };

    /** Kamera yerleşimi. settling: hâlâ süzülüyor mu (tam kare hızı gerekir). */
    const placeCamera = (delta: number) => {
      const aspect = width / height;
      const wide = THREE.MathUtils.clamp((aspect - 0.55) / (1.5 - 0.55), 0, 1);
      const fov = THREE.MathUtils.lerp(CAMERA.fov[1], CAMERA.fov[0], wide);
      const basePitch = THREE.MathUtils.lerp(CAMERA.pitch[1], CAMERA.pitch[0], wide);
      const halfWidth = THREE.MathUtils.lerp(CAMERA.halfWidth[1], CAMERA.halfWidth[0], wide);
      const tanHalf = Math.tan(THREE.MathUtils.degToRad(fov / 2));
      const halfHeight = THREE.MathUtils.lerp(CAMERA.halfHeight[1], CAMERA.halfHeight[0], wide);
      let heroDistance = THREE.MathUtils.clamp(
        Math.max(halfWidth / (tanHalf * aspect), halfHeight / tanHalf),
        CAMERA.distance.min,
        CAMERA.distance.max,
      );

      const intro = reducedMotion ? 1 : easeOutCubic(THREE.MathUtils.clamp((clock - introStart) / CAMERA.introDuration, 0, 1));
      heroDistance *= THREE.MathUtils.lerp(CAMERA.introDistance, 1, intro);

      // Odak: seçili grup varsa hedef ve uzaklık ona süzülür; hareket azaltmada doğrudan atlar.
      const { selected, inset } = callbacks();
      const spot = selected ? site?.products.find(({ key }) => key === selected) : undefined;
      const follow = reducedMotion ? 1 : 1 - Math.exp(-delta * FOCUS.smoothing);
      if (spot) {
        const goalDistance = fitDistance(spot, fov, aspect);
        spot.focus.getCenter(focusGoal);
        focusGoal.y *= 0.8;
        if (!focus.ready || focus.amount < 0.01) {
          focus.target.copy(focusGoal);
          focus.distance = goalDistance;
          focus.ready = true;
        } else {
          focus.target.lerp(focusGoal, follow);
          focus.distance = Math.exp(THREE.MathUtils.lerp(Math.log(focus.distance), Math.log(goalDistance), follow));
        }
      }
      const amountGoal = spot ? 1 : 0;
      focus.amount += (amountGoal - focus.amount) * follow;
      if (Math.abs(amountGoal - focus.amount) < 0.001) focus.amount = amountGoal;
      const f = easeInOut(focus.amount);
      target.lerpVectors(heroTarget, focus.target, f);
      const distance = Math.exp(THREE.MathUtils.lerp(Math.log(heroDistance), Math.log(focus.distance), f));

      // Pencerenin payı: görüntü penceresi kaydırılır, sahne kalan alanın ortasına gelir (kamera yerinden oynamaz).
      focus.offsetX += (inset.right / 2 - focus.offsetX) * follow;
      focus.offsetY += (inset.bottom / 2 - focus.offsetY) * follow;
      if (Math.abs(inset.right / 2 - focus.offsetX) < 0.5) focus.offsetX = inset.right / 2;
      if (Math.abs(inset.bottom / 2 - focus.offsetY) < 0.5) focus.offsetY = inset.bottom / 2;

      // Sürükleme sonrası süzülme ve yumuşak sınır.
      rig.yaw += rig.velocity * delta;
      rig.velocity *= Math.exp(-delta * 5);
      if (Math.abs(rig.velocity) < 0.05) rig.velocity = 0;
      if (Math.abs(rig.yaw) > CAMERA.yawLimit) rig.yaw += (Math.sign(rig.yaw) * CAMERA.yawLimit - rig.yaw) * Math.min(1, delta * 6);

      // İmleç kayması ve boşta salınım (bir grup seçiliyken salınım yok).
      const parallax = Math.min(1, delta * 3);
      rig.parallaxX += (rig.goalX - rig.parallaxX) * parallax;
      rig.parallaxY += (rig.goalY - rig.parallaxY) * parallax;
      const idle = !reducedMotion && !spot && clock - rig.lastInteraction > CAMERA.idleResume;
      rig.swayWeight += ((idle ? 1 : 0) - rig.swayWeight) * Math.min(1, delta * 0.5);
      const sway = reducedMotion ? 0 : CAMERA.idleSway * Math.sin((clock * Math.PI * 2) / CAMERA.idlePeriod) * rig.swayWeight;

      const yaw = THREE.MathUtils.degToRad(CAMERA.yaw + rig.yaw + sway + rig.parallaxX * CAMERA.parallaxYaw);
      const heroPitch = basePitch + rig.pitch + CAMERA.introPitch * (1 - intro);
      const pitch = THREE.MathUtils.degToRad(
        THREE.MathUtils.lerp(heroPitch, FOCUS.pitch + rig.pitch * 0.6, f) + rig.parallaxY * CAMERA.parallaxPitch,
      );
      camera.position.set(
        target.x + Math.sin(yaw) * Math.cos(pitch) * distance,
        target.y + Math.sin(pitch) * distance,
        target.z + Math.cos(yaw) * Math.cos(pitch) * distance,
      );
      camera.lookAt(target);
      const offsetChanged = Math.abs(appliedOffset.x - focus.offsetX) > 0.1 || Math.abs(appliedOffset.y - focus.offsetY) > 0.1;
      if (projectionDirty || offsetChanged || camera.fov !== fov || camera.aspect !== aspect) {
        projectionDirty = false;
        camera.fov = fov;
        camera.aspect = aspect;
        if (Math.abs(focus.offsetX) > 0.5 || Math.abs(focus.offsetY) > 0.5) camera.setViewOffset(width, height, focus.offsetX, focus.offsetY, width, height);
        else camera.clearViewOffset();
        appliedOffset = { x: focus.offsetX, y: focus.offsetY };
        camera.updateProjectionMatrix();
        site?.setPointScale((height * pixelRatio) / (2 * tanHalf));
      }
      return (
        intro < 1 ||
        rig.velocity !== 0 ||
        focus.amount !== amountGoal ||
        (spot !== undefined && (focus.target.distanceToSquared(focusGoal) > 0.0004 || offsetChanged)) ||
        Math.abs(inset.right / 2 - focus.offsetX) > 0 ||
        Math.abs(inset.bottom / 2 - focus.offsetY) > 0 ||
        Math.abs(rig.goalX - rig.parallaxX) > 0.002 ||
        Math.abs(rig.goalY - rig.parallaxY) > 0.002
      );
    };

    // --- Seçim ve sahne içi adlar ----------------------------------------------------------------------------------
    const raycaster = new THREE.Raycaster();
    const pointerNdc = new THREE.Vector2();
    const hitPoint = new THREE.Vector3();
    const projected = new THREE.Vector3();
    // Farenin tuvaldeki son yeri (yoksa null) ve bildirilen son grup.
    let hoverClient: { x: number; y: number } | null = null;
    let hovered: SiteProduct | null = null;

    const pickAt = (clientX: number, clientY: number) => {
      if (!site) return null;
      const rect = canvas.getBoundingClientRect();
      pointerNdc.set(((clientX - rect.left) / rect.width) * 2 - 1, -((clientY - rect.top) / rect.height) * 2 + 1);
      raycaster.setFromCamera(pointerNdc, camera);
      return pickSpot(raycaster.ray, site.products, hitPoint);
    };

    const setHovered = (key: SiteProduct | null) => {
      if (key === hovered) return;
      hovered = key;
      callbacks().onHover(key);
    };

    /** Sahne içi adları grupların ad noktalarına taşır; kameranın arkasında ya da ekran dışında kalan gizlenir. */
    const placeLabels = () => {
      const labels = callbacks().labelsRef.current;
      if (!site || !labels) return;
      for (const spot of site.products) {
        const marker = labels.get(spot.key);
        if (!marker) continue;
        projected.copy(spot.anchor).project(camera);
        const x = (projected.x + 1) * 0.5 * width;
        const y = (1 - projected.y) * 0.5 * height;
        const visible = projected.z < 1 && x > -40 && x < width + 40 && y > -40 && y < height + 40;
        marker.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)`;
        marker.toggleAttribute('data-offscreen', !visible);
      }
    };

    // --- Girdi -------------------------------------------------------------------------------------------------
    let drag: { id: number; x: number; y: number; lastX: number; lastTime: number; axis: 'x' | 'y' | null; touch: boolean } | null = null;
    const interacted = () => {
      rig.lastInteraction = clock;
      needsRender = true;
    };

    const onPointerDown = (event: PointerEvent) => {
      if (!event.isPrimary || (event.pointerType === 'mouse' && event.button !== 0)) return;
      const touch = event.pointerType !== 'mouse';
      // Farede metin seçimi ve sürükleme hayaleti başlamasın.
      if (!touch) {
        event.preventDefault();
        canvas.setPointerCapture(event.pointerId);
      }
      drag = { id: event.pointerId, x: event.clientX, y: event.clientY, lastX: event.clientX, lastTime: event.timeStamp, axis: null, touch };
      rig.velocity = 0;
      wake();
    };

    const onPointerMove = (event: PointerEvent) => {
      if (!drag || event.pointerId !== drag.id) return;
      const dx = event.clientX - drag.x;
      const dy = event.clientY - drag.y;
      if (!drag.axis) {
        if (Math.hypot(dx, dy) < DRAG_THRESHOLD) return;
        drag.axis = Math.abs(dx) >= Math.abs(dy) ? 'x' : 'y';
        // Parmakla dikey hareket sayfanın işi: sahne bırakır, tarayıcı kaydırır.
        if (drag.touch && drag.axis === 'y') {
          drag = null;
          return;
        }
        if (drag.touch) canvas.setPointerCapture(event.pointerId);
        interacted();
      }
      const stepX = event.clientX - drag.lastX;
      const elapsed = Math.max(1, event.timeStamp - drag.lastTime) / 1000;
      rig.yaw -= stepX * CAMERA.dragYaw;
      rig.velocity = THREE.MathUtils.lerp(rig.velocity, (-stepX * CAMERA.dragYaw) / elapsed, 0.5);
      if (!drag.touch) rig.pitch = THREE.MathUtils.clamp(rig.pitch + event.movementY * DRAG_PITCH, 0, CAMERA.pitchLimit);
      drag.lastX = event.clientX;
      drag.lastTime = event.timeStamp;
      rig.lastInteraction = clock;
    };

    const endDrag = (event: PointerEvent, cancelled: boolean) => {
      if (!drag || event.pointerId !== drag.id) return;
      // Sürüklenmeden bırakılan basış tıklamadır: altındaki grup seçilir (boşluk seçimi kaldırır).
      const tapped = !cancelled && drag.axis === null;
      // Bırakmadan hemen önce durduysa ya da iptal edildiyse süzülme yok.
      if (cancelled || event.timeStamp - drag.lastTime > 80) rig.velocity = 0;
      drag = null;
      if (canvas.hasPointerCapture(event.pointerId)) canvas.releasePointerCapture(event.pointerId);
      if (tapped) {
        callbacks().onPick(pickAt(event.clientX, event.clientY));
        wake();
      }
    };

    // Fareyle üstüne gelme: yer kaydedilir, sınama bir sonraki karede yapılır (kare başına en çok bir kez).
    const onCanvasPointerMove = (event: PointerEvent) => {
      if (event.pointerType !== 'mouse') return;
      hoverClient = { x: event.clientX, y: event.clientY };
      wake();
    };
    const onCanvasPointerLeave = () => {
      hoverClient = null;
      setHovered(null);
    };
    const onPointerUp = (event: PointerEvent) => endDrag(event, false);
    const onPointerCancel = (event: PointerEvent) => endDrag(event, true);

    // İmleç kayması yalnızca farede: sayfanın her yerinde, hero görünürken.
    const onWindowPointerMove = (event: PointerEvent) => {
      if (event.pointerType !== 'mouse' || reducedMotion) return;
      rig.goalX = (event.clientX / window.innerWidth) * 2 - 1;
      rig.goalY = (event.clientY / window.innerHeight) * 2 - 1;
      wake();
    };

    let scrollPauseUntil = 0;
    const onScroll = () => {
      scrollPauseUntil = performance.now() + SCROLL_PAUSE_MS;
    };

    const onContextLost = (event: Event) => {
      event.preventDefault();
      stop();
      callbacks().onError();
    };

    canvas.addEventListener('pointerdown', onPointerDown);
    canvas.addEventListener('pointermove', onPointerMove);
    canvas.addEventListener('pointermove', onCanvasPointerMove);
    canvas.addEventListener('pointerleave', onCanvasPointerLeave);
    canvas.addEventListener('pointerup', onPointerUp);
    canvas.addEventListener('pointercancel', onPointerCancel);
    canvas.addEventListener('webglcontextlost', onContextLost);
    window.addEventListener('pointermove', onWindowPointerMove, { passive: true });
    window.addEventListener('scroll', onScroll, { passive: true });

    // --- Kare döngüsü ------------------------------------------------------------------------------------------
    let raf = 0;
    let running = false;
    let lastRender = 0;
    let needsRender = true;
    let cameraSettling = true;
    let highlightMoving = false;
    let readyFrames = 0;
    // Kalite bekçisi: kareler sürekli gecikiyorsa bir kademe düşülür (önce piksel oranı, sonra sahnenin ayrıntısı).
    let sampleFrames = 0;
    let slowFrames = 0;
    let detailLevel: SiteDetailLevel = initialDetailLevel(quality);

    const render = (delta: number) => {
      if (!site) return;
      clock += delta;
      cameraSettling = placeCamera(delta);
      // Sürüklerken üstüne gelme sınanmaz (imleç sahneyi çeviriyor), bırakınca yeniden.
      if (hoverClient && !drag?.axis) setHovered(pickAt(hoverClient.x, hoverClient.y));
      const { highlighted, selected } = callbacks();
      site.setHighlight(highlighted, selected);
      highlightMoving = site.update(clock, delta, camera.position);
      const lightsOn = reducedMotion ? 1 : THREE.MathUtils.smoothstep(clock - introStart, -0.2, 0.9);
      renderer.toneMappingExposure = EXPOSURE * (readyFrames < 2 ? 1 : lightsOn);

      renderer.render(site.scene, camera);
      placeLabels();
      needsRender = false;

      if (readyFrames < 3 && ++readyFrames === 3) {
        callbacks().onReady();
        // Açılışa kalan süre: sahne kurulurken geçen süre düşülür.
        const elapsed = (performance.now() - mountedAt) / 1000;
        introStart = clock + Math.max(0, callbacks().introDelay - elapsed);
      }
    };

    const tick = (now: number) => {
      raf = requestAnimationFrame(tick);
      const dragging = drag?.axis != null;
      // Açılış kareleri çizilmeden duraklanmaz (tuval o kareleri bekleyerek görünür olur).
      if (!dragging && readyFrames >= 3 && now < scrollPauseUntil) return;
      const busy = dragging || cameraSettling || highlightMoving || needsRender || readyFrames < 3;
      if (reducedMotion && !busy) {
        lastRender = now;
        return;
      }
      const interval = 1000 / (busy ? FRAME_RATE.active : FRAME_RATE.idle);
      if (now - lastRender < interval - 3) return;
      const delta = Math.min(0.1, (now - lastRender) / 1000);

      // Kareler hedefin belirgin gerisinde kalıyorsa çözünürlük düşürülür (en az 1).
      sampleFrames++;
      if (now - lastRender > interval * 1.6) slowFrames++;
      if (sampleFrames >= 90) {
        if (slowFrames > 45) {
          if (pixelRatio > 1) {
            pixelRatio = Math.max(1, pixelRatio * 0.8);
            resize();
          } else if (detailLevel < 2 && site) {
            detailLevel = (detailLevel + 1) as SiteDetailLevel;
            site.setDetailLevel(detailLevel);
          }
        }
        sampleFrames = 0;
        slowFrames = 0;
      }

      lastRender = now;
      render(delta);
    };

    const start = () => {
      if (running || disposed || !site) return;
      running = true;
      lastRender = performance.now() - 1000 / FRAME_RATE.active;
      raf = requestAnimationFrame(tick);
    };
    const stop = () => {
      running = false;
      cancelAnimationFrame(raf);
    };
    // Etkileşim geldiğinde bir kare istenir (hareket azaltmada döngü ancak o zaman çizer).
    function wake() {
      needsRender = true;
      if (!running && callbacks().active) start();
    }

    controlRef.current = {
      setActive: (active) => {
        if (active) start();
        else stop();
      },
      setMaxDpr: (value) => {
        pixelRatio = Math.min(window.devicePixelRatio || 1, value);
        resize();
      },
      refresh: wake,
    };

    const observer = new ResizeObserver(resize);
    observer.observe(host);
    resize();

    // Kurulum: ana iş parçacığı aşamalar arasında serbest kalır; shader'lar paralel derlenir.
    const pause = () => new Promise<void>((resolve) => window.setTimeout(resolve, 0));
    void (async () => {
      try {
        const built = await createSite({
          quality,
          ambientMotion: !reducedMotion,
          anisotropy: Math.min(4, renderer.capabilities.getMaxAnisotropy()),
          pause,
        });
        if (disposed) {
          built.dispose();
          return;
        }
        site = built;
        projectionDirty = true;
        placeCamera(0);
        await renderer.compileAsync(site.scene, camera).catch(() => undefined);
        if (disposed) return;
        if (callbacks().active) start();
      } catch {
        if (!disposed) callbacks().onError();
      }
    })();

    return () => {
      disposed = true;
      stop();
      controlRef.current = null;
      observer.disconnect();
      canvas.removeEventListener('pointerdown', onPointerDown);
      canvas.removeEventListener('pointermove', onPointerMove);
      canvas.removeEventListener('pointermove', onCanvasPointerMove);
      canvas.removeEventListener('pointerleave', onCanvasPointerLeave);
      canvas.removeEventListener('pointerup', onPointerUp);
      canvas.removeEventListener('pointercancel', onPointerCancel);
      canvas.removeEventListener('webglcontextlost', onContextLost);
      window.removeEventListener('pointermove', onWindowPointerMove);
      window.removeEventListener('scroll', onScroll);
      site?.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
      canvas.remove();
    };
  }, [quality, reducedMotion]);

  return <div ref={hostRef} style={{ position: 'absolute', inset: 0 }} />;
}
