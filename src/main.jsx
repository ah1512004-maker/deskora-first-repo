import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { HashRouter } from 'react-router-dom';
import { ensureDb } from './data/store.js';
import { initTheme } from './lib/theme.jsx';
import { AuthProvider } from './lib/auth.jsx';
import { ToastProvider } from './lib/toast.jsx';
import App from './App.jsx';
import './styles.css';

// The app uses #/ addresses (so view/index.html also works from a file).
// If someone types a normal address like /login, move it behind the # so the right page opens.
if (window.location.protocol.startsWith('http') && window.location.pathname !== '/' && !window.location.pathname.endsWith('.html')) {
  const { pathname, search, hash } = window.location;
  window.history.replaceState(null, '', `/#${pathname}${search}${hash.replace(/^#/, '')}`);
}

initTheme();
await ensureDb();

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <HashRouter>
      <AuthProvider>
        <ToastProvider>
          <App />
        </ToastProvider>
      </AuthProvider>
    </HashRouter>
  </StrictMode>,
);
