import { useId, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useLocation } from 'react-router';
import { useGSAP } from '../../../animations/gsap';
import { runCurrentOnScroll } from '../../../animations/home';
import { riseIn } from '../../../animations/product';
import { revealWordsOnScroll } from '../../../animations/reveal';
import { getServicePath, SERVICES } from '../../../content/services';
import { usePrefersReducedMotion } from '../../../hooks/useDevice';
import { getLocaleFromPathname, localizePath } from '../../../i18n/locale';
import { RollArrow } from '../../ui/RollText/RollText';
import styles from './HomeServices.module.css';

/**
 * Açık zeminde dört hizmet, bir tek hat şeması olarak: her hizmet baraya bağlı bir düğümdür.
 * Kaydırdıkça akım düğümden düğüme ilerler, düğümler sırayla yanar. Geniş ekranda bara yataydır ve
 * hizmetler yan yana durur; dar ekranda bara dikeydir (hizmet sayfalarındaki şemanın devamı).
 * Hizmetlerin numaraları menüdeki ve hizmet sayfalarındaki numaralardır.
 *
 * Ana sayfada tanıtımla birlikte yatay dizide durur (`containerAnimation`): bölüm sağdan kayarak gelirken akım
 * bara boyunca ilerler ve bölüm yerine oturduğu anda son düğüme ulaşır.
 */
export function HomeServices({
  withRail = false,
  id,
  containerAnimation = null,
}: {
  withRail?: boolean;
  id?: string;
  /** Bölüm yatay dizideyse diziyi kaydıran tween; tetikler dikey scroll yerine ona göre ölçülür. */
  containerAnimation?: gsap.core.Animation | null;
}) {
  const { t } = useTranslation('home');
  const locale = getLocaleFromPathname(useLocation().pathname);
  const prefersReducedMotion = usePrefersReducedMotion();
  const rootRef = useRef<HTMLElement>(null);
  const titleId = useId();
  const texts = t('services.items', { returnObjects: true });

  useGSAP(
    () => {
      const root = rootRef.current;
      if (prefersReducedMotion || !root) return;

      // Yatay dizide tetikler öğelerin ekrana sağdan girişine göre ölçülür.
      const inContainer = (start: string) => (containerAnimation ? { containerAnimation, start } : undefined);

      const title = root.querySelector<HTMLElement>('[data-services-title]');
      if (title) revealWordsOnScroll(title, { container: inContainer('left 75%') });

      const diagram = root.querySelector<HTMLElement>('[data-diagram]');
      if (!diagram) return;
      runCurrentOnScroll(
        Array.from(diagram.querySelectorAll('[data-node]')),
        Array.from(diagram.querySelectorAll('[data-segment]')),
        diagram,
        // Akım, şema ekrana girdiğinde başlar ve bölüm yerine oturduğunda (şemanın sol kenarı kenar boşluğunda) biter.
        containerAnimation
          ? { containerAnimation, start: 'left 85%', end: () => `left ${diagram.offsetLeft + 1}px` }
          : undefined,
      );
      diagram
        .querySelectorAll('[data-item]')
        .forEach((item) =>
          riseIn(Array.from(item.querySelectorAll('[data-rise]')), item, { container: inContainer('left 90%') }),
        );
    },
    { scope: rootRef, dependencies: [prefersReducedMotion, containerAnimation], revertOnUpdate: true },
  );

  return (
    <section
      ref={rootRef}
      id={id}
      className={`${styles.section} ${withRail ? styles.withRail : ''}`}
      data-surface="light"
      aria-labelledby={titleId}
    >
      <header className={styles.head}>
        <h2 id={titleId} className={styles.title} tabIndex={-1} data-services-title>
          {t('services.title')}
        </h2>
      </header>

      <ol className={styles.diagram} data-diagram>
        {SERVICES.map((service, index) => {
          const name = t(service.labelKey, { ns: 'common' });
          const isLast = index === SERVICES.length - 1;

          return (
            <li key={service.key} className={styles.item} data-item>
              <span className={styles.node} aria-hidden="true">
                <span className={styles.nodeCore} data-node />
              </span>
              {!isLast && (
                <span className={styles.segment} aria-hidden="true">
                  <span className={styles.segmentFill} data-segment />
                </span>
              )}

              <Link viewTransition
                className={styles.link}
                to={localizePath(getServicePath(service), locale)}
                aria-label={t('services.action', { service: name })}
              >
                <span className={styles.number} aria-hidden="true" data-rise>
                  {String(index + 1).padStart(2, '0')}
                </span>
                <h3 className={styles.name} data-rise>
                  {name}
                </h3>
                <p className={styles.text} data-rise>
                  {texts[service.key as keyof typeof texts]}
                </p>
                <span className={styles.more} aria-hidden="true" data-rise>
                  {t('services.more')}
                  <span className={styles.moreArrow}>
                    <RollArrow />
                  </span>
                </span>
              </Link>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
