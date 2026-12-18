import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { BarChart3 } from 'lucide-react';
import Card from '../../components/ui/Card';
import EmptyState from '../../components/ui/EmptyState';
import { useLanguage } from '../../context/LanguageContext';

const CHART_COLORS = ['#10b981', '#0ea5e9', '#6366f1', '#14b8a6', '#f59e0b', '#84cc16', '#f43f5e'];

function ChartEmpty({ label, t }) {
  return (
    <EmptyState
      icon={BarChart3}
      title={t('analytics.noDataTitle', { label })}
      description={t('analytics.noDataDesc')}
    />
  );
}

export default function AnalyticsChartsPanel({ analytics }) {
  const { t, translateCategory, translateStatus } = useLanguage();

  if (!analytics) return null;

  const {
    categoryDistribution = [],
    weeklyVolume = [],
    monthlyTrends = [],
    statusDistribution = [],
    agentPerformance = [],
  } = analytics;

  const localizedCategoryData = categoryDistribution.map((entry) => ({
    ...entry,
    displayCategory: translateCategory(entry.category),
  }));

  const localizedStatusData = statusDistribution.map((entry) => ({
    ...entry,
    displayStatus: translateStatus(entry.status),
  }));

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 sm:gap-6">
      {/* 1. Waste Category Distribution – Pie Chart */}
      <Card>
        <h3 className="text-base font-bold text-slate-900 mb-1">{t('analytics.catDistTitle')}</h3>
        <p className="text-xs text-slate-500 mb-4">{t('analytics.catDistSub')}</p>
        {localizedCategoryData.length === 0 ? (
          <ChartEmpty label={t('analytics.labelCategory')} t={t} />
        ) : (
          <div className="h-72 sm:h-80 w-full min-w-0">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={localizedCategoryData}
                  dataKey="weight"
                  nameKey="displayCategory"
                  cx="50%"
                  cy="45%"
                  outerRadius="68%"
                  innerRadius="34%"
                  paddingAngle={2}
                >
                  {localizedCategoryData.map((entry, idx) => (
                    <Cell key={entry.category} fill={CHART_COLORS[idx % CHART_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip formatter={(val) => `${val} ${t('common.kg')}`} />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
              </PieChart>
            </ResponsiveContainer>
          </div>
        )}
      </Card>

      {/* 2. Weekly Recycling Volume – Bar Chart */}
      <Card>
        <h3 className="text-base font-bold text-slate-900 mb-1">{t('analytics.weeklyTitle')}</h3>
        <p className="text-xs text-slate-500 mb-4">{t('analytics.weeklySub')}</p>
        {weeklyVolume.length === 0 ? (
          <ChartEmpty label={t('analytics.labelWeekly')} t={t} />
        ) : (
          <div className="h-72 w-full min-w-0">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={weeklyVolume}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip />
                <Legend />
                <Bar
                  dataKey="weight"
                  name={t('analytics.weightKgLegend')}
                  fill="#10b981"
                  radius={[6, 6, 0, 0]}
                />
                <Bar
                  dataKey="co2Saved"
                  name={t('analytics.co2SavedLegend')}
                  fill="#0f412d"
                  radius={[6, 6, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </Card>

      {/* 3. Monthly Recycling Trends */}
      <Card>
        <h3 className="text-base font-bold text-slate-900 mb-1">{t('analytics.monthlyTitle')}</h3>
        <p className="text-xs text-slate-500 mb-4">{t('analytics.monthlySub')}</p>
        {monthlyTrends.length === 0 ? (
          <ChartEmpty label={t('analytics.labelMonthly')} t={t} />
        ) : (
          <div className="h-72 w-full min-w-0">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={monthlyTrends}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="month" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip />
                <Legend />
                <Line
                  type="monotone"
                  dataKey="weight"
                  name={t('analytics.recycledKgLegend')}
                  stroke="#10b981"
                  strokeWidth={2.5}
                />
                <Line
                  type="monotone"
                  dataKey="co2Saved"
                  name={t('analytics.co2SavedLegend')}
                  stroke="#0ea5e9"
                  strokeWidth={2.5}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        )}
      </Card>

      {/* 4. CO2 Savings by Category */}
      <Card>
        <h3 className="text-base font-bold text-slate-900 mb-1">{t('analytics.co2Title')}</h3>
        <p className="text-xs text-slate-500 mb-4">{t('analytics.co2Sub')}</p>
        {localizedCategoryData.length === 0 ? (
          <ChartEmpty label={t('analytics.labelCo2')} t={t} />
        ) : (
          <div className="h-72 w-full min-w-0">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={localizedCategoryData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="displayCategory" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip />
                <Bar
                  dataKey="co2Saved"
                  name={t('analytics.co2SavedUnitLegend')}
                  fill="#238258"
                  radius={[6, 6, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </Card>

      {/* 5. Pickup Request Status Distribution */}
      <Card>
        <h3 className="text-base font-bold text-slate-900 mb-1">{t('analytics.statusTitle')}</h3>
        <p className="text-xs text-slate-500 mb-4">{t('analytics.statusSub')}</p>
        {localizedStatusData.length === 0 ? (
          <ChartEmpty label={t('analytics.labelStatus')} t={t} />
        ) : (
          <div className="h-72 w-full min-w-0">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={localizedStatusData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="displayStatus" tick={{ fontSize: 11 }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                <Tooltip />
                <Bar
                  dataKey="count"
                  name={t('analytics.requestsLegend')}
                  fill="#0ea5e9"
                  radius={[6, 6, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </Card>

      {/* 6. Agent Performance Overview */}
      <Card>
        <h3 className="text-base font-bold text-slate-900 mb-1">{t('analytics.agentPerfTitle')}</h3>
        <p className="text-xs text-slate-500 mb-4">{t('analytics.agentPerfSub')}</p>
        {agentPerformance.length === 0 ? (
          <ChartEmpty label={t('analytics.labelAgent')} t={t} />
        ) : (
          <div className="h-72 w-full min-w-0">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={agentPerformance}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip />
                <Legend />
                <Bar
                  dataKey="verifiedWeight"
                  name={t('analytics.verifiedWeightLegend')}
                  fill="#10b981"
                  radius={[6, 6, 0, 0]}
                />
                <Bar
                  dataKey="completedPickups"
                  name={t('analytics.completedPickupsLegend')}
                  fill="#6366f1"
                  radius={[6, 6, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </Card>
    </div>
  );
}
