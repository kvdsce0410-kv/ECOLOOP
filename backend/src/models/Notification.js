const mongoose = require('mongoose');

const notificationSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    title: {
      type: String,
      required: true,
      trim: true,
    },
    message: {
      type: String,
      required: true,
      trim: true,
    },
    type: {
      type: String,
      enum: ['pickup', 'reward', 'system', 'verification'],
      default: 'system',
    },
    read: {
      type: Boolean,
      default: false,
      index: true,
    },
    relatedPickupId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'PickupRequest',
      default: null,
    },
  },
  { timestamps: true }
);

const { createHybridModel } = require('../config/embeddedStore');

module.exports = createHybridModel('Notification', mongoose.model('Notification', notificationSchema));
