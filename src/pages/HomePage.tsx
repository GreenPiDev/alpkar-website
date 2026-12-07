import { BrandMarquee } from '../components/home/BrandMarquee/BrandMarquee';
import styles from './HomePage.module.css';

/** Ana sayfa. Hero içeriği henüz yok, şimdilik yalnızca alt kenardaki marka bandı var. */
export function HomePage() {
  return (
    <section className={styles.hero} data-surface="light">
      <BrandMarquee />
    </section>
  );
}
