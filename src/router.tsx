import { createBrowserRouter, Navigate, type RouteObject } from 'react-router';
import { RootLayout } from './components/layout/RootLayout';
import { NAV_ITEMS, SAMPLE_NAV_ITEMS, SHOW_SAMPLE_PAGES } from './content/navigation';
import { DemoPage } from './pages/DemoPage';
import { HomePage } from './pages/HomePage';
import { SectionPage } from './pages/SectionPage';

async function loadContactPage() {
  const { ContactPage } = await import('./pages/ContactPage');
  return { Component: ContactPage };
}

async function loadKnowledgePage() {
  const { KnowledgePage } = await import('./pages/KnowledgePage');
  return { Component: KnowledgePage };
}

// Ana sayfa kendi hero'suyla başlar (PageHero kullanmaz). Yazılmış sayfalar lazy yüklenir,
// henüz yazılmamış sayfalar başlıklı hero ve test bölümlerini gösterir.
async function loadProductPage() {
  const { ProductPage } = await import('./pages/ProductPage');
  return { Component: ProductPage };
}

async function loadCorporatePage() {
  const { CorporatePage } = await import('./pages/CorporatePage');
  return { Component: CorporatePage };
}

async function loadReferencesPage() {
  const { ReferencesPage } = await import('./pages/ReferencesPage');
  return { Component: ReferencesPage };
}

async function loadServicePage() {
  const { ServicePage } = await import('./pages/ServicePage');
  return { Component: ServicePage };
}

// "Kurumsal" bir sayfa değildir: kurumsal sayfalar `/corporate/:slug` adresindedir.
const corporateRoutes: RouteObject[] = [{ path: 'corporate/:slug', lazy: loadCorporatePage }];

// "Hizmetlerimiz" bir sayfa değildir: hizmet sayfaları `/services/:slug` adresindedir.
const serviceRoutes: RouteObject[] = [{ path: 'services/:slug', lazy: loadServicePage }];

// "Ürünlerimiz" bir sayfa değildir: ürün sayfaları `/products/:slug` ve `/products/:slug/:childSlug` adreslerindedir.
const productRoutes: RouteObject[] = [
  { path: 'products/:slug', lazy: loadProductPage },
  { path: 'products/:slug/:childSlug', lazy: loadProductPage },
];

const DROPDOWN_KEYS: readonly string[] = ['corporate', 'services', 'products'];

const mainRoutes: RouteObject[] = NAV_ITEMS.filter(({ key }) => !DROPDOWN_KEYS.includes(key)).map(({ path, labelKey }) => {
  if (path === '/') return { index: true, element: <HomePage /> };
  if (path === '/contact') return { path: path.slice(1), lazy: loadContactPage };
  if (path === '/references') return { path: path.slice(1), lazy: loadReferencesPage };
  return { path: path.slice(1), element: <SectionPage labelKey={labelKey} /> };
});

// Örnek sayfalar yalnızca geliştirmede vardır, yayın paketine girmez.
const sampleRoutes: RouteObject[] = SHOW_SAMPLE_PAGES
  ? SAMPLE_NAV_ITEMS.map(({ path, labelKey }) => {
      if (path === '/sample') return { path: 'sample', element: <DemoPage /> };
      if (path === '/sample/knowledge-center') return { path: path.slice(1), lazy: loadKnowledgePage };
      return { path: path.slice(1), element: <SectionPage labelKey={labelKey} /> };
    })
  : [];

const pageRoutes: RouteObject[] = [...mainRoutes, ...corporateRoutes, ...serviceRoutes, ...productRoutes, ...sampleRoutes];

// Header tek layout'ta durur, dil değişse de yeniden oluşturulmaz.
export const router = createBrowserRouter([
  {
    path: '/',
    element: <RootLayout />,
    // Doğrudan lazy bir sayfadan açılışta paket inene kadar html zemini görünür.
    hydrateFallbackElement: <></>,
    children: [
      ...pageRoutes,
      { path: 'en', children: pageRoutes },
      { path: '*', element: <Navigate to="/" replace /> },
    ],
  },
]);
