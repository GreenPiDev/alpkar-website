import '@fontsource-variable/big-shoulders-stencil';
import '@fontsource-variable/archivo/wdth.css';
import '@fontsource-variable/playfair-display';
import '@fontsource-variable/geist';
import 'lenis/dist/lenis.css';
import './styles/tokens.css';
import './styles/base.css';
import './i18n';

import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { RouterProvider } from 'react-router';
import { router } from './router';

// Her sayfa en üstten açılır. scrollRestoration ayarı `animations/gsap.ts` içindedir (ScrollTrigger onu ezmesin diye).
// Bilgi sayfasındaki paylaşılan madde adresi (#slug) kendi atlamasını yapmaya devam eder.
window.scrollTo(0, 0);

const rootElement = document.getElementById('root');
if (!rootElement) throw new Error('#root bulunamadı.');

createRoot(rootElement).render(
  <StrictMode>
    <RouterProvider router={router} />
  </StrictMode>,
);
