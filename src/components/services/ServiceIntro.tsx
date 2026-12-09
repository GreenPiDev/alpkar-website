import { type CSSProperties, type MouseEvent, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { useGSAP } from '../../animations/gsap';
import { getPageIntroDelay } from '../../animations/pageIntro';
import { revealPlate, riseIn } from '../../animations/product';
import { revealWordsOnScroll } from '../../animations/reveal';
import { drawDiagram } from '../../animations/service';
import type { ServiceImage } from '../../content/serviceImages';
import { usePrefersReducedMotion } from '../../hooks/useDevice';
import { useSmoothScroll } from '../../hooks/useSmoothScroll';
import { RichText } from '../products/RichText';
import { ServiceFigure } from './ServiceFigure';
import { getScopeId, pad, type ServiceContent } from './serviceContent';
import styles from './ServiceIntro.module.css';

type ServiceIntroProps = {
  content: ServiceContent;
  /** Hizmetin adı: kapak görselinin anlatımında kullanılır. */
  name: string;
  cover?: ServiceImage;
};

/**
 * Hizmet sayfasının ilk ekranı (hero'nun içeriği): açılış metni, kenardan kenara kapak görseli ve hizmetin kapsamını gösteren tek hat şeması.
 * Şemada bara bir kez çekilir, her iş kolu ondan inen bir hattır; kola tıklayınca o bölüme kayılır.
 * Geniş ekranda bara yataydır ve kollar aşağı iner, dar ekranda bara dikeydir ve kollar sağa uzanır.
 */
export function ServiceIntro({ content, name, cover }: ServiceIntroProps) {
  const { t, i18n } = useTranslation('servicePage');
  const prefersReducedMotion = usePrefersReducedMotion();
  const lenisRef = useSmoothScroll();
  const scopeRef = useRef<HTMLDivElement>(null);
  const upper = (text: string) => text.toLocaleUpperCase(i18n.language);

  useGSAP(
    () => {
      const scope = scopeRef.current;
      if (prefersReducedMotion || !scope) return;

      const delay = getPageIntroDelay() + 0.15;
      riseIn(Array.from(scope.querySelectorAll('[data-intro-text]')), scope, { delay: delay + 0.2 });

      const contextTitle = scope.querySelector<HTMLElement>('[data-intro-title]');
      if (contextTitle) revealWordsOnScroll(contextTitle, { delay: delay + 0.3 });

      const plate = scope.querySelector('[data-plate]');
      if (plate) revealPlate(plate, { delay: delay + 0.3 });

      const diagram = scope.querySelector('[data-diagram]');
      if (diagram) drawDiagram(diagram, delay + 0.45);
    },
    { scope: scopeRef, dependencies: [prefersReducedMotion], revertOnUpdate: true },
  );

  // Kol bağlantısı Lenis ile kayar, odak bölümün başlığına geçer ki klavye ve ekran okuyucu da oraya gelsin.
  const goToScope = (event: MouseEvent<HTMLAnchorElement>, scopeIndex: number) => {
    const target = document.getElementById(getScopeId(scopeIndex));
    if (!target) return;

    event.preventDefault();
    const title = target.querySelector<HTMLElement>('h2');
    const focusTitle = () => title?.focus({ preventScroll: true });
    if (lenisRef.current) lenisRef.current.scrollTo(target, { force: true, onComplete: focusTitle });
    else {
      target.scrollIntoView({ behavior: prefersReducedMotion ? 'auto' : 'smooth' });
      focusTitle();
    }
  };

  return (
    <div ref={scopeRef} className={styles.intro}>
      <div className={styles.text}>
        <p className={styles.lead} data-intro-text>
          <RichText text={content.lead} />
        </p>

        <div className={styles.context}>
          <h2 className={styles.contextTitle} data-intro-title>
            <RichText text={content.context.title} />
          </h2>
          <p className={styles.contextText} data-intro-text>
            <RichText text={content.context.text} />
          </p>
        </div>
      </div>

      {cover && <ServiceFigure className={styles.cover} image={cover} alt={name} variant="cover" />}

      <nav className={styles.diagram} aria-label={t('diagram.label')} data-diagram>
        <p className={styles.diagramHead} aria-hidden="true">
          <span className={styles.mask}>
            <span className={styles.maskInner} data-diagram-label>
              {upper(t('diagram.title'))}
            </span>
          </span>
        </p>

        <div className={styles.circuit}>
          <span className={styles.bus} aria-hidden="true" data-diagram-bus />
          <ol className={styles.feeders} style={{ '--feeders': content.scope.length } as CSSProperties}>
            {content.scope.map((item, scopeIndex) => (
              <li key={scopeIndex} className={styles.feeder}>
                <a
                  className={styles.feederLink}
                  href={`#${getScopeId(scopeIndex)}`}
                  onClick={(event) => goToScope(event, scopeIndex)}
                >
                  <span className={styles.drop} aria-hidden="true" data-diagram-drop />
                  <span className={styles.node} aria-hidden="true" data-diagram-node>
                    <span className={styles.nodeCore} />
                  </span>
                  <span className={`${styles.mask} ${styles.codeMask}`} aria-hidden="true">
                    <span className={styles.code} data-diagram-label>
                      {pad(scopeIndex + 1)}
                    </span>
                  </span>
                  <span className={`${styles.mask} ${styles.nameMask}`}>
                    <span className={styles.name} data-diagram-label>
                      <RichText text={item.title} />
                    </span>
                  </span>
                </a>
              </li>
            ))}
          </ol>
        </div>
      </nav>
    </div>
  );
}
