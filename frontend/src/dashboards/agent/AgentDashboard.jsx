import { useCallback, useEffect, useMemo, useState } from 'react';
import { Route, Routes } from 'react-router-dom';
import {
  Bell,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  History,
  LayoutDashboard,
  MapPin,
  Receipt,
  Scale,
  Truck,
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
import PickupMapOverview from '../../features/tracking/PickupMapOverview';
import NotificationsPanel from '../../features/notifications/NotificationsPanel';
import api from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import { getDemoState, saveDemoState } from '../../services/demoStore';
import { CATEGORY_MAP, WASTE_CATEGORIES } from '../../utils/constants';
import {
  extractErrorMessage,
  formatCo2,
  formatDate,
  formatDateTime,
  formatNumber,
  formatWeight,
} from '../../utils/formatters';

export default function AgentDashboard() {
  const { user, isDemo } = useAuth();
  const { t, translateCategory, translateAvailability } = useLanguage();

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [actionMessage, setActionMessage] = useState('');
  const [summary, setSummary] = useState({});
  const [pickups, setPickups] = useState([]);
  const [rates, setRates] = useState(WASTE_CATEGORIES);
  const [notifications, setNotifications] = useState([]);
  const [performance, setPerformance] = useState({ categoryBreakdown: [] });

  const [verifyTarget, setVerifyTarget] = useState(null);
  const [verifyForm, setVerifyForm] = useState({
    actualCategory: 'Plastic',
    verifiedWeight: '',
    remarks: '',
  });
  const [verifying, setVerifying] = useState(false);
  const [verifyError, setVerifyError] = useState('');
  const [generatedReceipt, setGeneratedReceipt] = useState(null);

  const [rejectTarget, setRejectTarget] = useState(null);
  const [rejectReason, setRejectReason] = useState('');
  const [rejecting, setRejecting] = useState(false);
  const [rejectError, setRejectError] = useState('');

  const unreadNotifCount = useMemo(() => {
    const localCount = notifications.filter((n) => !n.read).length;
    return notifications.length > 0 ? localCount : Number(summary.unreadNotifications || 0);
  }, [notifications, summary.unreadNotifications]);

  const navItems = useMemo(
    () => [
      { to: '/agent', label: t('agent.navOverview'), icon: LayoutDashboard, end: true },
      { to: '/agent/pickups', label: t('agent.navPickups'), icon: Truck },
      { to: '/agent/map', label: t('agent.navMap'), icon: MapPin },
      { to: '/agent/history', label: t('agent.navHistory'), icon: History },
      {
        to: '/agent/notifications',
        label: t('agent.navNotifications'),
        icon: Bell,
        badge: unreadNotifCount,
      },
    ],
    [t, unreadNotifCount]
  );

  const loadData = useCallback(
    async ({ silent = false } = {}) => {
      if (!silent) setLoading(true);
      setError('');
      try {
        if (isDemo) {
          const state = getDemoState();
          const myPickups = state.pickups.filter(
            (p) => (p.assignedAgentId?._id || p.assignedAgentId) === user._id
          );
          const pending = myPickups.filter((p) => p.status === 'Assigned');
          const completed = myPickups.filter((p) => ['Collected', 'Recycled'].includes(p.status));
          const totalWeight = completed.reduce((acc, p) => acc + Number(p.verifiedWeight || 0), 0);
          const demoAgent = state.users.find((u) => u._id === user._id) || {};
          const myNotifs = state.notifications.filter((n) => n.userId === user._id);

          setSummary({
            assignedPickups: myPickups.length,
            pendingPickups: pending.length,
            completedPickups: completed.length,
            dailyCollectionWeight: totalWeight,
            availability: demoAgent.availability || 'available',
            totalVerifiedWeight: totalWeight,
          });
          setPickups(myPickups);
          setRates(state.categories?.length ? state.categories : WASTE_CATEGORIES);
          setNotifications(myNotifs);
          setPerformance({
            collector: {
              availability: demoAgent.availability || 'available',
              completedPickupCount: completed.length,
              totalVerifiedWeight: totalWeight,
              performanceMetrics: {
                completionRate: myPickups.length
                  ? Math.round((completed.length / myPickups.length) * 100)
                  : 100,
              },
            },
            categoryBreakdown: [],
          });
          return;
        }

        const [dashRes, pickupRes, perfRes, notifRes, publicRes] = await Promise.all([
          api.get('/agents/dashboard'),
          api.get('/agents/assigned-pickups'),
          api.get('/agents/performance'),
          api.get('/notifications'),
          api.get('/public/stats').catch(() => null),
        ]);

        setSummary(dashRes.data?.data?.summary || {});
        setPickups(pickupRes.data?.data?.pickups || []);
        setPerformance(perfRes.data?.data || { categoryBreakdown: [] });
        setNotifications(notifRes.data?.data?.notifications || []);
        const liveCats = publicRes?.data?.data?.wasteCategories;
        if (Array.isArray(liveCats) && liveCats.length > 0) {
          setRates(liveCats);
        }
      } catch (err) {
        if (!silent) {
          setError(extractErrorMessage(err, t('agent.failedLoadAgent')));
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

  useEffect(() => {
    if (isDemo) return undefined;
    const timer = setInterval(() => {
      if (document.visibilityState === 'visible') {
        void loadData({ silent: true });
      }
    }, 12000);
    const onFocus = () => void loadData({ silent: true });
    window.addEventListener('focus', onFocus);
    return () => {
      clearInterval(timer);
      window.removeEventListener('focus', onFocus);
    };
  }, [isDemo, loadData]);

  const handleAvailabilityChange = async (availability) => {
    if (isDemo) {
      const state = getDemoState();
      const agent = state.users.find((u) => u._id === user._id);
      if (agent) agent.availability = availability;
      saveDemoState(state);
      await loadData({ silent: true });
      return;
    }
    await api.patch('/agents/availability', { availability });
    await loadData({ silent: true });
  };

  const openVerifyModal = (pickup) => {
    setVerifyError('');
    setVerifyTarget(pickup);
    setVerifyForm({
      actualCategory: pickup.wasteCategory,
      verifiedWeight: String(pickup.estimatedWeight || ''),
      remarks: '',
    });
  };

  const handleVerifySubmit = async (e) => {
    e.preventDefault();
    if (!verifyTarget) return;
    setVerifyError('');
    setVerifying(true);

    try {
      const weight = Number(verifyForm.verifiedWeight);
      if (!Number.isFinite(weight) || weight <= 0) {
        setVerifyError(t('agent.invalidWeightErr'));
        setVerifying(false);
        return;
      }

      if (isDemo) {
        const state = getDemoState();
        const target = state.pickups.find((p) => p._id === verifyTarget._id);
        if (!target || target.status !== 'Assigned') {
          throw new Error(t('agent.demoNotAssignedErr'));
        }
        const liveRatesMap = Object.fromEntries(rates.map((c) => [c.name, c]));
        const cat =
          liveRatesMap[verifyForm.actualCategory] ||
          CATEGORY_MAP[verifyForm.actualCategory] ||
          WASTE_CATEGORIES[0];
        const pointsAwarded = Math.round(weight * cat.pointsPerKg);
        const co2Saved = Number((weight * cat.carbonFactorPerKg).toFixed(2));
        const receiptId = `RCP-DEMO-${Math.floor(1000 + Math.random() * 9000)}`;
        const now = new Date().toISOString();

        target.verifiedCategory = verifyForm.actualCategory;
        target.verifiedWeight = weight;
        target.status = 'Collected';
        target.receipt = {
          receiptId,
          issuedAt: now,
          pointsAwarded,
          co2Saved,
          remarks: verifyForm.remarks || t('agent.demoVerifiedRemark'),
        };
        target.trackingHistory.push({
          previousStatus: 'Assigned',
          newStatus: 'Collected',
          timestamp: now,
          updatedByRole: 'agent',
          remarks: verifyForm.remarks || `Verified ${weight} kg ${verifyForm.actualCategory}`,
        });

        const citizenId = target.citizenId?._id || target.citizenId;
        const citizen = state.users.find((u) => u._id === citizenId);
        if (citizen) {
          citizen.ecoPointsBalance = (citizen.ecoPointsBalance || 0) + pointsAwarded;
          citizen.totalPointsEarned = (citizen.totalPointsEarned || 0) + pointsAwarded;
          citizen.totalWeightRecycled = (citizen.totalWeightRecycled || 0) + weight;
          citizen.totalCo2Saved = (citizen.totalCo2Saved || 0) + co2Saved;
          state.transactions.unshift({
            _id: `tx-demo-${Date.now()}`,
            citizenId: citizen._id,
            pickupId: target._id,
            transactionType: 'earn',
            points: pointsAwarded,
            balanceAfter: citizen.ecoPointsBalance,
            description: `Verified ${weight.toFixed(2)} kg ${verifyForm.actualCategory} (${target.requestCode})`,
            createdAt: now,
          });
        }
        saveDemoState(state);

        setGeneratedReceipt({
          receiptId,
          issuedAt: now,
          requestCode: target.requestCode,
          citizen: target.citizenId,
          agent: { name: user.name },
          wasteCategory: verifyForm.actualCategory,
          verifiedWeight: weight,
          pointsAwarded,
          co2Saved,
        });
        setVerifyTarget(null);
        await loadData({ silent: true });
        return;
      }

      const res = await api.post(`/pickups/${verifyTarget._id}/verify`, {
        actualCategory: verifyForm.actualCategory,
        verifiedWeight: weight,
        remarks: verifyForm.remarks,
      });

      setGeneratedReceipt(res.data?.data?.receipt || null);
      setVerifyTarget(null);
      await loadData({ silent: true });
    } catch (err) {
      setVerifyError(extractErrorMessage(err, t('agent.failedVerifyWeight')));
    } finally {
      setVerifying(false);
    }
  };

  const handleRejectSubmit = async (e) => {
    e.preventDefault();
    if (!rejectTarget) return;
    setRejectError('');
    setActionMessage('');
    setRejecting(true);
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
            updatedByRole: 'agent',
            remarks: rejectReason.trim() || 'Marked unable by agent',
          });
          saveDemoState(state);
        }
        setActionMessage(t('agent.rejectedLiveMsg', { code: rejectTarget.requestCode }));
        setRejectTarget(null);
        setRejectReason('');
        await loadData({ silent: true });
        return;
      }

      await api.patch(`/pickups/${rejectTarget._id}/status`, {
        status: 'Rejected',
        remarks: rejectReason.trim(),
      });
      setActionMessage(t('agent.rejectedLiveMsg', { code: rejectTarget.requestCode }));
      setRejectTarget(null);
      setRejectReason('');
      await loadData({ silent: true });
    } catch (err) {
      setRejectError(extractErrorMessage(err, t('agent.failedReject')));
    } finally {
      setRejecting(false);
    }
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

  const pendingPickups = pickups.filter((p) => p.status === 'Assigned');
  const completedPickups = pickups.filter((p) => ['Collected', 'Recycled'].includes(p.status));

  return (
    <DashboardLayout
      title={t('agent.title', { name: user?.name || t('agent.defaultName') })}
      subtitle={t('agent.subtitle')}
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

      {loading ? (
        <DashboardSkeleton />
      ) : (
        <Routes>
          <Route
            index
            element={
              <div className="space-y-6">
                <div className="flex flex-wrap items-center justify-between gap-3 bg-white p-4 rounded-2xl border border-emerald-100">
                  <div>
                    <p className="text-sm font-bold text-slate-900">{t('agent.dispatchTitle')}</p>
                    <p className="text-xs text-slate-500">{t('agent.dispatchSub')}</p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {['available', 'busy', 'offline'].map((status) => (
                      <Button
                        key={status}
                        size="sm"
                        variant={summary.availability === status ? 'primary' : 'secondary'}
                        onClick={() => handleAvailabilityChange(status)}
                      >
                        {translateAvailability(status)}
                      </Button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  <StatCard
                    title={t('agent.statAssigned')}
                    value={formatNumber(summary.assignedPickups)}
                    icon={Truck}
                    accent="forest"
                  />
                  <StatCard
                    title={t('agent.statPending')}
                    value={formatNumber(summary.pendingPickups)}
                    icon={Clock}
                    accent="amber"
                  />
                  <StatCard
                    title={t('agent.statCompleted')}
                    value={formatNumber(summary.completedPickups)}
                    icon={CheckCircle2}
                    accent="emerald"
                  />
                  <StatCard
                    title={t('agent.statTodayWeight')}
                    value={formatWeight(summary.dailyCollectionWeight)}
                    subtitle={t('agent.allTime', {
                      weight: formatWeight(summary.totalVerifiedWeight),
                    })}
                    icon={Scale}
                    accent="sky"
                  />
                </div>

                <Card>
                  <h2 className="text-base font-bold text-slate-900 mb-4">
                    {t('agent.pendingQueue')}
                  </h2>
                  {pendingPickups.length === 0 ? (
                    <EmptyState
                      icon={ClipboardCheck}
                      title={t('agent.noPendingTitle')}
                      description={t('agent.noPendingDesc')}
                    />
                  ) : (
                    <div className="space-y-3">
                      {pendingPickups.map((p) => (
                        <div
                          key={p._id}
                          className="p-4 rounded-xl border border-emerald-100 bg-mint-50/40 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                        >
                          <div className="space-y-1 min-w-0">
                            <div className="flex items-center gap-2">
                              <span className="font-bold text-slate-900">{p.requestCode}</span>
                              <StatusBadge status={p.status} />
                            </div>
                            <p className="text-xs text-slate-700">
                              <strong>{p.citizenId?.name}</strong> ({p.citizenId?.phone}) •{' '}
                              {translateCategory(p.wasteCategory)} (~{p.estimatedWeight}{' '}
                              {t('common.kg')})
                            </p>
                            <p className="text-xs text-slate-500">
                              {p.address} • {formatDate(p.pickupDate)} ({p.timeSlot})
                            </p>
                          </div>
                          <div className="flex flex-wrap gap-2 shrink-0">
                            <Button size="sm" onClick={() => openVerifyModal(p)}>
                              <Scale className="h-4 w-4" />
                              {t('agent.verifyCollect')}
                            </Button>
                            <Button
                              size="sm"
                              variant="danger"
                              onClick={() => {
                                setRejectError('');
                                setRejectTarget(p);
                                setRejectReason('');
                              }}
                            >
                              <XCircle className="h-4 w-4" />
                              {t('agent.rejectFlagBtn')}
                            </Button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </Card>
              </div>
            }
          />

          <Route
            path="pickups"
            element={
              <Card className="space-y-4">
                <h2 className="text-lg font-bold text-slate-900">{t('agent.allAssignedTitle')}</h2>
                {pickups.length === 0 ? (
                  <EmptyState icon={Truck} title={t('agent.noAssignedTitle')} />
                ) : (
                  <div className="space-y-3">
                    {pickups.map((p) => (
                      <div
                        key={p._id}
                        className="p-4 rounded-2xl border border-emerald-100 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                      >
                        <div className="space-y-1 text-xs min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="text-sm font-bold text-slate-900">
                              {p.requestCode}
                            </span>
                            <StatusBadge status={p.status} />
                          </div>
                          <p className="text-slate-700">
                            {t('agent.citizenLabel')} <strong>{p.citizenId?.name}</strong> (
                            {p.citizenId?.phone})
                          </p>
                          <p className="text-slate-600">
                            {t('agent.streamLabel')}{' '}
                            <strong>{translateCategory(p.verifiedCategory || p.wasteCategory)}</strong>{' '}
                            • {t('agent.estPrefix')} {p.estimatedWeight} {t('common.kg')}
                            {p.verifiedWeight
                              ? ` • ${t('agent.verifiedPrefix')} ${p.verifiedWeight} ${t('common.kg')}`
                              : ''}
                          </p>
                          <p className="text-slate-500">
                            {p.address} • {formatDate(p.pickupDate)} ({p.timeSlot})
                          </p>
                        </div>

                        <div className="flex flex-wrap gap-2 shrink-0">
                          {p.status === 'Assigned' ? (
                            <>
                              <Button size="sm" onClick={() => openVerifyModal(p)}>
                                {t('agent.verifyWaste')}
                              </Button>
                              <Button
                                size="sm"
                                variant="danger"
                                onClick={() => {
                                  setRejectError('');
                                  setRejectTarget(p);
                                  setRejectReason('');
                                }}
                              >
                                {t('agent.rejectFlagBtn')}
                              </Button>
                            </>
                          ) : p.receipt?.receiptId ? (
                            <Button
                              size="sm"
                              variant="secondary"
                              onClick={() =>
                                setGeneratedReceipt({
                                  receiptId: p.receipt.receiptId,
                                  issuedAt: p.receipt.issuedAt,
                                  requestCode: p.requestCode,
                                  citizen: p.citizenId,
                                  agent: { name: user.name },
                                  wasteCategory: p.verifiedCategory || p.wasteCategory,
                                  verifiedWeight: p.verifiedWeight,
                                  pointsAwarded: p.receipt.pointsAwarded,
                                  co2Saved: p.receipt.co2Saved,
                                })
                              }
                            >
                              <Receipt className="h-4 w-4" />
                              {t('agent.viewReceipt')}
                            </Button>
                          ) : null}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </Card>
            }
          />

          <Route
            path="map"
            element={
              <Card className="space-y-4">
                <div>
                  <h2 className="text-lg font-bold text-slate-900">{t('agent.mapTitle')}</h2>
                  <p className="text-xs text-slate-500">{t('agent.mapSub')}</p>
                </div>
                <PickupMapOverview pickups={pickups} height="h-[380px] sm:h-[460px]" />
              </Card>
            }
          />

          <Route
            path="history"
            element={
              <div className="space-y-6">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <StatCard
                    title={t('agent.statCompleted')}
                    value={formatNumber(
                      performance.collector?.completedPickupCount || completedPickups.length
                    )}
                    icon={CheckCircle2}
                    accent="emerald"
                  />
                  <StatCard
                    title={t('citizen.totalVerifiedWeight')}
                    value={formatWeight(
                      performance.collector?.totalVerifiedWeight || summary.totalVerifiedWeight
                    )}
                    icon={Scale}
                    accent="forest"
                  />
                  <StatCard
                    title={t('agent.completionRate')}
                    value={`${performance.collector?.performanceMetrics?.completionRate ?? 100}%`}
                    icon={ClipboardCheck}
                    accent="sky"
                  />
                </div>

                <Card>
                  <h3 className="text-base font-bold text-slate-900 mb-3">
                    {t('agent.completedHistory')}
                  </h3>
                  {completedPickups.length === 0 ? (
                    <EmptyState icon={History} title={t('agent.noCompletedTitle')} />
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full min-w-[580px] text-sm text-left">
                        <thead>
                          <tr className="border-b border-slate-200 text-xs uppercase text-slate-500">
                            <th className="py-2 pr-4">{t('agent.receiptCol')}</th>
                            <th className="py-2 pr-4">{t('agent.requestCol')}</th>
                            <th className="py-2 pr-4">{t('agent.citizenCol')}</th>
                            <th className="py-2 pr-4">{t('common.category')}</th>
                            <th className="py-2 pr-4">{t('citizen.verifiedWeightCol')}</th>
                            <th className="py-2">{t('common.status')}</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {completedPickups.map((p) => (
                            <tr key={p._id}>
                              <td className="py-2.5 pr-4 font-mono text-xs">
                                {p.receipt?.receiptId || '—'}
                              </td>
                              <td className="py-2.5 pr-4 font-semibold">{p.requestCode}</td>
                              <td className="py-2.5 pr-4">{p.citizenId?.name}</td>
                              <td className="py-2.5 pr-4">
                                {translateCategory(p.verifiedCategory || p.wasteCategory)}
                              </td>
                              <td className="py-2.5 pr-4">{formatWeight(p.verifiedWeight)}</td>
                              <td className="py-2.5">
                                <StatusBadge status={p.status} />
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

      {/* Verify Collection Modal */}
      <Modal
        open={Boolean(verifyTarget)}
        onClose={() => setVerifyTarget(null)}
        title={t('agent.verifyModalTitle', { code: verifyTarget?.requestCode || '' })}
      >
        {verifyTarget && (
          <form onSubmit={handleVerifySubmit} className="space-y-4">
            {verifyError && <Alert type="error">{verifyError}</Alert>}

            <div className="p-3 rounded-xl bg-mint-50 border border-emerald-100 text-xs space-y-1">
              <p>
                <strong>{t('agent.citizenLabel')}</strong> {verifyTarget.citizenId?.name} (
                {verifyTarget.citizenId?.phone})
              </p>
              <p>
                <strong>{t('agent.addressLabel')}</strong> {verifyTarget.address}
              </p>
              <p>
                <strong>{t('agent.citizenEstimate')}</strong>{' '}
                {translateCategory(verifyTarget.wasteCategory)} (~{verifyTarget.estimatedWeight}{' '}
                {t('common.kg')})
              </p>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {t('agent.verifiedCategory')}
              </label>
              <select
                value={verifyForm.actualCategory}
                onChange={(e) => setVerifyForm((f) => ({ ...f, actualCategory: e.target.value }))}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm bg-white"
              >
                {rates.map((c) => (
                  <option key={c.name} value={c.name}>
                    {translateCategory(c.name)} ({c.pointsPerKg} {t('common.ptsPerKg')})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {t('agent.actualWeight')}
              </label>
              <input
                type="number"
                step="0.05"
                min="0.05"
                required
                value={verifyForm.verifiedWeight}
                onChange={(e) => setVerifyForm((f) => ({ ...f, verifiedWeight: e.target.value }))}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {t('agent.collectionRemarks')}
              </label>
              <textarea
                rows={2}
                value={verifyForm.remarks}
                onChange={(e) => setVerifyForm((f) => ({ ...f, remarks: e.target.value }))}
                placeholder={t('agent.remarksPh')}
                className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm"
              />
            </div>

            <Button type="submit" loading={verifying} className="w-full">
              {t('agent.confirmCollectionBtn')}
            </Button>
          </form>
        )}
      </Modal>

      {/* Reject / Unable Modal */}
      <Modal
        open={Boolean(rejectTarget)}
        onClose={() => setRejectTarget(null)}
        title={t('agent.rejectModalTitle', { code: rejectTarget?.requestCode || '' })}
      >
        {rejectTarget && (
          <form onSubmit={handleRejectSubmit} className="space-y-4">
            {rejectError && <Alert type="error">{rejectError}</Alert>}
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {t('agent.rejectReasonLabel')}
              </label>
              <textarea
                rows={3}
                required
                value={rejectReason}
                onChange={(e) => setRejectReason(e.target.value)}
                placeholder={t('agent.rejectReasonPh')}
                className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm"
              />
            </div>
            <Button type="submit" variant="danger" loading={rejecting} className="w-full">
              {t('agent.confirmRejectBtn')}
            </Button>
          </form>
        )}
      </Modal>

      {/* Digital Receipt Modal */}
      <Modal
        open={Boolean(generatedReceipt)}
        onClose={() => setGeneratedReceipt(null)}
        title={t('agent.receiptModalTitle')}
      >
        {generatedReceipt && (
          <div className="space-y-4 text-sm">
            <div className="p-4 rounded-2xl bg-mint-50 border border-emerald-200 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-slate-500">{t('agent.receiptId')}</span>
                <span className="font-mono font-bold text-forest-900">
                  {generatedReceipt.receiptId}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-slate-500">
                  {t('agent.pickupRequest')}
                </span>
                <span className="font-semibold">{generatedReceipt.requestCode}</span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-slate-500">{t('agent.citizenCol')}</span>
                <span>{generatedReceipt.citizen?.name}</span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-slate-500">{t('agent.verifiedBy')}</span>
                <span>{generatedReceipt.agent?.name}</span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-slate-500">{t('common.category')}</span>
                <span>{translateCategory(generatedReceipt.wasteCategory)}</span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-slate-500">
                  {t('citizen.verifiedWeightCol')}
                </span>
                <strong>{formatWeight(generatedReceipt.verifiedWeight)}</strong>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-slate-500">
                  {t('agent.ecoPointsCredited')}
                </span>
                <strong className="text-emerald-700">
                  +{generatedReceipt.pointsAwarded} {t('common.pts')}
                </strong>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-slate-500">{t('agent.co2Savings')}</span>
                <strong>{formatCo2(generatedReceipt.co2Saved)}</strong>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-slate-500">{t('agent.issuedAt')}</span>
                <span className="text-xs">{formatDateTime(generatedReceipt.issuedAt)}</span>
              </div>
            </div>
            <Button className="w-full" onClick={() => setGeneratedReceipt(null)}>
              {t('common.done')}
            </Button>
          </div>
        )}
      </Modal>
    </DashboardLayout>
  );
}
