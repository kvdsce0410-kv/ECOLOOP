const mongoose = require('mongoose');
const User = require('../models/User');
const WasteCategory = require('../models/WasteCategory');
const RewardTransaction = require('../models/RewardTransaction');
const Voucher = require('../models/Voucher');
const { DEFAULT_WASTE_CATEGORIES } = require('../config/constants');
const { AppError } = require('../middleware/errorHandler');
const { generateCouponCode } = require('../utils/codeGenerator');
const { createNotification } = require('./notificationService');

async function getCategoryConfig(categoryName) {
  const dbCat = await WasteCategory.findOne({ name: categoryName });
  if (dbCat) return dbCat;
  const fallback = DEFAULT_WASTE_CATEGORIES.find((c) => c.name === categoryName);
  if (!fallback) {
    throw new AppError(`Unsupported waste category: ${categoryName}`, 400);
  }
  return fallback;
}

async function calculateRewardMetrics(categoryName, verifiedWeight) {
  const weight = Number(verifiedWeight);
  if (!Number.isFinite(weight) || weight <= 0) {
    throw new AppError('Verified weight must be greater than zero', 400);
  }

  const config = await getCategoryConfig(categoryName);
  const pointsAwarded = Math.round(weight * config.pointsPerKg);
  const co2Saved = Number((weight * config.carbonFactorPerKg).toFixed(3));

  return {
    pointsAwarded,
    co2Saved,
    pointsPerKg: config.pointsPerKg,
    carbonFactorPerKg: config.carbonFactorPerKg,
  };
}

/**
 * Executes fn(session) inside a MongoDB transaction when running on a replica set,
 * falling back cleanly to standalone execution when transactions are unsupported.
 */
const { isEmbeddedStoreActive } = require('../config/embeddedStore');

async function runWithOptionalTransaction(fn) {
  if (isEmbeddedStoreActive() || mongoose.connection.readyState !== 1) {
    return fn(null);
  }
  const session = await mongoose.startSession();
  try {
    let result;
    await session.withTransaction(async () => {
      result = await fn(session);
    });
    return result;
  } catch (err) {
    const msg = err?.message || '';
    if (
      err?.code === 20 ||
      msg.includes('Transaction numbers are only allowed on a replica set') ||
      msg.includes('replica set')
    ) {
      return fn(null);
    }
    throw err;
  } finally {
    await session.endSession();
  }
}

async function awardPointsForVerifiedPickup({
  citizenId,
  pickupId,
  requestCode,
  category,
  verifiedWeight,
}) {
  const existingTx = await RewardTransaction.findOne({
    pickupId,
    transactionType: 'earn',
  });
  if (existingTx) {
    throw new AppError('Reward points have already been credited for this pickup', 409);
  }

  const metrics = await calculateRewardMetrics(category, verifiedWeight);

  const transactionRecord = await runWithOptionalTransaction(async (session) => {
    const opts = session ? { session, new: true } : { new: true };
    const updatedUser = await User.findOneAndUpdate(
      { _id: citizenId },
      {
        $inc: {
          ecoPointsBalance: metrics.pointsAwarded,
          totalPointsEarned: metrics.pointsAwarded,
          totalWeightRecycled: Number(verifiedWeight),
          totalCo2Saved: metrics.co2Saved,
        },
      },
      opts
    );

    if (!updatedUser) {
      throw new AppError('Citizen account not found', 404);
    }

    const createOpts = session ? { session } : undefined;
    const [tx] = await RewardTransaction.create(
      [
        {
          citizenId,
          pickupId,
          transactionType: 'earn',
          points: metrics.pointsAwarded,
          balanceAfter: updatedUser.ecoPointsBalance,
          description: `Verified ${Number(verifiedWeight).toFixed(2)} kg ${category} (${requestCode})`,
        },
      ],
      createOpts
    );

    return { tx, balanceAfter: updatedUser.ecoPointsBalance };
  });

  await createNotification({
    userId: citizenId,
    title: 'Eco-Points Credited',
    message: `You earned +${metrics.pointsAwarded} Eco-Points and saved ${metrics.co2Saved.toFixed(
      2
    )} kg CO2e for pickup ${requestCode}.`,
    type: 'reward',
    relatedPickupId: pickupId,
  });

  return {
    ...metrics,
    transaction: transactionRecord.tx,
    balanceAfter: transactionRecord.balanceAfter,
  };
}

async function redeemVoucherForCitizen({ citizenId, voucherId, idempotencyKey = null }) {
  if (idempotencyKey) {
    const existing = await RewardTransaction.findOne({
      citizenId,
      idempotencyKey,
      transactionType: 'redeem',
    }).populate('voucherId');
    if (existing) {
      return {
        transaction: existing,
        couponCode: existing.couponCode,
        balanceAfter: existing.balanceAfter,
        idempotentReplay: true,
      };
    }
  }

  const result = await runWithOptionalTransaction(async (session) => {
    const findOpts = session ? { session } : undefined;
    const voucher = await Voucher.findById(voucherId, null, findOpts);
    if (!voucher || !voucher.active) {
      throw new AppError('Selected voucher is unavailable', 404);
    }
    if (voucher.expiryDate && voucher.expiryDate < new Date()) {
      throw new AppError('Selected voucher has expired', 400);
    }

    // Atomic stock decrement
    const updatedVoucher = await Voucher.findOneAndUpdate(
      { _id: voucherId, active: true, remainingStock: { $gte: 1 } },
      { $inc: { remainingStock: -1 } },
      { new: true, ...(session ? { session } : {}) }
    );
    if (!updatedVoucher) {
      throw new AppError('Voucher is out of stock', 409);
    }

    // Atomic balance deduction preventing negative balances and race conditions
    const updatedUser = await User.findOneAndUpdate(
      { _id: citizenId, ecoPointsBalance: { $gte: voucher.pointsCost } },
      { $inc: { ecoPointsBalance: -voucher.pointsCost } },
      { new: true, ...(session ? { session } : {}) }
    );

    if (!updatedUser) {
      // Roll back stock decrement if running without multi-document transaction
      if (!session) {
        await Voucher.updateOne({ _id: voucherId }, { $inc: { remainingStock: 1 } });
      }
      throw new AppError('Insufficient Eco-Points balance to redeem this voucher', 400);
    }

    const couponCode = generateCouponCode();
    const createOpts = session ? { session } : undefined;
    const [tx] = await RewardTransaction.create(
      [
        {
          citizenId,
          voucherId: voucher._id,
          transactionType: 'redeem',
          points: -voucher.pointsCost,
          balanceAfter: updatedUser.ecoPointsBalance,
          description: `Redeemed ${voucher.title} (${voucher.partner})`,
          couponCode,
          ...(idempotencyKey ? { idempotencyKey } : {}),
        },
      ],
      createOpts
    );

    return {
      transaction: tx,
      couponCode,
      balanceAfter: updatedUser.ecoPointsBalance,
      voucherTitle: voucher.title,
    };
  });

  await createNotification({
    userId: citizenId,
    title: 'Voucher Redeemed',
    message: `Voucher "${result.voucherTitle}" redeemed! Coupon code: ${result.couponCode}.`,
    type: 'reward',
  });

  return result;
}

module.exports = {
  getCategoryConfig,
  calculateRewardMetrics,
  awardPointsForVerifiedPickup,
  redeemVoucherForCitizen,
};
