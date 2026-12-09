import { useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { getCorporatePageByKey } from '../../content/corporate';
import { VALUE_IMAGES } from '../../content/corporateImages';
import { PageHero } from '../layout/PageHero/PageHero';
import { toPlainText } from '../products/productLayout';
import { SectionRail } from '../ui/SectionRail/SectionRail';
import type { ValuesContent } from './corporateContent';
import { CorporateIntro } from './CorporateIntro';
import { CorporateOutro } from './CorporateOutro';
import { CorporateStatement } from './CorporateStatement';
import pageStyles from './CorporateView.module.css';
import { ValueArticle } from './ValueArticle';
import { ValueIndex } from './ValueIndex';

function getValueId(index: number): string {
  return `value-${index + 1}`;
}

/**
 * Değerlerimiz: hero'da açılış beyanı ve altı değerin dizini; ardından her değer sayfa genişliğinde büyük adıyla
 * kendi bölümünde okunur; sayfa imzalı kapanış beyanıyla biter.
 */
export function ValuesView({ content }: { content: ValuesContent }) {
  const { t } = useTranslation('corporatePage');
  const sequenceRef = useRef<HTMLDivElement>(null);
  const page = getCorporatePageByKey('values');
  const valueIds = content.items.map((_, index) => getValueId(index));
  const railItems = content.items.map((value, index) => ({ key: valueIds[index], label: toPlainText(value.name) }));

  return (
    <>
      <PageHero title={t(page.labelKey, { ns: 'common' })} className={pageStyles.hero}>
        <CorporateIntro lead={content.lead} text={content.text}>
          <ValueIndex values={content.items} valueIds={valueIds} />
        </CorporateIntro>
      </PageHero>

      <div ref={sequenceRef} className={pageStyles.sections}>
        {content.items.map((value, index) => (
          <ValueArticle
            key={valueIds[index]}
            id={valueIds[index]}
            value={value}
            index={index}
            total={content.items.length}
            image={VALUE_IMAGES[index]}
          />
        ))}
      </div>

      <SectionRail sequenceRef={sequenceRef} items={railItems} className={pageStyles.rail} />

      <CorporateStatement closing={content.closing} />
      <CorporateOutro page={page} />
    </>
  );
}
