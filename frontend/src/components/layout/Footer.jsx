import { Link } from 'react-router-dom';
import { Mail, MapPin, Phone } from 'lucide-react';
import Logo from '../ui/Logo';
import { useLanguage } from '../../context/LanguageContext';

export default function Footer() {
  const { t } = useLanguage();

  return (
    <footer className="bg-forest-950 text-emerald-100/80 border-t border-forest-900">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 grid grid-cols-1 md:grid-cols-4 gap-8">
        <div className="space-y-3">
          <Logo light />
          <p className="text-sm leading-relaxed text-emerald-100/70">
            {t('landing.footerTagline')}
          </p>
        </div>

        <div>
          <h4 className="text-sm font-semibold text-white mb-3">{t('landing.footerPlatform')}</h4>
          <ul className="space-y-2 text-sm">
            <li><a href="/#about" className="hover:text-emerald-300">{t('landing.aboutLabel')}</a></li>
            <li><a href="/#how-it-works" className="hover:text-emerald-300">{t('nav.howItWorks')}</a></li>
            <li><a href="/#features" className="hover:text-emerald-300">{t('nav.features')}</a></li>
            <li><a href="/#categories" className="hover:text-emerald-300">{t('nav.wasteCategories')}</a></li>
          </ul>
        </div>

        <div>
          <h4 className="text-sm font-semibold text-white mb-3">{t('landing.footerPortals')}</h4>
          <ul className="space-y-2 text-sm">
            <li><Link to="/login" className="hover:text-emerald-300">{t('landing.footerCitizenLogin')}</Link></li>
            <li><Link to="/register" className="hover:text-emerald-300">{t('landing.footerCreateAccount')}</Link></li>
            <li><Link to="/login" className="hover:text-emerald-300">{t('landing.footerAgentPortal')}</Link></li>
            <li><Link to="/login" className="hover:text-emerald-300">{t('landing.footerAdminCenter')}</Link></li>
          </ul>
        </div>

        <div>
          <h4 className="text-sm font-semibold text-white mb-3">{t('landing.footerContact')}</h4>
          <ul className="space-y-2 text-sm">
            <li className="flex items-center gap-2">
              <Mail className="h-4 w-4 text-emerald-400" />
              <span>support@ecoloop.org</span>
            </li>
            <li className="flex items-center gap-2">
              <Phone className="h-4 w-4 text-emerald-400" />
              <span>+91 80 4123 9800</span>
            </li>
            <li className="flex items-center gap-2">
              <MapPin className="h-4 w-4 text-emerald-400" />
              <span>Bengaluru Smart Sustainability Hub</span>
            </li>
          </ul>
        </div>
      </div>

      <div className="border-t border-forest-900 py-4 px-4 text-center text-xs text-emerald-200/60">
        © {new Date().getFullYear()} {t('landing.footerCopyright')}
      </div>
    </footer>
  );
}
