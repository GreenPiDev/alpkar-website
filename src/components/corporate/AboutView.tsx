import { useId, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { ABOUT_FIELD_SERVICES, getCorporatePageByKey } from '../../content/corporate';
import { CORPORATE_IMAGES } from '../../content/corporateImages';
import { findService, getServicePath } from '../../content/services';
import { PageHero } from '../layout/PageHero/PageHero';
import { RichText } from '../products/RichText';
import { toPlainText } from '../products/productLayout';
import { BrandMarquee } from '../ui/BrandMarquee/BrandMarquee';
import { SectionRail } from '../ui/SectionRail/SectionRail';
import styles from './AboutView.module.css';
import type { AboutContent } from './corporateContent';
import { CorporateFigure } from './CorporateFigure';
import { CorporateIntro } from './CorporateIntro';
import { CorporateOutro } from './CorporateOutro';
import { type CorporateRow, CorporateRows } from './CorporateRows';
import { CorporateSection } from './CorporateSection';
import pageStyles from './CorporateView.module.css';

/**
 * Hakkımızda: açılış beyanı ve onun söylediği distribütörlüğün kanıtı olarak birlikte çalışılan markaların bandı
 * (ana sayfadan taşındı, 23 Aralık 2026), sayfa genişliğindeki fotoğrafın üzerinde yaklaşımımız (katalogdaki tanıtım metni), faaliyet alanları (karşılığı olanlar hizmet sayfalarına bağlanır),
 * ve "Neden ALPKAR ENERJİ?". Vizyon ve misyon özeti (kendi sayfasıyla tekrar ediyordu) ve imzalı kapanış beyanı
 * kullanıcı kararıyla kaldırıldı (Aralık 2026).
 * Zeminler bölümden bölüme açık ve koyu arasında değişir.
 */
export function AboutView({ content }: { content: AboutContent }) {
  const { t, i18n } = useTranslation('corporatePage');
  const partnersId = useId();
  const sequenceRef = useRef<HTMLDivElement>(null);
  const page = getCorporatePageByKey('about');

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
  ];

  return (
    <>
      <PageHero title={t(page.labelKey, { ns: 'common' })} className={pageStyles.hero}>
        <CorporateIntro lead={content.lead} text={content.text}>
          {/* Giriş metni lider üreticilerin distribütörlüğünden söz eder, markalar hemen altında akar. */}
          <div className={styles.partners} data-intro-rise>
            <p id={partnersId} className={styles.partnersLabel}>
              {t('brands.title', { ns: 'common' }).toLocaleUpperCase(i18n.language)}
            </p>
            <BrandMarquee aria-labelledby={partnersId} />
          </div>
        </CorporateIntro>
      </PageHero>

      <div ref={sequenceRef} className={pageStyles.sections}>
        {/* Yaklaşımımız sayfa genişliğindeki fotoğrafın üzerinde: beyandan firmanın sahasına geçiş. */}
        <CorporateSection
          surface="dark"
          title={content.story.title}
          withRail
          backdrop={<CorporateFigure image={CORPORATE_IMAGES.aboutBand} variant="cover" />}
        >
          <p className={styles.storyStatement} data-rise>
            <RichText text={content.story.statement} />
          </p>
          <div className={styles.storyText} data-rise>
            {content.story.paragraphs.map((paragraph) => (
              <p key={paragraph}>
                <RichText text={paragraph} />
              </p>
            ))}
          </div>
        </CorporateSection>

        <CorporateSection surface="dark" title={content.fields.title} intro={content.fields.text} withRail>
          <CorporateRows items={fieldRows} />
        </CorporateSection>

        <CorporateSection surface="light" title={content.strengths.title} withRail>
          <CorporateFigure image={CORPORATE_IMAGES.aboutTeam} variant="wide" />
          <CorporateRows items={content.strengths.items} layout="columns" />
        </CorporateSection>

      </div>

      <SectionRail sequenceRef={sequenceRef} items={railItems} className={pageStyles.rail} />

      <CorporateOutro page={page} />
    </>
  );
}
