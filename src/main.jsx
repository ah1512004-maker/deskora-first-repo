import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { ensureDb } from './data/store.js';
import { initTheme } from './lib/theme.jsx';
import { AuthProvider } from './lib/auth.jsx';
import App from './App.jsx';
import './styles.css';

initTheme();
await ensureDb();

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <BrowserRouter>
      <AuthProvider>
        <App />
      </AuthProvider>
    </BrowserRouter>
  </StrictMode>,
);
