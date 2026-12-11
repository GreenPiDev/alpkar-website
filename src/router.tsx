import { createBrowserRouter, Navigate, type RouteObject } from 'react-router';
import { RootLayout } from './components/layout/RootLayout';
import { HomePage } from './pages/HomePage';

async function loadContactPage() {
  const { ContactPage } = await import('./pages/ContactPage');
  return { Component: ContactPage };
}

// Ana sayfa kendi hero'suyla başlar (PageHero kullanmaz), diğer sayfalar lazy yüklenir.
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

// Yollar `NAV_ITEMS` ile aynıdır (content/navigation.ts).
const mainRoutes: RouteObject[] = [
  { index: true, element: <HomePage /> },
  { path: 'references', lazy: loadReferencesPage },
  { path: 'contact', lazy: loadContactPage },
];

const pageRoutes: RouteObject[] = [...mainRoutes, ...corporateRoutes, ...serviceRoutes, ...productRoutes];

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
