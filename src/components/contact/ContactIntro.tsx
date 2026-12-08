import { type MouseEvent, type ReactNode, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { gsap, MOTION, useGSAP } from '../../animations/gsap';
import { getPageIntroDelay } from '../../animations/pageIntro';
import { drawLines, revealFromMask, revealWordsOnScroll } from '../../animations/reveal';
import { CONTACT_ADDRESS_LINES, CONTACT_EMAIL, CONTACT_PHONE, CONTACT_SOCIAL } from '../../content/contact';
import { usePrefersReducedMotion } from '../../hooks/useDevice';
import { useSmoothScroll } from '../../hooks/useSmoothScroll';
import { PageHero } from '../layout/PageHero/PageHero';
import { RollArrow, RollText } from '../ui/RollText/RollText';
import { ContactMap } from './ContactMap';
import { CONTACT_FORM_ID, CONTACT_FORM_TITLE_ID } from './contactIds';
import styles from './ContactIntro.module.css';

const CHANNELS_TITLE_ID = 'contact-channels-title';

/** Kanal satırı: üstte çizilen ayırıcı, maskeden çıkan etiket ve değer. */
function Channel({ label, children }: { label: string; children: ReactNode }) {
  return (
    <li className={styles.channel}>
      <span className={styles.rule} data-intro-line />
      <span className={styles.mask}>
        <span className={`${styles.channelLabel} ${styles.maskInner}`} data-intro-row>
          {label}
        </span>
      </span>
      {children}
    </li>
  );
}

/**
 * Sayfanın ilk bölümü (hero'nun içeriği): solda başlık ve tüm doğrudan kanallar, sağda kenara yaslı harita.
 * Kolon düzeni burada kurulur, `PageHero` tek kolonla kullanılır.
 */
export function ContactIntro() {
  const { t, i18n } = useTranslation('contact');
  const prefersReducedMotion = usePrefersReducedMotion();
  const lenisRef = useSmoothScroll();
  const scopeRef = useRef<HTMLDivElement>(null);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const locale = i18n.language;

  // Başlık dil değişince yeniden bölünür.
  useGSAP(
    () => {
      const scope = scopeRef.current;
      if (prefersReducedMotion || !scope || !titleRef.current) return;

      const delay = getPageIntroDelay() + 0.15;
      revealWordsOnScroll(titleRef.current, { delay });
      revealFromMask(Array.from(scope.querySelectorAll('[data-intro-row]')), scope, { delay: delay + 0.1 });
      drawLines(Array.from(scope.querySelectorAll('[data-intro-line]')), scope, { delay });

      // Harita örtüsü soldan sağa çekilir, sonra kart ve kontroller belirir.
      gsap.fromTo(
        scope.querySelector('[data-intro-curtain]'),
        { scaleX: 1 },
        { scaleX: 0, duration: MOTION.slow * 1.4, ease: MOTION.ease, delay },
      );
      gsap.from(scope.querySelectorAll('[data-intro-card], [data-intro-fade]'), {
        autoAlpha: 0,
        y: 24,
        duration: MOTION.slow,
        ease: MOTION.ease,
        stagger: MOTION.stagger,
        delay: delay + MOTION.slow,
      });
    },
    { scope: scopeRef, dependencies: [locale, prefersReducedMotion], revertOnUpdate: true },
  );

  // Form bağlantısı Lenis ile kayar, odak formun başlığına geçer ki klavye ve ekran okuyucu da oraya gelsin.
  const goToForm = (event: MouseEvent<HTMLAnchorElement>) => {
    const target = document.getElementById(CONTACT_FORM_ID);
    const title = document.getElementById(CONTACT_FORM_TITLE_ID);
    if (!target) return;

    event.preventDefault();
    const focusTitle = () => title?.focus({ preventScroll: true });
    if (lenisRef.current) lenisRef.current.scrollTo(target, { force: true, onComplete: focusTitle });
    else {
      target.scrollIntoView({ behavior: prefersReducedMotion ? 'auto' : 'smooth' });
      focusTitle();
    }
  };

  return (
    <PageHero title={t('nav.items.contact', { ns: 'common' })} className={styles.hero}>
      <div ref={scopeRef} className={styles.scope}>
        <div className={styles.info}>
          <h2 key={locale} ref={titleRef} className={styles.title}>
            {t('intro.title')}
          </h2>

          <section className={styles.channels} aria-labelledby={CHANNELS_TITLE_ID}>
            <h2 id={CHANNELS_TITLE_ID} className={styles.srOnly}>
              {t('channels.label')}
            </h2>

            <ul className={styles.list}>
              <Channel label={t('channels.phone')}>
                <span className={styles.mask}>
                  <a
                    className={`${styles.channelValue} ${styles.maskInner}`}
                    href={CONTACT_PHONE.href}
                    aria-label={t('channels.phoneAction', { phone: CONTACT_PHONE.display })}
                    data-intro-row
                  >
                    <RollText text={CONTACT_PHONE.display} />
                    <span className={styles.valueArrow}>
                      <RollArrow />
                    </span>
                  </a>
                </span>
              </Channel>

              <Channel label={t('channels.email')}>
                <span className={styles.mask}>
                  {CONTACT_EMAIL ? (
                    <a
                      className={`${styles.channelValue} ${styles.maskInner}`}
                      href={`mailto:${CONTACT_EMAIL}`}
                      aria-label={t('channels.emailAction', { email: CONTACT_EMAIL })}
                      data-intro-row
                    >
                      <RollText text={CONTACT_EMAIL} />
                      <span className={styles.valueArrow}>
                        <RollArrow />
                      </span>
                    </a>
                  ) : (
                    <span className={`${styles.channelValue} ${styles.placeholder} ${styles.maskInner}`} data-intro-row>
                      {t('placeholder')}
                    </span>
                  )}
                </span>
              </Channel>

              <Channel label={t('channels.address')}>
                <div className={styles.mask}>
                  <address className={`${styles.address} ${styles.maskInner}`} data-intro-row>
                    {CONTACT_ADDRESS_LINES.map((line) => (
                      <span key={line} className={styles.addressLine}>
                        {line}
                      </span>
                    ))}
                    <span className={styles.addressLine}>{t('map.country')}</span>
                  </address>
                </div>
              </Channel>

              <Channel label={t('channels.social')}>
                <div className={styles.mask}>
                  <ul className={`${styles.social} ${styles.maskInner}`} data-intro-row>
                    {CONTACT_SOCIAL.map(({ key, name, href }) => (
                      <li key={key}>
                        <a
                          className={styles.socialLink}
                          href={href}
                          target="_blank"
                          rel="noreferrer"
                          aria-label={t('channels.socialAction', { network: name })}
                        >
                          <RollText text={name} />
                          <span className={styles.valueArrow}>
                            <RollArrow />
                          </span>
                        </a>
                      </li>
                    ))}
                  </ul>
                </div>
              </Channel>
            </ul>
          </section>

          <a className={styles.formLink} href={`#${CONTACT_FORM_ID}`} onClick={goToForm} data-intro-fade>
            <RollText text={t('channels.formLink')} />
            <span className={styles.formLinkArrow}>
              <RollArrow />
            </span>
          </a>
        </div>

        <ContactMap className={styles.map} />
      </div>
    </PageHero>
  );
}
