import { createContext, useContext, useEffect, useState } from 'react';
import en from '../i18n/locales/en';
import hi from '../i18n/locales/hi';
import kn from '../i18n/locales/kn';
import ta from '../i18n/locales/ta';
import es from '../i18n/locales/es';

const DICTIONARIES = { en, hi, kn, ta, es };

export const SUPPORTED_LANGUAGES = [
  { code: 'en', label: 'English', nativeLabel: 'English' },
  { code: 'hi', label: 'Hindi', nativeLabel: 'हिन्दी' },
  { code: 'kn', label: 'Kannada', nativeLabel: 'ಕನ್ನಡ' },
  { code: 'ta', label: 'Tamil', nativeLabel: 'தமிழ்' },
  { code: 'es', label: 'Spanish', nativeLabel: 'Español' },
];

const LanguageContext = createContext(null);

function resolvePath(obj, path) {
  return path.split('.').reduce((acc, part) => (acc && acc[part] !== undefined ? acc[part] : undefined), obj);
}

export function LanguageProvider({ children }) {
  const [lang, setLangState] = useState(() => {
    const saved = localStorage.getItem('ecoloop_lang');
    return saved && DICTIONARIES[saved] ? saved : 'en';
  });

  useEffect(() => {
    localStorage.setItem('ecoloop_lang', lang);
    document.documentElement.lang = lang;
  }, [lang]);

  const setLang = (nextLang) => {
    if (DICTIONARIES[nextLang]) {
      setLangState(nextLang);
    }
  };

  const t = (key, vars = {}) => {
    const dict = DICTIONARIES[lang] || en;
    let value = resolvePath(dict, key);
    if (value === undefined) {
      value = resolvePath(en, key);
    }
    if (typeof value !== 'string') {
      return value !== undefined ? value : key;
    }
    return Object.entries(vars).reduce(
      (str, [varKey, varVal]) => str.replace(new RegExp(`\\{${varKey}\\}`, 'g'), String(varVal ?? '')),
      value
    );
  };

  const translateCategory = (name) => t(`categories.${name}.name`) || name;
  const translateStatus = (status) => t(`statuses.${status}`) || status;
  const translateRole = (role) => t(`roles.${role}`) || role;
  const translateAvailability = (avail) => t(`availability.${avail}`) || avail;

  return (
    <LanguageContext.Provider
      value={{
        lang,
        setLang,
        t,
        languages: SUPPORTED_LANGUAGES,
        translateCategory,
        translateStatus,
        translateRole,
        translateAvailability,
      }}
    >
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage() {
  const ctx = useContext(LanguageContext);
  if (!ctx) {
    throw new Error('useLanguage must be used inside LanguageProvider');
  }
  return ctx;
}
