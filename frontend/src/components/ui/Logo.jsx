import { Recycle } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';

export default function Logo({ light = false, size = 'md' }) {
  const { t } = useLanguage();
  const iconBox = size === 'sm' ? 'h-8 w-8' : 'h-9 w-9';
  const textSize = size === 'sm' ? 'text-lg' : 'text-xl';

  return (
    <div className="inline-flex items-center gap-2.5 select-none">
      <div
        className={`${iconBox} rounded-xl bg-gradient-to-br from-forest-600 to-emerald-500 text-white flex items-center justify-center shadow-sm`}
      >
        <Recycle className="h-5 w-5" />
      </div>
      <div className="flex flex-col leading-none">
        <span
          className={`${textSize} font-bold tracking-tight ${
            light ? 'text-white' : 'text-forest-900'
          }`}
        >
          Eco<span className={light ? 'text-emerald-300' : 'text-emerald-600'}>Loop</span>
        </span>
        <span
          className={`text-[10px] font-medium tracking-wider uppercase ${
            light ? 'text-emerald-100/80' : 'text-forest-600/80'
          }`}
        >
          {t('brand.subtitle')}
        </span>
      </div>
    </div>
  );
}
