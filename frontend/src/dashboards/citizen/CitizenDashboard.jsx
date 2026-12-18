import { useCallback, useEffect, useMemo, useState } from 'react';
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
import AddressAutocompleteInput from '../../components/ui/AddressAutocompleteInput';
import { DashboardSkeleton } from '../../components/ui/Skeleton';
import WasteScannerPanel from '../../features/waste-scanner/WasteScannerPanel';
import LocationPickerMap from '../../features/pickup-booking/LocationPickerMap';
import PickupTimeline from '../../features/tracking/PickupTimeline';
import PickupMapOverview from '../../features/tracking/PickupMapOverview';
import RewardsWalletPanel from '../../features/rewards/RewardsWalletPanel';
import NotificationsPanel from '../../features/notifications/NotificationsPanel';
import api, { broadcastSync, subscribeSync } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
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

export default function CitizenDashboard() {
  const { user, isDemo, refreshUser } = useAuth();
  const { t, translateCategory } = useLanguage();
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
  const [selectedPickupId, setSelectedPickupId] = useState(null);
  const selectedPickup = useMemo(
    () => pickups.find((p) => p._id === selectedPickupId) || null,
    [pickups, selectedPickupId]
  );

  const hasCoord = (v) => v !== null && v !== undefined && v !== '' && Number.isFinite(Number(v));

  const [booking, setBooking] = useState({
    wasteCategory: 'Plastic',
    estimatedWeight: '2.5',
    pickupDate: new Date(Date.now() + 86400000).toISOString().split('T')[0],
    timeSlot: PICKUP_TIME_SLOTS[0],
    address: user?.address || '',
    lat: hasCoord(user?.lat) ? Number(user.lat) : DEFAULT_MAP_CENTER[0],
    lng: hasCoord(user?.lng) ? Number(user.lng) : DEFAULT_MAP_CENTER[1],
    additionalInstructions: '',
    aiScanId: null,
  });
  const [bookingLoading, setBookingLoading] = useState(false);
  const [bookingMessage, setBookingMessage] = useState('');
  const [bookingError, setBookingError] = useState('');

  const [profileForm, setProfileForm] = useState({
    name: user?.name || '',
    phone: user?.phone || '',
    address: user?.address || '',
    lat: hasCoord(user?.lat) ? Number(user.lat) : null,
    lng: hasCoord(user?.lng) ? Number(user.lng) : null,
    placeId: user?.placeId || null,
  });
  const [profileMsg, setProfileMsg] = useState('');

  useEffect(() => {
    if (!user) return;
    setProfileForm({
      name: user.name || '',
      phone: user.phone || '',
      address: user.address || '',
      lat: hasCoord(user.lat) ? Number(user.lat) : null,
      lng: hasCoord(user.lng) ? Number(user.lng) : null,
      placeId: user.placeId || null,
    });
    setBooking((prev) =>
      prev.address
        ? prev
        : {
            ...prev,
            address: user.address || '',
            lat: hasCoord(user.lat) ? Number(user.lat) : prev.lat,
            lng: hasCoord(user.lng) ? Number(user.lng) : prev.lng,
          }
    );
  }, [user]);

  const unreadNotifCount = useMemo(
    () => notifications.filter((n) => !n.read).length,
    [notifications]
  );

  const navItems = useMemo(
    () => [
      { to: '/citizen', label: t('citizen.navOverview'), icon: LayoutDashboard, end: true },
      { to: '/citizen/scanner', label: t('citizen.navScanner'), icon: Camera },
      { to: '/citizen/book', label: t('citizen.navBook'), icon: CalendarPlus },
      { to: '/citizen/pickups', label: t('citizen.navPickups'), icon: Truck },
      { to: '/citizen/wallet', label: t('citizen.navWallet'), icon: Award },
      { to: '/citizen/report', label: t('citizen.navReport'), icon: FileBarChart2 },
      {
        to: '/citizen/notifications',
        label: t('citizen.navNotifications'),
        icon: Bell,
        badge: unreadNotifCount,
      },
      { to: '/citizen/profile', label: t('citizen.navProfile'), icon: User },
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
          const demoCitizen = state.users.find((u) => u._id === user._id) || state.users[0];
          const myPickups = state.pickups.filter(
            (p) => (p.citizenId?._id || p.citizenId) === demoCitizen._id
          );
          const myTx = state.transactions.filter((tx) => tx.citizenId === demoCitizen._id);
          const myNotifs = state.notifications.filter((n) => n.userId === demoCitizen._id);

          setSummary({
            ecoPointsBalance: demoCitizen.ecoPointsBalance,
            pendingEcoPoints: myTx
              .filter((tx) => tx.transactionType === 'earn' && tx.approvalStatus === 'pending')
              .reduce((acc, tx) => acc + tx.points, 0),
            totalPointsEarned: demoCitizen.totalPointsEarned,
            totalWeightRecycled: demoCitizen.totalWeightRecycled,
            totalCo2Saved: demoCitizen.totalCo2Saved,
            activePickups: myPickups.filter((p) =>
              ['Requested', 'Accepted', 'Assigned', 'On the Way'].includes(p.status)
            ).length,
          });
          setPickups(myPickups);
          setWallet({
            ecoPointsBalance: demoCitizen.ecoPointsBalance,
            totalPointsEarned: demoCitizen.totalPointsEarned,
            totalPointsRedeemed: myTx
              .filter((tx) => tx.transactionType === 'redeem')
              .reduce((acc, tx) => acc + Math.abs(tx.points), 0),
            totalWeightRecycled: demoCitizen.totalWeightRecycled,
            totalCo2Saved: demoCitizen.totalCo2Saved,
          });
          setTransactions(myTx);
          setVouchers(state.vouchers);
          setRates(state.categories?.length ? state.categories : WASTE_CATEGORIES);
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
        setRates(
          walletRes.data?.data?.rates?.length ? walletRes.data.data.rates : WASTE_CATEGORIES
        );
        setTransactions(txRes.data?.data?.transactions || []);
        setVouchers(voucherRes.data?.data?.vouchers || []);
        setNotifications(notifRes.data?.data?.notifications || []);
      } catch (err) {
        if (!silent) {
          setError(extractErrorMessage(err, t('citizen.failedLoadWorkspace')));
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

  // Keep citizen dashboard & open tracking modal synchronized with Admin/Agent updates
  useEffect(() => {
    if (isDemo) return undefined;
    const syncAll = () => {
      void loadData({ silent: true });
      void refreshUser().catch(() => {});
    };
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
  }, [isDemo, loadData, refreshUser]);

  const handleBookPickup = async (e) => {
    e.preventDefault();
    if (bookingLoading) return;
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
              remarks: booking.additionalInstructions || 'Pickup scheduled by citizen',
            },
          ],
          createdAt: new Date().toISOString(),
        };
        state.pickups.unshift(newPickup);
        saveDemoState(state);
        setBookingMessage(t('citizen.demoPickupCreated', { code: newPickup.requestCode }));
        await loadData();
        return;
      }

      const idempotencyKey = `pkp-${user._id}-${Date.now()}-${Math.random()
        .toString(36)
        .slice(2, 7)}`;
      const res = await api.post('/pickups', {
        ...booking,
        estimatedWeight: Number(booking.estimatedWeight),
        lat: Number(booking.lat),
        lng: Number(booking.lng),
        idempotencyKey,
      });
      setBookingMessage(
        t('citizen.pickupScheduledMsg', {
          code: res.data?.data?.pickup?.requestCode || '',
        })
      );
      setBooking((b) => ({ ...b, additionalInstructions: '', aiScanId: null }));
      broadcastSync('pickup-created');
      await loadData({ silent: true });
    } catch (err) {
      setBookingError(extractErrorMessage(err, t('citizen.failedBookPickup')));
    } finally {
      setBookingLoading(false);
    }
  };

  const handleRedeemVoucher = async (voucher) => {
    if (isDemo) {
      const state = getDemoState();
      const citizen = state.users.find((u) => u._id === user._id);
      if (!citizen || citizen.ecoPointsBalance < voucher.pointsCost) {
        throw new Error(t('citizen.insufficientDemoPoints'));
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
        description: voucher.title,
        couponCode,
        createdAt: new Date().toISOString(),
      });
      saveDemoState(state);
      await loadData({ silent: true });
      return { couponCode };
    }

    try {
      const res = await api.post('/rewards/redeem', {
        voucherId: voucher._id,
        idempotencyKey: `${user._id}-${voucher._id}-${Date.now()}`,
      });
      await Promise.all([loadData({ silent: true }), refreshUser()]);
      return res.data.data;
    } catch (err) {
      throw new Error(extractErrorMessage(err, t('citizen.redemptionFailedFallback')));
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
        citizen.lat = profileForm.lat;
        citizen.lng = profileForm.lng;
        citizen.placeId = profileForm.placeId;
      }
      saveDemoState(state);
      setProfileMsg(t('citizen.profileUpdatedDemo'));
      return;
    }
    await api.put('/citizens/profile', {
      name: profileForm.name,
      phone: profileForm.phone,
      address: profileForm.address,
      lat: profileForm.lat,
      lng: profileForm.lng,
      placeId: profileForm.placeId,
    });
    await refreshUser();
    setBooking((prev) => ({
      ...prev,
      address: profileForm.address || prev.address,
      lat: hasCoord(profileForm.lat) ? Number(profileForm.lat) : prev.lat,
      lng: hasCoord(profileForm.lng) ? Number(profileForm.lng) : prev.lng,
    }));
    setProfileMsg(t('citizen.profileUpdatedLive'));
  };

  const handleScannerSelect = (category, scanId) => {
    setBooking((b) => ({ ...b, wasteCategory: category, aiScanId: scanId }));
    navigate('/citizen/book');
  };

  const availableCategories = rates.length > 0 ? rates : WASTE_CATEGORIES;

  return (
    <DashboardLayout
      title={t('citizen.welcomeTitle', {
        name: user?.name || t('citizen.defaultCitizenName'),
      })}
      subtitle={t('citizen.welcomeSub')}
      navItems={navItems}
      onRefresh={() => loadData()}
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
                    title={t('citizen.cardBalance')}
                    value={formatNumber(summary.ecoPointsBalance)}
                    subtitle={
                      Number(summary.pendingEcoPoints || 0) > 0
                        ? t('citizen.pendingPointsBadge', {
                            count: formatNumber(summary.pendingEcoPoints),
                          })
                        : t('citizen.cardEarned', {
                            count: formatNumber(summary.totalPointsEarned),
                          })
                    }
                    icon={Award}
                    accent="emerald"
                  />
                  <StatCard
                    title={t('citizen.cardRecycled')}
                    value={formatWeight(summary.totalWeightRecycled)}
                    subtitle={t('citizen.cardVerifiedOnly')}
                    icon={Recycle}
                    accent="forest"
                  />
                  <StatCard
                    title={t('citizen.cardCo2')}
                    value={formatCo2(summary.totalCo2Saved)}
                    subtitle={t('citizen.cardCo2Sub')}
                    icon={Leaf}
                    accent="sky"
                  />
                  <StatCard
                    title={t('citizen.cardActive')}
                    value={formatNumber(summary.activePickups)}
                    subtitle={t('citizen.cardActiveSub')}
                    icon={Truck}
                    accent="amber"
                  />
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                  <Card className="lg:col-span-7">
                    <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
                      <h2 className="text-base font-bold text-slate-900">
                        {t('citizen.recentActivity')}
                      </h2>
                      <Button size="sm" variant="secondary" onClick={() => navigate('/citizen/book')}>
                        {t('citizen.bookBtn')}
                      </Button>
                    </div>
                    {pickups.length === 0 ? (
                      <EmptyState
                        icon={Package}
                        title={t('citizen.noPickupsTitle')}
                        description={t('citizen.noPickupsDesc')}
                        action={
                          <Button size="sm" onClick={() => navigate('/citizen/scanner')}>
                            {t('citizen.openScanner')}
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
                            <div className="min-w-0">
                              <div className="flex items-center gap-2">
                                <span className="font-bold text-sm text-slate-900">
                                  {p.requestCode}
                                </span>
                                <StatusBadge status={p.status} />
                              </div>
                              <p className="text-xs text-slate-600 mt-0.5">
                                {translateCategory(p.verifiedCategory || p.wasteCategory)} •{' '}
                                {p.verifiedWeight
                                  ? `${p.verifiedWeight} ${t('common.kg')} ${t('citizen.verifiedLabel')}`
                                  : `${p.estimatedWeight} ${t('common.kg')} ${t('citizen.estLabel')}`}{' '}
                                • {formatDate(p.pickupDate)}
                              </p>
                              {p.assignedAgentId?.name && (
                                <p className="text-[11px] text-forest-700 mt-0.5">
                                  {t('citizen.assignedAgent')}: <strong>{p.assignedAgentId.name}</strong>
                                  {p.assignedAgentId.phone ? ` (${p.assignedAgentId.phone})` : ''}
                                </p>
                              )}
                            </div>
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => setSelectedPickupId(p._id)}
                            >
                              {t('citizen.track')}
                            </Button>
                          </div>
                        ))}
                      </div>
                    )}
                  </Card>

                  <Card className="lg:col-span-5 space-y-4">
                    <h2 className="text-base font-bold text-slate-900">
                      {t('citizen.quickActions')}
                    </h2>
                    <div className="grid grid-cols-1 gap-3">
                      <button
                        type="button"
                        onClick={() => navigate('/citizen/scanner')}
                        className="p-4 rounded-xl border border-emerald-200 bg-mint-50 hover:bg-emerald-100/60 text-left transition-colors"
                      >
                        <p className="text-sm font-bold text-forest-900">
                          {t('citizen.qaScannerTitle')}
                        </p>
                        <p className="text-xs text-slate-600 mt-0.5">
                          {t('citizen.qaScannerDesc')}
                        </p>
                      </button>
                      <button
                        type="button"
                        onClick={() => navigate('/citizen/book')}
                        className="p-4 rounded-xl border border-emerald-200 bg-mint-50 hover:bg-emerald-100/60 text-left transition-colors"
                      >
                        <p className="text-sm font-bold text-forest-900">
                          {t('citizen.qaBookTitle')}
                        </p>
                        <p className="text-xs text-slate-600 mt-0.5">{t('citizen.qaBookDesc')}</p>
                      </button>
                      <button
                        type="button"
                        onClick={() => navigate('/citizen/wallet')}
                        className="p-4 rounded-xl border border-emerald-200 bg-mint-50 hover:bg-emerald-100/60 text-left transition-colors"
                      >
                        <p className="text-sm font-bold text-forest-900">
                          {t('citizen.qaWalletTitle')}
                        </p>
                        <p className="text-xs text-slate-600 mt-0.5">
                          {t('citizen.qaWalletDesc')}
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
                <h2 className="text-lg font-bold text-slate-900 mb-1">{t('citizen.bookTitle')}</h2>
                <p className="text-xs text-slate-500 mb-5">{t('citizen.bookSub')}</p>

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
                        {t('citizen.wasteCategory')}
                      </label>
                      <select
                        value={booking.wasteCategory}
                        onChange={(e) =>
                          setBooking((b) => ({ ...b, wasteCategory: e.target.value }))
                        }
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm bg-white"
                      >
                        {availableCategories.map((c) => (
                          <option key={c.name} value={c.name}>
                            {translateCategory(c.name)} ({c.pointsPerKg} {t('common.ptsPerKg')})
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        {t('citizen.estimatedWeight')}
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
                        {t('citizen.pickupDate')}
                      </label>
                      <input
                        type="date"
                        required
                        min={new Date().toISOString().split('T')[0]}
                        value={booking.pickupDate}
                        onChange={(e) =>
                          setBooking((b) => ({ ...b, pickupDate: e.target.value }))
                        }
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        {t('citizen.timeSlot')}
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
                    <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
                      <label className="block text-xs font-semibold text-slate-700">
                        {t('citizen.pickupAddress')}
                      </label>
                      {user?.address && user.address !== booking.address && (
                        <button
                          type="button"
                          onClick={() =>
                            setBooking((b) => ({
                              ...b,
                              address: user.address,
                              lat: hasCoord(user.lat) ? Number(user.lat) : b.lat,
                              lng: hasCoord(user.lng) ? Number(user.lng) : b.lng,
                            }))
                          }
                          className="text-[11px] font-semibold text-emerald-700 hover:underline"
                        >
                          {t('citizen.useSavedAddress')}
                        </button>
                      )}
                    </div>
                    <AddressAutocompleteInput
                      required
                      value={booking.address}
                      onChange={(val) => setBooking((b) => ({ ...b, address: val }))}
                      onPlaceSelect={({ address, lat, lng }) =>
                        setBooking((b) => ({
                          ...b,
                          address,
                          lat: lat ?? b.lat,
                          lng: lng ?? b.lng,
                        }))
                      }
                      placeholder={t('auth.addressPh')}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                      {t('citizen.pinLocationGoogle')}
                    </label>
                    <LocationPickerMap
                      lat={booking.lat}
                      lng={booking.lng}
                      onChange={(lat, lng) => setBooking((b) => ({ ...b, lat, lng }))}
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      {t('citizen.additionalInstructions')}
                    </label>
                    <textarea
                      rows={2}
                      value={booking.additionalInstructions}
                      onChange={(e) =>
                        setBooking((b) => ({ ...b, additionalInstructions: e.target.value }))
                      }
                      placeholder={t('citizen.instructionsPh')}
                      className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm"
                    />
                  </div>

                  <Button type="submit" loading={bookingLoading} className="w-full">
                    <MapPin className="h-4 w-4" />
                    {t('citizen.submitPickup')}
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
                    {t('citizen.myPickupsTitle')}
                  </h2>
                  {pickups.length === 0 ? (
                    <EmptyState
                      icon={Truck}
                      title={t('citizen.noPickupsFound')}
                      description={t('citizen.noPickupsFoundDesc')}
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
                              onClick={() => setSelectedPickupId(p._id)}
                            >
                              {t('citizen.viewTimelineReceipt')}
                            </Button>
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs text-slate-600">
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
                                  ? t('citizen.verifiedWeightLabel', { weight: p.verifiedWeight })
                                  : t('citizen.estWeightLabel', { weight: p.estimatedWeight })}
                              </strong>
                            </div>
                            <div>
                              <span className="text-slate-400 block">
                                {t('citizen.scheduledLabel')}
                              </span>
                              <strong className="text-slate-800">
                                {formatDate(p.pickupDate)} ({p.timeSlot})
                              </strong>
                            </div>
                            <div>
                              <span className="text-slate-400 block">
                                {t('citizen.assignedAgent')}
                              </span>
                              <strong className="text-slate-800">
                                {p.assignedAgentId?.name || t('citizen.pendingAssignment')}
                              </strong>
                              {p.assignedAgentId?.phone && (
                                <span className="block text-[11px] text-slate-500">
                                  {p.assignedAgentId.phone}
                                </span>
                              )}
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </Card>

                <Card>
                  <h3 className="text-base font-bold text-slate-900 mb-3">
                    {t('citizen.savedMapTitle')}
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
                rates={availableCategories}
                onRedeem={handleRedeemVoucher}
              />
            }
          />

          <Route
            path="report"
            element={
              <Card className="space-y-5">
                <div>
                  <h2 className="text-lg font-bold text-slate-900">{t('citizen.reportTitle')}</h2>
                  <p className="text-xs text-slate-500">{t('citizen.reportSub')}</p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div className="p-4 rounded-xl bg-mint-50 border border-emerald-200">
                    <p className="text-xs text-slate-500">{t('citizen.totalVerifiedWeight')}</p>
                    <p className="text-2xl font-bold text-forest-900 mt-1">
                      {formatWeight(wallet.totalWeightRecycled)}
                    </p>
                  </div>
                  <div className="p-4 rounded-xl bg-mint-50 border border-emerald-200">
                    <p className="text-xs text-slate-500">{t('citizen.totalCo2Avoided')}</p>
                    <p className="text-2xl font-bold text-forest-900 mt-1">
                      {formatCo2(wallet.totalCo2Saved)}
                    </p>
                  </div>
                  <div className="p-4 rounded-xl bg-mint-50 border border-emerald-200">
                    <p className="text-xs text-slate-500">{t('citizen.completedPickups')}</p>
                    <p className="text-2xl font-bold text-forest-900 mt-1">
                      {pickups.filter((p) => ['Collected', 'Completed', 'Recycled'].includes(p.status)).length}
                    </p>
                  </div>
                </div>

                {pickups.length === 0 ? (
                  <EmptyState
                    icon={FileBarChart2}
                    title={t('citizen.noPickupsTitle')}
                    description={t('citizen.noPickupsDesc')}
                  />
                ) : (
                  <>
                    <div className="md:hidden space-y-3">
                      {pickups.map((p) => (
                        <div
                          key={p._id}
                          className="p-3.5 rounded-xl border border-emerald-100 bg-mint-50/40 space-y-2 text-xs"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-bold text-slate-900">{p.requestCode}</span>
                            <StatusBadge status={p.status} />
                          </div>
                          <div className="grid grid-cols-2 gap-2">
                            <div>
                              <span className="text-slate-400 block">{t('citizen.materialCol')}</span>
                              <strong className="text-slate-800">
                                {translateCategory(p.verifiedCategory || p.wasteCategory)}
                              </strong>
                            </div>
                            <div>
                              <span className="text-slate-400 block">
                                {t('citizen.verifiedWeightCol')}
                              </span>
                              <strong className="text-slate-800">
                                {p.verifiedWeight
                                  ? formatWeight(p.verifiedWeight)
                                  : t('common.pending')}
                              </strong>
                            </div>
                            <div>
                              <span className="text-slate-400 block">{t('citizen.pointsCol')}</span>
                              <strong className="text-emerald-700">
                                {p.receipt?.pointsAwarded ? `+${p.receipt.pointsAwarded}` : '—'}
                              </strong>
                            </div>
                            <div>
                              <span className="text-slate-400 block">{t('citizen.co2SavedCol')}</span>
                              <strong className="text-slate-800">
                                {p.receipt?.co2Saved ? formatCo2(p.receipt.co2Saved) : '—'}
                              </strong>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>

                    <div className="hidden md:block overflow-x-auto">
                      <table className="w-full min-w-[560px] text-sm text-left">
                        <thead>
                          <tr className="border-b border-slate-200 text-xs uppercase text-slate-500">
                            <th className="py-2 pr-4">{t('citizen.pickupCol')}</th>
                            <th className="py-2 pr-4">{t('citizen.materialCol')}</th>
                            <th className="py-2 pr-4">{t('citizen.verifiedWeightCol')}</th>
                            <th className="py-2 pr-4">{t('citizen.pointsCol')}</th>
                            <th className="py-2 pr-4">{t('citizen.co2SavedCol')}</th>
                            <th className="py-2">{t('common.status')}</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {pickups.map((p) => (
                            <tr key={p._id}>
                              <td className="py-2.5 pr-4 font-semibold">{p.requestCode}</td>
                              <td className="py-2.5 pr-4">
                                {translateCategory(p.verifiedCategory || p.wasteCategory)}
                              </td>
                              <td className="py-2.5 pr-4">
                                {p.verifiedWeight
                                  ? formatWeight(p.verifiedWeight)
                                  : t('common.pending')}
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
                  </>
                )}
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
                <h2 className="text-lg font-bold text-slate-900">{t('citizen.profileTitle')}</h2>
                {profileMsg && <Alert type="success">{profileMsg}</Alert>}
                <form onSubmit={handleProfileSave} className="space-y-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      {t('auth.fullName')}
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
                      {t('auth.phoneNumber')}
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
                      {t('citizen.defaultAddress')}
                    </label>
                    <AddressAutocompleteInput
                      required
                      value={profileForm.address}
                      onChange={(val) =>
                        setProfileForm((f) => ({
                          ...f,
                          address: val,
                          lat: null,
                          lng: null,
                          placeId: null,
                        }))
                      }
                      onPlaceSelect={({ address, lat, lng, placeId }) =>
                        setProfileForm((f) => ({
                          ...f,
                          address,
                          lat: Number.isFinite(lat) ? lat : null,
                          lng: Number.isFinite(lng) ? lng : null,
                          placeId: placeId || null,
                        }))
                      }
                      placeholder={t('auth.addressPh')}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                    />
                    {hasCoord(profileForm.lat) && hasCoord(profileForm.lng) && (
                      <p className="mt-1.5 text-[11px] font-medium text-emerald-700">
                        {t('auth.coordsCaptured', {
                          lat: Number(profileForm.lat).toFixed(4),
                          lng: Number(profileForm.lng).toFixed(4),
                        })}
                      </p>
                    )}
                  </div>
                  <Button type="submit">{t('citizen.saveProfile')}</Button>
                </form>
              </Card>
            }
          />
        </Routes>
      )}

      {/* Tracking Timeline & Receipt Modal */}
      <Modal
        open={Boolean(selectedPickup)}
        onClose={() => setSelectedPickupId(null)}
        title={t('citizen.trackingDetailsTitle', { code: selectedPickup?.requestCode || '' })}
        maxWidth="max-w-2xl"
      >
        {selectedPickup && (
          <div className="space-y-5">
            {selectedPickup.assignedAgentId?.name && (
              <div className="p-3 rounded-xl bg-mint-50 border border-emerald-100 text-xs flex flex-wrap items-center justify-between gap-2">
                <span>
                  {t('citizen.assignedAgent')}:{' '}
                  <strong className="text-forest-900">{selectedPickup.assignedAgentId.name}</strong>
                </span>
                {selectedPickup.assignedAgentId.phone && (
                  <span className="text-slate-600">{selectedPickup.assignedAgentId.phone}</span>
                )}
              </div>
            )}

            <PickupTimeline
              status={selectedPickup.status}
              trackingHistory={selectedPickup.trackingHistory}
              rejectionReason={selectedPickup.rejectionReason}
            />

            {selectedPickup.receipt?.receiptId && (
              <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 space-y-2 text-xs">
                <p className="font-bold text-forest-900 text-sm">
                  {t('citizen.digitalReceiptTitle', { id: selectedPickup.receipt.receiptId })}
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <p>
                    {t('citizen.verifiedWeightCol')}:{' '}
                    <strong>{formatWeight(selectedPickup.verifiedWeight)}</strong>
                  </p>
                  <p>
                    {t('citizen.ecoPointsAwarded')}:{' '}
                    <strong>
                      +{selectedPickup.receipt.pointsAwarded} {t('common.pts')}
                    </strong>
                  </p>
                  <p>
                    {t('citizen.co2SavedCol')}:{' '}
                    <strong>{formatCo2(selectedPickup.receipt.co2Saved)}</strong>
                  </p>
                  <p>
                    {t('admin.agentCol')}:{' '}
                    <strong>
                      {selectedPickup.assignedAgentId?.name || t('citizen.agentFallback')}
                    </strong>
                  </p>
                </div>
              </div>
            )}
          </div>
        )}
      </Modal>
    </DashboardLayout>
  );
}
