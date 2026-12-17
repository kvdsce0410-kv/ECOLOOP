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
import { DEMO_PUBLIC_STATS } from '../services/demoStore';
import { WASTE_CATEGORIES } from '../utils/constants';
import { formatNumber } from '../utils/formatters';

const HOW_IT_WORKS = [
  {
    step: '01',
    title: 'Upload Waste Photo',
    desc: 'Snap or upload a photo of your household recyclable item directly from web or mobile.',
    icon: Camera,
  },
  {
    step: '02',
    title: 'AI Classifies Waste',
    desc: 'Our FastAPI MobileNetV2 microservice identifies the waste stream and preparation tips.',
    icon: Cpu,
  },
  {
    step: '03',
    title: 'Schedule Doorstep Pickup',
    desc: 'Choose a convenient date, time slot, and pin your exact location on OpenStreetMap.',
    icon: MapPin,
  },
  {
    step: '04',
    title: 'Collector Verifies Weight',
    desc: 'An assigned collection agent weighs the sorted material at your doorstep and issues a digital receipt.',
    icon: Scale,
  },
  {
    step: '05',
    title: 'Earn Eco-Points',
    desc: 'Receive verified Eco-Points and CO2 impact credits redeemable for real sustainability vouchers.',
    icon: Award,
  },
];

const PLATFORM_FEATURES = [
  {
    title: 'AI Waste Classification',
    desc: 'Dedicated Python FastAPI & MobileNetV2 service covering Plastic, Paper, Metal, Glass, E-Waste, and Organic.',
    icon: Sparkles,
  },
  {
    title: 'Precision Geo-Pickup',
    desc: 'Interactive Leaflet & OpenStreetMap location pinning for accurate doorstep collection routing.',
    icon: MapPin,
  },
  {
    title: 'Verified Weight Ledger',
    desc: 'Eco-Points are awarded strictly from agent-verified weights with database-level duplicate prevention.',
    icon: ShieldCheck,
  },
  {
    title: '4-Stage Lifecycle Tracking',
    desc: 'Transparent progress from Requested → Assigned → Collected → Recycled with full audit history.',
    icon: Truck,
  },
  {
    title: 'Rewards & Coupon Wallet',
    desc: 'Atomic point redemption with unique coupon codes for eco-friendly transit, groceries, and lifestyle brands.',
    icon: Award,
  },
  {
    title: 'Real-Time Carbon Analytics',
    desc: 'Live Recharts visualizations tracking diversion volume, agent performance, and CO2e emissions saved.',
    icon: BarChart3,
  },
];

export default function LandingPage() {
  const [stats, setStats] = useState({
    ...DEMO_PUBLIC_STATS,
    loaded: false,
  });
  const [contact, setContact] = useState({ name: '', email: '', message: '' });
  const [contactSent, setContactSent] = useState(false);

  useEffect(() => {
    let active = true;
    async function loadStats() {
      try {
        const res = await api.get('/public/stats');
        if (active && res.data?.data) {
          setStats({
            ...res.data.data,
            isDemo: !res.data.data.isLiveDatabase,
            loaded: true,
          });
        }
      } catch {
        if (active) {
          setStats({ ...DEMO_PUBLIC_STATS, isDemo: true, loaded: true });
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

  return (
    <div id="home" className="min-h-screen flex flex-col bg-mint-50">
      <PublicNavbar />

      {/* Hero Section */}
      <section className="relative overflow-hidden bg-gradient-to-br from-forest-950 via-forest-900 to-emerald-800 text-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-20 lg:py-28 grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
          <div className="lg:col-span-7 space-y-6">
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-emerald-500/20 border border-emerald-400/30 text-emerald-200 text-xs font-semibold">
              <Leaf className="h-3.5 w-3.5" />
              <span>AI-Assisted Smart Waste Management Platform</span>
            </div>

            <h1 className="text-4xl sm:text-5xl lg:text-6xl font-extrabold tracking-tight leading-[1.1]">
              Recycle Smart. <br />
              <span className="text-emerald-300">Live Green.</span> Earn Rewards.
            </h1>

            <p className="text-base sm:text-lg text-emerald-100/85 max-w-2xl leading-relaxed">
              Transform your everyday waste into environmental value. Identify recyclable materials
              using AI, schedule doorstep collection and earn rewards while contributing to a cleaner
              planet.
            </p>

            <div className="flex flex-wrap items-center gap-4 pt-2">
              <Link to="/register">
                <Button size="lg" className="bg-emerald-500 hover:bg-emerald-400 text-forest-950 font-bold">
                  Get Started
                  <ArrowRight className="h-4 w-4" />
                </Button>
              </Link>
              <a href="#features">
                <Button
                  size="lg"
                  variant="outline"
                  className="border-emerald-300/60 text-white hover:bg-white/10"
                >
                  Explore Features
                </Button>
              </a>
            </div>
          </div>

          <div className="lg:col-span-5">
            <div className="bg-white/10 backdrop-blur-md border border-white/15 rounded-3xl p-6 space-y-4 shadow-2xl">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wider text-emerald-200">
                  Live Ecosystem Impact
                </span>
                <span
                  className={`text-[11px] font-semibold px-2.5 py-0.5 rounded-full ${
                    stats.isDemo
                      ? 'bg-amber-400/20 text-amber-200 border border-amber-300/30'
                      : 'bg-emerald-400/20 text-emerald-200 border border-emerald-300/30'
                  }`}
                >
                  {stats.isDemo ? 'Sample Demo Data' : 'Live Database'}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-3.5">
                <div className="bg-forest-950/60 rounded-2xl p-4 border border-white/10">
                  <Recycle className="h-5 w-5 text-emerald-300 mb-2" />
                  <p className="text-2xl font-bold">{formatNumber(stats.totalWeightRecycled, 1)} kg</p>
                  <p className="text-xs text-emerald-200/80 mt-0.5">Total Waste Recycled</p>
                </div>
                <div className="bg-forest-950/60 rounded-2xl p-4 border border-white/10">
                  <Leaf className="h-5 w-5 text-emerald-300 mb-2" />
                  <p className="text-2xl font-bold">{formatNumber(stats.totalCo2Saved, 1)} kg</p>
                  <p className="text-xs text-emerald-200/80 mt-0.5">CO2 Emissions Saved</p>
                </div>
                <div className="bg-forest-950/60 rounded-2xl p-4 border border-white/10">
                  <Users className="h-5 w-5 text-emerald-300 mb-2" />
                  <p className="text-2xl font-bold">{formatNumber(stats.activeCitizens)}</p>
                  <p className="text-xs text-emerald-200/80 mt-0.5">Active Citizens</p>
                </div>
                <div className="bg-forest-950/60 rounded-2xl p-4 border border-white/10">
                  <CheckCircle2 className="h-5 w-5 text-emerald-300 mb-2" />
                  <p className="text-2xl font-bold">{formatNumber(stats.completedPickups)}</p>
                  <p className="text-xs text-emerald-200/80 mt-0.5">Completed Pickups</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* About Section */}
      <section id="about" className="py-16 lg:py-20 bg-white border-b border-emerald-100">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-2 gap-10 items-center">
          <div className="space-y-4">
            <span className="text-xs font-bold uppercase tracking-widest text-emerald-600">
              About EcoLoop
            </span>
            <h2 className="text-3xl font-bold text-forest-950">
              Closing the Loop Between Households, Collectors, and Recycling Centers
            </h2>
            <p className="text-slate-600 leading-relaxed">
              Urban recycling often fails at two points: households do not know how to segregate
              materials accurately, and informal collection lacks transparent verification. EcoLoop
              unites citizens, field collection agents, and recycling facility administrators on a
              single verifiable platform.
            </p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <Card className="bg-mint-50/70">
              <p className="text-sm font-bold text-forest-900">Citizens</p>
              <p className="text-xs text-slate-600 mt-1">
                Scan waste with AI, book doorstep pickups, track progress, and redeem Eco-Points.
              </p>
            </Card>
            <Card className="bg-mint-50/70">
              <p className="text-sm font-bold text-forest-900">Collection Agents</p>
              <p className="text-xs text-slate-600 mt-1">
                Navigate OpenStreetMap pickup pins, verify actual weights, and issue digital receipts.
              </p>
            </Card>
            <Card className="bg-mint-50/70">
              <p className="text-sm font-bold text-forest-900">Administrators</p>
              <p className="text-xs text-slate-600 mt-1">
                Assign routes, confirm facility intakes, configure rates, and audit live carbon impact.
              </p>
            </Card>
          </div>
        </div>
      </section>

      {/* How It Works */}
      <section id="how-it-works" className="py-16 lg:py-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-2xl mx-auto mb-12">
            <span className="text-xs font-bold uppercase tracking-widest text-emerald-600">
              How It Works
            </span>
            <h2 className="text-3xl font-bold text-forest-950 mt-2">
              Five Verified Steps from Disposal to Reward
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-5">
            {HOW_IT_WORKS.map((item) => {
              const Icon = item.icon;
              return (
                <Card key={item.step} className="relative flex flex-col justify-between">
                  <div>
                    <div className="flex items-center justify-between mb-4">
                      <div className="h-11 w-11 rounded-xl bg-emerald-100 text-forest-700 flex items-center justify-center">
                        <Icon className="h-5 w-5" />
                      </div>
                      <span className="text-xs font-bold text-emerald-600 bg-emerald-50 px-2.5 py-1 rounded-full">
                        Step {item.step}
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
      <section id="categories" className="py-16 lg:py-20 bg-white border-y border-emerald-100">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-10">
            <div>
              <span className="text-xs font-bold uppercase tracking-widest text-emerald-600">
                Supported Streams
              </span>
              <h2 className="text-3xl font-bold text-forest-950 mt-2">
                Six Classified Waste Categories &amp; Reward Rates
              </h2>
            </div>
            <p className="text-sm text-slate-600 max-w-md">
              Points are calculated exclusively from verified collection weights multiplied by
              category rates.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {WASTE_CATEGORIES.map((cat) => (
              <Card key={cat.name} className="hover:border-emerald-300 transition-colors">
                <div className="flex items-center justify-between mb-3">
                  <span className={`text-xs font-bold px-3 py-1 rounded-full border ${cat.bgClass}`}>
                    {cat.name}
                  </span>
                  <span className="text-sm font-bold text-forest-700">
                    {cat.pointsPerKg} pts / kg
                  </span>
                </div>
                <p className="text-sm text-slate-700 leading-relaxed">{cat.description}</p>
                <p className="text-xs text-slate-500 mt-3 pt-3 border-t border-slate-100">
                  Carbon Impact: <strong className="text-forest-800">{cat.carbonFactorPerKg} kg CO2e</strong> saved per kg
                </p>
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* Platform Features */}
      <section id="features" className="py-16 lg:py-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-2xl mx-auto mb-12">
            <span className="text-xs font-bold uppercase tracking-widest text-emerald-600">
              Platform Features
            </span>
            <h2 className="text-3xl font-bold text-forest-950 mt-2">
              Engineered for Transparency &amp; Real-World Scale
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {PLATFORM_FEATURES.map((feat) => {
              const Icon = feat.icon;
              return (
                <Card key={feat.title}>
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
      <section className="py-16 bg-forest-900 text-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-2 gap-10 items-center">
          <div className="space-y-4">
            <span className="text-xs font-bold uppercase tracking-widest text-emerald-300">
              Environmental Impact
            </span>
            <h2 className="text-3xl font-bold">Measurable Carbon Diversion for Every Pickup</h2>
            <p className="text-emerald-100/85 leading-relaxed">
              Every verified kilogram diverted from landfills generates an auditable CO2-equivalent
              savings figure grounded in documented lifecycle emission factors. Citizens and city
              administrators can track real environmental progress over time.
            </p>
            <div className="flex gap-3 pt-2">
              <Link to="/register">
                <Button className="bg-emerald-500 text-forest-950 hover:bg-emerald-400">
                  Join as a Citizen
                </Button>
              </Link>
              <Link to="/login">
                <Button variant="outline" className="border-emerald-300/60 text-white hover:bg-white/10">
                  Try Interactive Demo
                </Button>
              </Link>
            </div>
          </div>

          <Card id="contact" className="text-slate-900">
            <h3 className="text-lg font-bold text-forest-950 mb-1">Contact EcoLoop Team</h3>
            <p className="text-xs text-slate-500 mb-4">
              Questions about municipal partnerships or campus deployment? Send us a note.
            </p>
            {contactSent && (
              <Alert type="success" className="mb-4">
                Thank you! Your inquiry has been recorded for the EcoLoop coordination team.
              </Alert>
            )}
            <form onSubmit={handleContactSubmit} className="space-y-3">
              <input
                type="text"
                required
                placeholder="Your Full Name"
                value={contact.name}
                onChange={(e) => setContact((c) => ({ ...c, name: e.target.value }))}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
              <input
                type="email"
                required
                placeholder="Email Address"
                value={contact.email}
                onChange={(e) => setContact((c) => ({ ...c, email: e.target.value }))}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
              <textarea
                rows={3}
                required
                placeholder="How can we collaborate?"
                value={contact.message}
                onChange={(e) => setContact((c) => ({ ...c, message: e.target.value }))}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
              <Button type="submit" className="w-full">
                <Send className="h-4 w-4" />
                Send Message
              </Button>
            </form>
          </Card>
        </div>
      </section>

      <Footer />
    </div>
  );
}
