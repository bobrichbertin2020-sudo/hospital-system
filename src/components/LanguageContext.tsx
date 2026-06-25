'use client';
import { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import translations, { Language, TranslationKey } from '@/lib/translations';

interface LanguageContextType {
  language: Language;
  setLanguage: (lang: Language) => void;
  t: (key: TranslationKey) => string;
}

const LanguageContext = createContext<LanguageContextType>({
  language: 'en',
  setLanguage: () => {},
  t: (key) => key,
});

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [language, setLanguageState] = useState<Language>('en');
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    try {
      const stored = localStorage.getItem('hms_lang') as Language | null;
      if (stored && ['en', 'rw', 'fr', 'sw'].includes(stored)) {
        setLanguageState(stored);
      }
    } catch {}
    setMounted(true);
  }, []);

  const setLanguage = (lang: Language) => {
    setLanguageState(lang);
    try { localStorage.setItem('hms_lang', lang); } catch {}
  };

  const t = (key: TranslationKey): string => {
    return (translations[language] as Record<string, string>)[key] 
      ?? (translations.en as Record<string, string>)[key] 
      ?? key;
  };

  // Prevent layout shift — render with default 'en' until localStorage is read
  if (!mounted) {
    const tDefault = (key: TranslationKey): string =>
      (translations.en as Record<string, string>)[key] ?? key;
    return (
      <LanguageContext.Provider value={{ language: 'en', setLanguage: () => {}, t: tDefault }}>
        {children}
      </LanguageContext.Provider>
    );
  }

  return (
    <LanguageContext.Provider value={{ language, setLanguage, t }}>
      {children}
    </LanguageContext.Provider>
  );
}

export function useTranslation() {
  return useContext(LanguageContext);
}
