import '../i18n/services';
import { useMemo, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { Navigate, useLocation, useParams } from 'react-router';
import { PageHero } from '../components/layout/PageHero/PageHero';
import { toPlainText } from '../components/products/productLayout';
import { readServiceContent } from '../components/services/serviceContent';
import { ServiceIntro } from '../components/services/ServiceIntro';
import { ServiceOutro } from '../components/services/ServiceOutro';
import { ServiceScopeSection } from '../components/services/ServiceScopeSection';
import { ServiceSectors } from '../components/services/ServiceSectors';
import { ServiceStrengths } from '../components/services/ServiceStrengths';
import { SectionRail } from '../components/ui/SectionRail/SectionRail';
import { SERVICE_IMAGES } from '../content/serviceImages';
import { findService, type Service } from '../content/services';
import { getLocaleFromPathname, localizePath } from '../i18n/locale';
import styles from './ServicePage.module.css';

function ServiceView({ service }: { service: Service }) {
  const { t, i18n } = useTranslation('servicePage');
  const sequenceRef = useRef<HTMLDivElement>(null);
  const name = t(service.labelKey, { ns: 'common' });

  // Dil değişince görünüm baştan kurulduğu için (ServicePage'deki `key`) dil bağımlılık olarak gerekmez.
  const content = useMemo(() => readServiceContent(i18n, service.key), [service.key, i18n]);
  if (!content) return null;
  const images = SERVICE_IMAGES[service.key];

  // Rayın satırları bölümlerle aynı sıradadır: iş kolları, (varsa) sektörler, yaklaşımımız.
  const railItems = [
    ...content.scope.map((scope, index) => ({ key: `scope-${index}`, label: toPlainText(scope.title) })),
    ...(content.sectors ? [{ key: 'sectors', label: t('sectors.label') }] : []),
    { key: 'strengths', label: t('strengths.label') },
  ];

  return (
    <>
      <PageHero title={name} className={styles.hero}>
        <ServiceIntro content={content} name={name} cover={images?.cover} />
      </PageHero>

      <div ref={sequenceRef} className={styles.sections}>
        {content.scope.map((scope, index) => (
          <ServiceScopeSection key={index} scope={scope} index={index} image={images?.scope[index]} withRail />
        ))}
        {content.sectors && <ServiceSectors title={content.sectors.title} items={content.sectors.items} withRail />}
        <ServiceStrengths strengths={content.strengths} closing={content.closing} withRail />
      </div>

      <SectionRail sequenceRef={sequenceRef} items={railItems} className={styles.rail} />

      <ServiceOutro service={service} />
    </>
  );
}

/**
 * Hizmet sayfası: `/services/:slug`. Bir tek hat şeması gibi kurulur: hero'da açılış metni ve hizmetin
 * kapsamını gösteren şema; ardından solda kesintisiz baranın bağladığı iş kolları, (malzeme tedarikinde) sektörler,
 * koyu zeminde çalışma ilkeleri ve kapanış, en sonda teklif çağrısı ile diğer hizmetler.
 * İçerik `services` çevirisinden gelir, `/services` adresinin kendisi bir sayfa değildir.
 */
export function ServicePage() {
  const { slug = '' } = useParams();
  const { i18n } = useTranslation();
  const locale = getLocaleFromPathname(useLocation().pathname);
  const service = findService(slug);

  if (!service) return <Navigate to={localizePath('/', locale)} replace />;

  // Hizmetler arası geçişte ve dil değişiminde sayfa baştan kurulur: SplitText ve ScrollTrigger'lar yeni metinle yenilenir.
  return <ServiceView key={`${service.key}-${i18n.language}`} service={service} />;
}
