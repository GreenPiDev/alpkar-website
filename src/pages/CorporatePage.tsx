import '../i18n/corporate';
import { useTranslation } from 'react-i18next';
import { Navigate, useLocation, useParams } from 'react-router';
import { AboutView } from '../components/corporate/AboutView';
import { readCorporateContent } from '../components/corporate/corporateContent';
import { MissionVisionView } from '../components/corporate/MissionVisionView';
import { ValuesView } from '../components/corporate/ValuesView';
import { type CorporatePage as CorporatePageData, findCorporatePage } from '../content/corporate';
import { getLocaleFromPathname, localizePath } from '../i18n/locale';

function CorporateView({ page }: { page: CorporatePageData }) {
  const { i18n } = useTranslation();

  // Dil değişince görünüm baştan kurulduğu için (CorporatePage'deki `key`) içerik her çizimde aktif dilden okunur.
  switch (page.key) {
    case 'about': {
      const content = readCorporateContent(i18n, 'about');
      return content ? <AboutView content={content} /> : null;
    }
    case 'missionVision': {
      const content = readCorporateContent(i18n, 'missionVision');
      return content ? <MissionVisionView content={content} /> : null;
    }
    case 'values': {
      const content = readCorporateContent(i18n, 'values');
      return content ? <ValuesView content={content} /> : null;
    }
  }
}

/**
 * Kurumsal sayfa: `/corporate/:slug` (hakkımızda, misyon ve vizyon, değerlerimiz). Ortak fikir "Beyan":
 * her sayfa firmanın kendi cümlesiyle büyük bir açılış beyanıyla başlar, tipografiyle kurulur ve vurgu renkli
 * zeminde imzalı bir kapanış beyanıyla biter. İçerik `corporate` çevirisinden gelir, `/corporate` bir sayfa değildir.
 */
export function CorporatePage() {
  const { slug = '' } = useParams();
  const { i18n } = useTranslation();
  const locale = getLocaleFromPathname(useLocation().pathname);
  const page = findCorporatePage(slug);

  if (!page) return <Navigate to={localizePath('/', locale)} replace />;

  // Sayfalar arası geçişte ve dil değişiminde sayfa baştan kurulur: SplitText ve ScrollTrigger'lar yeni metinle yenilenir.
  return <CorporateView key={`${page.key}-${i18n.language}`} page={page} />;
}
