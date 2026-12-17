import { useCallback, useEffect, useState } from 'react';
import { Route, Routes } from 'react-router-dom';
import {
  Award,
  BarChart3,
  CheckCircle2,
  Factory,
  LayoutDashboard,
  Leaf,
  PackageCheck,
  Recycle,
  Settings,
  Truck,
  UserPlus,
  Users,
} from 'lucide-react';
import DashboardLayout from '../../components/layout/DashboardLayout';
import StatCard from '../../components/ui/StatCard';
import Card from '../../components/ui/Card';
import Button from '../../components/ui/Button';
import StatusBadge from '../../components/ui/StatusBadge';
import Alert from '../../components/ui/Alert';
import EmptyState from '../../components/ui/EmptyState';
import Modal from '../../components/ui/Modal';
import { DashboardSkeleton } from '../../components/ui/Skeleton';
import AnalyticsChartsPanel from '../../features/analytics/AnalyticsChartsPanel';
import PickupMapOverview from '../../features/tracking/PickupMapOverview';
import api from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { getDemoState, saveDemoState } from '../../services/demoStore';
import { PICKUP_STATUSES, WASTE_CATEGORIES } from '../../utils/constants';
import {
  extractErrorMessage,
  formatCo2,
  formatDate,
  formatNumber,
  formatWeight,
} from '../../utils/formatters';

const NAV_ITEMS = [
  { to: '/admin', label: 'Overview', icon: LayoutDashboard, end: true },
  { to: '/admin/pickups', label: 'Pickup Operations', icon: Truck },
  { to: '/admin/intakes', label: 'Recycling Intakes', icon: Factory },
  { to: '/admin/agents', label: 'Collection Agents', icon: PackageCheck },
  { to: '/admin/users', label: 'Users', icon: Users },
  { to: '/admin/categories', label: 'Waste Categories', icon: Settings },
  { to: '/admin/analytics', label: 'Analytics & Reports', icon: BarChart3 },
];

export default function AdminDashboard() {
  const { user, isDemo } = useAuth();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [overview, setOverview] = useState({});
  const [pickups, setPickups] = useState([]);
  const [users, setUsers] = useState([]);
  const [agents, setAgents] = useState([]);
  const [intakes, setIntakes] = useState([]);
  const [categories, setCategories] = useState([]);
  const [analytics, setAnalytics] = useState(null);

  // Filters
  const [statusFilter, setStatusFilter] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [userSearch, setUserSearch] = useState('');

  // Assign modal
  const [assignTarget, setAssignTarget] = useState(null);
  const [selectedAgentId, setSelectedAgentId] = useState('');
  const [assignRemarks, setAssignRemarks] = useState('');

  // Intake modal
  const [intakeTarget, setIntakeTarget] = useState(null);
  const [intakeForm, setIntakeForm] = useState({
    facilityName: 'Central Material Recovery Facility',
    batchNumber: '',
    acceptedWeight: '',
    rejectedWeight: '0',
    notes: '',
  });

  // New Agent modal
  const [agentModalOpen, setAgentModalOpen] = useState(false);
  const [newAgent, setNewAgent] = useState({
    name: '',
    email: '',
    phone: '',
    address: '',
    password: '',
    serviceArea: 'City Central',
  });
  const [actionMessage, setActionMessage] = useState('');
  const [actionError, setActionError] = useState('');

  const buildDemoAnalytics = (state) => {
    const completed = state.pickups.filter((p) => ['Collected', 'Recycled'].includes(p.status));
    const catMap = {};
    const statusMap = {};
    state.pickups.forEach((p) => {
      statusMap[p.status] = (statusMap[p.status] || 0) + 1;
    });
    completed.forEach((p) => {
      const cat = p.verifiedCategory || p.wasteCategory;
      if (!catMap[cat]) catMap[cat] = { category: cat, weight: 0, co2Saved: 0, pickups: 0 };
      catMap[cat].weight += Number(p.verifiedWeight || 0);
      catMap[cat].co2Saved += Number(p.receipt?.co2Saved || 0);
      catMap[cat].pickups += 1;
    });

    const demoAgents = state.users.filter((u) => u.role === 'agent');
    return {
      categoryDistribution: Object.values(catMap),
      statusDistribution: Object.entries(statusMap).map(([status, count]) => ({ status, count })),
      weeklyVolume: completed.map((p) => ({
        date: (p.receipt?.issuedAt || p.createdAt).slice(0, 10),
        weight: Number(p.verifiedWeight || 0),
        co2Saved: Number(p.receipt?.co2Saved || 0),
        pickups: 1,
      })),
      monthlyTrends: completed.map((p) => ({
        month: (p.receipt?.issuedAt || p.createdAt).slice(0, 7),
        weight: Number(p.verifiedWeight || 0),
        co2Saved: Number(p.receipt?.co2Saved || 0),
        points: Number(p.receipt?.pointsAwarded || 0),
      })),
      agentPerformance: demoAgents.map((a) => ({
        agentId: a._id,
        name: a.name,
        completedPickups: completed.filter((p) => (p.assignedAgentId?._id || p.assignedAgentId) === a._id).length,
        verifiedWeight: completed
          .filter((p) => (p.assignedAgentId?._id || p.assignedAgentId) === a._id)
          .reduce((acc, p) => acc + Number(p.verifiedWeight || 0), 0),
      })),
    };
  };

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      if (isDemo) {
        const state = getDemoState();
        const completed = state.pickups.filter((p) => ['Collected', 'Recycled'].includes(p.status));
        setOverview({
          registeredCitizens: state.users.filter((u) => u.role === 'citizen').length,
          registeredAgents: state.users.filter((u) => u.role === 'agent').length,
          totalPickups: state.pickups.length,
          pendingPickups: state.pickups.filter((p) => ['Requested', 'Assigned'].includes(p.status)).length,
          completedPickups: completed.length,
          totalRecycledWeight: completed.reduce((a, p) => a + Number(p.verifiedWeight || 0), 0),
          totalCo2Saved: completed.reduce((a, p) => a + Number(p.receipt?.co2Saved || 0), 0),
          totalEcoPointsDistributed: state.transactions
            .filter((t) => t.transactionType === 'earn')
            .reduce((a, t) => a + t.points, 0),
        });
        setPickups(state.pickups);
        setUsers(state.users);
        setAgents(state.users.filter((u) => u.role === 'agent'));
        setIntakes(state.intakes);
        setCategories(state.categories);
        setAnalytics(buildDemoAnalytics(state));
        return;
      }

      const [dashRes, pickupsRes, usersRes, agentsRes, intakesRes, catsRes, analyticsRes] =
        await Promise.all([
          api.get('/admin/dashboard'),
          api.get('/pickups?limit=100'),
          api.get('/admin/users?limit=100'),
          api.get('/admin/agents'),
          api.get('/admin/intakes'),
          api.get('/admin/categories'),
          api.get('/admin/analytics'),
        ]);

      setOverview(dashRes.data?.data?.overview || {});
      setPickups(pickupsRes.data?.data?.pickups || []);
      setUsers(usersRes.data?.data?.users || []);
      setAgents(agentsRes.data?.data?.agents || []);
      setIntakes(intakesRes.data?.data?.intakes || []);
      setCategories(catsRes.data?.data?.categories || []);
      setAnalytics(analyticsRes.data?.data || null);
    } catch (err) {
      setError(extractErrorMessage(err, 'Unable to load admin operations center.'));
    } finally {
      setLoading(false);
    }
  }, [isDemo]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleAssignSubmit = async (e) => {
    e.preventDefault();
    if (!assignTarget || !selectedAgentId) return;
    setActionError('');
    setActionMessage('');

    try {
      if (isDemo) {
        const state = getDemoState();
        const target = state.pickups.find((p) => p._id === assignTarget._id);
        const agent = state.users.find((u) => u._id === selectedAgentId);
        if (target && agent) {
          const prev = target.status;
          target.assignedAgentId = { _id: agent._id, name: agent.name, phone: agent.phone };
          target.status = 'Assigned';
          target.trackingHistory.push({
            previousStatus: prev,
            newStatus: 'Assigned',
            timestamp: new Date().toISOString(),
            updatedByRole: 'admin',
            remarks: assignRemarks || `Assigned to ${agent.name}`,
          });
          saveDemoState(state);
        }
        setActionMessage(`Assigned ${assignTarget.requestCode} in Demo Mode.`);
        setAssignTarget(null);
        await loadData();
        return;
      }

      await api.patch(`/pickups/${assignTarget._id}/assign`, {
        agentId: selectedAgentId,
        remarks: assignRemarks,
      });
      setActionMessage(`Assigned agent to ${assignTarget.requestCode}.`);
      setAssignTarget(null);
      await loadData();
    } catch (err) {
      setActionError(extractErrorMessage(err, 'Failed to assign agent.'));
    }
  };

  const handleConfirmIntake = async (e) => {
    e.preventDefault();
    if (!intakeTarget) return;
    setActionError('');
    setActionMessage('');

    try {
      if (isDemo) {
        const state = getDemoState();
        const target = state.pickups.find((p) => p._id === intakeTarget._id);
        if (target) {
          target.status = 'Recycled';
          target.trackingHistory.push({
            previousStatus: 'Collected',
            newStatus: 'Recycled',
            timestamp: new Date().toISOString(),
            updatedByRole: 'admin',
            remarks: `Intake confirmed at ${intakeForm.facilityName} (Batch ${intakeForm.batchNumber})`,
          });
          state.intakes.unshift({
            _id: `int-demo-${Date.now()}`,
            intakeCode: `INT-DEMO-${Math.floor(100 + Math.random() * 900)}`,
            pickupId: target._id,
            facilityName: intakeForm.facilityName,
            batchNumber: intakeForm.batchNumber,
            acceptedCategory: target.verifiedCategory || target.wasteCategory,
            acceptedWeight: Number(intakeForm.acceptedWeight),
            rejectedWeight: Number(intakeForm.rejectedWeight || 0),
            notes: intakeForm.notes,
            confirmedAt: new Date().toISOString(),
          });
          saveDemoState(state);
        }
        setActionMessage(`Recycling intake confirmed for ${intakeTarget.requestCode}.`);
        setIntakeTarget(null);
        await loadData();
        return;
      }

      await api.post('/admin/intakes', {
        pickupId: intakeTarget._id,
        facilityName: intakeForm.facilityName,
        batchNumber: intakeForm.batchNumber,
        acceptedWeight: Number(intakeForm.acceptedWeight),
        rejectedWeight: Number(intakeForm.rejectedWeight || 0),
        notes: intakeForm.notes,
      });
      setActionMessage(`Intake recorded and ${intakeTarget.requestCode} marked Recycled.`);
      setIntakeTarget(null);
      await loadData();
    } catch (err) {
      setActionError(extractErrorMessage(err, 'Failed to confirm recycling intake.'));
    }
  };

  const handleToggleUserStatus = async (targetUser) => {
    const nextStatus = targetUser.accountStatus === 'active' ? 'inactive' : 'active';
    if (isDemo) {
      const state = getDemoState();
      const found = state.users.find((u) => u._id === targetUser._id);
      if (found) found.accountStatus = nextStatus;
      saveDemoState(state);
      await loadData();
      return;
    }
    await api.patch(`/admin/users/${targetUser._id}`, { accountStatus: nextStatus });
    await loadData();
  };

  const handleCreateAgent = async (e) => {
    e.preventDefault();
    setActionError('');
    try {
      if (isDemo) {
        const state = getDemoState();
        state.users.push({
          _id: `demo-agent-${Date.now()}`,
          name: newAgent.name,
          email: newAgent.email,
          phone: newAgent.phone,
          address: newAgent.address,
          role: 'agent',
          accountStatus: 'active',
          availability: 'available',
          serviceArea: newAgent.serviceArea,
          completedPickupCount: 0,
          totalVerifiedWeight: 0,
        });
        saveDemoState(state);
        setAgentModalOpen(false);
        await loadData();
        return;
      }

      await api.post('/admin/agents', newAgent);
      setAgentModalOpen(false);
      setNewAgent({
        name: '',
        email: '',
        phone: '',
        address: '',
        password: '',
        serviceArea: 'City Central',
      });
      setActionMessage('Collection agent provisioned successfully.');
      await loadData();
    } catch (err) {
      setActionError(extractErrorMessage(err, 'Failed to provision agent.'));
    }
  };

  const handleUpdateCategory = async (cat, pointsPerKg, carbonFactorPerKg) => {
    if (isDemo) {
      const state = getDemoState();
      const target = state.categories.find((c) => c._id === cat._id);
      if (target) {
        target.pointsPerKg = Number(pointsPerKg);
        target.carbonFactorPerKg = Number(carbonFactorPerKg);
        saveDemoState(state);
      }
      setActionMessage(`Updated ${cat.name} rates in Demo Mode.`);
      await loadData();
      return;
    }
    await api.put(`/admin/categories/${cat._id}`, {
      pointsPerKg: Number(pointsPerKg),
      carbonFactorPerKg: Number(carbonFactorPerKg),
    });
    setActionMessage(`Updated ${cat.name} rates in MongoDB.`);
    await loadData();
  };

  const filteredPickups = pickups.filter((p) => {
    if (statusFilter && p.status !== statusFilter) return false;
    if (categoryFilter && p.wasteCategory !== categoryFilter) return false;
    return true;
  });

  const filteredUsers = users.filter((u) => {
    if (!userSearch.trim()) return true;
    const q = userSearch.toLowerCase();
    return (
      u.name?.toLowerCase().includes(q) ||
      u.email?.toLowerCase().includes(q) ||
      u.role?.toLowerCase().includes(q)
    );
  });

  const collectedAwaitingIntake = pickups.filter((p) => p.status === 'Collected');

  return (
    <DashboardLayout
      title="EcoLoop Admin Control Center"
      subtitle={`Signed in as ${user?.name || 'Administrator'}`}
      navItems={NAV_ITEMS}
    >
      {error && (
        <Alert type="error" className="mb-4">
          {error}
        </Alert>
      )}
      {actionMessage && (
        <Alert type="success" className="mb-4">
          {actionMessage}
        </Alert>
      )}
      {actionError && (
        <Alert type="error" className="mb-4">
          {actionError}
        </Alert>
      )}

      {loading ? (
        <DashboardSkeleton />
      ) : (
        <Routes>
          <Route
            index
            element={
              <div className="space-y-6">
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  <StatCard
                    title="Registered Citizens"
                    value={formatNumber(overview.registeredCitizens)}
                    subtitle={`Agents: ${formatNumber(overview.registeredAgents)}`}
                    icon={Users}
                    accent="forest"
                  />
                  <StatCard
                    title="Pickup Requests"
                    value={formatNumber(overview.totalPickups)}
                    subtitle={`Pending: ${formatNumber(overview.pendingPickups)} • Done: ${formatNumber(overview.completedPickups)}`}
                    icon={Truck}
                    accent="amber"
                  />
                  <StatCard
                    title="Total Recycled Weight"
                    value={formatWeight(overview.totalRecycledWeight)}
                    subtitle={`CO2 Saved: ${formatCo2(overview.totalCo2Saved)}`}
                    icon={Recycle}
                    accent="emerald"
                  />
                  <StatCard
                    title="Eco-Points Distributed"
                    value={formatNumber(overview.totalEcoPointsDistributed)}
                    subtitle="Verified credits only"
                    icon={Award}
                    accent="sky"
                  />
                </div>

                <Card>
                  <h2 className="text-base font-bold text-slate-900 mb-3">
                    City-Wide Pickup Locations
                  </h2>
                  <PickupMapOverview pickups={pickups} height="h-80" />
                </Card>

                <AnalyticsChartsPanel analytics={analytics} />
              </div>
            }
          />

          <Route
            path="pickups"
            element={
              <Card className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="text-lg font-bold text-slate-900">Pickup Requests Queue</h2>
                    <p className="text-xs text-slate-500">
                      Filter requests and assign or reassign active collection agents.
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <select
                      value={statusFilter}
                      onChange={(e) => setStatusFilter(e.target.value)}
                      className="px-3 py-2 rounded-xl border border-slate-200 text-xs bg-white"
                    >
                      <option value="">All Statuses</option>
                      {PICKUP_STATUSES.map((s) => (
                        <option key={s} value={s}>
                          {s}
                        </option>
                      ))}
                    </select>
                    <select
                      value={categoryFilter}
                      onChange={(e) => setCategoryFilter(e.target.value)}
                      className="px-3 py-2 rounded-xl border border-slate-200 text-xs bg-white"
                    >
                      <option value="">All Categories</option>
                      {WASTE_CATEGORIES.map((c) => (
                        <option key={c.name} value={c.name}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {filteredPickups.length === 0 ? (
                  <EmptyState icon={Truck} title="No matching pickup requests" />
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm text-left">
                      <thead>
                        <tr className="border-b border-slate-200 text-xs uppercase text-slate-500">
                          <th className="py-2.5 pr-3">Code</th>
                          <th className="py-2.5 pr-3">Citizen</th>
                          <th className="py-2.5 pr-3">Category</th>
                          <th className="py-2.5 pr-3">Weight</th>
                          <th className="py-2.5 pr-3">Schedule</th>
                          <th className="py-2.5 pr-3">Agent</th>
                          <th className="py-2.5 pr-3">Status</th>
                          <th className="py-2.5 text-right">Action</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {filteredPickups.map((p) => (
                          <tr key={p._id}>
                            <td className="py-3 pr-3 font-bold text-slate-900">{p.requestCode}</td>
                            <td className="py-3 pr-3 text-xs">
                              <p className="font-semibold text-slate-800">{p.citizenId?.name}</p>
                              <p className="text-slate-500 truncate max-w-[180px]">{p.address}</p>
                            </td>
                            <td className="py-3 pr-3">{p.verifiedCategory || p.wasteCategory}</td>
                            <td className="py-3 pr-3 text-xs">
                              {p.verifiedWeight
                                ? `${p.verifiedWeight} kg (ver)`
                                : `${p.estimatedWeight} kg (est)`}
                            </td>
                            <td className="py-3 pr-3 text-xs">
                              {formatDate(p.pickupDate)} <br />
                              <span className="text-slate-500">{p.timeSlot}</span>
                            </td>
                            <td className="py-3 pr-3 text-xs">
                              {p.assignedAgentId?.name || 'Unassigned'}
                            </td>
                            <td className="py-3 pr-3">
                              <StatusBadge status={p.status} />
                            </td>
                            <td className="py-3 text-right">
                              {['Requested', 'Assigned'].includes(p.status) && (
                                <Button
                                  size="sm"
                                  variant="secondary"
                                  onClick={() => {
                                    setAssignTarget(p);
                                    setSelectedAgentId(
                                      p.assignedAgentId?._id || agents[0]?._id || ''
                                    );
                                    setAssignRemarks('');
                                  }}
                                >
                                  {p.status === 'Assigned' ? 'Reassign' : 'Assign Agent'}
                                </Button>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </Card>
            }
          />

          <Route
            path="intakes"
            element={
              <div className="space-y-6">
                <Card className="space-y-4">
                  <div>
                    <h2 className="text-lg font-bold text-slate-900">
                      Collected Pickups Awaiting Recycling Center Intake
                    </h2>
                    <p className="text-xs text-slate-500">
                      A pickup transitions to <strong>Recycled</strong> only after authorized MRF
                      intake confirmation.
                    </p>
                  </div>

                  {collectedAwaitingIntake.length === 0 ? (
                    <EmptyState
                      icon={CheckCircle2}
                      title="All collected pickups have been processed"
                      description="Pickups marked Collected by agents will appear here for facility intake."
                    />
                  ) : (
                    <div className="space-y-3">
                      {collectedAwaitingIntake.map((p) => (
                        <div
                          key={p._id}
                          className="p-4 rounded-xl border border-emerald-200 bg-mint-50/50 flex flex-wrap items-center justify-between gap-4"
                        >
                          <div className="text-xs space-y-0.5">
                            <p className="text-sm font-bold text-slate-900">{p.requestCode}</p>
                            <p className="text-slate-700">
                              Category: <strong>{p.verifiedCategory || p.wasteCategory}</strong> •
                              Verified Weight: <strong>{formatWeight(p.verifiedWeight)}</strong>
                            </p>
                            <p className="text-slate-500">
                              Collected by: {p.assignedAgentId?.name || 'Agent'}
                            </p>
                          </div>
                          <Button
                            size="sm"
                            onClick={() => {
                              setIntakeTarget(p);
                              setIntakeForm({
                                facilityName: 'Central Material Recovery Facility',
                                batchNumber: `BATCH-${new Date().getFullYear()}-${Math.floor(
                                  100 + Math.random() * 900
                                )}`,
                                acceptedWeight: String(p.verifiedWeight || 0),
                                rejectedWeight: '0',
                                notes: '',
                              });
                            }}
                          >
                            <Factory className="h-4 w-4" />
                            Confirm Facility Intake
                          </Button>
                        </div>
                      ))}
                    </div>
                  )}
                </Card>

                <Card>
                  <h3 className="text-base font-bold text-slate-900 mb-3">
                    Confirmed Recycling Center Intakes
                  </h3>
                  {intakes.length === 0 ? (
                    <EmptyState icon={Factory} title="No intake records yet" />
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-sm text-left">
                        <thead>
                          <tr className="border-b border-slate-200 text-xs uppercase text-slate-500">
                            <th className="py-2 pr-4">Intake Code</th>
                            <th className="py-2 pr-4">Facility</th>
                            <th className="py-2 pr-4">Batch</th>
                            <th className="py-2 pr-4">Material</th>
                            <th className="py-2 pr-4">Accepted</th>
                            <th className="py-2">Confirmed</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {intakes.map((i) => (
                            <tr key={i._id}>
                              <td className="py-2.5 pr-4 font-mono text-xs font-bold">
                                {i.intakeCode}
                              </td>
                              <td className="py-2.5 pr-4">{i.facilityName}</td>
                              <td className="py-2.5 pr-4 text-xs">{i.batchNumber}</td>
                              <td className="py-2.5 pr-4">{i.acceptedCategory}</td>
                              <td className="py-2.5 pr-4">{formatWeight(i.acceptedWeight)}</td>
                              <td className="py-2.5 text-xs text-slate-500">
                                {formatDate(i.confirmedAt)}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </Card>
              </div>
            }
          />

          <Route
            path="agents"
            element={
              <Card className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="text-lg font-bold text-slate-900">
                      Collection Agents &amp; Fleet Availability
                    </h2>
                    <p className="text-xs text-slate-500">
                      Provision new field agents and monitor verified collection metrics.
                    </p>
                  </div>
                  <Button size="sm" onClick={() => setAgentModalOpen(true)}>
                    <UserPlus className="h-4 w-4" />
                    Provision Agent
                  </Button>
                </div>

                {agents.length === 0 ? (
                  <EmptyState icon={PackageCheck} title="No collection agents registered" />
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    {agents.map((a) => (
                      <div
                        key={a._id}
                        className="p-4 rounded-2xl border border-emerald-100 bg-mint-50/40 space-y-2"
                      >
                        <div className="flex items-center justify-between">
                          <h4 className="font-bold text-slate-900">{a.name}</h4>
                          <span className="text-[11px] font-semibold uppercase px-2 py-0.5 rounded-full bg-emerald-100 text-forest-800">
                            {a.availability || 'available'}
                          </span>
                        </div>
                        <p className="text-xs text-slate-600">{a.email}</p>
                        <p className="text-xs text-slate-500">{a.phone}</p>
                        <div className="pt-2 border-t border-emerald-100 flex justify-between text-xs">
                          <span>Completed: <strong>{a.completedPickupCount || 0}</strong></span>
                          <span>Verified: <strong>{formatWeight(a.totalVerifiedWeight)}</strong></span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </Card>
            }
          />

          <Route
            path="users"
            element={
              <Card className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <h2 className="text-lg font-bold text-slate-900">User Management</h2>
                  <input
                    type="text"
                    value={userSearch}
                    onChange={(e) => setUserSearch(e.target.value)}
                    placeholder="Search name, email, or role..."
                    className="px-3.5 py-2 rounded-xl border border-slate-200 text-xs w-64"
                  />
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-sm text-left">
                    <thead>
                      <tr className="border-b border-slate-200 text-xs uppercase text-slate-500">
                        <th className="py-2 pr-4">Name</th>
                        <th className="py-2 pr-4">Email</th>
                        <th className="py-2 pr-4">Role</th>
                        <th className="py-2 pr-4">Status</th>
                        <th className="py-2 text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {filteredUsers.map((u) => (
                        <tr key={u._id}>
                          <td className="py-2.5 pr-4 font-semibold text-slate-900">{u.name}</td>
                          <td className="py-2.5 pr-4 text-xs text-slate-600">{u.email}</td>
                          <td className="py-2.5 pr-4 capitalize text-xs font-semibold">{u.role}</td>
                          <td className="py-2.5 pr-4">
                            <span
                              className={`text-xs font-semibold px-2 py-0.5 rounded-full ${
                                u.accountStatus === 'active'
                                  ? 'bg-emerald-50 text-emerald-700'
                                  : 'bg-rose-50 text-rose-700'
                              }`}
                            >
                              {u.accountStatus}
                            </span>
                          </td>
                          <td className="py-2.5 text-right">
                            {u.role !== 'admin' && (
                              <Button
                                size="sm"
                                variant={u.accountStatus === 'active' ? 'danger' : 'secondary'}
                                onClick={() => handleToggleUserStatus(u)}
                              >
                                {u.accountStatus === 'active' ? 'Deactivate' : 'Activate'}
                              </Button>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </Card>
            }
          />

          <Route
            path="categories"
            element={
              <Card className="space-y-4">
                <div>
                  <h2 className="text-lg font-bold text-slate-900">
                    Waste Category Rates &amp; Carbon Factors
                  </h2>
                  <p className="text-xs text-slate-500">
                    Adjust Eco-Points per kg and lifecycle kg CO2e saved per kg.
                  </p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {categories.map((cat) => (
                    <CategoryConfigCard
                      key={cat._id || cat.name}
                      category={cat}
                      onSave={handleUpdateCategory}
                    />
                  ))}
                </div>
              </Card>
            }
          />

          <Route
            path="analytics"
            element={
              <div className="space-y-6">
                <Card className="flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <h2 className="text-lg font-bold text-slate-900">
                      Platform Analytics &amp; Environmental Impact
                    </h2>
                    <p className="text-xs text-slate-500">
                      Aggregated directly from verified pickup &amp; recycling intake records.
                    </p>
                  </div>
                  <div className="flex items-center gap-4 text-xs">
                    <div className="flex items-center gap-1.5 text-forest-800 font-semibold">
                      <Leaf className="h-4 w-4 text-emerald-600" />
                      <span>Total CO2 Saved: {formatCo2(overview.totalCo2Saved)}</span>
                    </div>
                  </div>
                </Card>

                <AnalyticsChartsPanel analytics={analytics} />
              </div>
            }
          />
        </Routes>
      )}

      {/* Assign Agent Modal */}
      <Modal
        open={Boolean(assignTarget)}
        onClose={() => setAssignTarget(null)}
        title={`Assign Agent — ${assignTarget?.requestCode || ''}`}
      >
        {assignTarget && (
          <form onSubmit={handleAssignSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Select Collection Agent
              </label>
              <select
                required
                value={selectedAgentId}
                onChange={(e) => setSelectedAgentId(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm bg-white"
              >
                <option value="">Choose an agent...</option>
                {agents.map((a) => (
                  <option key={a._id} value={a._id}>
                    {a.name} ({a.availability || 'available'})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Dispatch Remarks
              </label>
              <input
                type="text"
                value={assignRemarks}
                onChange={(e) => setAssignRemarks(e.target.value)}
                placeholder="Priority window or route instructions"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
              />
            </div>
            <Button type="submit" className="w-full">
              Confirm Assignment
            </Button>
          </form>
        )}
      </Modal>

      {/* Recycling Intake Modal */}
      <Modal
        open={Boolean(intakeTarget)}
        onClose={() => setIntakeTarget(null)}
        title={`Confirm Recycling Intake — ${intakeTarget?.requestCode || ''}`}
      >
        {intakeTarget && (
          <form onSubmit={handleConfirmIntake} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Recycling Facility Name
              </label>
              <input
                type="text"
                required
                value={intakeForm.facilityName}
                onChange={(e) => setIntakeForm((f) => ({ ...f, facilityName: e.target.value }))}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Batch Number
                </label>
                <input
                  type="text"
                  required
                  value={intakeForm.batchNumber}
                  onChange={(e) => setIntakeForm((f) => ({ ...f, batchNumber: e.target.value }))}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Accepted Weight (kg)
                </label>
                <input
                  type="number"
                  step="0.05"
                  min="0.05"
                  required
                  value={intakeForm.acceptedWeight}
                  onChange={(e) => setIntakeForm((f) => ({ ...f, acceptedWeight: e.target.value }))}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Notes</label>
              <input
                type="text"
                value={intakeForm.notes}
                onChange={(e) => setIntakeForm((f) => ({ ...f, notes: e.target.value }))}
                placeholder="Quality check passed"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
              />
            </div>
            <Button type="submit" className="w-full">
              Record Intake &amp; Mark Recycled
            </Button>
          </form>
        )}
      </Modal>

      {/* Provision Agent Modal */}
      <Modal
        open={agentModalOpen}
        onClose={() => setAgentModalOpen(false)}
        title="Provision Collection Agent"
      >
        <form onSubmit={handleCreateAgent} className="space-y-3">
          <input
            type="text"
            required
            placeholder="Full Name"
            value={newAgent.name}
            onChange={(e) => setNewAgent((a) => ({ ...a, name: e.target.value }))}
            className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
          />
          <input
            type="email"
            required
            placeholder="Email Address"
            value={newAgent.email}
            onChange={(e) => setNewAgent((a) => ({ ...a, email: e.target.value }))}
            className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
          />
          <input
            type="text"
            required
            placeholder="Phone Number"
            value={newAgent.phone}
            onChange={(e) => setNewAgent((a) => ({ ...a, phone: e.target.value }))}
            className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
          />
          <input
            type="text"
            required
            placeholder="Dispatch Hub Address"
            value={newAgent.address}
            onChange={(e) => setNewAgent((a) => ({ ...a, address: e.target.value }))}
            className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
          />
          <input
            type="text"
            placeholder="Service Area"
            value={newAgent.serviceArea}
            onChange={(e) => setNewAgent((a) => ({ ...a, serviceArea: e.target.value }))}
            className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
          />
          <input
            type="password"
            required
            minLength={8}
            placeholder="Temporary Password (min 8 chars)"
            value={newAgent.password}
            onChange={(e) => setNewAgent((a) => ({ ...a, password: e.target.value }))}
            className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
          />
          <Button type="submit" className="w-full">
            Create Agent Account
          </Button>
        </form>
      </Modal>
    </DashboardLayout>
  );
}

function CategoryConfigCard({ category, onSave }) {
  const [pts, setPts] = useState(String(category.pointsPerKg));
  const [co2, setCo2] = useState(String(category.carbonFactorPerKg));
  const [saving, setSaving] = useState(false);

  const handleSave = async () => {
    setSaving(true);
    try {
      await onSave(category, pts, co2);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="p-4 rounded-2xl border border-emerald-100 bg-mint-50/40 space-y-3">
      <div className="flex items-center justify-between">
        <h4 className="font-bold text-forest-900">{category.name}</h4>
        <span className="text-[11px] text-slate-500">Active</span>
      </div>
      <div className="grid grid-cols-2 gap-2 text-xs">
        <div>
          <label className="block text-slate-500 mb-1">Points / kg</label>
          <input
            type="number"
            min="0"
            value={pts}
            onChange={(e) => setPts(e.target.value)}
            className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white"
          />
        </div>
        <div>
          <label className="block text-slate-500 mb-1">CO2 Factor</label>
          <input
            type="number"
            step="0.1"
            min="0"
            value={co2}
            onChange={(e) => setCo2(e.target.value)}
            className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white"
          />
        </div>
      </div>
      <Button size="sm" variant="secondary" loading={saving} onClick={handleSave} className="w-full">
        Save Rates
      </Button>
    </div>
  );
}
