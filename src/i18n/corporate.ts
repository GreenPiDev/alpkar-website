import enCorporatePage from '../locales/en/corporatePage.json';
import enCorporate from '../locales/en/corporate.json';
import trCorporatePage from '../locales/tr/corporatePage.json';
import trCorporate from '../locales/tr/corporate.json';
import i18n from './index';

// Kurumsal metinler ana pakete girmez, kurumsal sayfanın kendi parçasıyla birlikte yüklenir.
// `corporate` sayfa gövdeleridir (tipsiz, `getResource` ile okunur), `corporatePage` sayfaların arayüz metinleridir (tipli).
i18n.addResourceBundle('tr', 'corporate', trCorporate);
i18n.addResourceBundle('en', 'corporate', enCorporate);
i18n.addResourceBundle('tr', 'corporatePage', trCorporatePage);
i18n.addResourceBundle('en', 'corporatePage', enCorporatePage);
