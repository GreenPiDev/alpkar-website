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
const mainRoutes: RouteObject[] = NAV_ITEMS.map(({ path, labelKey }) => {
  if (path === '/') return { index: true, element: <HomePage /> };
  if (path === '/contact') return { path: path.slice(1), lazy: loadContactPage };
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

const pageRoutes: RouteObject[] = [...mainRoutes, ...sampleRoutes];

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
