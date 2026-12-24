'use client';

import React, { createContext, useContext, useEffect, useSyncExternalStore } from 'react';

export type UiLang = 'en' | 'ar';
export type UiTheme = 'light' | 'dark';

interface AppContextValue {
  lang: UiLang;
  setLang: (l: UiLang) => void;
  theme: UiTheme;
  toggleTheme: () => void;
}

const AppContext = createContext<AppContextValue>({
  lang: 'en',
  setLang: () => {},
  theme: 'light',
  toggleTheme: () => {},
});

const listeners = new Set<() => void>();
function emit() {
  for (const l of listeners) l();
}
function subscribe(cb: () => void) {
  listeners.add(cb);
  return () => listeners.delete(cb);
}

function getLangSnapshot(): UiLang {
  if (typeof window === 'undefined') return 'en';
  return window.localStorage.getItem('aivaiter_lang') === 'ar' ? 'ar' : 'en';
}
function getThemeSnapshot(): UiTheme {
  if (typeof window === 'undefined') return 'light';
  return window.localStorage.getItem('aivaiter_theme') === 'dark' ? 'dark' : 'light';
}

export function AppProviders({ children }: { children: React.ReactNode }) {
  const lang = useSyncExternalStore<UiLang>(subscribe, getLangSnapshot, () => 'en');
  const theme = useSyncExternalStore<UiTheme>(subscribe, getThemeSnapshot, () => 'light');

  useEffect(() => {
    const root = document.documentElement;
    root.lang = lang;
    root.dir = lang === 'ar' ? 'rtl' : 'ltr';
  }, [lang]);

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') root.classList.add('dark');
    else root.classList.remove('dark');
  }, [theme]);

  const setLang = (l: UiLang) => {
    window.localStorage.setItem('aivaiter_lang', l);
    emit();
  };

  const toggleTheme = () => {
    const next: UiTheme = getThemeSnapshot() === 'dark' ? 'light' : 'dark';
    window.localStorage.setItem('aivaiter_theme', next);
    emit();
  };

  return (
    <AppContext.Provider value={{ lang, setLang, theme, toggleTheme }}>
      {children}
    </AppContext.Provider>
  );
}

export function useAppContext() {
  return useContext(AppContext);
}
