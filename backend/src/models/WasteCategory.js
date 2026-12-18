const mongoose = require('mongoose');
const { CATEGORY_NAMES } = require('../config/constants');

const wasteCategorySchema = new mongoose.Schema(
  {
    name: {
      type: String,
      enum: CATEGORY_NAMES,
      required: true,
      unique: true,
    },
    slug: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
    },
    pointsPerKg: {
      type: Number,
      required: true,
      min: 0,
    },
    carbonFactorPerKg: {
      type: Number,
      required: true,
      min: 0,
    },
    recyclingInstructions: {
      type: String,
      default: '',
    },
    preparationTips: {
      type: [String],
      default: [],
    },
    active: {
      type: Boolean,
      default: true,
    },
  },
  { timestamps: true }
);

const { createHybridModel } = require('../config/embeddedStore');

module.exports = createHybridModel('WasteCategory', mongoose.model('WasteCategory', wasteCategorySchema));
