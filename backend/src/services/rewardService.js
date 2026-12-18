const mongoose = require('mongoose');
const User = require('../models/User');
const PickupRequest = require('../models/PickupRequest');
const WasteCategory = require('../models/WasteCategory');
const RewardTransaction = require('../models/RewardTransaction');
const Voucher = require('../models/Voucher');
const { DEFAULT_WASTE_CATEGORIES } = require('../config/constants');
const { AppError } = require('../middleware/errorHandler');
const { generateCouponCode } = require('../utils/codeGenerator');
const { createNotification } = require('./notificationService');
const { isEmbeddedStoreActive } = require('../config/embeddedStore');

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

/**
 * Creates a pending Eco-Points earn transaction after agent waste collection verification.
 * Points are credited to the citizen balance only once an Admin verifies completion or approves the reward.
 */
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
    throw new AppError('Reward points have already been recorded for this pickup', 409);
  }

  const metrics = await calculateRewardMetrics(category, verifiedWeight);
  const citizen = await User.findById(citizenId);
  if (!citizen) {
    throw new AppError('Citizen account not found', 404);
  }

  const tx = await RewardTransaction.create({
    citizenId,
    pickupId,
    transactionType: 'earn',
    points: metrics.pointsAwarded,
    balanceAfter: citizen.ecoPointsBalance || 0,
    approvalStatus: 'pending',
    description: `Verified ${Number(verifiedWeight).toFixed(2)} kg ${category} (${requestCode})`,
  });

  return {
    ...metrics,
    approvalStatus: 'pending',
    transaction: tx,
    balanceAfter: citizen.ecoPointsBalance || 0,
  };
}

/**
 * Admin approval of a pending Eco-Points earn transaction (by transactionId or pickupId).
 * Atomically claims the pending transaction and credits the citizen wallet & impact totals.
 */
async function approveRewardTransaction({
  transactionId = null,
  pickupId = null,
  adminUser,
  allowAlreadyProcessed = false,
}) {
  const lookup = transactionId
    ? await RewardTransaction.findById(transactionId)
    : await RewardTransaction.findOne({ pickupId, transactionType: 'earn' });

  if (!lookup) {
    if (allowAlreadyProcessed) {
      return { approved: false, alreadyProcessed: false, transaction: null };
    }
    throw new AppError('Reward transaction not found', 404);
  }

  if (lookup.transactionType !== 'earn') {
    throw new AppError('Only earned Eco-Points transactions require approval', 400);
  }

  if (lookup.approvalStatus === 'approved') {
    if (allowAlreadyProcessed) {
      return { approved: false, alreadyProcessed: true, transaction: lookup };
    }
    throw new AppError('Eco-Points transaction has already been approved', 409);
  }

  if (lookup.approvalStatus === 'rejected') {
    if (allowAlreadyProcessed) {
      return { approved: false, alreadyProcessed: true, transaction: lookup };
    }
    throw new AppError('Rejected Eco-Points transaction cannot be approved', 409);
  }

  const pickup = lookup.pickupId ? await PickupRequest.findById(lookup.pickupId) : null;
  const verifiedWeight = Number(pickup?.verifiedWeight || pickup?.estimatedWeight || 0);
  let co2Saved = Number(pickup?.receipt?.co2Saved || 0);
  if (!co2Saved && pickup && verifiedWeight > 0) {
    const metrics = await calculateRewardMetrics(
      pickup.verifiedCategory || pickup.wasteCategory,
      verifiedWeight
    );
    co2Saved = metrics.co2Saved;
  }

  const approvalResult = await runWithOptionalTransaction(async (session) => {
    const now = new Date();
    const claimedTx = await RewardTransaction.findOneAndUpdate(
      { _id: lookup._id, approvalStatus: 'pending' },
      {
        $set: {
          approvalStatus: 'approved',
          approvedByAdminId: adminUser._id,
          approvedAt: now,
        },
      },
      { new: true, ...(session ? { session } : {}) }
    );

    if (!claimedTx) {
      if (allowAlreadyProcessed) {
        return null;
      }
      throw new AppError('Eco-Points transaction has already been processed', 409);
    }

    const updatedUser = await User.findOneAndUpdate(
      { _id: claimedTx.citizenId },
      {
        $inc: {
          ecoPointsBalance: claimedTx.points,
          totalPointsEarned: claimedTx.points,
          totalWeightRecycled: verifiedWeight,
          totalCo2Saved: co2Saved,
        },
      },
      { new: true, ...(session ? { session } : {}) }
    );

    if (!updatedUser) {
      throw new AppError('Citizen account not found', 404);
    }

    const finalTx = await RewardTransaction.findByIdAndUpdate(
      claimedTx._id,
      { $set: { balanceAfter: updatedUser.ecoPointsBalance } },
      { new: true, ...(session ? { session } : {}) }
    );

    return {
      transaction: finalTx || claimedTx,
      balanceAfter: updatedUser.ecoPointsBalance,
      co2Saved,
      requestCode: pickup?.requestCode || '',
    };
  });

  if (!approvalResult) {
    return { approved: false, alreadyProcessed: true, transaction: lookup };
  }

  await createNotification({
    userId: lookup.citizenId,
    title: 'Eco-Points Credited',
    message: approvalResult.requestCode
      ? `You earned +${lookup.points} Eco-Points and saved ${approvalResult.co2Saved.toFixed(
          2
        )} kg CO2e for pickup ${approvalResult.requestCode}.`
      : `Your Eco-Points reward (+${lookup.points} pts) was approved and credited to your wallet.`,
    type: 'reward',
    relatedPickupId: lookup.pickupId || null,
  }).catch(() => {});

  return {
    approved: true,
    alreadyProcessed: false,
    transaction: approvalResult.transaction,
    balanceAfter: approvalResult.balanceAfter,
    pointsAwarded: lookup.points,
    co2Saved: approvalResult.co2Saved,
  };
}

/**
 * Admin rejection of a pending Eco-Points earn transaction.
 */
async function rejectRewardTransaction({ transactionId, adminUser, reason = '' }) {
  const tx = await RewardTransaction.findById(transactionId);
  if (!tx) {
    throw new AppError('Reward transaction not found', 404);
  }
  if (tx.transactionType !== 'earn') {
    throw new AppError('Only earned Eco-Points transactions can be rejected', 400);
  }
  if (tx.approvalStatus !== 'pending') {
    throw new AppError(`Reward transaction has already been ${tx.approvalStatus}`, 409);
  }

  const cleanReason = String(reason || 'Rejected during Eco-Points audit').trim();
  const updated = await RewardTransaction.findOneAndUpdate(
    { _id: tx._id, approvalStatus: 'pending' },
    {
      $set: {
        approvalStatus: 'rejected',
        approvedByAdminId: adminUser._id,
        approvedAt: new Date(),
        rejectionReason: cleanReason,
      },
    },
    { new: true }
  );

  if (!updated) {
    throw new AppError('Reward transaction has already been processed', 409);
  }

  await createNotification({
    userId: tx.citizenId,
    title: 'Reward Transaction Rejected',
    message: `Your pending reward (${tx.points} Eco-Points) was rejected: ${cleanReason}`,
    type: 'reward',
    relatedPickupId: tx.pickupId || null,
  }).catch(() => {});

  return { transaction: updated };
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
          approvalStatus: 'approved',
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
  approveRewardTransaction,
  rejectRewardTransaction,
  redeemVoucherForCitizen,
};
