import enReferences from '../locales/en/references.json';
import trReferences from '../locales/tr/references.json';
import i18n from './index';

// Referans metinleri ana pakete girmez, referanslar sayfasının kendi parçasıyla birlikte yüklenir.
i18n.addResourceBundle('tr', 'references', trReferences);
i18n.addResourceBundle('en', 'references', enReferences);
