import type { CSSProperties, ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { CATALOG_PDF_URL, CONTACT_PHONE, CONTACT_WHATSAPP_URL } from '../../../content/contact';
import styles from './QuickActions.module.css';

type QuickAction = {
  key: 'catalog' | 'whatsapp' | 'phone';
  href: string;
  /** Butonun zemin rengi (token). */
  color: string;
  newTab: boolean;
  /** Görünmeyen ek bilgi: ekran okuyucu görünen adın ardından okur. */
  hint: string | null;
  icon: ReactNode;
};

/** Belge çerçevesi ve içinde çizgiyle yazılmış "PDF" harfleri (metin değil, yol). */
const PdfIcon = (
  <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" focusable="false">
    <path d="M5.5 2.75h8.5l4.5 4.5v14h-13z M14 2.75v4.5h4.5" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" />
    <path
      d="M7.25 17.25v-5h1.6a1.4 1.4 0 0 1 0 2.8h-1.6 M10.9 17.25v-5h1a2.1 2.5 0 0 1 0 5z M14.75 17.25v-5h2.5 M14.75 14.6h2"
      stroke="currentColor"
      strokeWidth="1.25"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

/** WhatsApp marka işareti (Simple Icons, CC0), tek renk. */
const WhatsAppIcon = (
  <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
    <path
      fill="currentColor"
      d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 0 1-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 0 1-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 0 1 2.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0 0 12.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 0 0 5.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 0 0-3.48-8.413z"
    />
  </svg>
);

/** Telefon ahizesi, çizgisel. */
const PhoneIcon = (
  <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" focusable="false">
    <path
      d="M5.2 3.5h3.1l1.6 4-2.1 1.4a11 11 0 0 0 5.3 5.3l1.4-2.1 4 1.6v3.1a2 2 0 0 1-2 2A15.6 15.6 0 0 1 3.2 5.5a2 2 0 0 1 2-2z"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinejoin="round"
    />
  </svg>
);

/**
 * Her sayfada sol altta sabit duran üç yuvarlak buton: katalog (PDF, yeni sekme), WhatsApp sohbeti ve telefonla arama.
 * Sol alt köşe, telefonda başparmakla kaydırırken en az dokunulan yerdir; masaüstünde sağdaki bölüm rayıyla çakışmaz.
 * Fareli cihazda hover/odakta butonun yanında adı belirir; ad her durumda ekran okuyucuya okunur.
 * Yalnızca `RootLayout` içinde durur.
 */
export function QuickActions() {
  const { t } = useTranslation();
  const newTabHint = t('quickActions.newTab');

  const actions: QuickAction[] = [
    {
      key: 'catalog',
      href: CATALOG_PDF_URL,
      color: 'var(--color-accent)',
      newTab: true,
      hint: newTabHint,
      icon: PdfIcon,
    },
    {
      key: 'whatsapp',
      href: CONTACT_WHATSAPP_URL,
      color: 'var(--color-whatsapp)',
      newTab: true,
      hint: newTabHint,
      icon: WhatsAppIcon,
    },
    {
      key: 'phone',
      href: CONTACT_PHONE.href,
      color: 'var(--color-call)',
      newTab: false,
      hint: CONTACT_PHONE.display,
      icon: PhoneIcon,
    },
  ];

  return (
    <nav className={styles.root} aria-label={t('quickActions.label')}>
      <ul className={styles.list}>
        {actions.map(({ key, href, color, newTab, hint, icon }) => (
          <li key={key}>
            <a
              className={styles.action}
              href={href}
              style={{ '--quick-bg': color } as CSSProperties}
              {...(newTab ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
            >
              <span className={styles.icon}>{icon}</span>
              <span className={styles.label}>
                {t(`quickActions.${key}`)}
                {hint && <span className={styles.srOnly}>, {hint}</span>}
              </span>
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}
