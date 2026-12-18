require('dotenv').config();
const { getOrCreateJwtSecret } = require('./embeddedStore');

const isTest = process.env.NODE_ENV === 'test';

const env = {
  port: Number(process.env.PORT || 3000),
  nodeEnv: process.env.NODE_ENV || 'development',
  appMode: process.env.APP_MODE || 'live',
  mongodbUri: process.env.MONGODB_URI || '',
  jwtSecret:
    process.env.JWT_SECRET ||
    (isTest ? 'ecoloop-test-only-jwt-secret-key-2026' : getOrCreateJwtSecret()),
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  corsOrigin: process.env.CORS_ORIGIN || '*',
  aiServiceUrl: process.env.AI_SERVICE_URL || 'http://127.0.0.1:8000',
  externalAiServiceConfigured: Boolean(process.env.AI_SERVICE_URL),
  geminiApiKey: process.env.GEMINI_API_KEY || '',
  confidenceThreshold: Number(process.env.CONFIDENCE_THRESHOLD || 0.45),
};

module.exports = env;
