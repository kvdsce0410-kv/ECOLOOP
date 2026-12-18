const mongoose = require('mongoose');

const voucherSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: true,
      trim: true,
    },
    partner: {
      type: String,
      required: true,
      trim: true,
    },
    description: {
      type: String,
      required: true,
      trim: true,
    },
    pointsCost: {
      type: Number,
      required: true,
      min: 1,
    },
    discountLabel: {
      type: String,
      required: true,
    },
    category: {
      type: String,
      default: 'Sustainability',
    },
    remainingStock: {
      type: Number,
      default: 100,
      min: 0,
    },
    active: {
      type: Boolean,
      default: true,
      index: true,
    },
    expiryDate: {
      type: Date,
      default: () => new Date(Date.now() + 1000 * 60 * 60 * 24 * 180),
    },
  },
  { timestamps: true }
);

const { createHybridModel } = require('../config/embeddedStore');

module.exports = createHybridModel('Voucher', mongoose.model('Voucher', voucherSchema));
