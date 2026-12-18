const mongoose = require('mongoose');

const rewardTransactionSchema = new mongoose.Schema(
  {
    citizenId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    pickupId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'PickupRequest',
      default: null,
    },
    voucherId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Voucher',
      default: null,
    },
    transactionType: {
      type: String,
      enum: ['earn', 'redeem'],
      required: true,
    },
    points: {
      type: Number,
      required: true,
    },
    balanceAfter: {
      type: Number,
      required: true,
      min: 0,
    },
    description: {
      type: String,
      required: true,
      trim: true,
    },
    couponCode: {
      type: String,
      default: null,
    },
    idempotencyKey: {
      type: String,
      default: null,
    },
    approvalStatus: {
      type: String,
      enum: ['pending', 'approved', 'rejected'],
      default: 'approved',
      index: true,
    },
    approvedByAdminId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    approvedAt: {
      type: Date,
      default: null,
    },
    rejectionReason: {
      type: String,
      trim: true,
      maxlength: 400,
      default: '',
    },
  },
  { timestamps: true }
);

// Prevent duplicate reward credits for the same verified pickup.
rewardTransactionSchema.index(
  { pickupId: 1, transactionType: 1 },
  {
    unique: true,
    partialFilterExpression: {
      pickupId: { $type: 'objectId' },
      transactionType: 'earn',
    },
  }
);

// Prevent duplicate coupon codes or idempotent double-clicks on voucher redemption.
rewardTransactionSchema.index(
  { couponCode: 1 },
  {
    unique: true,
    partialFilterExpression: { couponCode: { $type: 'string' } },
  }
);

rewardTransactionSchema.index(
  { idempotencyKey: 1 },
  {
    unique: true,
    partialFilterExpression: { idempotencyKey: { $type: 'string' } },
  }
);

const { createHybridModel } = require('../config/embeddedStore');

module.exports = createHybridModel('RewardTransaction', mongoose.model('RewardTransaction', rewardTransactionSchema));
