import enProductPage from '../locales/en/productPage.json';
import enProducts from '../locales/en/products.json';
import trProductPage from '../locales/tr/productPage.json';
import trProducts from '../locales/tr/products.json';
import i18n from './index';

// Ürün metinleri uzun olduğu için ana pakete girmez, ürün sayfasının kendi parçasıyla birlikte yüklenir.
// `products` sayfa gövdeleridir (tipsiz), `productPage` sayfanın arayüz metinleridir (tipli).
i18n.addResourceBundle('tr', 'products', trProducts);
i18n.addResourceBundle('en', 'products', enProducts);
i18n.addResourceBundle('tr', 'productPage', trProductPage);
i18n.addResourceBundle('en', 'productPage', enProductPage);
