const axios = require('axios');
const FormData = require('form-data');
const env = require('../config/env');
const WasteItem = require('../models/WasteItem');
const { getCategoryConfig } = require('./rewardService');
const { AppError } = require('../middleware/errorHandler');

async function classifyWasteImage({ file, citizenId }) {
  if (!file) {
    throw new AppError('Please upload a waste image to classify', 400);
  }

  const form = new FormData();
  form.append('file', file.buffer, {
    filename: file.originalname || 'waste.jpg',
    contentType: file.mimetype,
  });

  let aiData;
  try {
    const response = await axios.post(`${env.aiServiceUrl}/predict`, form, {
      headers: {
        ...form.getHeaders(),
      },
      timeout: 15000,
    });
    aiData = response.data;
  } catch (err) {
    if (err.response) {
      const detail = err.response.data?.detail || err.response.data?.message || 'AI classification failed';
      throw new AppError(detail, err.response.status >= 400 && err.response.status < 500 ? err.response.status : 502);
    }
    throw new AppError(
      'AI classification microservice is currently unavailable. Please select a waste category manually.',
      503
    );
  }

  // Handle model_not_configured honestly without fabricating predictions
  if (aiData.mode === 'model_not_configured') {
    return {
      mode: 'model_not_configured',
      modelAvailable: false,
      predictedCategory: null,
      confidence: null,
      lowConfidence: true,
      message:
        aiData.message ||
        'Trained six-class MobileNetV2 model is not configured on the AI microservice.',
      probabilities: aiData.probabilities || {},
      scanId: null,
    };
  }

  const predictedCategory = aiData.predicted_category;
  const confidence = Number(aiData.confidence || 0);
  const categoryInfo = predictedCategory ? await getCategoryConfig(predictedCategory) : null;

  const wasteItem = await WasteItem.create({
    citizenId,
    category: predictedCategory || 'Plastic',
    imageReference: file.originalname || 'uploaded-image',
    predictedCategory,
    confidence,
    aiMode: aiData.mode || 'live_model',
  });

  return {
    scanId: wasteItem._id,
    mode: aiData.mode,
    modelAvailable: Boolean(aiData.model_available),
    predictedCategory,
    confidence,
    lowConfidence: Boolean(aiData.low_confidence),
    message: aiData.message,
    probabilities: aiData.probabilities || {},
    pointsPerKg: categoryInfo?.pointsPerKg ?? null,
    carbonFactorPerKg: categoryInfo?.carbonFactorPerKg ?? null,
    recyclingInstructions: categoryInfo?.recyclingInstructions ?? '',
    preparationTips: categoryInfo?.preparationTips ?? [],
  };
}

module.exports = { classifyWasteImage };
