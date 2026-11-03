import '@fontsource-variable/manrope';
import '@fontsource-variable/playfair-display';
import '@/app/styles/globals.css';
import '@/i18n';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from '@/app/App';
import { ErrorBoundary } from '@/app/ErrorBoundary';
import { bootstrapSession } from '@/lib/auth-session';
import { installGlobalErrorReporting } from '@/lib/report-error';

const rootElement = document.getElementById('root');
if (!rootElement) {
  throw new Error('#root elementi topilmadi');
}

// Brauzerdagi kutilmagan xatolar xato-xabarchi botга yuborilsin.
installGlobalErrorReporting();

// Render bilan parallel: cookie'dagi refresh token orqali sessiyani tiklaydi.
void bootstrapSession();

createRoot(rootElement).render(
  <StrictMode>
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  </StrictMode>,
);
