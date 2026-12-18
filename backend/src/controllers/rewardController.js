const RewardTransaction = require('../models/RewardTransaction');
const Voucher = require('../models/Voucher');
const WasteCategory = require('../models/WasteCategory');
const { DEFAULT_WASTE_CATEGORIES } = require('../config/constants');
const { redeemVoucherForCitizen } = require('../services/rewardService');
const { sendSuccess } = require('../utils/apiResponse');

async function getWallet(req, res, next) {
  try {
    const citizenId = req.user._id;
    const [redemptionsAgg, pendingAgg, categories] = await Promise.all([
      RewardTransaction.aggregate([
        { $match: { citizenId, transactionType: 'redeem' } },
        { $group: { _id: null, totalRedeemed: { $sum: { $abs: '$points' } } } },
      ]),
      RewardTransaction.aggregate([
        { $match: { citizenId, transactionType: 'earn', approvalStatus: 'pending' } },
        { $group: { _id: null, pendingPoints: { $sum: '$points' } } },
      ]),
      WasteCategory.find({ active: true }).sort({ pointsPerKg: -1 }),
    ]);

    return sendSuccess(res, {
      message: 'Eco-Points wallet retrieved',
      data: {
        wallet: {
          ecoPointsBalance: req.user.ecoPointsBalance,
          pendingPoints: pendingAgg[0]?.pendingPoints || 0,
          totalPointsEarned: req.user.totalPointsEarned,
          totalPointsRedeemed: redemptionsAgg[0]?.totalRedeemed || 0,
          totalWeightRecycled: Number((req.user.totalWeightRecycled || 0).toFixed(2)),
          totalCo2Saved: Number((req.user.totalCo2Saved || 0).toFixed(2)),
        },
        rates: categories.length ? categories : DEFAULT_WASTE_CATEGORIES,
      },
    });
  } catch (err) {
    return next(err);
  }
}

async function getTransactions(req, res, next) {
  try {
    const page = Math.max(1, Number(req.query.page || 1));
    const limit = Math.min(50, Math.max(1, Number(req.query.limit || 20)));
    const skip = (page - 1) * limit;

    const filter = { citizenId: req.user._id };
    if (req.query.type) filter.transactionType = req.query.type;

    const [transactions, total] = await Promise.all([
      RewardTransaction.find(filter)
        .populate('voucherId', 'title partner discountLabel')
        .populate('pickupId', 'requestCode wasteCategory verifiedWeight')
        .populate('approvedByAdminId', 'name')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit),
      RewardTransaction.countDocuments(filter),
    ]);

    return sendSuccess(res, {
      message: 'Reward transactions retrieved',
      data: { transactions },
      meta: { page, limit, total, totalPages: Math.ceil(total / limit) },
    });
  } catch (err) {
    return next(err);
  }
}

async function getVouchers(_req, res, next) {
  try {
    const vouchers = await Voucher.find({ active: true }).sort({ pointsCost: 1 });
    return sendSuccess(res, {
      message: 'Available vouchers retrieved',
      data: { vouchers },
    });
  } catch (err) {
    return next(err);
  }
}

async function redeemVoucher(req, res, next) {
  try {
    const { voucherId, idempotencyKey } = req.body;
    const result = await redeemVoucherForCitizen({
      citizenId: req.user._id,
      voucherId,
      idempotencyKey: idempotencyKey || null,
    });

    return sendSuccess(res, {
      statusCode: 201,
      message: 'Voucher redeemed successfully',
      data: result,
    });
  } catch (err) {
    return next(err);
  }
}

module.exports = { getWallet, getTransactions, getVouchers, redeemVoucher };
