import enProducts from '../locales/en/products.json';
import trProducts from '../locales/tr/products.json';
import i18n from './index';

// Ürün metinleri uzun olduğu için ana pakete girmez, ürün sayfasının kendi parçasıyla birlikte yüklenir.
i18n.addResourceBundle('tr', 'products', trProducts);
i18n.addResourceBundle('en', 'products', enProducts);
