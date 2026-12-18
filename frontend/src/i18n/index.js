import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import en from './locales/en';
import kn from './locales/kn';
import hi from './locales/hi';
import te from './locales/te';

export const LANG_STORAGE_KEY = 'ecoloop_lang';

export const SUPPORTED_LANGUAGES = [
  { code: 'en', label: 'English', nativeLabel: 'English' },
  { code: 'kn', label: 'Kannada', nativeLabel: 'ಕನ್ನಡ' },
  { code: 'hi', label: 'Hindi', nativeLabel: 'हिन्दी' },
  { code: 'te', label: 'Telugu', nativeLabel: 'తెలుగు' },
];

const SUPPORTED_CODES = new Set(SUPPORTED_LANGUAGES.map((l) => l.code));

function getInitialLanguage() {
  try {
    const saved = window.localStorage.getItem(LANG_STORAGE_KEY);
    if (saved && SUPPORTED_CODES.has(saved)) {
      return saved;
    }
  } catch {
    // Ignore storage access restrictions
  }
  return 'en';
}

const initialLanguage = getInitialLanguage();

i18n.use(initReactI18next).init({
  resources: {
    en: { translation: en },
    kn: { translation: kn },
    hi: { translation: hi },
    te: { translation: te },
  },
  lng: initialLanguage,
  fallbackLng: 'en',
  supportedLngs: ['en', 'kn', 'hi', 'te'],
  returnObjects: true,
  interpolation: {
    escapeValue: false,
    prefix: '{',
    suffix: '}',
  },
  react: {
    useSuspense: false,
  },
});

function syncDocumentLanguage(lng) {
  const safeLng = SUPPORTED_CODES.has(lng) ? lng : 'en';
  try {
    window.localStorage.setItem(LANG_STORAGE_KEY, safeLng);
  } catch {
    // Ignore storage access restrictions
  }
  if (typeof document !== 'undefined') {
    document.documentElement.lang = safeLng;
  }
}

syncDocumentLanguage(initialLanguage);
i18n.on('languageChanged', syncDocumentLanguage);

export default i18n;
