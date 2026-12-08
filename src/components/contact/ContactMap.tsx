import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { CONTACT_ADDRESS_LINES, CONTACT_COMPANY_NAME, CONTACT_MAP_LINKS, getMapEmbedUrl } from '../../content/contact';
import { RollArrow, RollText } from '../ui/RollText/RollText';
import styles from './ContactMap.module.css';

const CARD_TITLE_ID = 'contact-map-card-title';

/**
 * Ofisin konumu: sıcak gri tonlu Google haritası, konumda atan vurgu işareti ve sol alt köşede adres kartı.
 * Harita görsel olarak kullanılır: yumuşak scroll ve özel imleç iframe içinde çalışmaz. Etkileşim için
 * karttaki harita uygulaması bağlantıları kullanılır.
 */
export function ContactMap({ className = '' }: { className?: string }) {
  const { t, i18n } = useTranslation('contact');
  const [isLoaded, setIsLoaded] = useState(false);
  const locale = i18n.language;

  return (
    <div className={`${styles.map} ${className}`} data-loaded={isLoaded}>
      <iframe
        // Dil değişince harita etiketleri yeni dille yüklenir.
        key={locale}
        className={styles.frame}
        src={getMapEmbedUrl(locale)}
        title={t('map.region')}
        loading="lazy"
        tabIndex={-1}
        referrerPolicy="no-referrer-when-downgrade"
        onLoad={() => setIsLoaded(true)}
      />

      {/* Haritanın kendi işaretinin üstünde vurgu renginde atan halkalar. */}
      <span className={styles.pin} aria-hidden="true">
        <span className={styles.pulse} />
        <span className={styles.pulse} />
        <span className={styles.core} />
      </span>

      <section className={styles.card} aria-labelledby={CARD_TITLE_ID} data-intro-card>
        <p className={styles.cardLabel}>
          <span className={styles.cardPin} aria-hidden="true" />
          {t('map.cardLabel').toLocaleUpperCase(locale)}
        </p>
        <h3 id={CARD_TITLE_ID} className={styles.cardTitle}>
          {CONTACT_COMPANY_NAME}
        </h3>
        <address className={styles.cardAddress}>
          {CONTACT_ADDRESS_LINES.map((line) => (
            <span key={line} className={styles.cardLine}>
              {line}
            </span>
          ))}
          <span className={styles.cardLine}>{t('map.country')}</span>
        </address>

        <nav className={styles.cardLinks} aria-label={t('map.directions')}>
          {CONTACT_MAP_LINKS.map(({ key, href }) => (
            <a key={key} className={styles.cardLink} href={href} target="_blank" rel="noreferrer">
              <RollText text={t(`map.mapLinks.${key}`)} />
              <span className={styles.srOnly}>({t('map.newTab')})</span>
              <RollArrow />
            </a>
          ))}
        </nav>
      </section>

      {/* Giriş animasyonunda haritanın üstünden soldan sağa çekilen örtü. */}
      <span className={styles.curtain} aria-hidden="true" data-intro-curtain />
    </div>
  );
}
