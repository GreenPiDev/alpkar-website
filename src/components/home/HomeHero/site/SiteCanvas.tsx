import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { CAMERA, EXPOSURE, FRAME_RATE, SKY } from './siteConfig';
import { createSite, type Site, type SiteQuality } from './siteScene';

export type SiteCanvasProps = {
  /** Hero ekrandaysa çizilir; değilse döngü tamamen durur. */
  active: boolean;
  quality: SiteQuality;
  /** Çözünürlük (piksel oranı) üst sınırı. */
  maxDpr: number;
  reducedMotion: boolean;
  /** Açılış hareketinin beklemesi (sn): sayfaya perdeyle gelindiyse perde kalkana kadar. */
  introDelay: number;
  onReady: () => void;
  /** WebGL yok ya da bağlam kayboldu: hero yedek görünüme geçer. */
  onError: () => void;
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

/**
 * Şantiyenin tuvali. React Three Fiber yerine doğrudan three: tek tuval, tek sahne, kare döngüsü tamamen burada.
 * - Kare hızı: boşta 30, sürüklerken 60 (yüksek yenileme hızlı ekranda da). Ekran dışında, arka plandaki sekmede,
 *   sayfa kayarken ve hareket azaltmada (etkileşim yokken) hiç çizilmez.
 * - Fare tekerleği yakalanmaz: sayfa her zaman kayar, sahneye yakınlaşma yoktur.
 * - Yatay sürükleme sahneyi çevirir (dokunmatikte de); dikey parmak hareketi sayfayı kaydırır (touch-action: pan-y).
 * - Öğeler tıklanmaz, üzerlerine gelince bir şey çıkmaz (kullanıcı isteği, Aralık 2026): sahnedeki işler kendiliğinden,
 *   aralıklarla olur (`siteScene.ts`).
 */
export default function SiteCanvas(props: SiteCanvasProps) {
  const hostRef = useRef<HTMLDivElement>(null);
  const propsRef = useRef(props);
  const controlRef = useRef<{ setActive: (active: boolean) => void; setMaxDpr: (maxDpr: number) => void } | null>(null);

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

    /** Kamera yerleşimi. settling: hâlâ süzülüyor mu (tam kare hızı gerekir). */
    const placeCamera = (delta: number) => {
      const aspect = width / height;
      const wide = THREE.MathUtils.clamp((aspect - 0.55) / (1.5 - 0.55), 0, 1);
      const fov = THREE.MathUtils.lerp(CAMERA.fov[1], CAMERA.fov[0], wide);
      const basePitch = THREE.MathUtils.lerp(CAMERA.pitch[1], CAMERA.pitch[0], wide);
      const halfWidth = THREE.MathUtils.lerp(CAMERA.halfWidth[1], CAMERA.halfWidth[0], wide);
      const tanHalf = Math.tan(THREE.MathUtils.degToRad(fov / 2));
      const halfHeight = THREE.MathUtils.lerp(CAMERA.halfHeight[1], CAMERA.halfHeight[0], wide);
      let distance = THREE.MathUtils.clamp(
        Math.max(halfWidth / (tanHalf * aspect), halfHeight / tanHalf),
        CAMERA.distance.min,
        CAMERA.distance.max,
      );

      const intro = reducedMotion ? 1 : easeOutCubic(THREE.MathUtils.clamp((clock - introStart) / CAMERA.introDuration, 0, 1));
      distance *= THREE.MathUtils.lerp(CAMERA.introDistance, 1, intro);

      // Sürükleme sonrası süzülme ve yumuşak sınır.
      rig.yaw += rig.velocity * delta;
      rig.velocity *= Math.exp(-delta * 5);
      if (Math.abs(rig.velocity) < 0.05) rig.velocity = 0;
      if (Math.abs(rig.yaw) > CAMERA.yawLimit) rig.yaw += (Math.sign(rig.yaw) * CAMERA.yawLimit - rig.yaw) * Math.min(1, delta * 6);

      // İmleç kayması ve boşta salınım.
      const follow = Math.min(1, delta * 3);
      rig.parallaxX += (rig.goalX - rig.parallaxX) * follow;
      rig.parallaxY += (rig.goalY - rig.parallaxY) * follow;
      const idle = !reducedMotion && clock - rig.lastInteraction > CAMERA.idleResume;
      rig.swayWeight += ((idle ? 1 : 0) - rig.swayWeight) * Math.min(1, delta * 0.5);
      const sway = reducedMotion ? 0 : CAMERA.idleSway * Math.sin((clock * Math.PI * 2) / CAMERA.idlePeriod) * rig.swayWeight;

      const yaw = THREE.MathUtils.degToRad(CAMERA.yaw + rig.yaw + sway + rig.parallaxX * CAMERA.parallaxYaw);
      const pitch = THREE.MathUtils.degToRad(
        basePitch + rig.pitch + CAMERA.introPitch * (1 - intro) + rig.parallaxY * CAMERA.parallaxPitch,
      );
      camera.position.set(
        target.x + Math.sin(yaw) * Math.cos(pitch) * distance,
        target.y + Math.sin(pitch) * distance,
        target.z + Math.cos(yaw) * Math.cos(pitch) * distance,
      );
      camera.lookAt(target);
      if (projectionDirty || camera.fov !== fov || camera.aspect !== aspect) {
        projectionDirty = false;
        camera.fov = fov;
        camera.aspect = aspect;
        camera.updateProjectionMatrix();
        site?.setPointScale((height * pixelRatio) / (2 * tanHalf));
      }
      return (
        intro < 1 ||
        rig.velocity !== 0 ||
        Math.abs(rig.goalX - rig.parallaxX) > 0.002 ||
        Math.abs(rig.goalY - rig.parallaxY) > 0.002
      );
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
      // Bırakmadan hemen önce durduysa ya da iptal edildiyse süzülme yok.
      if (cancelled || event.timeStamp - drag.lastTime > 80) rig.velocity = 0;
      drag = null;
      if (canvas.hasPointerCapture(event.pointerId)) canvas.releasePointerCapture(event.pointerId);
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
    let readyFrames = 0;
    // Çözünürlük bekçisi: kareler sürekli gecikiyorsa piksel oranı bir kademe düşer.
    let sampleFrames = 0;
    let slowFrames = 0;

    const render = (delta: number) => {
      if (!site) return;
      clock += delta;
      cameraSettling = placeCamera(delta);
      site.update(clock, delta);
      const lightsOn = reducedMotion ? 1 : THREE.MathUtils.smoothstep(clock - introStart, -0.2, 0.9);
      renderer.toneMappingExposure = EXPOSURE * (readyFrames < 2 ? 1 : lightsOn);

      renderer.render(site.scene, camera);
      needsRender = false;

      if (readyFrames < 3 && ++readyFrames === 3) {
        callbacks().onReady();
        // Perdenin kalkmasına kalan süre: sahne kurulurken geçen süre düşülür.
        const elapsed = (performance.now() - mountedAt) / 1000;
        introStart = clock + Math.max(0, callbacks().introDelay - elapsed);
      }
    };

    const tick = (now: number) => {
      raf = requestAnimationFrame(tick);
      const dragging = drag?.axis != null;
      // Açılış kareleri çizilmeden duraklanmaz (tuval o kareleri bekleyerek görünür olur).
      if (!dragging && readyFrames >= 3 && now < scrollPauseUntil) return;
      const busy = dragging || cameraSettling || needsRender || readyFrames < 3;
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
        if (slowFrames > 45 && pixelRatio > 1) {
          pixelRatio = Math.max(1, pixelRatio * 0.8);
          resize();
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
