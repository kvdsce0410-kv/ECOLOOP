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

const CHART_COLORS = ['#10b981', '#0ea5e9', '#6366f1', '#14b8a6', '#f59e0b', '#84cc16'];

function ChartEmpty({ label }) {
  return (
    <EmptyState
      icon={BarChart3}
      title={`No ${label} data yet`}
      description="Real database records will populate this chart as pickups are verified and recycled."
    />
  );
}

export default function AnalyticsChartsPanel({ analytics }) {
  if (!analytics) return null;

  const {
    categoryDistribution = [],
    weeklyVolume = [],
    monthlyTrends = [],
    statusDistribution = [],
    agentPerformance = [],
  } = analytics;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
      {/* 1. Waste Category Distribution – Pie Chart */}
      <Card>
        <h3 className="text-base font-bold text-slate-900 mb-1">
          Waste Category Distribution (kg)
        </h3>
        <p className="text-xs text-slate-500 mb-4">Share of verified recycled weight by material</p>
        {categoryDistribution.length === 0 ? (
          <ChartEmpty label="category" />
        ) : (
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={categoryDistribution}
                  dataKey="weight"
                  nameKey="category"
                  cx="50%"
                  cy="50%"
                  outerRadius={95}
                  label={({ category, weight }) => `${category}: ${weight} kg`}
                >
                  {categoryDistribution.map((entry, idx) => (
                    <Cell key={entry.category} fill={CHART_COLORS[idx % CHART_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip />
                <Legend />
              </PieChart>
            </ResponsiveContainer>
          </div>
        )}
      </Card>

      {/* 2. Weekly Recycling Volume – Bar Chart */}
      <Card>
        <h3 className="text-base font-bold text-slate-900 mb-1">
          Weekly Recycling Volume (Last 7 Days)
        </h3>
        <p className="text-xs text-slate-500 mb-4">Daily collected weight (kg) &amp; CO2e saved</p>
        {weeklyVolume.length === 0 ? (
          <ChartEmpty label="weekly volume" />
        ) : (
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={weeklyVolume}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip />
                <Legend />
                <Bar dataKey="weight" name="Weight (kg)" fill="#10b981" radius={[6, 6, 0, 0]} />
                <Bar dataKey="co2Saved" name="CO2 Saved (kg)" fill="#0f412d" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </Card>

      {/* 3. Monthly Recycling Trends */}
      <Card>
        <h3 className="text-base font-bold text-slate-900 mb-1">Monthly Recycling Trends</h3>
        <p className="text-xs text-slate-500 mb-4">6-month weight &amp; carbon diversion trend</p>
        {monthlyTrends.length === 0 ? (
          <ChartEmpty label="monthly trend" />
        ) : (
          <div className="h-72">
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
                  name="Recycled (kg)"
                  stroke="#10b981"
                  strokeWidth={2.5}
                />
                <Line
                  type="monotone"
                  dataKey="co2Saved"
                  name="CO2 Saved (kg)"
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
        <h3 className="text-base font-bold text-slate-900 mb-1">
          CO2 Savings Statistics by Category
        </h3>
        <p className="text-xs text-slate-500 mb-4">Avoided emissions (kg CO2e) per waste stream</p>
        {categoryDistribution.length === 0 ? (
          <ChartEmpty label="CO2 savings" />
        ) : (
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={categoryDistribution}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="category" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip />
                <Bar dataKey="co2Saved" name="CO2 Saved (kg CO2e)" fill="#238258" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </Card>

      {/* 5. Pickup Request Status Distribution */}
      <Card>
        <h3 className="text-base font-bold text-slate-900 mb-1">
          Pickup Request Status Distribution
        </h3>
        <p className="text-xs text-slate-500 mb-4">Requests across all 4 lifecycle stages</p>
        {statusDistribution.length === 0 ? (
          <ChartEmpty label="status distribution" />
        ) : (
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={statusDistribution}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="status" tick={{ fontSize: 11 }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                <Tooltip />
                <Bar dataKey="count" name="Requests" fill="#0ea5e9" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </Card>

      {/* 6. Agent Performance Overview */}
      <Card>
        <h3 className="text-base font-bold text-slate-900 mb-1">Agent Performance Overview</h3>
        <p className="text-xs text-slate-500 mb-4">Verified weight &amp; completed pickups per agent</p>
        {agentPerformance.length === 0 ? (
          <ChartEmpty label="agent performance" />
        ) : (
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={agentPerformance}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip />
                <Legend />
                <Bar
                  dataKey="verifiedWeight"
                  name="Verified Weight (kg)"
                  fill="#10b981"
                  radius={[6, 6, 0, 0]}
                />
                <Bar
                  dataKey="completedPickups"
                  name="Completed Pickups"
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
