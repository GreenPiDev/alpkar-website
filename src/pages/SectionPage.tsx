import { useTranslation } from 'react-i18next';
import { PageHero } from '../components/layout/PageHero/PageHero';
import type { NavLabelKey } from '../content/navigation';
import { DemoPage } from './DemoPage';

/** İçeriği henüz yazılmamış sayfalar: sayfa başlıklı hero ve altında geçici test bölümleri. */
export function SectionPage({ labelKey }: { labelKey: NavLabelKey }) {
  const { t } = useTranslation();

  return (
    <>
      <PageHero title={t(labelKey)} />
      <DemoPage />
    </>
  );
}
