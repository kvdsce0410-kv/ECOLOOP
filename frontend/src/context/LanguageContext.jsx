import { createContext, useCallback, useContext } from 'react';
import { I18nextProvider, useTranslation } from 'react-i18next';
import i18n, { SUPPORTED_LANGUAGES } from '../i18n';

export { SUPPORTED_LANGUAGES };

const SUPPORTED_CODES = new Set(SUPPORTED_LANGUAGES.map((item) => item.code));
const LanguageContext = createContext(null);

function LanguageBridge({ children }) {
  const { t: i18nT, i18n: i18nInstance } = useTranslation();
  const lang = SUPPORTED_CODES.has(i18nInstance.language) ? i18nInstance.language : 'en';

  const setLang = useCallback(
    (nextLang) => {
      if (SUPPORTED_CODES.has(nextLang)) {
        i18nInstance.changeLanguage(nextLang);
      }
    },
    [i18nInstance]
  );

  const t = useCallback(
    (key, vars = {}) => i18nT(key, vars),
    [i18nT]
  );

  const translateCategory = useCallback(
    (name) => {
      if (!name) return '';
      const translated = i18nT(`categories.${name}.name`);
      return translated === `categories.${name}.name` ? name : translated;
    },
    [i18nT]
  );

  const translateStatus = useCallback(
    (status) => {
      if (!status) return '';
      const translated = i18nT(`statuses.${status}`);
      return translated === `statuses.${status}` ? status : translated;
    },
    [i18nT]
  );

  const translateRole = useCallback(
    (role) => {
      if (!role) return '';
      const translated = i18nT(`roles.${role}`);
      return translated === `roles.${role}` ? role : translated;
    },
    [i18nT]
  );

  const translateAvailability = useCallback(
    (avail) => {
      if (!avail) return '';
      const translated = i18nT(`availability.${avail}`);
      return translated === `availability.${avail}` ? avail : translated;
    },
    [i18nT]
  );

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

export function LanguageProvider({ children }) {
  return (
    <I18nextProvider i18n={i18n}>
      <LanguageBridge>{children}</LanguageBridge>
    </I18nextProvider>
  );
}

export function useLanguage() {
  const ctx = useContext(LanguageContext);
  if (!ctx) {
    throw new Error('useLanguage must be used inside LanguageProvider');
  }
  return ctx;
}
