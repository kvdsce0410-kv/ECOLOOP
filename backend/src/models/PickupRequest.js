const mongoose = require('mongoose');
const { CATEGORY_NAMES, PICKUP_STATUS, PICKUP_TIME_SLOTS } = require('../config/constants');

const trackingEntrySchema = new mongoose.Schema(
  {
    previousStatus: {
      type: String,
      default: null,
    },
    newStatus: {
      type: String,
      enum: Object.values(PICKUP_STATUS),
      required: true,
    },
    timestamp: {
      type: Date,
      default: Date.now,
    },
    updatedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    updatedByRole: {
      type: String,
      enum: ['citizen', 'agent', 'admin'],
      required: true,
    },
    remarks: {
      type: String,
      trim: true,
      maxlength: 400,
      default: '',
    },
  },
  { _id: false }
);

const pickupRequestSchema = new mongoose.Schema(
  {
    requestCode: {
      type: String,
      unique: true,
      required: true,
    },
    citizenId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    assignedAgentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
      index: true,
    },
    wasteCategory: {
      type: String,
      enum: CATEGORY_NAMES,
      required: true,
      index: true,
    },
    verifiedCategory: {
      type: String,
      enum: [...CATEGORY_NAMES, null],
      default: null,
    },
    estimatedWeight: {
      type: Number,
      required: true,
      min: 0.1,
      max: 1000,
    },
    verifiedWeight: {
      type: Number,
      default: null,
      min: 0,
    },
    pickupDate: {
      type: Date,
      required: true,
      index: true,
    },
    timeSlot: {
      type: String,
      enum: PICKUP_TIME_SLOTS,
      required: true,
    },
    address: {
      type: String,
      required: true,
      trim: true,
      maxlength: 300,
    },
    lat: {
      type: Number,
      required: true,
      min: -90,
      max: 90,
    },
    lng: {
      type: Number,
      required: true,
      min: -180,
      max: 180,
    },
    location: {
      type: {
        type: String,
        enum: ['Point'],
        default: 'Point',
      },
      coordinates: {
        type: [Number], // [lng, lat]
        required: true,
      },
    },
    additionalInstructions: {
      type: String,
      trim: true,
      maxlength: 400,
      default: '',
    },
    aiScanId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'WasteItem',
      default: null,
    },
    idempotencyKey: {
      type: String,
      trim: true,
      maxlength: 100,
      default: null,
      index: true,
    },
    rejectionReason: {
      type: String,
      trim: true,
      maxlength: 400,
      default: '',
    },
    status: {
      type: String,
      enum: Object.values(PICKUP_STATUS),
      default: PICKUP_STATUS.REQUESTED,
      index: true,
    },
    trackingHistory: {
      type: [trackingEntrySchema],
      default: [],
    },
    receipt: {
      receiptId: { type: String, default: null },
      issuedAt: { type: Date, default: null },
      pointsAwarded: { type: Number, default: 0 },
      co2Saved: { type: Number, default: 0 },
      remarks: { type: String, default: '' },
    },
    completionVerifiedByAdmin: {
      type: Boolean,
      default: false,
    },
    completionVerifiedAt: {
      type: Date,
      default: null,
    },
    completionVerifiedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
  },
  { timestamps: true }
);

pickupRequestSchema.index({ citizenId: 1, status: 1, createdAt: -1 });
pickupRequestSchema.index({ assignedAgentId: 1, status: 1, pickupDate: 1 });
pickupRequestSchema.index({ location: '2dsphere' });
pickupRequestSchema.index(
  { citizenId: 1, idempotencyKey: 1 },
  {
    unique: true,
    partialFilterExpression: { idempotencyKey: { $type: 'string' } },
  }
);

const { createHybridModel } = require('../config/embeddedStore');

module.exports = createHybridModel('PickupRequest', mongoose.model('PickupRequest', pickupRequestSchema));
