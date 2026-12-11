import type { ContactSocialKey } from '../../../content/contact';

type SocialIconProps = {
  network: ContactSocialKey;
  className?: string;
};

/**
 * Sosyal ağların marka işaretleri, tek renk (currentColor) ve 24'lük ızgarada.
 * Süstür: erişilebilir ad, ikonu taşıyan bağlantıdan gelir.
 */
export function SocialIcon({ network, className }: SocialIconProps) {
  if (network === 'instagram') {
    return (
      <svg className={className} viewBox="0 0 24 24" fill="none" aria-hidden="true" focusable="false">
        <rect x="2.75" y="2.75" width="18.5" height="18.5" rx="5.25" stroke="currentColor" strokeWidth="1.75" />
        <circle cx="12" cy="12" r="4.25" stroke="currentColor" strokeWidth="1.75" />
        <circle cx="17.4" cy="6.6" r="1.15" fill="currentColor" />
      </svg>
    );
  }

  // LinkedIn'in "in" işareti, Instagram'la aynı çizgisel yuvarlak çerçevenin içinde: iki ikon tek takım görünür.
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" aria-hidden="true" focusable="false">
      <rect x="2.75" y="2.75" width="18.5" height="18.5" rx="5.25" stroke="currentColor" strokeWidth="1.75" />
      <path
        fill="currentColor"
        transform="translate(5.3 5.35) scale(0.56)"
        d="M20.45 20.45h-3.55v-5.57c0-1.33-.03-3.04-1.85-3.04-1.85 0-2.14 1.45-2.14 2.94v5.67H9.35V9h3.41v1.56h.05c.48-.85 1.64-1.71 3.37-1.71 3.6 0 4.27 2.37 4.27 5.46v6.14zM5.34 7.43a2.06 2.06 0 1 1 0-4.13 2.06 2.06 0 0 1 0 4.13zM7.12 20.45H3.56V9h3.56v11.45z"
      />
    </svg>
  );
}
