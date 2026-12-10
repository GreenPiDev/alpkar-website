import { useId, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useLocation } from 'react-router';
import { useGSAP } from '../../../animations/gsap';
import { illuminateWordsOnScroll } from '../../../animations/home';
import { riseIn } from '../../../animations/product';
import { drawLines } from '../../../animations/reveal';
import { getCorporatePageByKey, getCorporatePath } from '../../../content/corporate';
import { usePrefersReducedMotion } from '../../../hooks/useDevice';
import { getLocaleFromPathname, localizePath } from '../../../i18n/locale';
import { RichText } from '../../products/RichText';
import { RollArrow, RollText } from '../../ui/RollText/RollText';
import styles from './HomeAbout.module.css';

/**
 * Açık zeminde, marka bandının devamı olarak firmanın kendini anlattığı bölüm. Fikir: "enerjilenme". Açılış beyanı sönük başlar,
 * okudukça kelime kelime yanar, tıpkı hattan geçen akım gibi. Altında iki dayanak (güçlü enerji çözümleri,
 * yenilikçi teknoloji) ve kaynak sitedeki tanıtım metni, en sonda hakkımızda sayfasına ve iletişime bağlantı.
 */
export function HomeAbout({ withRail = false }: { withRail?: boolean }) {
  const { t, i18n } = useTranslation('home');
  const locale = getLocaleFromPathname(useLocation().pathname);
  const prefersReducedMotion = usePrefersReducedMotion();
  const rootRef = useRef<HTMLElement>(null);
  const titleId = useId();
  const pillars = t('about.pillars', { returnObjects: true });
  const paragraphs = t('about.paragraphs', { returnObjects: true });

  useGSAP(
    () => {
      const root = rootRef.current;
      if (prefersReducedMotion || !root) return;

      const statement = root.querySelector<HTMLElement>('[data-illuminate]');
      if (statement) illuminateWordsOnScroll(statement);

      const pillarList = root.querySelector('[data-pillars]');
      if (pillarList) {
        drawLines(Array.from(pillarList.querySelectorAll('[data-line]')), pillarList);
        riseIn(Array.from(pillarList.querySelectorAll('[data-rise]')), pillarList);
      }
      root.querySelectorAll('[data-rise-block]').forEach((block) => riseIn([block], block));
    },
    { scope: rootRef, dependencies: [prefersReducedMotion], revertOnUpdate: true },
  );

  return (
    <section
      ref={rootRef}
      className={`${styles.section} ${withRail ? styles.withRail : ''}`}
      data-surface="light"
      aria-labelledby={titleId}
    >
      <h2 id={titleId} className={styles.label}>
        {t('about.label').toLocaleUpperCase(i18n.language)}
      </h2>

      <p className={styles.statement} data-illuminate>
        <RichText text={t('about.statement')} />
      </p>

      <div className={styles.body}>
        <ul className={styles.pillars} data-pillars>
          {pillars.map((pillar, index) => (
            <li key={pillar} className={styles.pillar}>
              <span className={styles.line} aria-hidden="true" data-line />
              <span className={styles.pillarIndex} aria-hidden="true" data-rise>
                {String(index + 1).padStart(2, '0')}
              </span>
              <span className={styles.pillarName} data-rise>
                {pillar}
              </span>
            </li>
          ))}
        </ul>

        <div className={styles.text}>
          <p className={styles.scope} data-rise-block>
            <RichText text={t('about.scope')} />
          </p>

          <div className={styles.paragraphs} data-rise-block>
            {paragraphs.map((paragraph, index) => (
              <p key={index}>
                <RichText text={paragraph} />
              </p>
            ))}
          </div>

          <div className={styles.actions} data-rise-block>
            <Link
              className={styles.primaryLink}
              to={localizePath(getCorporatePath(getCorporatePageByKey('about')), locale)}
            >
              <RollText text={t('about.more')} />
              <span className={styles.linkArrow}>
                <RollArrow />
              </span>
            </Link>
            <Link className={styles.secondaryLink} to={localizePath('/contact', locale)}>
              <RollText text={t('about.contact')} />
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
