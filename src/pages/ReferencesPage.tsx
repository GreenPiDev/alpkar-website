import '../i18n/references';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { PageHero } from '../components/layout/PageHero/PageHero';
import { ReferenceExplorer } from '../components/references/ReferenceExplorer';
import { RotateHint } from '../components/references/RotateHint';
import { useIsMobilePortrait } from '../hooks/useDevice';
import styles from './ReferencesPage.module.css';

/**
 * Referanslar: `/references`. Fikir "Şebeke haritası": sayfanın tamamı ilk ekrandadır. Kısa girişin altında
 * Ankara'daki merkez ofisten illere uzanan hatlarıyla bir Türkiye nokta haritası; bir noktanın üzerine gelince o
 * bölgenin projeleri bir pencerede açılır. Aşağısı doğrudan footer'dır. İçerik `references` çevirisinden ve
 * `src/content/references.ts`'ten gelir.
 */
export function ReferencesPage() {
  const { i18n } = useTranslation();
  // Dik telefonda harita 90° çevrilmiş durur; sayfaya girişte ziyaretçiden telefonu yan çevirmesi istenir.
  const isTurned = useIsMobilePortrait();
  const [isHintDone, setIsHintDone] = useState(false);
  // Sayfa katmanla açıldıysa harita girişi katman kalkınca hemen başlar (perdenin gecikmesi çoktan geçmiştir).
  const [startedWithHint] = useState(isTurned);

  // Telefon yan çevrilince (ya da sayfa dik telefonda açılmadıysa) katmanın işi biter, bu ziyarette bir daha çıkmaz.
  // Durum render sırasında güncellenir (React'in önceki değerden türetme kalıbı), ek bir effect turu gerekmez.
  if (!isTurned && !isHintDone) setIsHintDone(true);
  const isHintShown = isTurned && !isHintDone;
  const introDelay = isHintShown ? null : startedWithHint ? 0 : undefined;

  // Dil değişince sayfa baştan kurulur: harita girişi ve metinler yeni dille yenilenir. Katman dil değişiminde
  // yeniden çıkmasın diye bu anahtarın dışındadır.
  return (
    <>
      <ReferencesView key={i18n.language} introDelay={introDelay} />
      {isHintShown && <RotateHint onDone={() => setIsHintDone(true)} />}
    </>
  );
}

function ReferencesView({ introDelay }: { introDelay: number | null | undefined }) {
  const { t } = useTranslation();

  return (
    <PageHero title={t('nav.items.references')} className={styles.hero}>
      <ReferenceExplorer introDelay={introDelay} />
    </PageHero>
  );
}
