import { useEffect, useState } from 'react';
import { Moon, Sun } from 'lucide-react';

// Theme preference: 'light', 'dark' or 'system' (follow the computer). Saved per browser.
const KEY = 'deskora_theme';
const EVENT = 'deskora-theme';

const media = () => window.matchMedia?.('(prefers-color-scheme: dark)');

export function getThemePref() {
  return localStorage.getItem(KEY) ?? 'system';
}

function resolve(pref) {
  if (pref === 'light' || pref === 'dark') return pref;
  return media()?.matches ? 'dark' : 'light';
}

function apply() {
  document.documentElement.dataset.theme = resolve(getThemePref());
}

export function setThemePref(pref) {
  localStorage.setItem(KEY, pref);
  apply();
  window.dispatchEvent(new Event(EVENT));
}

export function initTheme() {
  apply();
  media()?.addEventListener?.('change', () => { if (getThemePref() === 'system') apply(); });
}

/** Current preference ('light' | 'dark' | 'system') and the resolved theme, kept in step across components. */
export function useTheme() {
  const [pref, setPref] = useState(getThemePref);
  useEffect(() => {
    const sync = () => setPref(getThemePref());
    window.addEventListener(EVENT, sync);
    return () => window.removeEventListener(EVENT, sync);
  }, []);
  return { pref, theme: resolve(pref), setPref: setThemePref };
}

export function ThemeToggle() {
  const { theme, setPref } = useTheme();
  const next = theme === 'dark' ? 'light' : 'dark';
  return (
    <button type="button" className="theme-toggle" onClick={() => setPref(next)} aria-label={`Switch to ${next} mode`} title={`Switch to ${next} mode`}>
      {theme === 'dark' ? <Sun size={17} /> : <Moon size={17} />}
    </button>
  );
}
