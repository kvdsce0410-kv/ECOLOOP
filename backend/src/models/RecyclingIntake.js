const mongoose = require('mongoose');
const { CATEGORY_NAMES } = require('../config/constants');

const recyclingIntakeSchema = new mongoose.Schema(
  {
    intakeCode: {
      type: String,
      required: true,
      unique: true,
    },
    pickupId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'PickupRequest',
      required: true,
      unique: true,
    },
    facilityName: {
      type: String,
      required: true,
      trim: true,
    },
    batchNumber: {
      type: String,
      required: true,
      trim: true,
    },
    acceptedCategory: {
      type: String,
      enum: CATEGORY_NAMES,
      required: true,
    },
    acceptedWeight: {
      type: Number,
      required: true,
      min: 0.01,
    },
    rejectedWeight: {
      type: Number,
      default: 0,
      min: 0,
    },
    verifiedByAdminId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    notes: {
      type: String,
      trim: true,
      default: '',
    },
    confirmedAt: {
      type: Date,
      default: Date.now,
    },
  },
  { timestamps: true }
);

const { createHybridModel } = require('../config/embeddedStore');

module.exports = createHybridModel('RecyclingIntake', mongoose.model('RecyclingIntake', recyclingIntakeSchema));
