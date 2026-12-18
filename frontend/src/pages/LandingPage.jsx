import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Award,
  BarChart3,
  Camera,
  CheckCircle2,
  Cpu,
  Leaf,
  MapPin,
  Recycle,
  Scale,
  Send,
  ShieldCheck,
  Sparkles,
  Truck,
  Users,
} from 'lucide-react';
import PublicNavbar from '../components/layout/PublicNavbar';
import Footer from '../components/layout/Footer';
import Button from '../components/ui/Button';
import Card from '../components/ui/Card';
import Alert from '../components/ui/Alert';
import api from '../services/api';
import { useLanguage } from '../context/LanguageContext';
import { CATEGORY_MAP, WASTE_CATEGORIES } from '../utils/constants';
import { formatNumber } from '../utils/formatters';

const STEP_ICONS = [Camera, Cpu, MapPin, Scale, Award];
const FEATURE_ICONS = [Sparkles, MapPin, ShieldCheck, Truck, Award, BarChart3];

export default function LandingPage() {
  const { t, lang, translateCategory } = useLanguage();
  const [stats, setStats] = useState({
    totalWeightRecycled: 0,
    totalCo2Saved: 0,
    activeCitizens: 0,
    completedPickups: 0,
    isDemo: false,
    loaded: false,
  });
  const [categories, setCategories] = useState(WASTE_CATEGORIES);
  const [contact, setContact] = useState({ name: '', email: '', message: '' });
  const [contactSent, setContactSent] = useState(false);

  useEffect(() => {
    let active = true;
    async function loadStats() {
      try {
        const res = await api.get('/public/stats');
        if (active && res.data?.data) {
          const data = res.data.data;
          setStats({
            totalWeightRecycled: Number(data.totalWeightRecycled || 0),
            totalCo2Saved: Number(data.totalCo2Saved || 0),
            activeCitizens: Number(data.activeCitizens || 0),
            completedPickups: Number(data.completedPickups || 0),
            isDemo: false,
            loaded: true,
          });
          if (Array.isArray(data.wasteCategories) && data.wasteCategories.length > 0) {
            setCategories(data.wasteCategories);
          }
        }
      } catch {
        if (active) {
          setStats({
            totalWeightRecycled: 0,
            totalCo2Saved: 0,
            activeCitizens: 0,
            completedPickups: 0,
            isDemo: false,
            loaded: true,
          });
        }
      }
    }
    loadStats();
    return () => {
      active = false;
    };
  }, []);

  const handleContactSubmit = (e) => {
    e.preventDefault();
    if (!contact.name.trim() || !contact.email.trim() || !contact.message.trim()) return;
    setContactSent(true);
    setContact({ name: '', email: '', message: '' });
  };

  const translatedSteps = t('landing.steps', { returnObjects: true });
  const stepsList = Array.isArray(translatedSteps) ? translatedSteps : [];

  const translatedFeatures = t('landing.featuresList', { returnObjects: true });
  const featuresList = Array.isArray(translatedFeatures) ? translatedFeatures : [];

  return (
    <div id="home" className="min-h-screen flex flex-col bg-mint-50">
      <PublicNavbar />

      {/* Hero Section */}
      <section className="relative overflow-hidden bg-gradient-to-br from-forest-950 via-forest-900 to-emerald-800 text-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 sm:py-20 lg:py-28 grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
          <div className="lg:col-span-7 space-y-5 sm:space-y-6">
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-emerald-500/20 border border-emerald-400/30 text-emerald-200 text-xs font-semibold">
              <Leaf className="h-3.5 w-3.5 shrink-0" />
              <span>{t('landing.badge')}</span>
            </div>

            <h1 className="text-3xl sm:text-5xl lg:text-6xl font-extrabold tracking-tight leading-[1.12]">
              {t('landing.heroTitle1')} <br />
              <span className="text-emerald-300">{t('landing.heroTitleHighlight')}</span>{' '}
              {t('landing.heroTitle2')}
            </h1>

            <p className="text-sm sm:text-lg text-emerald-100/85 max-w-2xl leading-relaxed">
              {t('landing.heroDesc')}
            </p>

            <div className="flex flex-wrap items-center gap-3 sm:gap-4 pt-2">
              <Link to="/register">
                <Button
                  size="lg"
                  className="bg-emerald-500 hover:bg-emerald-400 text-forest-950 font-bold"
                >
                  {t('landing.getStarted')}
                  <ArrowRight className="h-4 w-4" />
                </Button>
              </Link>
              <a href="#features">
                <Button
                  size="lg"
                  variant="outline"
                  className="border-emerald-300/60 text-white hover:bg-white/10"
                >
                  {t('landing.exploreFeatures')}
                </Button>
              </a>
            </div>
          </div>

          <div className="lg:col-span-5">
            <div className="bg-white/10 backdrop-blur-md border border-white/15 rounded-3xl p-5 sm:p-6 space-y-4 shadow-2xl">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-semibold uppercase tracking-wider text-emerald-200">
                  {t('landing.liveImpact')}
                </span>
                <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-emerald-400/20 text-emerald-200 border border-emerald-300/30">
                  {t('landing.liveDatabase')}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-3 sm:gap-3.5">
                <div className="bg-forest-950/60 rounded-2xl p-4 border border-white/10">
                  <Recycle className="h-5 w-5 text-emerald-300 mb-2" />
                  <p className="text-xl sm:text-2xl font-bold">
                    {formatNumber(stats.totalWeightRecycled, 1)} {t('common.kg')}
                  </p>
                  <p className="text-xs text-emerald-200/80 mt-0.5">{t('landing.statRecycled')}</p>
                </div>
                <div className="bg-forest-950/60 rounded-2xl p-4 border border-white/10">
                  <Leaf className="h-5 w-5 text-emerald-300 mb-2" />
                  <p className="text-xl sm:text-2xl font-bold">
                    {formatNumber(stats.totalCo2Saved, 1)} {t('common.kg')}
                  </p>
                  <p className="text-xs text-emerald-200/80 mt-0.5">{t('landing.statCo2')}</p>
                </div>
                <div className="bg-forest-950/60 rounded-2xl p-4 border border-white/10">
                  <Users className="h-5 w-5 text-emerald-300 mb-2" />
                  <p className="text-xl sm:text-2xl font-bold">{formatNumber(stats.activeCitizens)}</p>
                  <p className="text-xs text-emerald-200/80 mt-0.5">{t('landing.statCitizens')}</p>
                </div>
                <div className="bg-forest-950/60 rounded-2xl p-4 border border-white/10">
                  <CheckCircle2 className="h-5 w-5 text-emerald-300 mb-2" />
                  <p className="text-xl sm:text-2xl font-bold">
                    {formatNumber(stats.completedPickups)}
                  </p>
                  <p className="text-xs text-emerald-200/80 mt-0.5">{t('landing.statPickups')}</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* About Section */}
      <section id="about" className="py-14 sm:py-16 lg:py-20 bg-white border-b border-emerald-100">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-2 gap-8 lg:gap-10 items-center">
          <div className="space-y-4">
            <span className="text-xs font-bold uppercase tracking-widest text-emerald-600">
              {t('landing.aboutLabel')}
            </span>
            <h2 className="text-2xl sm:text-3xl font-bold text-forest-950">
              {t('landing.aboutTitle')}
            </h2>
            <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
              {t('landing.aboutDesc')}
            </p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <Card className="bg-mint-50/70">
              <p className="text-sm font-bold text-forest-900">{t('landing.aboutCitizenTitle')}</p>
              <p className="text-xs text-slate-600 mt-1">{t('landing.aboutCitizenDesc')}</p>
            </Card>
            <Card className="bg-mint-50/70">
              <p className="text-sm font-bold text-forest-900">{t('landing.aboutAgentTitle')}</p>
              <p className="text-xs text-slate-600 mt-1">{t('landing.aboutAgentDesc')}</p>
            </Card>
            <Card className="bg-mint-50/70">
              <p className="text-sm font-bold text-forest-900">{t('landing.aboutAdminTitle')}</p>
              <p className="text-xs text-slate-600 mt-1">{t('landing.aboutAdminDesc')}</p>
            </Card>
          </div>
        </div>
      </section>

      {/* How It Works */}
      <section id="how-it-works" className="py-14 sm:py-16 lg:py-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-2xl mx-auto mb-10 sm:mb-12">
            <span className="text-xs font-bold uppercase tracking-widest text-emerald-600">
              {t('landing.howLabel')}
            </span>
            <h2 className="text-2xl sm:text-3xl font-bold text-forest-950 mt-2">
              {t('landing.howTitle')}
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4 sm:gap-5">
            {stepsList.map((item, idx) => {
              const Icon = STEP_ICONS[idx] || Sparkles;
              const stepNum = String(idx + 1).padStart(2, '0');
              return (
                <Card key={stepNum} className="relative flex flex-col justify-between">
                  <div>
                    <div className="flex items-center justify-between mb-4">
                      <div className="h-11 w-11 rounded-xl bg-emerald-100 text-forest-700 flex items-center justify-center">
                        <Icon className="h-5 w-5" />
                      </div>
                      <span className="text-xs font-bold text-emerald-600 bg-emerald-50 px-2.5 py-1 rounded-full">
                        {t('landing.stepLabel')} {stepNum}
                      </span>
                    </div>
                    <h3 className="text-base font-bold text-slate-900">{item.title}</h3>
                    <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">{item.desc}</p>
                  </div>
                </Card>
              );
            })}
          </div>
        </div>
      </section>

      {/* Waste Categories */}
      <section id="categories" className="py-14 sm:py-16 lg:py-20 bg-white border-y border-emerald-100">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-10">
            <div>
              <span className="text-xs font-bold uppercase tracking-widest text-emerald-600">
                {t('landing.streamsLabel')}
              </span>
              <h2 className="text-2xl sm:text-3xl font-bold text-forest-950 mt-2">
                {t('landing.categoriesTitle')}
              </h2>
            </div>
            <p className="text-sm text-slate-600 max-w-md">{t('landing.categoriesSub')}</p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
            {categories.map((cat) => {
              const meta = CATEGORY_MAP[cat.name] || {};
              const bgClass = cat.bgClass || meta.bgClass || 'bg-slate-50 text-slate-700 border-slate-200';
              const localizedDescKey = `categories.${cat.name}.description`;
              const localizedDesc = t(localizedDescKey);
              const description =
                lang !== 'en' && localizedDesc !== localizedDescKey
                  ? localizedDesc
                  : cat.description || localizedDesc;

              return (
                <Card key={cat.name} className="hover:border-emerald-300 transition-colors">
                  <div className="flex items-center justify-between mb-3 gap-2">
                    <span className={`text-xs font-bold px-3 py-1 rounded-full border ${bgClass}`}>
                      {translateCategory(cat.name)}
                    </span>
                    <span className="text-sm font-bold text-forest-700">
                      {cat.pointsPerKg} {t('common.ptsPerKg')}
                    </span>
                  </div>
                  <p className="text-sm text-slate-700 leading-relaxed">{description}</p>
                  <p className="text-xs text-slate-500 mt-3 pt-3 border-t border-slate-100">
                    {t('landing.carbonImpactLabel')}{' '}
                    <strong className="text-forest-800">
                      {cat.carbonFactorPerKg} {t('common.co2Unit')}
                    </strong>{' '}
                    {t('landing.savedPerKg')}
                  </p>
                </Card>
              );
            })}
          </div>
        </div>
      </section>

      {/* Platform Features */}
      <section id="features" className="py-14 sm:py-16 lg:py-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-2xl mx-auto mb-10 sm:mb-12">
            <span className="text-xs font-bold uppercase tracking-widest text-emerald-600">
              {t('landing.featuresLabel')}
            </span>
            <h2 className="text-2xl sm:text-3xl font-bold text-forest-950 mt-2">
              {t('landing.featuresTitle')}
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5 sm:gap-6">
            {featuresList.map((feat, idx) => {
              const Icon = FEATURE_ICONS[idx] || Sparkles;
              return (
                <Card key={feat.title || idx}>
                  <div className="h-11 w-11 rounded-xl bg-forest-50 text-forest-700 flex items-center justify-center mb-4">
                    <Icon className="h-5 w-5" />
                  </div>
                  <h3 className="text-base font-bold text-slate-900">{feat.title}</h3>
                  <p className="text-sm text-slate-600 mt-1.5 leading-relaxed">{feat.desc}</p>
                </Card>
              );
            })}
          </div>
        </div>
      </section>

      {/* Environmental Impact & Contact */}
      <section className="py-14 sm:py-16 bg-forest-900 text-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-2 gap-8 lg:gap-10 items-center">
          <div className="space-y-4">
            <span className="text-xs font-bold uppercase tracking-widest text-emerald-300">
              {t('landing.impactLabel')}
            </span>
            <h2 className="text-2xl sm:text-3xl font-bold">{t('landing.impactTitle')}</h2>
            <p className="text-sm sm:text-base text-emerald-100/85 leading-relaxed">
              {t('landing.impactDesc')}
            </p>
            <div className="flex flex-wrap gap-3 pt-2">
              <Link to="/register">
                <Button className="bg-emerald-500 text-forest-950 hover:bg-emerald-400">
                  {t('landing.joinCitizen')}
                </Button>
              </Link>
              <Link to="/login">
                <Button
                  variant="outline"
                  className="border-emerald-300/60 text-white hover:bg-white/10"
                >
                  {t('landing.tryDemo')}
                </Button>
              </Link>
            </div>
          </div>

          <Card id="contact" className="text-slate-900">
            <h3 className="text-lg font-bold text-forest-950 mb-1">{t('landing.contactTitle')}</h3>
            <p className="text-xs text-slate-500 mb-4">{t('landing.contactSub')}</p>
            {contactSent && (
              <Alert type="success" className="mb-4">
                {t('landing.contactSent')}
              </Alert>
            )}
            <form onSubmit={handleContactSubmit} className="space-y-3">
              <input
                type="text"
                required
                placeholder={t('landing.contactNamePh')}
                value={contact.name}
                onChange={(e) => setContact((c) => ({ ...c, name: e.target.value }))}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
              <input
                type="email"
                required
                placeholder={t('landing.contactEmailPh')}
                value={contact.email}
                onChange={(e) => setContact((c) => ({ ...c, email: e.target.value }))}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
              <textarea
                rows={3}
                required
                placeholder={t('landing.contactMsgPh')}
                value={contact.message}
                onChange={(e) => setContact((c) => ({ ...c, message: e.target.value }))}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
              <Button type="submit" className="w-full">
                <Send className="h-4 w-4" />
                {t('landing.sendMsg')}
              </Button>
            </form>
          </Card>
        </div>
      </section>

      <Footer />
    </div>
  );
}
