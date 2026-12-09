import { useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useLocation } from 'react-router';
import { ABOUT_FIELD_SERVICES, getCorporatePageByKey, getCorporatePath } from '../../content/corporate';
import { CORPORATE_IMAGES } from '../../content/corporateImages';
import { findService, getServicePath } from '../../content/services';
import { getLocaleFromPathname, localizePath } from '../../i18n/locale';
import { PageHero } from '../layout/PageHero/PageHero';
import { RichText } from '../products/RichText';
import { toPlainText } from '../products/productLayout';
import { SectionRail } from '../ui/SectionRail/SectionRail';
import { RollArrow, RollText } from '../ui/RollText/RollText';
import styles from './AboutView.module.css';
import type { AboutContent } from './corporateContent';
import { CorporateFigure } from './CorporateFigure';
import { CorporateIntro } from './CorporateIntro';
import { CorporateOutro } from './CorporateOutro';
import { type CorporateRow, CorporateRows } from './CorporateRows';
import { CorporateSection } from './CorporateSection';
import { CorporateStatement } from './CorporateStatement';
import pageStyles from './CorporateView.module.css';

/**
 * Hakkımızda: açılış beyanı, kuruluş hikâyesi, faaliyet alanları (karşılığı olanlar hizmet sayfalarına bağlanır),
 * "Neden ALPKAR ENERJİ?", vizyon ve misyonun özeti (misyon ve vizyon sayfasına bağlanır) ve imzalı kapanış.
 * Zeminler bölümden bölüme açık ve koyu arasında değişir.
 */
export function AboutView({ content }: { content: AboutContent }) {
  const { t } = useTranslation('corporatePage');
  const locale = getLocaleFromPathname(useLocation().pathname);
  const sequenceRef = useRef<HTMLDivElement>(null);
  const page = getCorporatePageByKey('about');
  const missionVision = getCorporatePageByKey('missionVision');
  const missionVisionName = t(missionVision.labelKey, { ns: 'common' });

  const fieldRows: CorporateRow[] = content.fields.items.map((item, index) => {
    const service = findService(ABOUT_FIELD_SERVICES[index] ?? '');
    if (!service) return item;
    return {
      ...item,
      path: getServicePath(service),
      linkLabel: t('fields.action', {
        field: toPlainText(item.title),
        service: t(service.labelKey, { ns: 'common' }),
      }),
    };
  });

  const railItems = [
    { key: 'story', label: toPlainText(content.story.title) },
    { key: 'fields', label: toPlainText(content.fields.title) },
    { key: 'strengths', label: toPlainText(content.strengths.title) },
    { key: 'compass', label: missionVisionName },
  ];

  const compass = [content.compass.vision, content.compass.mission];

  return (
    <>
      <PageHero title={t(page.labelKey, { ns: 'common' })} className={pageStyles.hero}>
        <CorporateIntro lead={content.lead} text={content.text} />
      </PageHero>

      {/* Hero'dan sonra sayfa genişliğinde fotoğraf şeridi: beyandan firmanın sahasına geçiş. */}
      <div className={styles.band} data-surface="dark">
        <CorporateFigure image={CORPORATE_IMAGES.aboutBand} variant="band" />
      </div>

      <div ref={sequenceRef} className={pageStyles.sections}>
        <CorporateSection surface="light" title={content.story.title} withRail>
          <p className={styles.storyStatement} data-rise>
            <RichText text={content.story.statement} />
          </p>
          <p className={styles.storyText} data-rise>
            <RichText text={content.story.text} />
          </p>
          <CorporateFigure image={CORPORATE_IMAGES.aboutStory} variant="wide" />
        </CorporateSection>

        <CorporateSection surface="dark" title={content.fields.title} intro={content.fields.text} withRail>
          <CorporateRows items={fieldRows} />
        </CorporateSection>

        <CorporateSection surface="light" title={content.strengths.title} withRail>
          <CorporateFigure image={CORPORATE_IMAGES.aboutTeam} variant="wide" />
          <CorporateRows items={content.strengths.items} layout="columns" />
        </CorporateSection>

        <CorporateSection surface="dark" title={missionVisionName} withRail>
          <CorporateFigure image={CORPORATE_IMAGES.aboutWind} variant="wide" />
          <div className={styles.compass}>
            {compass.map((item) => (
              <div key={item.title} className={styles.compassItem}>
                <span className={styles.compassLine} aria-hidden="true" data-line />
                <h3 className={styles.compassTitle} data-rise>
                  <RichText text={item.title} />
                </h3>
                <p className={styles.compassText} data-rise>
                  <RichText text={item.text} />
                </p>
              </div>
            ))}
          </div>

          <Link className={styles.more} to={localizePath(getCorporatePath(missionVision), locale)} data-rise>
            <RollText text={t('compass.more')} />
            <span className={styles.moreArrow}>
              <RollArrow />
            </span>
          </Link>
        </CorporateSection>
      </div>

      <SectionRail sequenceRef={sequenceRef} items={railItems} className={pageStyles.rail} />

      <CorporateStatement closing={content.closing} />
      <CorporateOutro page={page} />
    </>
  );
}
