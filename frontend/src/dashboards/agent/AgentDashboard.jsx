import { useCallback, useEffect, useState } from 'react';
import { Route, Routes } from 'react-router-dom';
import {
  CheckCircle2,
  ClipboardCheck,
  Clock,
  History,
  LayoutDashboard,
  MapPin,
  Receipt,
  Scale,
  Truck,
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
import api from '../../services/api';
import { useAuth } from '../../context/AuthContext';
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

const NAV_ITEMS = [
  { to: '/agent', label: 'Overview', icon: LayoutDashboard, end: true },
  { to: '/agent/pickups', label: 'Assigned Pickups', icon: Truck },
  { to: '/agent/map', label: 'Collection Map', icon: MapPin },
  { to: '/agent/history', label: 'History & Performance', icon: History },
];

export default function AgentDashboard() {
  const { user, isDemo } = useAuth();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [summary, setSummary] = useState({});
  const [pickups, setPickups] = useState([]);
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

  const loadData = useCallback(async () => {
    setLoading(true);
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

        setSummary({
          assignedPickups: myPickups.length,
          pendingPickups: pending.length,
          completedPickups: completed.length,
          dailyCollectionWeight: totalWeight,
          availability: demoAgent.availability || 'available',
          totalVerifiedWeight: totalWeight,
        });
        setPickups(myPickups);
        setPerformance({
          collector: {
            availability: demoAgent.availability || 'available',
            completedPickupCount: completed.length,
            totalVerifiedWeight: totalWeight,
            performanceMetrics: { completionRate: myPickups.length ? Math.round((completed.length / myPickups.length) * 100) : 100 },
          },
          categoryBreakdown: [],
        });
        return;
      }

      const [dashRes, pickupRes, perfRes] = await Promise.all([
        api.get('/agents/dashboard'),
        api.get('/agents/assigned-pickups'),
        api.get('/agents/performance'),
      ]);

      setSummary(dashRes.data?.data?.summary || {});
      setPickups(pickupRes.data?.data?.pickups || []);
      setPerformance(perfRes.data?.data || { categoryBreakdown: [] });
    } catch (err) {
      setError(extractErrorMessage(err, 'Unable to load agent workspace.'));
    } finally {
      setLoading(false);
    }
  }, [isDemo, user?._id]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleAvailabilityChange = async (availability) => {
    if (isDemo) {
      const state = getDemoState();
      const agent = state.users.find((u) => u._id === user._id);
      if (agent) agent.availability = availability;
      saveDemoState(state);
      await loadData();
      return;
    }
    await api.patch('/agents/availability', { availability });
    await loadData();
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
        setVerifyError('Please enter a valid verified weight greater than 0.');
        setVerifying(false);
        return;
      }

      if (isDemo) {
        const state = getDemoState();
        const target = state.pickups.find((p) => p._id === verifyTarget._id);
        if (!target || target.status !== 'Assigned') {
          throw new Error('Pickup is no longer in Assigned state.');
        }
        const cat = CATEGORY_MAP[verifyForm.actualCategory] || WASTE_CATEGORIES[0];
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
          remarks: verifyForm.remarks || 'Verified at doorstep',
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
        await loadData();
        return;
      }

      const res = await api.post(`/pickups/${verifyTarget._id}/verify`, {
        actualCategory: verifyForm.actualCategory,
        verifiedWeight: weight,
        remarks: verifyForm.remarks,
      });

      setGeneratedReceipt(res.data?.data?.receipt || null);
      setVerifyTarget(null);
      await loadData();
    } catch (err) {
      setVerifyError(extractErrorMessage(err, 'Failed to verify waste collection.'));
    } finally {
      setVerifying(false);
    }
  };

  const pendingPickups = pickups.filter((p) => p.status === 'Assigned');
  const completedPickups = pickups.filter((p) => ['Collected', 'Recycled'].includes(p.status));

  return (
    <DashboardLayout
      title={`Agent Operations — ${user?.name || 'Collector'}`}
      subtitle="Verify doorstep collections, weigh recyclables, and issue digital receipts"
      navItems={NAV_ITEMS}
    >
      {error && (
        <Alert type="error" className="mb-6">
          {error}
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
                    <p className="text-sm font-bold text-slate-900">Dispatch Availability</p>
                    <p className="text-xs text-slate-500">
                      Let administrators know if you are ready for new pickup assignments.
                    </p>
                  </div>
                  <div className="flex gap-2">
                    {['available', 'busy', 'offline'].map((status) => (
                      <Button
                        key={status}
                        size="sm"
                        variant={summary.availability === status ? 'primary' : 'secondary'}
                        onClick={() => handleAvailabilityChange(status)}
                        className="capitalize"
                      >
                        {status}
                      </Button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  <StatCard
                    title="Assigned Pickups"
                    value={formatNumber(summary.assignedPickups)}
                    icon={Truck}
                    accent="forest"
                  />
                  <StatCard
                    title="Pending Verification"
                    value={formatNumber(summary.pendingPickups)}
                    icon={Clock}
                    accent="amber"
                  />
                  <StatCard
                    title="Completed Pickups"
                    value={formatNumber(summary.completedPickups)}
                    icon={CheckCircle2}
                    accent="emerald"
                  />
                  <StatCard
                    title="Today's Weight"
                    value={formatWeight(summary.dailyCollectionWeight)}
                    subtitle={`All-time: ${formatWeight(summary.totalVerifiedWeight)}`}
                    icon={Scale}
                    accent="sky"
                  />
                </div>

                <Card>
                  <h2 className="text-base font-bold text-slate-900 mb-4">
                    Pending Collection Queue
                  </h2>
                  {pendingPickups.length === 0 ? (
                    <EmptyState
                      icon={ClipboardCheck}
                      title="No pending pickups right now"
                      description="New pickups assigned to you by an administrator will appear here."
                    />
                  ) : (
                    <div className="space-y-3">
                      {pendingPickups.map((p) => (
                        <div
                          key={p._id}
                          className="p-4 rounded-xl border border-emerald-100 bg-mint-50/40 flex flex-wrap items-center justify-between gap-4"
                        >
                          <div className="space-y-1">
                            <div className="flex items-center gap-2">
                              <span className="font-bold text-slate-900">{p.requestCode}</span>
                              <StatusBadge status={p.status} />
                            </div>
                            <p className="text-xs text-slate-700">
                              <strong>{p.citizenId?.name}</strong> ({p.citizenId?.phone}) •{' '}
                              {p.wasteCategory} (~{p.estimatedWeight} kg)
                            </p>
                            <p className="text-xs text-slate-500">
                              {p.address} • {formatDate(p.pickupDate)} ({p.timeSlot})
                            </p>
                          </div>
                          <Button size="sm" onClick={() => openVerifyModal(p)}>
                            <Scale className="h-4 w-4" />
                            Verify &amp; Collect
                          </Button>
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
                <h2 className="text-lg font-bold text-slate-900">All Assigned Pickups</h2>
                {pickups.length === 0 ? (
                  <EmptyState icon={Truck} title="No assigned pickups" />
                ) : (
                  <div className="space-y-3">
                    {pickups.map((p) => (
                      <div
                        key={p._id}
                        className="p-4 rounded-2xl border border-emerald-100 flex flex-wrap items-center justify-between gap-4"
                      >
                        <div className="space-y-1 text-xs">
                          <div className="flex items-center gap-2">
                            <span className="text-sm font-bold text-slate-900">
                              {p.requestCode}
                            </span>
                            <StatusBadge status={p.status} />
                          </div>
                          <p className="text-slate-700">
                            Citizen: <strong>{p.citizenId?.name}</strong> ({p.citizenId?.phone})
                          </p>
                          <p className="text-slate-600">
                            Stream: <strong>{p.verifiedCategory || p.wasteCategory}</strong> • Est:{' '}
                            {p.estimatedWeight} kg
                            {p.verifiedWeight ? ` • Verified: ${p.verifiedWeight} kg` : ''}
                          </p>
                          <p className="text-slate-500">
                            {p.address} • {formatDate(p.pickupDate)} ({p.timeSlot})
                          </p>
                        </div>

                        {p.status === 'Assigned' ? (
                          <Button size="sm" onClick={() => openVerifyModal(p)}>
                            Verify Waste
                          </Button>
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
                            View Receipt
                          </Button>
                        ) : null}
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
                  <h2 className="text-lg font-bold text-slate-900">
                    Assigned Pickup Locations (OpenStreetMap)
                  </h2>
                  <p className="text-xs text-slate-500">
                    Click any marker to view citizen details, waste category, and scheduled time
                    slot.
                  </p>
                </div>
                <PickupMapOverview pickups={pickups} height="h-[460px]" />
              </Card>
            }
          />

          <Route
            path="history"
            element={
              <div className="space-y-6">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <StatCard
                    title="Completed Pickups"
                    value={formatNumber(performance.collector?.completedPickupCount || completedPickups.length)}
                    icon={CheckCircle2}
                    accent="emerald"
                  />
                  <StatCard
                    title="Total Verified Weight"
                    value={formatWeight(performance.collector?.totalVerifiedWeight || summary.totalVerifiedWeight)}
                    icon={Scale}
                    accent="forest"
                  />
                  <StatCard
                    title="Completion Rate"
                    value={`${performance.collector?.performanceMetrics?.completionRate ?? 100}%`}
                    icon={ClipboardCheck}
                    accent="sky"
                  />
                </div>

                <Card>
                  <h3 className="text-base font-bold text-slate-900 mb-3">
                    Completed Collection History
                  </h3>
                  {completedPickups.length === 0 ? (
                    <EmptyState icon={History} title="No completed pickups yet" />
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-sm text-left">
                        <thead>
                          <tr className="border-b border-slate-200 text-xs uppercase text-slate-500">
                            <th className="py-2 pr-4">Receipt</th>
                            <th className="py-2 pr-4">Request</th>
                            <th className="py-2 pr-4">Citizen</th>
                            <th className="py-2 pr-4">Category</th>
                            <th className="py-2 pr-4">Verified Weight</th>
                            <th className="py-2">Status</th>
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
                                {p.verifiedCategory || p.wasteCategory}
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
        </Routes>
      )}

      {/* Verify Collection Modal */}
      <Modal
        open={Boolean(verifyTarget)}
        onClose={() => setVerifyTarget(null)}
        title={`Verify Waste Collection — ${verifyTarget?.requestCode || ''}`}
      >
        {verifyTarget && (
          <form onSubmit={handleVerifySubmit} className="space-y-4">
            {verifyError && <Alert type="error">{verifyError}</Alert>}

            <div className="p-3 rounded-xl bg-mint-50 border border-emerald-100 text-xs space-y-1">
              <p>
                <strong>Citizen:</strong> {verifyTarget.citizenId?.name} ({verifyTarget.citizenId?.phone})
              </p>
              <p>
                <strong>Address:</strong> {verifyTarget.address}
              </p>
              <p>
                <strong>Citizen Estimate:</strong> {verifyTarget.wasteCategory} (~
                {verifyTarget.estimatedWeight} kg)
              </p>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Verified Waste Category
              </label>
              <select
                value={verifyForm.actualCategory}
                onChange={(e) => setVerifyForm((f) => ({ ...f, actualCategory: e.target.value }))}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm bg-white"
              >
                {WASTE_CATEGORIES.map((c) => (
                  <option key={c.name} value={c.name}>
                    {c.name} ({c.pointsPerKg} pts/kg)
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Actual Verified Weight (kg)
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
                Collection Remarks
              </label>
              <textarea
                rows={2}
                value={verifyForm.remarks}
                onChange={(e) => setVerifyForm((f) => ({ ...f, remarks: e.target.value }))}
                placeholder="Material cleanliness, sorting notes, etc."
                className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm"
              />
            </div>

            <Button type="submit" loading={verifying} className="w-full">
              Confirm Collection &amp; Issue Receipt
            </Button>
          </form>
        )}
      </Modal>

      {/* Digital Receipt Modal */}
      <Modal
        open={Boolean(generatedReceipt)}
        onClose={() => setGeneratedReceipt(null)}
        title="Digital Collection Receipt"
      >
        {generatedReceipt && (
          <div className="space-y-4 text-sm">
            <div className="p-4 rounded-2xl bg-mint-50 border border-emerald-200 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-500">Receipt ID</span>
                <span className="font-mono font-bold text-forest-900">
                  {generatedReceipt.receiptId}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-500">Pickup Request</span>
                <span className="font-semibold">{generatedReceipt.requestCode}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-500">Citizen</span>
                <span>{generatedReceipt.citizen?.name}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-500">Verified By</span>
                <span>{generatedReceipt.agent?.name}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-500">Category</span>
                <span>{generatedReceipt.wasteCategory}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-500">Verified Weight</span>
                <strong>{formatWeight(generatedReceipt.verifiedWeight)}</strong>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-500">Eco-Points Credited</span>
                <strong className="text-emerald-700">+{generatedReceipt.pointsAwarded} pts</strong>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-500">CO2 Savings</span>
                <strong>{formatCo2(generatedReceipt.co2Saved)}</strong>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-500">Issued At</span>
                <span className="text-xs">{formatDateTime(generatedReceipt.issuedAt)}</span>
              </div>
            </div>
            <Button className="w-full" onClick={() => setGeneratedReceipt(null)}>
              Done
            </Button>
          </div>
        )}
      </Modal>
    </DashboardLayout>
  );
}
