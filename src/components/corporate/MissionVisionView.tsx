import { useTranslation } from 'react-i18next';
import { getCorporatePageByKey } from '../../content/corporate';
import { CHAPTER_IMAGES } from '../../content/corporateImages';
import { PageHero } from '../layout/PageHero/PageHero';
import { RichText } from '../products/RichText';
import { CompassIntro } from './CompassIntro';
import { CorporateFigure } from './CorporateFigure';
import type { MissionVisionContent } from './corporateContent';
import { CorporateOutro } from './CorporateOutro';
import { CorporateRows } from './CorporateRows';
import { CorporateSection } from './CorporateSection';
import { CorporateStatement } from './CorporateStatement';
import pageStyles from './CorporateView.module.css';
import styles from './MissionVisionView.module.css';

// Misyon açık zeminde (bugün), vizyon koyu zeminde (yarın) okunur.
const CHAPTER_SURFACES = ['light', 'dark'] as const;

function getChapterId(index: number): string {
  return `chapter-${index + 1}`;
}

/**
 * Misyon ve vizyon: hero'da iki beyan yan yana; ardından her biri kendi zemininde, büyük adı ve numarasıyla
 * hedef listesini açar; sayfa imzalı kapanış beyanıyla biter. Sayfa kısa olduğu için bölüm rayı yoktur.
 */
export function MissionVisionView({ content }: { content: MissionVisionContent }) {
  const { t } = useTranslation('corporatePage');
  const page = getCorporatePageByKey('missionVision');
  const chapterIds = content.chapters.map((_, index) => getChapterId(index));

  return (
    <>
      <PageHero title={t(page.labelKey, { ns: 'common' })} className={pageStyles.hero}>
        <CompassIntro chapters={content.chapters} chapterIds={chapterIds} />
      </PageHero>

      {content.chapters.map((chapter, index) => (
        <CorporateSection
          key={chapterIds[index]}
          id={chapterIds[index]}
          surface={CHAPTER_SURFACES[index % CHAPTER_SURFACES.length]}
          title={chapter.title}
          number={index + 1}
          isTitleLarge
          withRail={false}
          hasRule={index === 0}
        >
          {CHAPTER_IMAGES[index] && <CorporateFigure image={CHAPTER_IMAGES[index]} variant="wide" />}
          <p className={styles.listTitle} data-rise>
            <RichText text={chapter.listTitle} />
          </p>
          <CorporateRows items={chapter.items.map((text) => ({ text }))} />
        </CorporateSection>
      ))}

      <CorporateStatement closing={content.closing} />
      <CorporateOutro page={page} />
    </>
  );
}
