import enServicePage from '../locales/en/servicePage.json';
import enServices from '../locales/en/services.json';
import trServicePage from '../locales/tr/servicePage.json';
import trServices from '../locales/tr/services.json';
import i18n from './index';

// Hizmet metinleri ana pakete girmez, hizmet sayfasının kendi parçasıyla birlikte yüklenir.
// `services` sayfa gövdeleridir (tipsiz, `getResource` ile okunur), `servicePage` sayfanın arayüz metinleridir (tipli).
i18n.addResourceBundle('tr', 'services', trServices);
i18n.addResourceBundle('en', 'services', enServices);
i18n.addResourceBundle('tr', 'servicePage', trServicePage);
i18n.addResourceBundle('en', 'servicePage', enServicePage);
