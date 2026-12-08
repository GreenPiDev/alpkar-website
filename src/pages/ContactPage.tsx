import '../i18n/contact';
import { ContactForm } from '../components/contact/ContactForm';
import { ContactIntro } from '../components/contact/ContactIntro';

/**
 * İletişim sayfası iki bölümdür: hero'nun içinde doğrudan kanallar ve harita, ardından koyu zeminde form.
 * Kısa bir sayfa olduğu için bölüm rayı kullanılmaz.
 */
export function ContactPage() {
  return (
    <>
      <ContactIntro />
      <ContactForm />
    </>
  );
}
