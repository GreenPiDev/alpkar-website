import { useGSAP } from '@gsap/react';
import gsap from 'gsap';
import { CustomEase } from 'gsap/CustomEase';
import { Flip } from 'gsap/Flip';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { SplitText } from 'gsap/SplitText';

gsap.registerPlugin(useGSAP, CustomEase, Flip, ScrollTrigger, SplitText);

// Yenilemede tarayıcı eski scroll konumunu geri yüklemez. ScrollTrigger yüklendiği andaki değeri saklayıp
// her refresh'te geri yazdığı için ayar doğrudan history'ye değil, ScrollTrigger üzerinden verilir.
ScrollTrigger.clearScrollMemory('manual');

// tokens.css içindeki --ease-out ile aynı eğri.
CustomEase.create('brandOut', '0.7, 0, 0.15, 1');
// Sürüklemeden devralınan hareket için yavaşlayarak duran eğri: hız baştan vardır, yumuşak başlangıç yoktur.
CustomEase.create('swipeOut', '0.22, 1, 0.36, 1');

export const MOTION = {
  ease: 'brandOut',
  easeSwipe: 'swipeOut',
  fast: 0.3,
  base: 0.45,
  slow: 0.8,
  stagger: 0.05,
  // Sayfa geçişi ("Akım"): hattın çekilmesi, yarıların kapanıp açılması ve sayfa adı harfleri.
  curtainLine: 0.3,
  curtain: 0.6,
  curtainLabel: 0.5,
  curtainLabelDelay: 0.1,
  curtainLabelStagger: 0.03,
  // Ortadaki harften en dıştakine kadar geçen gecikmenin tavanı: uzun sayfa adlarında harf aralığı sıklaşır, perde uzamaz.
  curtainLabelSpread: 0.15,
  curtainHold: 0.15,
  // Yarılar, son harf maskesinden çıkmadan bu kadar önce ayrılmaya başlar (eğrinin yavaş başlangıcı payı).
  curtainOpenOverlap: 0.1,
  // Yarılar ayrılmaya başladıktan sonra yeni sayfanın giriş animasyonu bu kadar bekler.
  curtainReveal: 0.25,
  // "Kaydır" belirtecindeki harf silindirleri.
  scrollCueStep: 0.6,
  scrollCueStagger: 0.065,
  scrollCuePause: 0.55,
  // Ana sayfa hero'su: her sloganın ekranda kalma süresi ve sloganlar arası geçiş.
  heroSlide: 6.5,
  heroSwap: 0.9,
  // Ürün dizininde önizleme görselinin fareyi izleme gecikmesi.
  previewFollow: 0.6,
  // Header'ın sayfa tepesindeki ve kaydırılmış düzeni arasındaki geçiş.
  headerCompact: 0.6,
  // Marka bandının akış hızı (px/sn) ve fare üzerine gelince durup yeniden hızlanma süresi.
  brandMarqueeSpeed: 45,
  brandMarqueeSettle: 0.8,
  // Bandı sürükleyip bırakınca süzülme: 60 fps karesi başına hız çarpanı, durma eşiği (px/sn) ve
  // fırlatma sayılması için son hareketle bırakma arasındaki en uzun süre (ms).
  brandMarqueeFriction: 0.95,
  brandMarqueeMinVelocity: 20,
  brandMarqueeFlingWindow: 100,
} as const;

export { Flip, gsap, ScrollTrigger, SplitText, useGSAP };
