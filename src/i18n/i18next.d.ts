import 'i18next';
import type common from '../locales/tr/common.json';
import type contact from '../locales/tr/contact.json';
import type corporatePage from '../locales/tr/corporatePage.json';
import type home from '../locales/tr/home.json';
import type knowledge from '../locales/tr/knowledge.json';
import type productPage from '../locales/tr/productPage.json';
import type references from '../locales/tr/references.json';
import type servicePage from '../locales/tr/servicePage.json';

// `products`, `services` ve `corporate` ad alanları burada tanımlı değildir: blok listeleri tür çıkarımını aşırı derinleştirir, metinler tipli `t` yerine `getResource` ile okunur.
declare module 'i18next' {
  interface CustomTypeOptions {
    defaultNS: 'common';
    resources: {
      common: typeof common;
      contact: typeof contact;
      corporatePage: typeof corporatePage;
      home: typeof home;
      knowledge: typeof knowledge;
      productPage: typeof productPage;
      references: typeof references;
      servicePage: typeof servicePage;
    };
  }
}
