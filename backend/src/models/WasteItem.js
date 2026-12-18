const mongoose = require('mongoose');
const { CATEGORY_NAMES } = require('../config/constants');

const wasteItemSchema = new mongoose.Schema(
  {
    pickupId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'PickupRequest',
      default: null,
      index: true,
    },
    citizenId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    category: {
      type: String,
      enum: CATEGORY_NAMES,
      required: true,
    },
    imageReference: {
      type: String,
      default: '',
    },
    predictedCategory: {
      type: String,
      default: null,
    },
    confidence: {
      type: Number,
      default: null,
      min: 0,
      max: 1,
    },
    aiMode: {
      type: String,
      enum: ['live_model', 'demo_simulated', 'model_not_configured', 'unrecognized_waste', 'manual'],
      default: 'manual',
    },
    detectedLabel: {
      type: String,
      default: '',
    },
    modelUsed: {
      type: String,
      default: '',
    },
    verifiedWeight: {
      type: Number,
      default: 0,
      min: 0,
    },
    pointsAwarded: {
      type: Number,
      default: 0,
      min: 0,
    },
    co2Saved: {
      type: Number,
      default: 0,
      min: 0,
    },
  },
  { timestamps: true }
);

const { createHybridModel } = require('../config/embeddedStore');

module.exports = createHybridModel('WasteItem', mongoose.model('WasteItem', wasteItemSchema));
