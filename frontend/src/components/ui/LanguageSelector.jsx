import { Globe } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useLanguage } from '../../context/LanguageContext';

export default function LanguageSelector({ compact = false }) {
  const { t } = useTranslation();
  const { lang, setLang, languages } = useLanguage();

  return (
    <div className="inline-flex items-center gap-1.5 min-w-0">
      <Globe className="h-4 w-4 text-emerald-600 shrink-0" aria-hidden="true" />
      <label htmlFor="ecoloop-lang-select" className="sr-only">
        {t('common.language')}
      </label>
      <select
        id="ecoloop-lang-select"
        aria-label={t('common.language')}
        value={lang}
        onChange={(e) => setLang(e.target.value)}
        className={`rounded-lg border border-emerald-200 bg-white font-semibold text-forest-900 focus:outline-none focus:ring-2 focus:ring-emerald-500 cursor-pointer transition ${
          compact ? 'px-2 py-1.5 text-xs min-h-[36px]' : 'px-2.5 py-1.5 text-xs min-h-[38px]'
        }`}
      >
        {languages.map((item) => (
          <option key={item.code} value={item.code}>
            {item.nativeLabel}
          </option>
        ))}
      </select>
    </div>
  );
}
