const mongoose = require('mongoose');

const collectorSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      unique: true,
    },
    availability: {
      type: String,
      enum: ['available', 'busy', 'offline'],
      default: 'available',
      index: true,
    },
    serviceArea: {
      type: String,
      default: 'City Central',
      trim: true,
    },
    assignedPickupIds: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'PickupRequest',
      },
    ],
    completedPickupCount: {
      type: Number,
      default: 0,
      min: 0,
    },
    totalVerifiedWeight: {
      type: Number,
      default: 0,
      min: 0,
    },
    performanceMetrics: {
      averageTurnaroundHours: { type: Number, default: 0 },
      completionRate: { type: Number, default: 100 },
      lastCompletedAt: { type: Date, default: null },
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Collector', collectorSchema);
