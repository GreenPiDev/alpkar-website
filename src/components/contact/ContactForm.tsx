import { zodResolver } from '@hookform/resolvers/zod';
import { type BaseSyntheticEvent, type ReactNode, useEffect, useId, useRef, useState } from 'react';
import { type DefaultValues, useForm, useWatch } from 'react-hook-form';
import { Trans, useTranslation } from 'react-i18next';
import { useLocation } from 'react-router';
import { gsap, MOTION, useGSAP } from '../../animations/gsap';
import { REVEAL_START, revealWordsOnScroll } from '../../animations/reveal';
import { CONTACT_ADDRESS_LINES, CONTACT_EMAIL, CONTACT_PHONE } from '../../content/contact';
import {
  CONTACT_LIMITS,
  CONTACT_TOPICS,
  type ContactErrorCode,
  type ContactFormInput,
  type ContactFormValues,
  type ContactRequest,
  contactFormSchema,
} from '../../forms/contactSchema';
import { createSubmissionId } from '../../forms/createSubmissionId';
import { usePrefersReducedMotion } from '../../hooks/useDevice';
import { useSmoothScroll } from '../../hooks/useSmoothScroll';
import { getLocaleFromPathname } from '../../i18n/locale';
import { GenericCheckbox } from '../ui/GenericCheckbox/GenericCheckbox';
import { RollArrow, RollText } from '../ui/RollText/RollText';
import styles from './ContactForm.module.css';
import { CONTACT_FORM_ID, CONTACT_FORM_TITLE_ID } from './contactIds';

const CONTACT_ENDPOINT = '/api/contact';
const HONEYPOT_NAME = 'website';

// Aydınlatma metninin bölümleri. Başlık ve metinleri `form.kvkk.sections.*` çevirisindedir.
const KVKK_SECTIONS = ['controller', 'data', 'purpose', 'transfer', 'retention', 'rights'] as const;

type Status = 'idle' | 'success' | 'error';

const DEFAULT_VALUES: DefaultValues<ContactFormInput> = { name: '', company: '', email: '', phone: '', message: '' };

/** Hizmet sayfalarındaki teklif bağlantısı `?topic=contracting` gibi bir konu taşır, form o konu seçili açılır. */
function getInitialValues(search: string): DefaultValues<ContactFormInput> {
  const requested = new URLSearchParams(search).get('topic');
  const topic = CONTACT_TOPICS.find((value) => value === requested);
  return topic ? { ...DEFAULT_VALUES, topic } : DEFAULT_VALUES;
}

// Hata metinlerindeki sınır değerleri şemadan gelir, çeviriye sabit sayı yazılmaz.
const ERROR_PARAMS: Record<ContactErrorCode, { min?: number; max?: number }> = {
  nameRequired: {},
  nameTooLong: { max: CONTACT_LIMITS.nameMax },
  companyTooLong: { max: CONTACT_LIMITS.companyMax },
  emailRequired: {},
  emailInvalid: {},
  emailTooLong: { max: CONTACT_LIMITS.emailMax },
  phoneInvalid: {},
  messageTooShort: { min: CONTACT_LIMITS.messageMin },
  messageTooLong: { max: CONTACT_LIMITS.messageMax },
  consentRequired: {},
};

function isErrorCode(value: unknown): value is ContactErrorCode {
  return typeof value === 'string' && Object.hasOwn(ERROR_PARAMS, value);
}

function isSuccessResponse(value: unknown): boolean {
  return typeof value === 'object' && value !== null && 'ok' in value && value.ok === true;
}

type FieldProps = {
  id: string;
  label: string;
  optionalLabel?: string;
  errorId: string;
  error: ReactNode;
  footer?: ReactNode;
  children: ReactNode;
};

/** Etiket, alan, alttaki çizgi ve hata satırı. Zorunlu alanlar yıldızla, diğerleri "isteğe bağlı" notuyla işaretlenir. */
function Field({ id, label, optionalLabel, errorId, error, footer, children }: FieldProps) {
  return (
    <div className={styles.field} data-form-reveal>
      <label className={styles.fieldLabel} htmlFor={id}>
        {label}
        {optionalLabel ? (
          <span className={styles.optional}>({optionalLabel})</span>
        ) : (
          <span className={styles.required} aria-hidden="true">
            *
          </span>
        )}
      </label>
      <div className={styles.control}>
        {children}
        <span className={styles.line} aria-hidden="true" />
      </div>
      {(error || footer) && (
        <div className={styles.fieldFooter}>
          {error && (
            <p id={errorId} className={styles.error}>
              {error}
            </p>
          )}
          {footer}
        </div>
      )}
    </div>
  );
}

/** Koyu zeminli form bölümü: geniş ekranda solda yapışık başlık, sağda form. Gönderim `api/contact.ts` fonksiyonuna gider. */
export function ContactForm() {
  const { t, i18n } = useTranslation('contact');
  const { pathname, search } = useLocation();
  const locale = getLocaleFromPathname(pathname);
  // Aydınlatma metnindeki iletişim bilgileri tek kaynaktan gelir. Ülke adı çeviriden eklenir.
  const kvkkValues = { address: `${CONTACT_ADDRESS_LINES.join(', ')}, ${t('map.country')}`, email: CONTACT_EMAIL ?? '' };
  const prefersReducedMotion = usePrefersReducedMotion();
  const lenisRef = useSmoothScroll();
  const baseId = useId();
  const sectionRef = useRef<HTMLElement>(null);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const successTitleRef = useRef<HTMLHeadingElement>(null);
  const shouldFocusTitleRef = useRef(false);
  const [status, setStatus] = useState<Status>('idle');
  const [submittedName, setSubmittedName] = useState('');
  const [isKvkkOpen, setIsKvkkOpen] = useState(false);
  // Aynı gönderim ağ hatasıyla tekrarlanırsa sunucu ikinci e-postayı göndermez.
  const [submissionId, setSubmissionId] = useState(createSubmissionId);

  const {
    register,
    handleSubmit,
    control,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<ContactFormInput, unknown, ContactFormValues>({
    resolver: zodResolver(contactFormSchema),
    defaultValues: getInitialValues(search),
    // İlk uyarı alandan çıkınca gelir, sonra yazdıkça güncellenir.
    mode: 'onTouched',
  });

  const message = useWatch({ control, name: 'message' }) ?? '';
  const numberFormat = new Intl.NumberFormat(locale);
  const isMessageOver = message.length > CONTACT_LIMITS.messageMax;

  const ids = {
    name: `${baseId}-name`,
    company: `${baseId}-company`,
    email: `${baseId}-email`,
    phone: `${baseId}-phone`,
    message: `${baseId}-message`,
    consent: `${baseId}-consent`,
    kvkk: `${baseId}-kvkk`,
    honeypot: `${baseId}-website`,
  };

  const errorText = (code: unknown): ReactNode =>
    isErrorCode(code) ? t(`form.errors.${code}`, ERROR_PARAMS[code]) : null;

  const errorProps = (name: keyof typeof ids, hasError: boolean) => ({
    'aria-invalid': hasError,
    'aria-describedby': hasError ? `${ids[name]}-error` : undefined,
  });

  // Başlık dil değişince yeniden bölünür. Form alanları ekrana girince sırayla belirir.
  useGSAP(
    () => {
      const section = sectionRef.current;
      if (prefersReducedMotion || !section || !titleRef.current) return;

      revealWordsOnScroll(titleRef.current);
      gsap.from(section.querySelectorAll('[data-aside-reveal]'), {
        autoAlpha: 0,
        y: 24,
        duration: MOTION.slow,
        ease: MOTION.ease,
        stagger: MOTION.stagger,
        scrollTrigger: { trigger: section, start: REVEAL_START, once: true },
      });
      const form = section.querySelector('form');
      if (form) {
        gsap.from(form.querySelectorAll('[data-form-reveal]'), {
          autoAlpha: 0,
          y: 32,
          duration: MOTION.slow,
          ease: MOTION.ease,
          stagger: MOTION.stagger,
          scrollTrigger: { trigger: form, start: REVEAL_START, once: true },
        });
      }
    },
    { scope: sectionRef, dependencies: [i18n.language, prefersReducedMotion], revertOnUpdate: true },
  );

  // Başarı ekranının öğeleri sırayla belirir.
  useGSAP(
    () => {
      const panel = successTitleRef.current?.parentElement;
      if (status !== 'success' || prefersReducedMotion || !panel) return;

      gsap.from(panel.children, { autoAlpha: 0, y: 32, duration: MOTION.slow, ease: MOTION.ease, stagger: MOTION.stagger });
    },
    { scope: sectionRef, dependencies: [status, prefersReducedMotion], revertOnUpdate: true },
  );

  // Başarı ekranı açılınca bölümün başına dönülür ve odak başlığa geçer, ekran okuyucu sonucu okur.
  useEffect(() => {
    if (status === 'success') {
      const section = sectionRef.current;
      const focusSuccess = () => successTitleRef.current?.focus({ preventScroll: true });
      if (section && lenisRef.current) lenisRef.current.scrollTo(section, { force: true, onComplete: focusSuccess });
      else {
        section?.scrollIntoView({ behavior: prefersReducedMotion ? 'auto' : 'smooth' });
        focusSuccess();
      }

    }

    if (status === 'idle' && shouldFocusTitleRef.current) {
      shouldFocusTitleRef.current = false;
      titleRef.current?.focus();
    }
  }, [status, lenisRef, prefersReducedMotion]);

  const onSubmit = async (values: ContactFormValues, event?: BaseSyntheticEvent) => {
    setStatus('idle');
    // Bot tuzağı form durumunda tutulmaz, gönderilen formdan okunur.
    const form = event?.target instanceof HTMLFormElement ? event.target : null;
    const website = form ? String(new FormData(form).get(HONEYPOT_NAME) ?? '') : '';
    const body: ContactRequest = { ...values, locale, submissionId, website };

    try {
      const response = await fetch(CONTACT_ENDPOINT, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      const result: unknown = await response.json().catch(() => null);
      if (!response.ok || !isSuccessResponse(result)) throw new Error('delivery');

      setSubmittedName(values.name);
      setSubmissionId(createSubmissionId());
      setIsKvkkOpen(false);
      reset();
      setStatus('success');
    } catch {
      setStatus('error');
    }
  };

  const startOver = () => {
    shouldFocusTitleRef.current = true;
    setStatus('idle');
  };

  return (
    <section
      ref={sectionRef}
      id={CONTACT_FORM_ID}
      className={styles.section}
      data-surface="dark"
      aria-labelledby={CONTACT_FORM_TITLE_ID}
    >
      <div className={styles.aside}>
        {/* Formun bağlantısından gelince odak buraya taşınır. */}
        <h2 key={i18n.language} ref={titleRef} id={CONTACT_FORM_TITLE_ID} className={styles.title} tabIndex={-1}>
          {t('form.title')}
        </h2>
        <p className={styles.lead} data-aside-reveal>
          {t('form.lead')}
        </p>
        {status !== 'success' && (
          <p className={styles.note} data-aside-reveal>
            {t('form.requiredNote')}
          </p>
        )}
      </div>

      <div className={styles.body}>
        {status === 'success' ? (
          <div className={styles.success}>
            <span className={styles.successRule} aria-hidden="true" />
            <h3 ref={successTitleRef} className={styles.successTitle} tabIndex={-1}>
              {t('form.status.successTitle')}
            </h3>
            <p className={styles.successBody}>{t('form.status.successBody', { name: submittedName })}</p>
            <button type="button" className={styles.textButton} onClick={startOver}>
              <RollText text={t('form.status.again')} />
              <RollArrow />
            </button>
          </div>
        ) : (
          <form className={styles.form} onSubmit={handleSubmit(onSubmit)} noValidate>
            <fieldset
              className={styles.topics}
              data-form-reveal
            >
              <legend className={styles.fieldLabel}>{t('form.topicLegend')}</legend>
              <div className={styles.topicList}>
                {CONTACT_TOPICS.map((topic) => (
                  <label key={topic} className={styles.topic}>
                    <input
                      className={styles.topicInput}
                      type="radio"
                      value={topic}
                      {...register('topic')}
                    />
                    <span className={styles.topicText}>{t(`form.topics.${topic}`)}</span>
                  </label>
                ))}
              </div>
            </fieldset>

            <div className={styles.pair}>
              <Field
                id={ids.name}
                label={t('form.fields.name.label')}
                errorId={`${ids.name}-error`}
                error={errorText(errors.name?.message)}
              >
                <input
                  id={ids.name}
                  className={styles.input}
                  type="text"
                  autoComplete="name"
                  placeholder={t('form.fields.name.placeholder')}
                  aria-required="true"
                  {...errorProps('name', Boolean(errors.name))}
                  {...register('name')}
                />
              </Field>

              <Field
                id={ids.company}
                label={t('form.fields.company.label')}
                optionalLabel={t('form.optional')}
                errorId={`${ids.company}-error`}
                error={errorText(errors.company?.message)}
              >
                <input
                  id={ids.company}
                  className={styles.input}
                  type="text"
                  autoComplete="organization"
                  placeholder={t('form.fields.company.placeholder')}
                  {...errorProps('company', Boolean(errors.company))}
                  {...register('company')}
                />
              </Field>
            </div>

            <div className={styles.pair}>
              <Field
                id={ids.email}
                label={t('form.fields.email.label')}
                errorId={`${ids.email}-error`}
                error={errorText(errors.email?.message)}
              >
                <input
                  id={ids.email}
                  className={styles.input}
                  type="email"
                  inputMode="email"
                  autoComplete="email"
                  spellCheck={false}
                  placeholder={t('form.fields.email.placeholder')}
                  aria-required="true"
                  {...errorProps('email', Boolean(errors.email))}
                  {...register('email')}
                />
              </Field>

              <Field
                id={ids.phone}
                label={t('form.fields.phone.label')}
                optionalLabel={t('form.optional')}
                errorId={`${ids.phone}-error`}
                error={errorText(errors.phone?.message)}
              >
                <input
                  id={ids.phone}
                  className={styles.input}
                  type="tel"
                  inputMode="tel"
                  autoComplete="tel"
                  placeholder={t('form.fields.phone.placeholder')}
                  {...errorProps('phone', Boolean(errors.phone))}
                  {...register('phone')}
                />
              </Field>
            </div>

            <Field
              id={ids.message}
              label={t('form.fields.message.label')}
              errorId={`${ids.message}-error`}
              error={errorText(errors.message?.message)}
              footer={
                <span className={`${styles.counter} ${isMessageOver ? styles.counterOver : ''}`} aria-hidden="true">
                  {t('form.counter', {
                    count: numberFormat.format(message.length),
                    max: numberFormat.format(CONTACT_LIMITS.messageMax),
                  })}
                </span>
              }
            >
              <textarea
                id={ids.message}
                className={`${styles.input} ${styles.textarea}`}
                rows={5}
                placeholder={t('form.fields.message.placeholder')}
                aria-required="true"
                // Uzun mesajda alanın kendi kaydırması Lenis'e kapılmasın.
                data-lenis-prevent
                {...errorProps('message', Boolean(errors.message))}
                {...register('message')}
              />
            </Field>

            {/* Bot tuzağı: ekranda ve klavye sırasında yoktur. */}
            <div className={styles.honeypot} aria-hidden="true">
              <label htmlFor={ids.honeypot}>{t('form.honeypot')}</label>
              <input id={ids.honeypot} type="text" name={HONEYPOT_NAME} tabIndex={-1} autoComplete="off" />
            </div>

            <div className={styles.consent} data-form-reveal>
              <GenericCheckbox
                size="compact"
                id={ids.consent}
                label={t('form.consent')}
                aria-required="true"
                {...errorProps('consent', Boolean(errors.consent))}
                {...register('consent')}
              />
              <button
                type="button"
                className={styles.kvkkToggle}
                aria-expanded={isKvkkOpen}
                aria-controls={ids.kvkk}
                onClick={() => setIsKvkkOpen((open) => !open)}
              >
                {isKvkkOpen ? t('form.kvkk.close') : t('form.kvkk.open')}
              </button>
              <div id={ids.kvkk} className={styles.kvkkPanel} hidden={!isKvkkOpen} data-lenis-prevent>
                <h3 className={styles.kvkkTitle}>{t('form.kvkk.title')}</h3>
                {KVKK_SECTIONS.map((section) => (
                  <section key={section} className={styles.kvkkSection}>
                    <h4 className={styles.kvkkHeading}>{t(`form.kvkk.sections.${section}.heading`)}</h4>
                    <p>{t(`form.kvkk.sections.${section}.text`, kvkkValues)}</p>
                  </section>
                ))}
              </div>
              {errors.consent && (
                <p id={`${ids.consent}-error`} className={`${styles.error} ${styles.consentError}`}>
                  {errorText(errors.consent.message)}
                </p>
              )}
            </div>

            <div className={styles.submitRow} data-form-reveal>
              {status === 'error' && (
                <p className={styles.statusError} role="alert">
                  <Trans
                    t={t}
                    i18nKey="form.status.error"
                    values={{ phone: CONTACT_PHONE.display }}
                    components={{ phoneLink: <a className={styles.inlineLink} href={CONTACT_PHONE.href} /> }}
                  />
                </p>
              )}
              <button type="submit" className={styles.submit} disabled={isSubmitting} aria-busy={isSubmitting}>
                <RollText text={isSubmitting ? t('form.submitting') : t('form.submit')} />
                <RollArrow />
                {isSubmitting && <span className={styles.progress} aria-hidden="true" />}
              </button>
            </div>
          </form>
        )}
      </div>
    </section>
  );
}
