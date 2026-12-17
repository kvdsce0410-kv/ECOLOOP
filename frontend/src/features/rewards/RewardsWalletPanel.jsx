import { useState } from 'react';
import { Award, CheckCircle2, Gift, Ticket } from 'lucide-react';
import Card from '../../components/ui/Card';
import Button from '../../components/ui/Button';
import Alert from '../../components/ui/Alert';
import EmptyState from '../../components/ui/EmptyState';
import { CATEGORY_MAP, WASTE_CATEGORIES } from '../../utils/constants';
import { formatCo2, formatDateTime, formatNumber, formatWeight } from '../../utils/formatters';

export default function RewardsWalletPanel({
  wallet = {},
  transactions = [],
  vouchers = [],
  rates = WASTE_CATEGORIES,
  onRedeem,
}) {
  const [redeemingId, setRedeemingId] = useState(null);
  const [redeemFeedback, setRedeemFeedback] = useState(null);
  const [redeemError, setRedeemError] = useState('');

  const handleRedeem = async (voucher) => {
    setRedeemError('');
    setRedeemFeedback(null);
    setRedeemingId(voucher._id);
    try {
      const res = await onRedeem(voucher);
      setRedeemFeedback({
        title: voucher.title,
        couponCode: res.couponCode,
      });
    } catch (err) {
      setRedeemError(err?.message || 'Unable to redeem voucher.');
    } finally {
      setRedeemingId(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Wallet Summary */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card className="bg-gradient-to-br from-forest-800 to-emerald-700 text-white border-none">
          <p className="text-xs uppercase tracking-wider text-emerald-200 font-semibold">
            Available Eco-Points
          </p>
          <p className="text-3xl font-extrabold mt-2">
            {formatNumber(wallet.ecoPointsBalance)} pts
          </p>
          <p className="text-xs text-emerald-100/80 mt-2">
            Total Earned: {formatNumber(wallet.totalPointsEarned)} pts
          </p>
        </Card>

        <Card>
          <p className="text-xs uppercase tracking-wider text-slate-500 font-semibold">
            Verified Weight Recycled
          </p>
          <p className="text-2xl font-bold text-slate-900 mt-2">
            {formatWeight(wallet.totalWeightRecycled)}
          </p>
          <p className="text-xs text-slate-500 mt-2">
            Calculated exclusively from agent-verified pickups
          </p>
        </Card>

        <Card>
          <p className="text-xs uppercase tracking-wider text-slate-500 font-semibold">
            Verified Carbon Saved
          </p>
          <p className="text-2xl font-bold text-forest-700 mt-2">
            {formatCo2(wallet.totalCo2Saved)}
          </p>
          <p className="text-xs text-slate-500 mt-2">
            Points Redeemed: {formatNumber(wallet.totalPointsRedeemed)} pts
          </p>
        </Card>
      </div>

      {/* Transparent Formula Breakdown */}
      <Card>
        <h3 className="text-base font-bold text-slate-900 mb-1">
          Transparent Reward &amp; Carbon Calculation Rates
        </h3>
        <p className="text-xs text-slate-500 mb-4">
          Eco-Points = Verified Weight (kg) × Category Rate | CO2 Saved = Verified Weight (kg) ×
          Carbon Factor
        </p>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          {rates.map((r) => {
            const meta = CATEGORY_MAP[r.name] || {};
            return (
              <div
                key={r.name}
                className="p-3 rounded-xl border border-emerald-100 bg-mint-50/60 text-center"
              >
                <span className={`text-[11px] font-bold px-2 py-0.5 rounded-full border ${meta.bgClass || ''}`}>
                  {r.name}
                </span>
                <p className="text-base font-bold text-forest-800 mt-2">{r.pointsPerKg} pts/kg</p>
                <p className="text-[11px] text-slate-500">{r.carbonFactorPerKg} kg CO2e/kg</p>
              </div>
            );
          })}
        </div>
      </Card>

      {redeemFeedback && (
        <Alert type="success" title="Voucher Redeemed Successfully!">
          {redeemFeedback.title} — Your unique coupon code is{' '}
          <strong className="font-mono bg-white px-2 py-0.5 rounded border border-emerald-200">
            {redeemFeedback.couponCode}
          </strong>
        </Alert>
      )}
      {redeemError && <Alert type="error">{redeemError}</Alert>}

      {/* Available Vouchers */}
      <div className="space-y-3">
        <div className="flex items-center gap-2">
          <Gift className="h-5 w-5 text-emerald-600" />
          <h3 className="text-lg font-bold text-slate-900">Available Reward Vouchers</h3>
        </div>

        {vouchers.length === 0 ? (
          <EmptyState icon={Ticket} title="No active vouchers" description="Check back soon for new sustainability partner rewards." />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {vouchers.map((v) => {
              const canAfford = Number(wallet.ecoPointsBalance || 0) >= v.pointsCost;
              const inStock = Number(v.remainingStock || 0) > 0;
              return (
                <Card key={v._id} className="flex flex-col justify-between">
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-2">
                      <span className="text-[11px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                        {v.discountLabel}
                      </span>
                      <span className="text-xs text-slate-500">{v.remainingStock} left</span>
                    </div>
                    <h4 className="text-base font-bold text-slate-900">{v.title}</h4>
                    <p className="text-xs font-medium text-forest-700">{v.partner}</p>
                    <p className="text-xs text-slate-600 mt-2">{v.description}</p>
                  </div>

                  <div className="pt-4 mt-4 border-t border-slate-100 flex items-center justify-between gap-2">
                    <span className="text-sm font-bold text-forest-800">{v.pointsCost} pts</span>
                    <Button
                      size="sm"
                      disabled={!canAfford || !inStock}
                      loading={redeemingId === v._id}
                      onClick={() => handleRedeem(v)}
                    >
                      {!inStock ? 'Out of Stock' : canAfford ? 'Redeem Now' : 'Insufficient Points'}
                    </Button>
                  </div>
                </Card>
              );
            })}
          </div>
        )}
      </div>

      {/* Transaction History */}
      <Card>
        <div className="flex items-center gap-2 mb-4">
          <Award className="h-5 w-5 text-emerald-600" />
          <h3 className="text-lg font-bold text-slate-900">Eco-Points Transaction Ledger</h3>
        </div>

        {transactions.length === 0 ? (
          <EmptyState
            icon={CheckCircle2}
            title="No reward transactions yet"
            description="Complete a verified pickup or redeem a voucher to build your audit trail."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead>
                <tr className="border-b border-slate-200 text-xs uppercase text-slate-500">
                  <th className="py-2.5 pr-4">Date</th>
                  <th className="py-2.5 pr-4">Type</th>
                  <th className="py-2.5 pr-4">Description</th>
                  <th className="py-2.5 pr-4">Coupon</th>
                  <th className="py-2.5 pr-4 text-right">Points</th>
                  <th className="py-2.5 text-right">Balance</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {transactions.map((tx) => (
                  <tr key={tx._id}>
                    <td className="py-3 pr-4 text-xs text-slate-500 whitespace-nowrap">
                      {formatDateTime(tx.createdAt)}
                    </td>
                    <td className="py-3 pr-4">
                      <span
                        className={`text-xs font-semibold px-2 py-0.5 rounded-full ${
                          tx.transactionType === 'earn'
                            ? 'bg-emerald-50 text-emerald-700'
                            : 'bg-amber-50 text-amber-700'
                        }`}
                      >
                        {tx.transactionType === 'earn' ? 'Earned' : 'Redeemed'}
                      </span>
                    </td>
                    <td className="py-3 pr-4 text-slate-700">{tx.description}</td>
                    <td className="py-3 pr-4 font-mono text-xs text-forest-800">
                      {tx.couponCode || '—'}
                    </td>
                    <td
                      className={`py-3 pr-4 text-right font-bold ${
                        tx.points >= 0 ? 'text-emerald-700' : 'text-rose-600'
                      }`}
                    >
                      {tx.points >= 0 ? `+${tx.points}` : tx.points}
                    </td>
                    <td className="py-3 text-right font-semibold text-slate-800">
                      {formatNumber(tx.balanceAfter)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}
