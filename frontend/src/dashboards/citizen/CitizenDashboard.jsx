import { useCallback, useEffect, useState } from 'react';
import { Route, Routes, useNavigate } from 'react-router-dom';
import {
  Award,
  Bell,
  CalendarPlus,
  Camera,
  FileBarChart2,
  LayoutDashboard,
  Leaf,
  MapPin,
  Package,
  Recycle,
  Truck,
  User,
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
import WasteScannerPanel from '../../features/waste-scanner/WasteScannerPanel';
import LocationPickerMap from '../../features/pickup-booking/LocationPickerMap';
import PickupTimeline from '../../features/tracking/PickupTimeline';
import PickupMapOverview from '../../features/tracking/PickupMapOverview';
import RewardsWalletPanel from '../../features/rewards/RewardsWalletPanel';
import NotificationsPanel from '../../features/notifications/NotificationsPanel';
import api from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { getDemoState, saveDemoState } from '../../services/demoStore';
import {
  DEFAULT_MAP_CENTER,
  PICKUP_TIME_SLOTS,
  WASTE_CATEGORIES,
} from '../../utils/constants';
import {
  extractErrorMessage,
  formatCo2,
  formatDate,
  formatNumber,
  formatWeight,
} from '../../utils/formatters';

const NAV_ITEMS = [
  { to: '/citizen', label: 'Overview', icon: LayoutDashboard, end: true },
  { to: '/citizen/scanner', label: 'AI Waste Scanner', icon: Camera },
  { to: '/citizen/book', label: 'Book Pickup', icon: CalendarPlus },
  { to: '/citizen/pickups', label: 'My Pickups & Tracking', icon: Truck },
  { to: '/citizen/wallet', label: 'Eco-Points Wallet', icon: Award },
  { to: '/citizen/report', label: 'Impact Report', icon: FileBarChart2 },
  { to: '/citizen/notifications', label: 'Notifications', icon: Bell },
  { to: '/citizen/profile', label: 'Profile', icon: User },
];

export default function CitizenDashboard() {
  const { user, isDemo, refreshUser } = useAuth();
  const navigate = useNavigate();

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [summary, setSummary] = useState({});
  const [pickups, setPickups] = useState([]);
  const [wallet, setWallet] = useState({});
  const [transactions, setTransactions] = useState([]);
  const [vouchers, setVouchers] = useState([]);
  const [rates, setRates] = useState(WASTE_CATEGORIES);
  const [notifications, setNotifications] = useState([]);
  const [selectedPickup, setSelectedPickup] = useState(null);

  // Booking form state
  const [booking, setBooking] = useState({
    wasteCategory: 'Plastic',
    estimatedWeight: '2.5',
    pickupDate: new Date(Date.now() + 86400000).toISOString().split('T')[0],
    timeSlot: PICKUP_TIME_SLOTS[0],
    address: user?.address || '',
    lat: DEFAULT_MAP_CENTER[0],
    lng: DEFAULT_MAP_CENTER[1],
    additionalInstructions: '',
    aiScanId: null,
  });
  const [bookingLoading, setBookingLoading] = useState(false);
  const [bookingMessage, setBookingMessage] = useState('');
  const [bookingError, setBookingError] = useState('');

  // Profile form state
  const [profileForm, setProfileForm] = useState({
    name: user?.name || '',
    phone: user?.phone || '',
    address: user?.address || '',
  });
  const [profileMsg, setProfileMsg] = useState('');

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      if (isDemo) {
        const state = getDemoState();
        const demoCitizen = state.users.find((u) => u._id === user._id) || state.users[0];
        const myPickups = state.pickups.filter(
          (p) => (p.citizenId?._id || p.citizenId) === demoCitizen._id
        );
        const myTx = state.transactions.filter((t) => t.citizenId === demoCitizen._id);
        const myNotifs = state.notifications.filter((n) => n.userId === demoCitizen._id);

        setSummary({
          ecoPointsBalance: demoCitizen.ecoPointsBalance,
          totalPointsEarned: demoCitizen.totalPointsEarned,
          totalWeightRecycled: demoCitizen.totalWeightRecycled,
          totalCo2Saved: demoCitizen.totalCo2Saved,
          activePickups: myPickups.filter((p) => ['Requested', 'Assigned'].includes(p.status)).length,
        });
        setPickups(myPickups);
        setWallet({
          ecoPointsBalance: demoCitizen.ecoPointsBalance,
          totalPointsEarned: demoCitizen.totalPointsEarned,
          totalPointsRedeemed: myTx
            .filter((t) => t.transactionType === 'redeem')
            .reduce((acc, t) => acc + Math.abs(t.points), 0),
          totalWeightRecycled: demoCitizen.totalWeightRecycled,
          totalCo2Saved: demoCitizen.totalCo2Saved,
        });
        setTransactions(myTx);
        setVouchers(state.vouchers);
        setRates(state.categories);
        setNotifications(myNotifs);
        return;
      }

      const [dashRes, pickupRes, walletRes, txRes, voucherRes, notifRes] = await Promise.all([
        api.get('/citizens/dashboard'),
        api.get('/pickups/my?limit=50'),
        api.get('/rewards/wallet'),
        api.get('/rewards/transactions?limit=50'),
        api.get('/rewards/vouchers'),
        api.get('/notifications'),
      ]);

      setSummary(dashRes.data?.data?.summary || {});
      setPickups(pickupRes.data?.data?.pickups || []);
      setWallet(walletRes.data?.data?.wallet || {});
      setRates(walletRes.data?.data?.rates || WASTE_CATEGORIES);
      setTransactions(txRes.data?.data?.transactions || []);
      setVouchers(voucherRes.data?.data?.vouchers || []);
      setNotifications(notifRes.data?.data?.notifications || []);
    } catch (err) {
      setError(extractErrorMessage(err, 'Unable to load citizen workspace.'));
    } finally {
      setLoading(false);
    }
  }, [isDemo, user?._id]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleBookPickup = async (e) => {
    e.preventDefault();
    setBookingError('');
    setBookingMessage('');
    setBookingLoading(true);
    try {
      if (isDemo) {
        const state = getDemoState();
        const newPickup = {
          _id: `pkp-demo-${Date.now()}`,
          requestCode: `PKP-DEMO-${Math.floor(1000 + Math.random() * 9000)}`,
          citizenId: { _id: user._id, name: user.name, email: user.email, phone: user.phone },
          assignedAgentId: null,
          wasteCategory: booking.wasteCategory,
          verifiedCategory: null,
          estimatedWeight: Number(booking.estimatedWeight),
          verifiedWeight: null,
          pickupDate: booking.pickupDate,
          timeSlot: booking.timeSlot,
          address: booking.address,
          lat: Number(booking.lat),
          lng: Number(booking.lng),
          additionalInstructions: booking.additionalInstructions,
          status: 'Requested',
          trackingHistory: [
            {
              previousStatus: null,
              newStatus: 'Requested',
              timestamp: new Date().toISOString(),
              updatedByRole: 'citizen',
              remarks: booking.additionalInstructions || 'Pickup booked in Demo Mode',
            },
          ],
          createdAt: new Date().toISOString(),
        };
        state.pickups.unshift(newPickup);
        saveDemoState(state);
        setBookingMessage(`Demo pickup ${newPickup.requestCode} created!`);
        await loadData();
        return;
      }

      const res = await api.post('/pickups', {
        ...booking,
        estimatedWeight: Number(booking.estimatedWeight),
        lat: Number(booking.lat),
        lng: Number(booking.lng),
      });
      setBookingMessage(
        `Pickup ${res.data?.data?.pickup?.requestCode} scheduled! Awaiting agent assignment.`
      );
      setBooking((b) => ({ ...b, additionalInstructions: '', aiScanId: null }));
      await loadData();
    } catch (err) {
      setBookingError(extractErrorMessage(err, 'Failed to submit pickup request.'));
    } finally {
      setBookingLoading(false);
    }
  };

  const handleRedeemVoucher = async (voucher) => {
    if (isDemo) {
      const state = getDemoState();
      const citizen = state.users.find((u) => u._id === user._id);
      if (!citizen || citizen.ecoPointsBalance < voucher.pointsCost) {
        throw new Error('Insufficient Eco-Points balance.');
      }
      citizen.ecoPointsBalance -= voucher.pointsCost;
      const targetVoucher = state.vouchers.find((v) => v._id === voucher._id);
      if (targetVoucher && targetVoucher.remainingStock > 0) {
        targetVoucher.remainingStock -= 1;
      }
      const couponCode = `ECO-DEMO-${Math.floor(1000 + Math.random() * 9000)}`;
      state.transactions.unshift({
        _id: `tx-demo-${Date.now()}`,
        citizenId: user._id,
        voucherId: voucher._id,
        transactionType: 'redeem',
        points: -voucher.pointsCost,
        balanceAfter: citizen.ecoPointsBalance,
        description: `Redeemed ${voucher.title}`,
        couponCode,
        createdAt: new Date().toISOString(),
      });
      saveDemoState(state);
      await loadData();
      return { couponCode };
    }

    try {
      const res = await api.post('/rewards/redeem', {
        voucherId: voucher._id,
        idempotencyKey: `${user._id}-${voucher._id}-${Date.now()}`,
      });
      await Promise.all([loadData(), refreshUser()]);
      return res.data.data;
    } catch (err) {
      throw new Error(extractErrorMessage(err, 'Redemption failed.'));
    }
  };

  const handleMarkNotifRead = async (id) => {
    if (isDemo) {
      const state = getDemoState();
      const target = state.notifications.find((n) => n._id === id);
      if (target) target.read = true;
      saveDemoState(state);
      await loadData();
      return;
    }
    await api.patch(`/notifications/${id}/read`);
    await loadData();
  };

  const handleMarkAllRead = async () => {
    if (isDemo) {
      const state = getDemoState();
      state.notifications.forEach((n) => {
        if (n.userId === user._id) n.read = true;
      });
      saveDemoState(state);
      await loadData();
      return;
    }
    await api.patch('/notifications/read-all');
    await loadData();
  };

  const handleProfileSave = async (e) => {
    e.preventDefault();
    setProfileMsg('');
    if (isDemo) {
      const state = getDemoState();
      const citizen = state.users.find((u) => u._id === user._id);
      if (citizen) {
        citizen.name = profileForm.name;
        citizen.phone = profileForm.phone;
        citizen.address = profileForm.address;
      }
      saveDemoState(state);
      setProfileMsg('Demo profile updated locally.');
      return;
    }
    await api.put('/citizens/profile', profileForm);
    await refreshUser();
    setProfileMsg('Profile updated in MongoDB.');
  };

  const handleScannerSelect = (category, scanId) => {
    setBooking((b) => ({ ...b, wasteCategory: category, aiScanId: scanId }));
    navigate('/citizen/book');
  };

  return (
    <DashboardLayout
      title={`Welcome, ${user?.name || 'Citizen'}`}
      subtitle="Scan recyclables, schedule doorstep pickups, and track Eco-Points"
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
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  <StatCard
                    title="Eco-Points Balance"
                    value={formatNumber(summary.ecoPointsBalance)}
                    subtitle={`Earned: ${formatNumber(summary.totalPointsEarned)} pts`}
                    icon={Award}
                    accent="emerald"
                  />
                  <StatCard
                    title="Waste Recycled"
                    value={formatWeight(summary.totalWeightRecycled)}
                    subtitle="Verified weight only"
                    icon={Recycle}
                    accent="forest"
                  />
                  <StatCard
                    title="CO2 Emissions Saved"
                    value={formatCo2(summary.totalCo2Saved)}
                    subtitle="Documented carbon impact"
                    icon={Leaf}
                    accent="sky"
                  />
                  <StatCard
                    title="Active Pickups"
                    value={formatNumber(summary.activePickups)}
                    subtitle="Requested or assigned"
                    icon={Truck}
                    accent="amber"
                  />
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                  <Card className="lg:col-span-7">
                    <div className="flex items-center justify-between mb-4">
                      <h2 className="text-base font-bold text-slate-900">Recent Pickup Activity</h2>
                      <Button size="sm" variant="secondary" onClick={() => navigate('/citizen/book')}>
                        + Book Pickup
                      </Button>
                    </div>
                    {pickups.length === 0 ? (
                      <EmptyState
                        icon={Package}
                        title="No pickups scheduled yet"
                        description="Use the AI Waste Scanner or book your first doorstep collection."
                        action={
                          <Button size="sm" onClick={() => navigate('/citizen/scanner')}>
                            Open AI Scanner
                          </Button>
                        }
                      />
                    ) : (
                      <div className="space-y-3">
                        {pickups.slice(0, 5).map((p) => (
                          <div
                            key={p._id}
                            className="p-3.5 rounded-xl border border-slate-100 bg-mint-50/40 flex flex-wrap items-center justify-between gap-3"
                          >
                            <div>
                              <div className="flex items-center gap-2">
                                <span className="font-bold text-sm text-slate-900">
                                  {p.requestCode}
                                </span>
                                <StatusBadge status={p.status} />
                              </div>
                              <p className="text-xs text-slate-600 mt-0.5">
                                {p.verifiedCategory || p.wasteCategory} •{' '}
                                {p.verifiedWeight
                                  ? `${p.verifiedWeight} kg verified`
                                  : `${p.estimatedWeight} kg est.`}{' '}
                                • {formatDate(p.pickupDate)}
                              </p>
                            </div>
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => setSelectedPickup(p)}
                            >
                              Track
                            </Button>
                          </div>
                        ))}
                      </div>
                    )}
                  </Card>

                  <Card className="lg:col-span-5 space-y-4">
                    <h2 className="text-base font-bold text-slate-900">Quick Actions</h2>
                    <div className="grid grid-cols-1 gap-3">
                      <button
                        type="button"
                        onClick={() => navigate('/citizen/scanner')}
                        className="p-4 rounded-xl border border-emerald-200 bg-mint-50 hover:bg-emerald-100/60 text-left transition-colors"
                      >
                        <p className="text-sm font-bold text-forest-900">AI Waste Scanner</p>
                        <p className="text-xs text-slate-600 mt-0.5">
                          Identify Plastic, Paper, Metal, Glass, E-Waste, or Organic from a photo.
                        </p>
                      </button>
                      <button
                        type="button"
                        onClick={() => navigate('/citizen/book')}
                        className="p-4 rounded-xl border border-emerald-200 bg-mint-50 hover:bg-emerald-100/60 text-left transition-colors"
                      >
                        <p className="text-sm font-bold text-forest-900">Schedule Doorstep Pickup</p>
                        <p className="text-xs text-slate-600 mt-0.5">
                          Pin your location on OpenStreetMap and select a convenient time slot.
                        </p>
                      </button>
                      <button
                        type="button"
                        onClick={() => navigate('/citizen/wallet')}
                        className="p-4 rounded-xl border border-emerald-200 bg-mint-50 hover:bg-emerald-100/60 text-left transition-colors"
                      >
                        <p className="text-sm font-bold text-forest-900">Redeem Eco-Points</p>
                        <p className="text-xs text-slate-600 mt-0.5">
                          Browse partner vouchers and generate instant coupon codes.
                        </p>
                      </button>
                    </div>
                  </Card>
                </div>
              </div>
            }
          />

          <Route
            path="scanner"
            element={<WasteScannerPanel onSelectCategoryForPickup={handleScannerSelect} />}
          />

          <Route
            path="book"
            element={
              <Card className="max-w-3xl">
                <h2 className="text-lg font-bold text-slate-900 mb-1">Book Doorstep Pickup</h2>
                <p className="text-xs text-slate-500 mb-5">
                  Points are awarded after a collection agent verifies the actual weight on site.
                </p>

                {bookingMessage && (
                  <Alert type="success" className="mb-4">
                    {bookingMessage}
                  </Alert>
                )}
                {bookingError && (
                  <Alert type="error" className="mb-4">
                    {bookingError}
                  </Alert>
                )}

                <form onSubmit={handleBookPickup} className="space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Waste Category
                      </label>
                      <select
                        value={booking.wasteCategory}
                        onChange={(e) =>
                          setBooking((b) => ({ ...b, wasteCategory: e.target.value }))
                        }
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
                        Estimated Weight (kg)
                      </label>
                      <input
                        type="number"
                        step="0.1"
                        min="0.1"
                        max="1000"
                        required
                        value={booking.estimatedWeight}
                        onChange={(e) =>
                          setBooking((b) => ({ ...b, estimatedWeight: e.target.value }))
                        }
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Pickup Date
                      </label>
                      <input
                        type="date"
                        required
                        value={booking.pickupDate}
                        onChange={(e) =>
                          setBooking((b) => ({ ...b, pickupDate: e.target.value }))
                        }
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Time Slot
                      </label>
                      <select
                        value={booking.timeSlot}
                        onChange={(e) => setBooking((b) => ({ ...b, timeSlot: e.target.value }))}
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm bg-white"
                      >
                        {PICKUP_TIME_SLOTS.map((slot) => (
                          <option key={slot} value={slot}>
                            {slot}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Pickup Address
                    </label>
                    <input
                      type="text"
                      required
                      value={booking.address}
                      onChange={(e) => setBooking((b) => ({ ...b, address: e.target.value }))}
                      placeholder="Apartment, Street, Landmark, City"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                      Pin Pickup Location (Leaflet &amp; OpenStreetMap)
                    </label>
                    <LocationPickerMap
                      lat={booking.lat}
                      lng={booking.lng}
                      onChange={(lat, lng) => setBooking((b) => ({ ...b, lat, lng }))}
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Additional Instructions (Optional)
                    </label>
                    <textarea
                      rows={2}
                      value={booking.additionalInstructions}
                      onChange={(e) =>
                        setBooking((b) => ({ ...b, additionalInstructions: e.target.value }))
                      }
                      placeholder="Gate code, floor number, or handling note"
                      className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm"
                    />
                  </div>

                  <Button type="submit" loading={bookingLoading} className="w-full">
                    <MapPin className="h-4 w-4" />
                    Submit Pickup Request
                  </Button>
                </form>
              </Card>
            }
          />

          <Route
            path="pickups"
            element={
              <div className="space-y-6">
                <Card>
                  <h2 className="text-lg font-bold text-slate-900 mb-4">
                    My Pickup Requests &amp; Live Tracking
                  </h2>
                  {pickups.length === 0 ? (
                    <EmptyState
                      icon={Truck}
                      title="No pickup requests found"
                      description="Schedule a waste pickup to monitor its 4-stage lifecycle here."
                    />
                  ) : (
                    <div className="space-y-4">
                      {pickups.map((p) => (
                        <div
                          key={p._id}
                          className="p-4 rounded-2xl border border-emerald-100 bg-white space-y-3"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex items-center gap-2.5">
                              <span className="font-bold text-slate-900">{p.requestCode}</span>
                              <StatusBadge status={p.status} />
                            </div>
                            <Button
                              size="sm"
                              variant="secondary"
                              onClick={() => setSelectedPickup(p)}
                            >
                              View Timeline &amp; Receipt
                            </Button>
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 text-xs text-slate-600">
                            <div>
                              <span className="text-slate-400 block">Category</span>
                              <strong className="text-slate-800">
                                {p.verifiedCategory || p.wasteCategory}
                              </strong>
                            </div>
                            <div>
                              <span className="text-slate-400 block">Weight</span>
                              <strong className="text-slate-800">
                                {p.verifiedWeight
                                  ? `${p.verifiedWeight} kg (verified)`
                                  : `${p.estimatedWeight} kg (est.)`}
                              </strong>
                            </div>
                            <div>
                              <span className="text-slate-400 block">Scheduled</span>
                              <strong className="text-slate-800">
                                {formatDate(p.pickupDate)} ({p.timeSlot})
                              </strong>
                            </div>
                            <div>
                              <span className="text-slate-400 block">Assigned Agent</span>
                              <strong className="text-slate-800">
                                {p.assignedAgentId?.name || 'Pending Assignment'}
                              </strong>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </Card>

                <Card>
                  <h3 className="text-base font-bold text-slate-900 mb-3">
                    Saved Pickup Locations Map
                  </h3>
                  <PickupMapOverview pickups={pickups} height="h-72" />
                </Card>
              </div>
            }
          />

          <Route
            path="wallet"
            element={
              <RewardsWalletPanel
                wallet={wallet}
                transactions={transactions}
                vouchers={vouchers}
                rates={rates}
                onRedeem={handleRedeemVoucher}
              />
            }
          />

          <Route
            path="report"
            element={
              <Card className="space-y-5">
                <div>
                  <h2 className="text-lg font-bold text-slate-900">
                    Environmental Contribution Report
                  </h2>
                  <p className="text-xs text-slate-500">
                    Audited summary of your verified recycling activity and carbon savings.
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div className="p-4 rounded-xl bg-mint-50 border border-emerald-200">
                    <p className="text-xs text-slate-500">Total Verified Weight</p>
                    <p className="text-2xl font-bold text-forest-900 mt-1">
                      {formatWeight(wallet.totalWeightRecycled)}
                    </p>
                  </div>
                  <div className="p-4 rounded-xl bg-mint-50 border border-emerald-200">
                    <p className="text-xs text-slate-500">Total CO2e Avoided</p>
                    <p className="text-2xl font-bold text-forest-900 mt-1">
                      {formatCo2(wallet.totalCo2Saved)}
                    </p>
                  </div>
                  <div className="p-4 rounded-xl bg-mint-50 border border-emerald-200">
                    <p className="text-xs text-slate-500">Completed Pickups</p>
                    <p className="text-2xl font-bold text-forest-900 mt-1">
                      {pickups.filter((p) => ['Collected', 'Recycled'].includes(p.status)).length}
                    </p>
                  </div>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-sm text-left">
                    <thead>
                      <tr className="border-b border-slate-200 text-xs uppercase text-slate-500">
                        <th className="py-2 pr-4">Pickup</th>
                        <th className="py-2 pr-4">Material</th>
                        <th className="py-2 pr-4">Verified Weight</th>
                        <th className="py-2 pr-4">Points</th>
                        <th className="py-2 pr-4">CO2 Saved</th>
                        <th className="py-2">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {pickups.map((p) => (
                        <tr key={p._id}>
                          <td className="py-2.5 pr-4 font-semibold">{p.requestCode}</td>
                          <td className="py-2.5 pr-4">{p.verifiedCategory || p.wasteCategory}</td>
                          <td className="py-2.5 pr-4">
                            {p.verifiedWeight ? formatWeight(p.verifiedWeight) : 'Pending'}
                          </td>
                          <td className="py-2.5 pr-4 font-semibold text-emerald-700">
                            {p.receipt?.pointsAwarded ? `+${p.receipt.pointsAwarded}` : '—'}
                          </td>
                          <td className="py-2.5 pr-4">
                            {p.receipt?.co2Saved ? formatCo2(p.receipt.co2Saved) : '—'}
                          </td>
                          <td className="py-2.5">
                            <StatusBadge status={p.status} />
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
            path="notifications"
            element={
              <NotificationsPanel
                notifications={notifications}
                onMarkRead={handleMarkNotifRead}
                onMarkAllRead={handleMarkAllRead}
              />
            }
          />

          <Route
            path="profile"
            element={
              <Card className="max-w-xl space-y-4">
                <h2 className="text-lg font-bold text-slate-900">Citizen Profile Management</h2>
                {profileMsg && <Alert type="success">{profileMsg}</Alert>}
                <form onSubmit={handleProfileSave} className="space-y-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Full Name
                    </label>
                    <input
                      type="text"
                      required
                      value={profileForm.name}
                      onChange={(e) => setProfileForm((f) => ({ ...f, name: e.target.value }))}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Phone Number
                    </label>
                    <input
                      type="text"
                      required
                      value={profileForm.phone}
                      onChange={(e) => setProfileForm((f) => ({ ...f, phone: e.target.value }))}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Default Address
                    </label>
                    <input
                      type="text"
                      required
                      value={profileForm.address}
                      onChange={(e) => setProfileForm((f) => ({ ...f, address: e.target.value }))}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
                    />
                  </div>
                  <Button type="submit">Save Profile Changes</Button>
                </form>
              </Card>
            }
          />
        </Routes>
      )}

      {/* Tracking Timeline & Receipt Modal */}
      <Modal
        open={Boolean(selectedPickup)}
        onClose={() => setSelectedPickup(null)}
        title={`Tracking Details — ${selectedPickup?.requestCode || ''}`}
        maxWidth="max-w-2xl"
      >
        {selectedPickup && (
          <div className="space-y-5">
            <PickupTimeline
              status={selectedPickup.status}
              trackingHistory={selectedPickup.trackingHistory}
            />

            {selectedPickup.receipt?.receiptId && (
              <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 space-y-2 text-xs">
                <p className="font-bold text-forest-900 text-sm">
                  Digital Collection Receipt ({selectedPickup.receipt.receiptId})
                </p>
                <div className="grid grid-cols-2 gap-2">
                  <p>Verified Weight: <strong>{formatWeight(selectedPickup.verifiedWeight)}</strong></p>
                  <p>Eco-Points Awarded: <strong>+{selectedPickup.receipt.pointsAwarded} pts</strong></p>
                  <p>CO2 Saved: <strong>{formatCo2(selectedPickup.receipt.co2Saved)}</strong></p>
                  <p>Agent: <strong>{selectedPickup.assignedAgentId?.name || 'Assigned Agent'}</strong></p>
                </div>
              </div>
            )}
          </div>
        )}
      </Modal>
    </DashboardLayout>
  );
}
