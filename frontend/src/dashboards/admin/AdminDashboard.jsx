import { useCallback, useEffect, useMemo, useState } from 'react';
import { Route, Routes } from 'react-router-dom';
import {
  Award,
  BarChart3,
  Bell,
  Check,
  CheckCircle2,
  Eye,
  Factory,
  LayoutDashboard,
  Leaf,
  PackageCheck,
  Recycle,
  Settings,
  Truck,
  UserPlus,
  Users,
  XCircle,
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
import PickupTimeline from '../../features/tracking/PickupTimeline';
import NotificationsPanel from '../../features/notifications/NotificationsPanel';
import api, { broadcastSync, subscribeSync } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import { getDemoState, saveDemoState } from '../../services/demoStore';
import { PICKUP_STATUSES, WASTE_CATEGORIES } from '../../utils/constants';
import {
  extractErrorMessage,
  formatCo2,
  formatDate,
  formatNumber,
  formatWeight,
} from '../../utils/formatters';

export default function AdminDashboard() {
  const { user, isDemo } = useAuth();
  const { t, translateCategory, translateStatus, translateRole, translateAvailability } =
    useLanguage();

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [overview, setOverview] = useState({});
  const [pickups, setPickups] = useState([]);
  const [users, setUsers] = useState([]);
  const [agents, setAgents] = useState([]);
  const [intakes, setIntakes] = useState([]);
  const [categories, setCategories] = useState([]);
  const [analytics, setAnalytics] = useState(null);
  const [notifications, setNotifications] = useState([]);
  const [rewards, setRewards] = useState([]);
  const [pendingRewardsCount, setPendingRewardsCount] = useState(0);

  const [trackPickupId, setTrackPickupId] = useState(null);
  const trackPickup = useMemo(
    () => pickups.find((p) => p._id === trackPickupId) || null,
    [pickups, trackPickupId]
  );
  const [verifyingPickupId, setVerifyingPickupId] = useState(null);
  const [rewardActionId, setRewardActionId] = useState(null);
  const [rejectRewardTarget, setRejectRewardTarget] = useState(null);
  const [rejectRewardReason, setRejectRewardReason] = useState('');
  const [rejectRewardSubmitting, setRejectRewardSubmitting] = useState(false);

  // Filters
  const [statusFilter, setStatusFilter] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [userSearch, setUserSearch] = useState('');

  // Assign modal
  const [assignTarget, setAssignTarget] = useState(null);
  const [selectedAgentId, setSelectedAgentId] = useState('');
  const [assignRemarks, setAssignRemarks] = useState('');

  // Reject modal
  const [rejectTarget, setRejectTarget] = useState(null);
  const [rejectReason, setRejectReason] = useState('');
  const [rejectSubmitting, setRejectSubmitting] = useState(false);

  // Intake modal
  const [intakeTarget, setIntakeTarget] = useState(null);
  const [intakeForm, setIntakeForm] = useState({
    facilityName: t('admin.facilityDefault'),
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

  const unreadNotifCount = useMemo(() => {
    const localCount = notifications.filter((n) => !n.read).length;
    return notifications.length > 0 ? localCount : Number(overview.unreadNotifications || 0);
  }, [notifications, overview.unreadNotifications]);

  const navItems = useMemo(
    () => [
      { to: '/admin', label: t('admin.navOverview'), icon: LayoutDashboard, end: true },
      { to: '/admin/pickups', label: t('admin.navPickups'), icon: Truck },
      { to: '/admin/intakes', label: t('admin.navIntakes'), icon: Factory },
      { to: '/admin/agents', label: t('admin.navAgents'), icon: PackageCheck },
      { to: '/admin/users', label: t('admin.navUsers'), icon: Users },
      { to: '/admin/categories', label: t('admin.navCategories'), icon: Settings },
      { to: '/admin/analytics', label: t('admin.navAnalytics'), icon: BarChart3 },
      {
        to: '/admin/notifications',
        label: t('admin.navNotifications'),
        icon: Bell,
        badge: unreadNotifCount,
      },
    ],
    [t, unreadNotifCount]
  );

  const buildDemoAnalytics = (state) => {
    const completed = state.pickups.filter((p) =>
      ['Collected', 'Completed', 'Recycled'].includes(p.status)
    );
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
        completedPickups: completed.filter(
          (p) => (p.assignedAgentId?._id || p.assignedAgentId) === a._id
        ).length,
        verifiedWeight: completed
          .filter((p) => (p.assignedAgentId?._id || p.assignedAgentId) === a._id)
          .reduce((acc, p) => acc + Number(p.verifiedWeight || 0), 0),
      })),
    };
  };

  const loadData = useCallback(
    async ({ silent = false } = {}) => {
      if (!silent) setLoading(true);
      setError('');
      try {
        if (isDemo) {
          const state = getDemoState();
          const completed = state.pickups.filter((p) =>
            ['Collected', 'Completed', 'Recycled'].includes(p.status)
          );
          const myNotifs = state.notifications.filter((n) => n.userId === user._id);
          const earnTx = state.transactions.filter((tx) => tx.transactionType === 'earn');
          setOverview({
            registeredCitizens: state.users.filter((u) => u.role === 'citizen').length,
            registeredAgents: state.users.filter((u) => u.role === 'agent').length,
            totalPickups: state.pickups.length,
            pendingPickups: state.pickups.filter((p) =>
              ['Requested', 'Accepted', 'Assigned', 'On the Way'].includes(p.status)
            ).length,
            completedPickups: completed.length,
            totalRecycledWeight: completed.reduce((a, p) => a + Number(p.verifiedWeight || 0), 0),
            totalCo2Saved: completed.reduce((a, p) => a + Number(p.receipt?.co2Saved || 0), 0),
            totalEcoPointsDistributed: earnTx
              .filter((tx) => tx.approvalStatus !== 'pending' && tx.approvalStatus !== 'rejected')
              .reduce((a, tx) => a + tx.points, 0),
          });
          setPickups(state.pickups);
          setUsers(state.users);
          setAgents(state.users.filter((u) => u.role === 'agent'));
          setIntakes(state.intakes);
          setCategories(state.categories);
          setAnalytics(buildDemoAnalytics(state));
          setNotifications(myNotifs);
          setRewards(earnTx);
          setPendingRewardsCount(earnTx.filter((tx) => tx.approvalStatus === 'pending').length);
          return;
        }

        const [
          dashRes,
          pickupsRes,
          usersRes,
          agentsRes,
          intakesRes,
          catsRes,
          analyticsRes,
          notifRes,
          rewardsRes,
        ] = await Promise.all([
          api.get('/admin/dashboard'),
          api.get('/pickups?limit=100'),
          api.get('/admin/users?limit=100'),
          api.get('/admin/agents'),
          api.get('/admin/intakes'),
          api.get('/admin/categories'),
          api.get('/admin/analytics'),
          api.get('/notifications'),
          api.get('/admin/rewards?limit=100'),
        ]);

        setOverview(dashRes.data?.data?.overview || {});
        setPickups(pickupsRes.data?.data?.pickups || []);
        setUsers(usersRes.data?.data?.users || []);
        setAgents(agentsRes.data?.data?.agents || []);
        setIntakes(intakesRes.data?.data?.intakes || []);
        setCategories(catsRes.data?.data?.categories || []);
        setAnalytics(analyticsRes.data?.data || null);
        setNotifications(notifRes.data?.data?.notifications || []);
        setRewards(rewardsRes.data?.data?.transactions || []);
        setPendingRewardsCount(rewardsRes.data?.data?.pendingCount || 0);
      } catch (err) {
        if (!silent) {
          setError(extractErrorMessage(err, t('admin.failedLoadAdmin')));
        }
      } finally {
        if (!silent) setLoading(false);
      }
    },
    [isDemo, user?._id, t]
  );

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Background polling, focus refresh & BroadcastChannel sync with Citizen/Agent actions
  useEffect(() => {
    if (isDemo) return undefined;
    const syncAll = () => void loadData({ silent: true });
    const timer = setInterval(() => {
      if (document.visibilityState === 'visible') {
        syncAll();
      }
    }, 5000);
    const onFocus = () => syncAll();
    const unsubscribe = subscribeSync(() => syncAll());
    window.addEventListener('focus', onFocus);
    return () => {
      clearInterval(timer);
      unsubscribe();
      window.removeEventListener('focus', onFocus);
    };
  }, [isDemo, loadData]);

  const handleAcceptPickup = async (pickup) => {
    setActionError('');
    setActionMessage('');
    try {
      if (isDemo) {
        const state = getDemoState();
        const target = state.pickups.find((p) => p._id === pickup._id);
        if (target) {
          const prev = target.status;
          target.status = 'Accepted';
          target.trackingHistory.push({
            previousStatus: prev,
            newStatus: 'Accepted',
            timestamp: new Date().toISOString(),
            updatedByRole: 'admin',
            remarks: 'Accepted by Admin',
          });
          saveDemoState(state);
        }
        setActionMessage(t('admin.acceptedLiveMsg', { code: pickup.requestCode }));
        await loadData({ silent: true });
        return;
      }

      await api.patch(`/pickups/${pickup._id}/status`, { status: 'Accepted' });
      broadcastSync('pickup-accepted');
      setActionMessage(t('admin.acceptedLiveMsg', { code: pickup.requestCode }));
      await loadData({ silent: true });
    } catch (err) {
      setActionError(extractErrorMessage(err, t('admin.failedStatusUpdate')));
    }
  };

  const handleRejectSubmit = async (e) => {
    e.preventDefault();
    if (!rejectTarget) return;
    setActionError('');
    setActionMessage('');
    setRejectSubmitting(true);
    try {
      if (isDemo) {
        const state = getDemoState();
        const target = state.pickups.find((p) => p._id === rejectTarget._id);
        if (target) {
          const prev = target.status;
          target.status = 'Rejected';
          target.rejectionReason = rejectReason.trim();
          target.trackingHistory.push({
            previousStatus: prev,
            newStatus: 'Rejected',
            timestamp: new Date().toISOString(),
            updatedByRole: 'admin',
            remarks: rejectReason.trim() || 'Rejected by Admin',
          });
          saveDemoState(state);
        }
        setActionMessage(t('admin.rejectedLiveMsg', { code: rejectTarget.requestCode }));
        setRejectTarget(null);
        setRejectReason('');
        await loadData({ silent: true });
        return;
      }

      await api.patch(`/pickups/${rejectTarget._id}/status`, {
        status: 'Rejected',
        remarks: rejectReason.trim(),
      });
      broadcastSync('pickup-rejected');
      setActionMessage(t('admin.rejectedLiveMsg', { code: rejectTarget.requestCode }));
      setRejectTarget(null);
      setRejectReason('');
      await loadData({ silent: true });
    } catch (err) {
      setActionError(extractErrorMessage(err, t('admin.failedStatusUpdate')));
    } finally {
      setRejectSubmitting(false);
    }
  };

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
            remarks: assignRemarks || agent.name,
          });
          saveDemoState(state);
        }
        setActionMessage(t('admin.assignedDemoMsg', { code: assignTarget.requestCode }));
        setAssignTarget(null);
        await loadData({ silent: true });
        return;
      }

      await api.patch(`/pickups/${assignTarget._id}/assign`, {
        agentId: selectedAgentId,
        remarks: assignRemarks,
      });
      broadcastSync('pickup-assigned');
      setActionMessage(t('admin.assignedLiveMsg', { code: assignTarget.requestCode }));
      setAssignTarget(null);
      await loadData({ silent: true });
    } catch (err) {
      setActionError(extractErrorMessage(err, t('admin.failedAssign')));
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
            remarks: `${intakeForm.facilityName} (${intakeForm.batchNumber})`,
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
        setActionMessage(t('admin.intakeDemoMsg', { code: intakeTarget.requestCode }));
        setIntakeTarget(null);
        await loadData({ silent: true });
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
      broadcastSync('intake-confirmed');
      setActionMessage(t('admin.intakeLiveMsg', { code: intakeTarget.requestCode }));
      setIntakeTarget(null);
      await loadData({ silent: true });
    } catch (err) {
      setActionError(extractErrorMessage(err, t('admin.failedIntake')));
    }
  };

  const handleVerifyCompletion = async (pickup) => {
    setActionError('');
    setActionMessage('');
    setVerifyingPickupId(pickup._id);
    try {
      if (isDemo) {
        const state = getDemoState();
        const target = state.pickups.find((p) => p._id === pickup._id);
        if (target) {
          target.completionVerifiedByAdmin = true;
          if (target.status === 'Collected') target.status = 'Completed';
          saveDemoState(state);
        }
        setActionMessage(t('admin.completionVerifiedMsg', { code: pickup.requestCode }));
        await loadData({ silent: true });
        return;
      }

      await api.post(`/admin/pickups/${pickup._id}/verify-completion`, {});
      broadcastSync('pickup-verified');
      setActionMessage(t('admin.completionVerifiedMsg', { code: pickup.requestCode }));
      await loadData({ silent: true });
    } catch (err) {
      setActionError(extractErrorMessage(err, t('admin.failedVerifyCompletion')));
    } finally {
      setVerifyingPickupId(null);
    }
  };

  const handleApproveReward = async (tx) => {
    setActionError('');
    setActionMessage('');
    setRewardActionId(tx._id);
    try {
      if (isDemo) {
        const state = getDemoState();
        const target = state.transactions.find((item) => item._id === tx._id);
        if (target) target.approvalStatus = 'approved';
        saveDemoState(state);
        setActionMessage(t('admin.rewardApprovedMsg', { points: tx.points }));
        await loadData({ silent: true });
        return;
      }

      await api.patch(`/admin/rewards/${tx._id}/approve`);
      broadcastSync('reward-approved');
      setActionMessage(t('admin.rewardApprovedMsg', { points: tx.points }));
      await loadData({ silent: true });
    } catch (err) {
      setActionError(extractErrorMessage(err, t('admin.failedRewardAction')));
    } finally {
      setRewardActionId(null);
    }
  };

  const handleRejectRewardSubmit = async (e) => {
    e.preventDefault();
    if (!rejectRewardTarget) return;
    setActionError('');
    setActionMessage('');
    setRejectRewardSubmitting(true);
    try {
      if (isDemo) {
        const state = getDemoState();
        const target = state.transactions.find((item) => item._id === rejectRewardTarget._id);
        if (target) target.approvalStatus = 'rejected';
        saveDemoState(state);
        setActionMessage(t('admin.rewardRejectedMsg'));
        setRejectRewardTarget(null);
        setRejectRewardReason('');
        await loadData({ silent: true });
        return;
      }

      await api.patch(`/admin/rewards/${rejectRewardTarget._id}/reject`, {
        reason: rejectRewardReason.trim(),
      });
      broadcastSync('reward-rejected');
      setActionMessage(t('admin.rewardRejectedMsg'));
      setRejectRewardTarget(null);
      setRejectRewardReason('');
      await loadData({ silent: true });
    } catch (err) {
      setActionError(extractErrorMessage(err, t('admin.failedRewardAction')));
    } finally {
      setRejectRewardSubmitting(false);
    }
  };

  const handleToggleUserStatus = async (targetUser) => {
    const nextStatus = targetUser.accountStatus === 'active' ? 'inactive' : 'active';
    if (isDemo) {
      const state = getDemoState();
      const found = state.users.find((u) => u._id === targetUser._id);
      if (found) found.accountStatus = nextStatus;
      saveDemoState(state);
      await loadData({ silent: true });
      return;
    }
    await api.patch(`/admin/users/${targetUser._id}`, { accountStatus: nextStatus });
    await loadData({ silent: true });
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
        setActionMessage(t('admin.agentProvisionedMsg'));
        await loadData({ silent: true });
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
      setActionMessage(t('admin.agentProvisionedMsg'));
      await loadData({ silent: true });
    } catch (err) {
      setActionError(extractErrorMessage(err, t('admin.failedProvision')));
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
      setActionMessage(t('admin.ratesDemoMsg', { name: translateCategory(cat.name) }));
      await loadData({ silent: true });
      return;
    }
    await api.put(`/admin/categories/${cat._id}`, {
      pointsPerKg: Number(pointsPerKg),
      carbonFactorPerKg: Number(carbonFactorPerKg),
    });
    setActionMessage(t('admin.ratesLiveMsg', { name: translateCategory(cat.name) }));
    await loadData({ silent: true });
  };

  const handleMarkNotifRead = async (id) => {
    if (isDemo) {
      const state = getDemoState();
      const target = state.notifications.find((n) => n._id === id);
      if (target) target.read = true;
      saveDemoState(state);
      await loadData({ silent: true });
      return;
    }
    await api.patch(`/notifications/${id}/read`);
    await loadData({ silent: true });
  };

  const handleMarkAllRead = async () => {
    if (isDemo) {
      const state = getDemoState();
      state.notifications.forEach((n) => {
        if (n.userId === user._id) n.read = true;
      });
      saveDemoState(state);
      await loadData({ silent: true });
      return;
    }
    await api.patch('/notifications/read-all');
    await loadData({ silent: true });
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
      u.role?.toLowerCase().includes(q) ||
      translateRole(u.role).toLowerCase().includes(q)
    );
  });

  const collectedAwaitingIntake = pickups.filter((p) =>
    ['Collected', 'Completed'].includes(p.status)
  );
  const filterCategoriesList = categories.length > 0 ? categories : WASTE_CATEGORIES;

  return (
    <DashboardLayout
      title={t('admin.title')}
      subtitle={t('admin.subtitle', { name: user?.name || t('admin.defaultAdminName') })}
      navItems={navItems}
      onRefresh={() => loadData()}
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
                    title={t('admin.kpiCitizens')}
                    value={formatNumber(overview.registeredCitizens)}
                    subtitle={t('admin.kpiAgents', {
                      count: formatNumber(overview.registeredAgents),
                    })}
                    icon={Users}
                    accent="forest"
                  />
                  <StatCard
                    title={t('admin.kpiPickups')}
                    value={formatNumber(overview.totalPickups)}
                    subtitle={t('admin.kpiPendingDone', {
                      pending: formatNumber(overview.pendingPickups),
                      done: formatNumber(overview.completedPickups),
                    })}
                    icon={Truck}
                    accent="amber"
                  />
                  <StatCard
                    title={t('admin.kpiRecycledWeight')}
                    value={formatWeight(overview.totalRecycledWeight)}
                    subtitle={t('admin.totalCo2Saved', {
                      value: formatCo2(overview.totalCo2Saved),
                    })}
                    icon={Recycle}
                    accent="emerald"
                  />
                  <StatCard
                    title={t('admin.kpiPointsDistributed')}
                    value={formatNumber(overview.totalEcoPointsDistributed)}
                    subtitle={
                      pendingRewardsCount > 0
                        ? t('admin.kpiPendingRewardsNote', {
                            count: formatNumber(pendingRewardsCount),
                          })
                        : t('admin.kpiVerifiedOnly')
                    }
                    icon={Award}
                    accent="sky"
                  />
                </div>

                <Card>
                  <h2 className="text-base font-bold text-slate-900 mb-3">
                    {t('admin.cityMapTitle')}
                  </h2>
                  <PickupMapOverview pickups={pickups} height="h-72 sm:h-80" />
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
                    <h2 className="text-lg font-bold text-slate-900">
                      {t('admin.pickupsQueueTitle')}
                    </h2>
                    <p className="text-xs text-slate-500">{t('admin.pickupsQueueSub')}</p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <select
                      value={statusFilter}
                      onChange={(e) => setStatusFilter(e.target.value)}
                      className="px-3 py-2 rounded-xl border border-slate-200 text-xs bg-white"
                    >
                      <option value="">{t('common.allStatuses')}</option>
                      {PICKUP_STATUSES.map((s) => (
                        <option key={s} value={s}>
                          {translateStatus(s)}
                        </option>
                      ))}
                    </select>
                    <select
                      value={categoryFilter}
                      onChange={(e) => setCategoryFilter(e.target.value)}
                      className="px-3 py-2 rounded-xl border border-slate-200 text-xs bg-white"
                    >
                      <option value="">{t('common.allCategories')}</option>
                      {filterCategoriesList.map((c) => (
                        <option key={c.name} value={c.name}>
                          {translateCategory(c.name)}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {filteredPickups.length === 0 ? (
                  <EmptyState icon={Truck} title={t('admin.noMatchingPickups')} />
                ) : (
                  <>
                    <div className="lg:hidden space-y-3">
                      {filteredPickups.map((p) => (
                        <div
                          key={p._id}
                          className="p-4 rounded-2xl border border-emerald-100 bg-mint-50/40 space-y-3 text-xs"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex items-center gap-2">
                              <span className="text-sm font-bold text-slate-900">{p.requestCode}</span>
                              <StatusBadge status={p.status} />
                            </div>
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => setTrackPickupId(p._id)}
                            >
                              <Eye className="h-3.5 w-3.5" />
                              {t('admin.trackBtn')}
                            </Button>
                          </div>
                          <div>
                            <p className="font-semibold text-slate-800">{p.citizenId?.name}</p>
                            <p className="text-slate-500">{p.address}</p>
                          </div>
                          <div className="grid grid-cols-2 gap-2">
                            <div>
                              <span className="text-slate-400 block">{t('common.category')}</span>
                              <strong className="text-slate-800">
                                {translateCategory(p.verifiedCategory || p.wasteCategory)}
                              </strong>
                            </div>
                            <div>
                              <span className="text-slate-400 block">{t('common.weight')}</span>
                              <strong className="text-slate-800">
                                {p.verifiedWeight
                                  ? `${p.verifiedWeight} ${t('common.kg')} (${t('citizen.verifiedLabel')})`
                                  : `${p.estimatedWeight} ${t('common.kg')} (${t('citizen.estLabel')})`}
                              </strong>
                            </div>
                            <div>
                              <span className="text-slate-400 block">{t('admin.scheduleCol')}</span>
                              <strong className="text-slate-800">
                                {formatDate(p.pickupDate)} ({p.timeSlot})
                              </strong>
                            </div>
                            <div>
                              <span className="text-slate-400 block">{t('admin.agentCol')}</span>
                              <strong className="text-slate-800">
                                {p.assignedAgentId?.name || t('admin.unassigned')}
                              </strong>
                            </div>
                          </div>
                          {(['Requested', 'Accepted', 'Assigned', 'On the Way'].includes(p.status) ||
                            (['Collected', 'Completed'].includes(p.status) &&
                              !p.completionVerifiedByAdmin)) && (
                            <div className="flex flex-wrap gap-2 pt-2 border-t border-emerald-100">
                              {p.status === 'Requested' && (
                                <Button
                                  size="sm"
                                  variant="secondary"
                                  onClick={() => handleAcceptPickup(p)}
                                >
                                  <Check className="h-3.5 w-3.5" />
                                  {t('admin.acceptRequest')}
                                </Button>
                              )}
                              {['Requested', 'Accepted', 'Assigned'].includes(p.status) && (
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
                                  {p.status === 'Assigned'
                                    ? t('admin.reassign')
                                    : t('admin.assignAgent')}
                                </Button>
                              )}
                              {['Collected', 'Completed'].includes(p.status) &&
                                !p.completionVerifiedByAdmin && (
                                  <Button
                                    size="sm"
                                    loading={verifyingPickupId === p._id}
                                    onClick={() => handleVerifyCompletion(p)}
                                  >
                                    <CheckCircle2 className="h-3.5 w-3.5" />
                                    {t('admin.verifyCompletionBtn')}
                                  </Button>
                                )}
                              {['Requested', 'Accepted', 'Assigned', 'On the Way'].includes(
                                p.status
                              ) && (
                                <Button
                                  size="sm"
                                  variant="danger"
                                  onClick={() => {
                                    setActionError('');
                                    setRejectTarget(p);
                                    setRejectReason('');
                                  }}
                                >
                                  <XCircle className="h-3.5 w-3.5" />
                                  {t('admin.rejectRequest')}
                                </Button>
                              )}
                            </div>
                          )}
                        </div>
                      ))}
                    </div>

                    <div className="hidden lg:block overflow-x-auto">
                      <table className="w-full min-w-[780px] text-sm text-left">
                        <thead>
                          <tr className="border-b border-slate-200 text-xs uppercase text-slate-500">
                            <th className="py-2.5 pr-3">{t('admin.codeCol')}</th>
                            <th className="py-2.5 pr-3">{t('agent.citizenCol')}</th>
                            <th className="py-2.5 pr-3">{t('common.category')}</th>
                            <th className="py-2.5 pr-3">{t('common.weight')}</th>
                            <th className="py-2.5 pr-3">{t('admin.scheduleCol')}</th>
                            <th className="py-2.5 pr-3">{t('admin.agentCol')}</th>
                            <th className="py-2.5 pr-3">{t('common.status')}</th>
                            <th className="py-2.5 text-right">{t('common.action')}</th>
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
                              <td className="py-3 pr-3">
                                {translateCategory(p.verifiedCategory || p.wasteCategory)}
                              </td>
                              <td className="py-3 pr-3 text-xs whitespace-nowrap">
                                {p.verifiedWeight
                                  ? `${p.verifiedWeight} ${t('common.kg')} (${t('citizen.verifiedLabel')})`
                                  : `${p.estimatedWeight} ${t('common.kg')} (${t('citizen.estLabel')})`}
                              </td>
                              <td className="py-3 pr-3 text-xs whitespace-nowrap">
                                {formatDate(p.pickupDate)} <br />
                                <span className="text-slate-500">{p.timeSlot}</span>
                              </td>
                              <td className="py-3 pr-3 text-xs">
                                {p.assignedAgentId?.name || t('admin.unassigned')}
                              </td>
                              <td className="py-3 pr-3">
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <StatusBadge status={p.status} />
                                  {p.completionVerifiedByAdmin && (
                                    <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800">
                                      {t('admin.adminVerifiedLabel')}
                                    </span>
                                  )}
                                </div>
                              </td>
                              <td className="py-3 text-right">
                                <div className="inline-flex flex-wrap justify-end gap-1.5">
                                  <Button
                                    size="sm"
                                    variant="ghost"
                                    onClick={() => setTrackPickupId(p._id)}
                                  >
                                    <Eye className="h-3.5 w-3.5" />
                                    {t('admin.trackBtn')}
                                  </Button>
                                  {p.status === 'Requested' && (
                                    <Button
                                      size="sm"
                                      variant="secondary"
                                      onClick={() => handleAcceptPickup(p)}
                                    >
                                      <Check className="h-3.5 w-3.5" />
                                      {t('admin.acceptRequest')}
                                    </Button>
                                  )}
                                  {['Requested', 'Accepted', 'Assigned'].includes(p.status) && (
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
                                      {p.status === 'Assigned'
                                        ? t('admin.reassign')
                                        : t('admin.assignAgent')}
                                    </Button>
                                  )}
                                  {['Collected', 'Completed'].includes(p.status) &&
                                    !p.completionVerifiedByAdmin && (
                                      <Button
                                        size="sm"
                                        loading={verifyingPickupId === p._id}
                                        onClick={() => handleVerifyCompletion(p)}
                                      >
                                        <CheckCircle2 className="h-3.5 w-3.5" />
                                        {t('admin.verifyCompletionBtn')}
                                      </Button>
                                    )}
                                  {['Requested', 'Accepted', 'Assigned', 'On the Way'].includes(
                                    p.status
                                  ) && (
                                    <Button
                                      size="sm"
                                      variant="danger"
                                      onClick={() => {
                                        setActionError('');
                                        setRejectTarget(p);
                                        setRejectReason('');
                                      }}
                                    >
                                      <XCircle className="h-3.5 w-3.5" />
                                      {t('admin.rejectRequest')}
                                    </Button>
                                  )}
                                </div>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </>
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
                      {t('admin.awaitingIntakeTitle')}
                    </h2>
                    <p className="text-xs text-slate-500">{t('admin.awaitingIntakeSub')}</p>
                  </div>

                  {collectedAwaitingIntake.length === 0 ? (
                    <EmptyState
                      icon={CheckCircle2}
                      title={t('admin.allProcessedTitle')}
                      description={t('admin.allProcessedDesc')}
                    />
                  ) : (
                    <div className="space-y-3">
                      {collectedAwaitingIntake.map((p) => (
                        <div
                          key={p._id}
                          className="p-4 rounded-xl border border-emerald-200 bg-mint-50/50 flex flex-wrap items-center justify-between gap-4"
                        >
                          <div className="text-xs space-y-0.5">
                            <div className="flex flex-wrap items-center gap-2">
                              <p className="text-sm font-bold text-slate-900">{p.requestCode}</p>
                              <StatusBadge status={p.status} />
                              <span
                                className={`text-[11px] font-semibold px-2 py-0.5 rounded-full ${
                                  p.completionVerifiedByAdmin
                                    ? 'bg-emerald-100 text-emerald-800'
                                    : 'bg-amber-100 text-amber-800'
                                }`}
                              >
                                {p.completionVerifiedByAdmin
                                  ? t('admin.adminVerifiedLabel')
                                  : t('admin.awaitingAdminVerifyLabel')}
                              </span>
                            </div>
                            <p className="text-slate-700">
                              {t('common.category')}:{' '}
                              <strong>
                                {translateCategory(p.verifiedCategory || p.wasteCategory)}
                              </strong>{' '}
                              • {t('citizen.verifiedWeightCol')}:{' '}
                              <strong>{formatWeight(p.verifiedWeight)}</strong>
                            </p>
                            <p className="text-slate-500">
                              {t('admin.collectedBy', {
                                name: p.assignedAgentId?.name || t('agent.defaultName'),
                              })}
                            </p>
                          </div>
                          <div className="flex flex-wrap gap-2">
                            {!p.completionVerifiedByAdmin && (
                              <Button
                                size="sm"
                                variant="secondary"
                                loading={verifyingPickupId === p._id}
                                onClick={() => handleVerifyCompletion(p)}
                              >
                                <CheckCircle2 className="h-4 w-4" />
                                {t('admin.verifyCompletionBtn')}
                              </Button>
                            )}
                            <Button
                              size="sm"
                              onClick={() => {
                                setIntakeTarget(p);
                                setIntakeForm({
                                  facilityName: t('admin.facilityDefault'),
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
                              {t('admin.confirmFacilityIntake')}
                            </Button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </Card>

                {/* Eco-Points Approvals Ledger */}
                <Card className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h3 className="text-base font-bold text-slate-900">
                        {t('admin.pendingRewardsTitle')}
                      </h3>
                      <p className="text-xs text-slate-500">{t('admin.pendingRewardsSub')}</p>
                    </div>
                    {pendingRewardsCount > 0 && (
                      <span className="text-xs font-bold px-2.5 py-1 rounded-full bg-amber-100 text-amber-800">
                        {t('admin.kpiPendingRewardsNote', {
                          count: formatNumber(pendingRewardsCount),
                        })}
                      </span>
                    )}
                  </div>

                  {rewards.length === 0 ? (
                    <EmptyState icon={Award} title={t('admin.noRewardsTitle')} />
                  ) : (
                    <div className="space-y-3">
                      {rewards.map((tx) => {
                        const approval = tx.approvalStatus || 'approved';
                        return (
                          <div
                            key={tx._id}
                            className="p-4 rounded-xl border border-emerald-100 bg-mint-50/40 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
                          >
                            <div className="space-y-1 min-w-0">
                              <div className="flex flex-wrap items-center gap-2">
                                <strong className="text-sm text-slate-900">
                                  {tx.citizenId?.name || t('citizen.defaultCitizenName')}
                                </strong>
                                <span
                                  className={`text-[11px] font-semibold px-2 py-0.5 rounded-full ${
                                    approval === 'pending'
                                      ? 'bg-amber-100 text-amber-800'
                                      : approval === 'rejected'
                                      ? 'bg-rose-100 text-rose-700'
                                      : 'bg-emerald-100 text-emerald-800'
                                  }`}
                                >
                                  {approval === 'pending'
                                    ? t('wallet.approvalPending')
                                    : approval === 'rejected'
                                    ? t('wallet.approvalRejected')
                                    : t('wallet.approvalApproved')}
                                </span>
                              </div>
                              <p className="text-slate-700">
                                {tx.pickupId?.requestCode ? `${tx.pickupId.requestCode} • ` : ''}
                                {tx.description}
                              </p>
                              <p className="text-emerald-700 font-bold">
                                +{formatNumber(tx.points)} {t('common.pts')}
                              </p>
                            </div>

                            {approval === 'pending' && (
                              <div className="flex flex-wrap gap-2 shrink-0">
                                <Button
                                  size="sm"
                                  loading={rewardActionId === tx._id}
                                  onClick={() => handleApproveReward(tx)}
                                >
                                  <Check className="h-3.5 w-3.5" />
                                  {t('admin.approvePointsBtn')}
                                </Button>
                                <Button
                                  size="sm"
                                  variant="danger"
                                  onClick={() => {
                                    setRejectRewardTarget(tx);
                                    setRejectRewardReason('');
                                  }}
                                >
                                  <XCircle className="h-3.5 w-3.5" />
                                  {t('admin.rejectPointsBtn')}
                                </Button>
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </Card>

                <Card>
                  <h3 className="text-base font-bold text-slate-900 mb-3">
                    {t('admin.confirmedIntakesTitle')}
                  </h3>
                  {intakes.length === 0 ? (
                    <EmptyState icon={Factory} title={t('admin.noIntakesTitle')} />
                  ) : (
                    <>
                      <div className="md:hidden space-y-3">
                        {intakes.map((i) => (
                          <div
                            key={i._id}
                            className="p-3.5 rounded-xl border border-emerald-100 bg-mint-50/40 space-y-2 text-xs"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-mono font-bold text-slate-900">
                                {i.intakeCode}
                              </span>
                              <span className="text-slate-500">{formatDate(i.confirmedAt)}</span>
                            </div>
                            <p className="font-semibold text-slate-800">{i.facilityName}</p>
                            <div className="grid grid-cols-3 gap-2">
                              <div>
                                <span className="text-slate-400 block">{t('admin.batch')}</span>
                                <strong className="text-slate-800">{i.batchNumber}</strong>
                              </div>
                              <div>
                                <span className="text-slate-400 block">
                                  {t('citizen.materialCol')}
                                </span>
                                <strong className="text-slate-800">
                                  {translateCategory(i.acceptedCategory)}
                                </strong>
                              </div>
                              <div>
                                <span className="text-slate-400 block">{t('admin.accepted')}</span>
                                <strong className="text-slate-800">
                                  {formatWeight(i.acceptedWeight)}
                                </strong>
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>

                      <div className="hidden md:block overflow-x-auto">
                        <table className="w-full min-w-[600px] text-sm text-left">
                          <thead>
                            <tr className="border-b border-slate-200 text-xs uppercase text-slate-500">
                              <th className="py-2 pr-4">{t('admin.intakeCode')}</th>
                              <th className="py-2 pr-4">{t('admin.facility')}</th>
                              <th className="py-2 pr-4">{t('admin.batch')}</th>
                              <th className="py-2 pr-4">{t('citizen.materialCol')}</th>
                              <th className="py-2 pr-4">{t('admin.accepted')}</th>
                              <th className="py-2">{t('admin.confirmed')}</th>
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
                                <td className="py-2.5 pr-4">
                                  {translateCategory(i.acceptedCategory)}
                                </td>
                                <td className="py-2.5 pr-4">{formatWeight(i.acceptedWeight)}</td>
                                <td className="py-2.5 text-xs text-slate-500">
                                  {formatDate(i.confirmedAt)}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </>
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
                    <h2 className="text-lg font-bold text-slate-900">{t('admin.agentsTitle')}</h2>
                    <p className="text-xs text-slate-500">{t('admin.agentsSub')}</p>
                  </div>
                  <Button size="sm" onClick={() => setAgentModalOpen(true)}>
                    <UserPlus className="h-4 w-4" />
                    {t('admin.provisionAgent')}
                  </Button>
                </div>

                {agents.length === 0 ? (
                  <EmptyState icon={PackageCheck} title={t('admin.noAgentsTitle')} />
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    {agents.map((a) => (
                      <div
                        key={a._id}
                        className="p-4 rounded-2xl border border-emerald-100 bg-mint-50/40 space-y-2"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <h4 className="font-bold text-slate-900 truncate">{a.name}</h4>
                          <span className="text-[11px] font-semibold uppercase px-2 py-0.5 rounded-full bg-emerald-100 text-forest-800 shrink-0">
                            {translateAvailability(a.availability || 'available')}
                          </span>
                        </div>
                        <p className="text-xs text-slate-600 truncate">{a.email}</p>
                        <p className="text-xs text-slate-500">{a.phone}</p>
                        <div className="pt-2 border-t border-emerald-100 flex justify-between text-xs">
                          <span>
                            {t('admin.completedCount')}{' '}
                            <strong>{a.completedPickupCount || 0}</strong>
                          </span>
                          <span>
                            {t('admin.verifiedCount')}{' '}
                            <strong>{formatWeight(a.totalVerifiedWeight)}</strong>
                          </span>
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
                  <h2 className="text-lg font-bold text-slate-900">{t('admin.usersTitle')}</h2>
                  <input
                    type="text"
                    value={userSearch}
                    onChange={(e) => setUserSearch(e.target.value)}
                    placeholder={t('admin.searchUsersPh')}
                    className="px-3.5 py-2 rounded-xl border border-slate-200 text-xs w-full sm:w-64"
                  />
                </div>

                <div className="md:hidden space-y-3">
                  {filteredUsers.map((u) => (
                    <div
                      key={u._id}
                      className="p-3.5 rounded-xl border border-emerald-100 bg-mint-50/40 space-y-2 text-xs"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold text-sm text-slate-900 truncate">{u.name}</span>
                        <span
                          className={`text-xs font-semibold px-2 py-0.5 rounded-full shrink-0 ${
                            u.accountStatus === 'active'
                              ? 'bg-emerald-50 text-emerald-700'
                              : 'bg-rose-50 text-rose-700'
                          }`}
                        >
                          {u.accountStatus === 'active'
                            ? t('common.active')
                            : t('common.inactive')}
                        </span>
                      </div>
                      <p className="text-slate-600 truncate">{u.email}</p>
                      <div className="flex items-center justify-between gap-2 pt-1">
                        <span className="font-semibold text-forest-800">{translateRole(u.role)}</span>
                        {u.role !== 'admin' && (
                          <Button
                            size="sm"
                            variant={u.accountStatus === 'active' ? 'danger' : 'secondary'}
                            onClick={() => handleToggleUserStatus(u)}
                          >
                            {u.accountStatus === 'active'
                              ? t('admin.deactivate')
                              : t('admin.activate')}
                          </Button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>

                <div className="hidden md:block overflow-x-auto">
                  <table className="w-full min-w-[600px] text-sm text-left">
                    <thead>
                      <tr className="border-b border-slate-200 text-xs uppercase text-slate-500">
                        <th className="py-2 pr-4">{t('common.name')}</th>
                        <th className="py-2 pr-4">{t('common.email')}</th>
                        <th className="py-2 pr-4">{t('common.role')}</th>
                        <th className="py-2 pr-4">{t('common.status')}</th>
                        <th className="py-2 text-right">{t('common.action')}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {filteredUsers.map((u) => (
                        <tr key={u._id}>
                          <td className="py-2.5 pr-4 font-semibold text-slate-900">{u.name}</td>
                          <td className="py-2.5 pr-4 text-xs text-slate-600">{u.email}</td>
                          <td className="py-2.5 pr-4 text-xs font-semibold">
                            {translateRole(u.role)}
                          </td>
                          <td className="py-2.5 pr-4">
                            <span
                              className={`text-xs font-semibold px-2 py-0.5 rounded-full ${
                                u.accountStatus === 'active'
                                  ? 'bg-emerald-50 text-emerald-700'
                                  : 'bg-rose-50 text-rose-700'
                              }`}
                            >
                              {u.accountStatus === 'active'
                                ? t('common.active')
                                : t('common.inactive')}
                            </span>
                          </td>
                          <td className="py-2.5 text-right">
                            {u.role !== 'admin' && (
                              <Button
                                size="sm"
                                variant={u.accountStatus === 'active' ? 'danger' : 'secondary'}
                                onClick={() => handleToggleUserStatus(u)}
                              >
                                {u.accountStatus === 'active'
                                  ? t('admin.deactivate')
                                  : t('admin.activate')}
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
                  <h2 className="text-lg font-bold text-slate-900">{t('admin.categoriesTitle')}</h2>
                  <p className="text-xs text-slate-500">{t('admin.categoriesSub')}</p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {categories.map((cat) => (
                    <CategoryConfigCard
                      key={cat._id || cat.name}
                      category={cat}
                      onSave={handleUpdateCategory}
                      t={t}
                      translateCategory={translateCategory}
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
                      {t('admin.analyticsTitle')}
                    </h2>
                    <p className="text-xs text-slate-500">{t('admin.analyticsSub')}</p>
                  </div>
                  <div className="flex items-center gap-4 text-xs">
                    <div className="flex items-center gap-1.5 text-forest-800 font-semibold">
                      <Leaf className="h-4 w-4 text-emerald-600" />
                      <span>
                        {t('admin.totalCo2Saved', { value: formatCo2(overview.totalCo2Saved) })}
                      </span>
                    </div>
                  </div>
                </Card>

                <AnalyticsChartsPanel analytics={analytics} />
              </div>
            }
          />

          <Route
            path="notifications"
            element={
              <NotificationsPanel
                notifications={notifications}
                onMarkRead={handleMarkNotifRead}
                onMarkAllRead={handleMarkAllRead}
              />
            }
          />
        </Routes>
      )}

      {/* Assign Agent Modal */}
      <Modal
        open={Boolean(assignTarget)}
        onClose={() => setAssignTarget(null)}
        title={t('admin.assignModalTitle', { code: assignTarget?.requestCode || '' })}
      >
        {assignTarget && (
          <form onSubmit={handleAssignSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {t('admin.selectAgentLabel')}
              </label>
              <select
                required
                value={selectedAgentId}
                onChange={(e) => setSelectedAgentId(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm bg-white"
              >
                <option value="">{t('admin.chooseAgentPh')}</option>
                {agents.map((a) => (
                  <option key={a._id} value={a._id}>
                    {a.name} ({translateAvailability(a.availability || 'available')})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {t('admin.dispatchRemarks')}
              </label>
              <input
                type="text"
                value={assignRemarks}
                onChange={(e) => setAssignRemarks(e.target.value)}
                placeholder={t('admin.dispatchRemarksPh')}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
              />
            </div>
            <Button type="submit" className="w-full">
              {t('admin.confirmAssignment')}
            </Button>
          </form>
        )}
      </Modal>

      {/* Reject Request Modal */}
      <Modal
        open={Boolean(rejectTarget)}
        onClose={() => setRejectTarget(null)}
        title={t('admin.rejectModalTitle', { code: rejectTarget?.requestCode || '' })}
      >
        {rejectTarget && (
          <form onSubmit={handleRejectSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {t('admin.rejectReasonLabel')}
              </label>
              <textarea
                rows={3}
                required
                value={rejectReason}
                onChange={(e) => setRejectReason(e.target.value)}
                placeholder={t('admin.rejectReasonPh')}
                className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm"
              />
            </div>
            <Button type="submit" variant="danger" loading={rejectSubmitting} className="w-full">
              {t('admin.confirmRejectBtn')}
            </Button>
          </form>
        )}
      </Modal>

      {/* Recycling Intake Modal */}
      <Modal
        open={Boolean(intakeTarget)}
        onClose={() => setIntakeTarget(null)}
        title={t('admin.intakeModalTitle', { code: intakeTarget?.requestCode || '' })}
      >
        {intakeTarget && (
          <form onSubmit={handleConfirmIntake} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {t('admin.facilityNameLabel')}
              </label>
              <input
                type="text"
                required
                value={intakeForm.facilityName}
                onChange={(e) => setIntakeForm((f) => ({ ...f, facilityName: e.target.value }))}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  {t('admin.batchNumberLabel')}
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
                  {t('admin.acceptedWeightLabel')}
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
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {t('common.notes')}
              </label>
              <input
                type="text"
                value={intakeForm.notes}
                onChange={(e) => setIntakeForm((f) => ({ ...f, notes: e.target.value }))}
                placeholder={t('admin.notesPh')}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
              />
            </div>
            <Button type="submit" className="w-full">
              {t('admin.recordIntakeBtn')}
            </Button>
          </form>
        )}
      </Modal>

      {/* Provision Agent Modal */}
      <Modal
        open={agentModalOpen}
        onClose={() => setAgentModalOpen(false)}
        title={t('admin.provisionModalTitle')}
      >
        <form onSubmit={handleCreateAgent} className="space-y-3">
          <input
            type="text"
            required
            placeholder={t('auth.fullName')}
            value={newAgent.name}
            onChange={(e) => setNewAgent((a) => ({ ...a, name: e.target.value }))}
            className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
          />
          <input
            type="email"
            required
            placeholder={t('auth.emailLabel')}
            value={newAgent.email}
            onChange={(e) => setNewAgent((a) => ({ ...a, email: e.target.value }))}
            className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
          />
          <input
            type="text"
            required
            placeholder={t('auth.phoneNumber')}
            value={newAgent.phone}
            onChange={(e) => setNewAgent((a) => ({ ...a, phone: e.target.value }))}
            className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
          />
          <input
            type="text"
            required
            placeholder={t('admin.dispatchHubPh')}
            value={newAgent.address}
            onChange={(e) => setNewAgent((a) => ({ ...a, address: e.target.value }))}
            className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
          />
          <input
            type="text"
            placeholder={t('admin.serviceAreaPh')}
            value={newAgent.serviceArea}
            onChange={(e) => setNewAgent((a) => ({ ...a, serviceArea: e.target.value }))}
            className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
          />
          <input
            type="password"
            required
            minLength={8}
            placeholder={t('admin.tempPasswordPh')}
            value={newAgent.password}
            onChange={(e) => setNewAgent((a) => ({ ...a, password: e.target.value }))}
            className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
          />
          <Button type="submit" className="w-full">
            {t('admin.createAgentBtn')}
          </Button>
        </form>
      </Modal>

      {/* Pickup Lifecycle & Tracking Modal */}
      <Modal
        open={Boolean(trackPickup)}
        onClose={() => setTrackPickupId(null)}
        title={t('admin.trackingModalTitle', { code: trackPickup?.requestCode || '' })}
        maxWidth="max-w-2xl"
      >
        {trackPickup && (
          <div className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3 rounded-xl bg-mint-50 border border-emerald-100 text-xs">
              <div>
                <span className="text-slate-400 block">{t('agent.citizenCol')}</span>
                <strong className="text-slate-900">{trackPickup.citizenId?.name}</strong>
                {trackPickup.citizenId?.phone && (
                  <span className="block text-slate-600">{trackPickup.citizenId.phone}</span>
                )}
              </div>
              <div>
                <span className="text-slate-400 block">{t('admin.agentCol')}</span>
                <strong className="text-slate-900">
                  {trackPickup.assignedAgentId?.name || t('admin.unassigned')}
                </strong>
                {trackPickup.assignedAgentId?.phone && (
                  <span className="block text-slate-600">{trackPickup.assignedAgentId.phone}</span>
                )}
              </div>
            </div>
            <PickupTimeline
              status={trackPickup.status}
              trackingHistory={trackPickup.trackingHistory}
              rejectionReason={trackPickup.rejectionReason}
            />
          </div>
        )}
      </Modal>

      {/* Reject Eco-Points Transaction Modal */}
      <Modal
        open={Boolean(rejectRewardTarget)}
        onClose={() => setRejectRewardTarget(null)}
        title={t('admin.rejectRewardModalTitle')}
      >
        {rejectRewardTarget && (
          <form onSubmit={handleRejectRewardSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {t('admin.rejectRewardReasonLabel')}
              </label>
              <textarea
                rows={3}
                required
                value={rejectRewardReason}
                onChange={(e) => setRejectRewardReason(e.target.value)}
                placeholder={t('admin.rejectRewardReasonPh')}
                className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm"
              />
            </div>
            <Button
              type="submit"
              variant="danger"
              loading={rejectRewardSubmitting}
              className="w-full"
            >
              {t('admin.rejectPointsBtn')}
            </Button>
          </form>
        )}
      </Modal>
    </DashboardLayout>
  );
}

function CategoryConfigCard({ category, onSave, t, translateCategory }) {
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
        <h4 className="font-bold text-forest-900">{translateCategory(category.name)}</h4>
        <span className="text-[11px] text-slate-500">{t('common.active')}</span>
      </div>
      <div className="grid grid-cols-2 gap-2 text-xs">
        <div>
          <label className="block text-slate-500 mb-1">{t('admin.pointsPerKgLabel')}</label>
          <input
            type="number"
            min="0"
            value={pts}
            onChange={(e) => setPts(e.target.value)}
            className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white"
          />
        </div>
        <div>
          <label className="block text-slate-500 mb-1">{t('admin.co2FactorLabel')}</label>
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
        {t('admin.saveRates')}
      </Button>
    </div>
  );
}
