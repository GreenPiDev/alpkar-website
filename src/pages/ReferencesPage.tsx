import '../i18n/references';
import { useTranslation } from 'react-i18next';
import { PageHero } from '../components/layout/PageHero/PageHero';
import { ReferenceExplorer } from '../components/references/ReferenceExplorer';
import styles from './ReferencesPage.module.css';

/**
 * Referanslar: `/references`. Fikir "Şebeke haritası": sayfanın tamamı ilk ekrandadır. Kısa girişin altında
 * Ankara'daki merkez ofisten illere uzanan hatlarıyla bir Türkiye nokta haritası; bir noktanın üzerine gelince o
 * bölgenin projeleri bir pencerede açılır. Aşağısı doğrudan footer'dır. İçerik `references` çevirisinden ve
 * `src/content/references.ts`'ten gelir.
 */
export function ReferencesPage() {
  const { i18n } = useTranslation();

  // Dil değişince sayfa baştan kurulur: harita girişi ve metinler yeni dille yenilenir.
  return <ReferencesView key={i18n.language} />;
}

function ReferencesView() {
  const { t } = useTranslation();

  return (
    <PageHero title={t('nav.items.references')} className={styles.hero}>
      <ReferenceExplorer />
    </PageHero>
  );
}
