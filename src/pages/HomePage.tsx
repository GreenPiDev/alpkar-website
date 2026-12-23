import { HomeHero } from '../components/home/HomeHero/HomeHero';

/**
 * Ana sayfa yalnızca etkileşimli 3D gece şantiyesidir (kullanıcı kararı, 23 Aralık 2026): altında bölüm ve footer yoktur.
 * Eskiden burada duran tanıtım, hizmetler, "Neden Biz?" ve ürün dizini kendi sayfalarında zaten vardı, kaldırıldı;
 * marka bandı hakkımızda sayfasına taşındı. Kendi hero'suyla başlar, `PageHero` kullanmaz.
 */
export function HomePage() {
  return <HomeHero />;
}
