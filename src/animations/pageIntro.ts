/** Sayfaya perdeyle gelindiyse giriş animasyonları perde kalkana kadar bekler. */
export function getPageIntroDelay(): number {
  // Perde, açılma anını sayfa adının uzunluğuna göre hesaplayıp buraya yazar.
  const curtainDelay = Number(document.documentElement.dataset.pageCurtain);
  return Number.isFinite(curtainDelay) && curtainDelay > 0 ? curtainDelay : 0.1;
}
