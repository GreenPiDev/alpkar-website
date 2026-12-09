import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import enCommon from '../locales/en/common.json';
import enHome from '../locales/en/home.json';
import trCommon from '../locales/tr/common.json';
import trHome from '../locales/tr/home.json';
import { DEFAULT_LOCALE, getLocaleFromPathname } from './locale';

void i18n.use(initReactI18next).init({
  resources: {
    // Ana sayfa ilk açılan sayfa olduğu için metinleri ana pakettedir.
    tr: { common: trCommon, home: trHome },
    en: { common: enCommon, home: enHome },
  },
  // İlk karede doğru dilin görünmesi için dil doğrudan URL'den okunur.
  lng: getLocaleFromPathname(window.location.pathname),
  fallbackLng: DEFAULT_LOCALE,
  defaultNS: 'common',
  initAsync: false,
  interpolation: { escapeValue: false },
});

export default i18n;
