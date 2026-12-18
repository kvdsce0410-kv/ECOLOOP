import { useState } from 'react';
import { Award, CheckCircle2, Gift, Ticket } from 'lucide-react';
import Card from '../../components/ui/Card';
import Button from '../../components/ui/Button';
import Alert from '../../components/ui/Alert';
import EmptyState from '../../components/ui/EmptyState';
import { useLanguage } from '../../context/LanguageContext';
import { CATEGORY_MAP, WASTE_CATEGORIES } from '../../utils/constants';
import { formatCo2, formatDateTime, formatNumber, formatWeight } from '../../utils/formatters';

export default function RewardsWalletPanel({
  wallet = {},
  transactions = [],
  vouchers = [],
  rates = WASTE_CATEGORIES,
  onRedeem,
}) {
  const { t, translateCategory, localizeVoucher, localizeTransactionDescription } = useLanguage();
  const [redeemingId, setRedeemingId] = useState(null);
  const [redeemFeedback, setRedeemFeedback] = useState(null);
  const [redeemError, setRedeemError] = useState('');

  const handleRedeem = async (voucher, localizedTitle) => {
    setRedeemError('');
    setRedeemFeedback(null);
    setRedeemingId(voucher._id);
    try {
      const res = await onRedeem(voucher);
      setRedeemFeedback({
        title: localizedTitle || voucher.title,
        couponCode: res.couponCode,
      });
    } catch (err) {
      setRedeemError(err?.message || t('wallet.redeemErrorFallback'));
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
            {t('wallet.availablePoints')}
          </p>
          <p className="text-3xl font-extrabold mt-2">
            {formatNumber(wallet.ecoPointsBalance)} {t('common.pts')}
          </p>
          <p className="text-xs text-emerald-100/80 mt-2">
            {t('wallet.totalEarned', { count: formatNumber(wallet.totalPointsEarned) })}
          </p>
          {Number(wallet.pendingPoints || 0) > 0 && (
            <p className="text-xs text-amber-200 font-semibold mt-1">
              {t('wallet.pendingApprovalNote', { count: formatNumber(wallet.pendingPoints) })}
            </p>
          )}
        </Card>

        <Card>
          <p className="text-xs uppercase tracking-wider text-slate-500 font-semibold">
            {t('wallet.verifiedRecycled')}
          </p>
          <p className="text-2xl font-bold text-slate-900 mt-2">
            {formatWeight(wallet.totalWeightRecycled)}
          </p>
          <p className="text-xs text-slate-500 mt-2">{t('wallet.verifiedSub')}</p>
        </Card>

        <Card>
          <p className="text-xs uppercase tracking-wider text-slate-500 font-semibold">
            {t('wallet.verifiedCarbon')}
          </p>
          <p className="text-2xl font-bold text-forest-700 mt-2">
            {formatCo2(wallet.totalCo2Saved)}
          </p>
          <p className="text-xs text-slate-500 mt-2">
            {t('wallet.pointsRedeemed', { count: formatNumber(wallet.totalPointsRedeemed) })}
          </p>
        </Card>
      </div>

      {/* Transparent Formula Breakdown */}
      <Card>
        <h3 className="text-base font-bold text-slate-900 mb-1">{t('wallet.ratesTitle')}</h3>
        <p className="text-xs text-slate-500 mb-4">{t('wallet.ratesFormula')}</p>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          {rates.map((r) => {
            const meta = CATEGORY_MAP[r.name] || {};
            return (
              <div
                key={r.name}
                className="p-3 rounded-xl border border-emerald-100 bg-mint-50/60 text-center"
              >
                <span
                  className={`inline-block text-[11px] font-bold px-2 py-0.5 rounded-full border ${
                    meta.bgClass || ''
                  }`}
                >
                  {translateCategory(r.name)}
                </span>
                <p className="text-base font-bold text-forest-800 mt-2">
                  {r.pointsPerKg} {t('common.ptsPerKg')}
                </p>
                <p className="text-[11px] text-slate-500">
                  {r.carbonFactorPerKg} {t('common.co2Unit')}/{t('common.kg')}
                </p>
              </div>
            );
          })}
        </div>
      </Card>

      {redeemFeedback && (
        <Alert type="success" title={t('wallet.redeemSuccessTitle')}>
          {redeemFeedback.title} — {t('wallet.couponMsg')}{' '}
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
          <h3 className="text-lg font-bold text-slate-900">{t('wallet.vouchersTitle')}</h3>
        </div>

        {vouchers.length === 0 ? (
          <EmptyState
            icon={Ticket}
            title={t('wallet.noVouchers')}
            description={t('wallet.noVouchersDesc')}
          />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {vouchers.map((v) => {
              const lv = localizeVoucher(v);
              const canAfford = Number(wallet.ecoPointsBalance || 0) >= v.pointsCost;
              const inStock = Number(v.remainingStock || 0) > 0;
              return (
                <Card key={v._id} className="flex flex-col justify-between">
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-2">
                      <span className="text-[11px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                        {lv.discountLabel}
                      </span>
                      <span className="text-xs text-slate-500">
                        {t('wallet.leftSuffix', { count: v.remainingStock })}
                      </span>
                    </div>
                    <h4 className="text-base font-bold text-slate-900">{lv.title}</h4>
                    <p className="text-xs font-medium text-forest-700">{lv.partner}</p>
                    <p className="text-xs text-slate-600 mt-2">{lv.description}</p>
                  </div>

                  <div className="pt-4 mt-4 border-t border-slate-100 flex items-center justify-between gap-2">
                    <span className="text-sm font-bold text-forest-800">
                      {formatNumber(v.pointsCost)} {t('common.pts')}
                    </span>
                    <Button
                      size="sm"
                      disabled={!canAfford || !inStock}
                      loading={redeemingId === v._id}
                      onClick={() => handleRedeem(v, lv.title)}
                    >
                      {!inStock
                        ? t('wallet.outOfStock')
                        : canAfford
                        ? t('wallet.redeemNow')
                        : t('wallet.insufficientPoints')}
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
          <h3 className="text-lg font-bold text-slate-900">{t('wallet.ledgerTitle')}</h3>
        </div>

        {transactions.length === 0 ? (
          <EmptyState
            icon={CheckCircle2}
            title={t('wallet.noTxTitle')}
            description={t('wallet.noTxDesc')}
          />
        ) : (
          <>
            <div className="md:hidden space-y-3">
              {transactions.map((tx) => {
                const approval = tx.approvalStatus || 'approved';
                return (
                  <div
                    key={tx._id}
                    className="p-3.5 rounded-xl border border-emerald-100 bg-mint-50/40 space-y-2 text-xs"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span
                          className={`text-xs font-semibold px-2 py-0.5 rounded-full ${
                            tx.transactionType === 'earn'
                              ? 'bg-emerald-50 text-emerald-700'
                              : 'bg-amber-50 text-amber-700'
                          }`}
                        >
                          {tx.transactionType === 'earn' ? t('wallet.earned') : t('wallet.redeemed')}
                        </span>
                        {tx.transactionType === 'earn' && (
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
                        )}
                      </div>
                      <span
                        className={`font-bold text-sm ${
                          tx.points >= 0 ? 'text-emerald-700' : 'text-rose-600'
                        }`}
                      >
                        {tx.points >= 0 ? `+${tx.points}` : tx.points} {t('common.pts')}
                      </span>
                    </div>
                    <p className="text-slate-800 font-medium">
                      {localizeTransactionDescription(tx.description)}
                    </p>
                    <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500">
                      <span>{formatDateTime(tx.createdAt)}</span>
                      <span>
                        {t('wallet.colBalance')}:{' '}
                        <strong className="text-slate-800">{formatNumber(tx.balanceAfter)}</strong>
                      </span>
                    </div>
                    {tx.couponCode && (
                      <p className="font-mono text-xs text-forest-800 bg-white px-2.5 py-1 rounded border border-emerald-200 inline-block">
                        {t('wallet.colCoupon')}: {tx.couponCode}
                      </p>
                    )}
                  </div>
                );
              })}
            </div>

            <div className="hidden md:block overflow-x-auto">
              <table className="w-full min-w-[640px] text-sm text-left">
                <thead>
                  <tr className="border-b border-slate-200 text-xs uppercase text-slate-500">
                    <th className="py-2.5 pr-4">{t('common.date')}</th>
                    <th className="py-2.5 pr-4">{t('wallet.colType')}</th>
                    <th className="py-2.5 pr-4">{t('wallet.colDesc')}</th>
                    <th className="py-2.5 pr-4">{t('common.status')}</th>
                    <th className="py-2.5 pr-4">{t('wallet.colCoupon')}</th>
                    <th className="py-2.5 pr-4 text-right">{t('wallet.colPoints')}</th>
                    <th className="py-2.5 text-right">{t('wallet.colBalance')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {transactions.map((tx) => {
                    const approval = tx.approvalStatus || 'approved';
                    return (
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
                            {tx.transactionType === 'earn' ? t('wallet.earned') : t('wallet.redeemed')}
                          </span>
                        </td>
                        <td className="py-3 pr-4 text-slate-700">
                          {localizeTransactionDescription(tx.description)}
                        </td>
                        <td className="py-3 pr-4">
                          {tx.transactionType === 'earn' ? (
                            <span
                              className={`text-[11px] font-semibold px-2 py-0.5 rounded-full whitespace-nowrap ${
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
                          ) : (
                            <span className="text-xs text-slate-400">—</span>
                          )}
                        </td>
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
                    );
                  })}
                </tbody>
              </table>
            </div>
          </>
        )}
      </Card>
    </div>
  );
}
