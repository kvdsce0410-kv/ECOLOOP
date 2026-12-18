const axios = require('axios');
const env = require('../config/env');
const { getDatabaseStatus } = require('../config/database');
const { getMobileNetStatus } = require('../services/mobilenetClassifier');
const User = require('../models/User');
const PickupRequest = require('../models/PickupRequest');
const WasteCategory = require('../models/WasteCategory');
const { DEFAULT_WASTE_CATEGORIES, PICKUP_STATUS } = require('../config/constants');
const { sendSuccess } = require('../utils/apiResponse');

async function health(_req, res) {
  const db = getDatabaseStatus();
  const localMobileNet = getMobileNetStatus();
  let aiService = {
    reachable: true,
    mode: env.geminiApiKey ? 'gemini_vision_with_mobilenet_fallback' : 'mobilenet_v2_local',
    engine: env.geminiApiKey
      ? 'Gemini 4 Hydrogen + MobileNetV2 (TFJS)'
      : 'MobileNetV2 (TensorFlow.js)',
    modelAvailable: true,
    mobilenetReady: localMobileNet.ready,
  };

  if (env.externalAiServiceConfigured) {
    try {
      const aiRes = await axios.get(`${env.aiServiceUrl}/health`, { timeout: 2500 });
      if (aiRes.data?.service === 'ecoloop-ai-service') {
        aiService = {
          reachable: true,
          ...aiRes.data,
        };
      }
    } catch {
      // Keep local engine status active cleanly
    }
  }

  return sendSuccess(res, {
    message: 'EcoLoop API health status',
    data: {
      service: 'ecoloop-backend',
      mode: env.appMode,
      database: db,
      aiService,
      timestamp: new Date().toISOString(),
    },
  });
}

async function getPublicStats(_req, res, next) {
  try {
    const db = getDatabaseStatus();
    if (!db.connected) {
      return sendSuccess(res, {
        message: 'Database not connected; returning baseline metadata',
        data: {
          isLiveDatabase: false,
          totalWeightRecycled: 0,
          totalCo2Saved: 0,
          activeCitizens: 0,
          completedPickups: 0,
          wasteCategories: DEFAULT_WASTE_CATEGORIES,
        },
      });
    }

    const [pickupAgg, activeCitizens, categories] = await Promise.all([
      PickupRequest.aggregate([
        {
          $match: {
            status: { $in: [PICKUP_STATUS.COLLECTED, PICKUP_STATUS.COMPLETED, PICKUP_STATUS.RECYCLED] },
          },
        },
        {
          $group: {
            _id: null,
            totalWeightRecycled: { $sum: { $ifNull: ['$verifiedWeight', 0] } },
            totalCo2Saved: { $sum: { $ifNull: ['$receipt.co2Saved', 0] } },
            completedPickups: { $sum: 1 },
          },
        },
      ]),
      User.countDocuments({ role: 'citizen', accountStatus: 'active' }),
      WasteCategory.find({ active: true }).sort({ name: 1 }),
    ]);

    const summary = pickupAgg[0] || {
      totalWeightRecycled: 0,
      totalCo2Saved: 0,
      completedPickups: 0,
    };

    return sendSuccess(res, {
      message: 'Public platform statistics retrieved',
      data: {
        isLiveDatabase: true,
        totalWeightRecycled: Number(summary.totalWeightRecycled.toFixed(2)),
        totalCo2Saved: Number(summary.totalCo2Saved.toFixed(2)),
        activeCitizens,
        completedPickups: summary.completedPickups,
        wasteCategories: categories.length ? categories : DEFAULT_WASTE_CATEGORIES,
      },
    });
  } catch (err) {
    return next(err);
  }
}

module.exports = { health, getPublicStats };
