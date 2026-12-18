const { GoogleGenAI } = require('@google/genai');
const env = require('../config/env');

let sharedClient = null;

function getGeminiClient() {
  if (!env.geminiApiKey) return null;
  if (!sharedClient) {
    sharedClient = new GoogleGenAI({
      apiKey: env.geminiApiKey,
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    });
  }
  return sharedClient;
}

const VALID_GEMINI_CATEGORIES = ['Plastic', 'Paper', 'Glass', 'Metal', 'Organic', 'Other'];
const UNCLEAR_IMAGE_MESSAGE =
  "We couldn't clearly identify the waste in this image. Please upload a clearer photograph.";

async function classifyWithGeminiVision(buffer, mimeType, confidenceThreshold = 0.45) {
  const ai = getGeminiClient();
  if (!ai) return null;

  const normalizedMime = mimeType === 'image/jpg' ? 'image/jpeg' : mimeType;
  const base64Data = buffer.toString('base64');

  const prompt = [
    'You are the EcoLoop Smart Waste Vision Classifier.',
    'Carefully inspect this image for household, commercial, or municipal waste materials.',
    'Classify visible waste ONLY into the 6 EcoLoop categories: Plastic, Paper, Glass, Metal, Organic, Other.',
    'If multiple distinct waste types are visible (mixed waste, e.g. paper and plastic together), list every visible category in detectedCategories ordered from most prominent to least prominent, set primaryCategory to the dominant waste type, and set mixedWaste=true.',
    'Write a short, plain-English 1-sentence description of what waste items are visible without mentioning weight, kilograms, or grams.',
    'Set containsWaste=false if the image is blurry, too dark, blank, a UI screenshot, scenery, an animal, or does NOT clearly show physical waste/recyclable items.',
    'Return an honest, realistic confidence score between 0.0 and 1.0.',
  ].join(' ');

  const interaction = await ai.interactions.create({
    model: 'gemini-4-hydrogen',
    store: false,
    input: [
      {
        type: 'image',
        mime_type: normalizedMime,
        data: base64Data,
      },
      {
        type: 'text',
        text: prompt,
      },
    ],
    response_format: {
      type: 'text',
      mime_type: 'application/json',
      schema: {
        type: 'object',
        properties: {
          containsWaste: { type: 'boolean' },
          primaryCategory: {
            type: 'string',
            enum: ['Plastic', 'Paper', 'Glass', 'Metal', 'Organic', 'Other'],
          },
          detectedCategories: {
            type: 'array',
            items: {
              type: 'string',
              enum: ['Plastic', 'Paper', 'Glass', 'Metal', 'Organic', 'Other'],
            },
          },
          mixedWaste: { type: 'boolean' },
          confidence: { type: 'number' },
          description: { type: 'string' },
          detectedItem: { type: 'string' },
        },
        required: ['containsWaste', 'primaryCategory', 'confidence', 'description'],
      },
    },
  });

  const rawText = interaction?.output_text?.trim();
  if (!rawText) {
    throw new Error('Empty response from Gemini Vision classifier');
  }

  const parsed = JSON.parse(rawText);
  const confidence = Math.max(0, Math.min(1, Number(parsed.confidence || 0)));

  if (!parsed.containsWaste || confidence < 0.3) {
    return {
      mode: 'unrecognized_waste',
      modelAvailable: true,
      recognized: false,
      predictedCategory: null,
      detectedCategories: [],
      mixedWaste: false,
      confidence: Number(confidence.toFixed(4)),
      lowConfidence: true,
      detectedLabel: '',
      description: '',
      probabilities: {},
      modelUsed: 'EcoLoop Gemini Waste Vision Model',
      modelLimitations: 'Requires a clear, well-lit view of physical waste materials.',
      message: UNCLEAR_IMAGE_MESSAGE,
    };
  }

  const primaryCategory = VALID_GEMINI_CATEGORIES.includes(parsed.primaryCategory)
    ? parsed.primaryCategory
    : 'Other';

  const normalizedCategories = Array.from(
    new Set(
      [
        primaryCategory,
        ...(Array.isArray(parsed.detectedCategories) ? parsed.detectedCategories : []),
      ].filter((c) => VALID_GEMINI_CATEGORIES.includes(c))
    )
  );

  const mixedWaste = Boolean(parsed.mixedWaste || normalizedCategories.length > 1);
  const lowConfidence = confidence < confidenceThreshold;
  const cleanDescription = String(parsed.description || parsed.detectedItem || `${primaryCategory} waste item.`)
    .replace(/\b\d+(\.\d+)?\s*(kg|kilograms?|g|grams?)\b/gi, '')
    .trim();

  const probabilities = {};
  const remainder = Math.max(0, 1 - confidence);
  probabilities[primaryCategory] = Number(confidence.toFixed(4));
  if (normalizedCategories.length > 1 && remainder > 0) {
    const share = remainder / (normalizedCategories.length - 1);
    normalizedCategories.slice(1).forEach((c) => {
      probabilities[c] = Number(share.toFixed(4));
    });
  }

  return {
    mode: 'live_model',
    modelAvailable: true,
    recognized: true,
    predictedCategory: primaryCategory,
    detectedCategories: normalizedCategories,
    mixedWaste,
    multipleItemsDetected: mixedWaste,
    confidence: Number(confidence.toFixed(4)),
    lowConfidence,
    detectedLabel: parsed.detectedItem || primaryCategory,
    description: cleanDescription,
    probabilities,
    modelUsed: 'EcoLoop Gemini Waste Vision Model',
    modelLimitations:
      'Visual waste material analysis across Plastic, Paper, Glass, Metal, Organic, and Other.',
    message: lowConfidence
      ? `Low confidence (${(confidence * 100).toFixed(
          1
        )}%). The waste appears closest to ${primaryCategory} — please verify manually.`
      : mixedWaste
      ? `We detected mixed waste in your image, including visible ${normalizedCategories.join(' and ')} materials.`
      : `We detected ${primaryCategory} waste in your image.`,
  };
}

module.exports = {
  classifyWithGeminiVision,
};
