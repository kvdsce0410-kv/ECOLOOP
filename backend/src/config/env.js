require('dotenv').config();
const { getOrCreateJwtSecret } = require('./embeddedStore');

const isTest = process.env.NODE_ENV === 'test';

function cleanStr(val) {
  if (typeof val !== 'string') return '';
  const trimmed = val.trim();
  if (!trimmed || trimmed === '50') return '';
  return trimmed;
}

const rawMongoUri = cleanStr(process.env.MONGODB_URI);
const validMongoUri = /^mongodb(\+srv)?:\/\//i.test(rawMongoUri) ? rawMongoUri : '';

const rawJwtSecret = cleanStr(process.env.JWT_SECRET);
const validJwtSecret = rawJwtSecret.length >= 16 ? rawJwtSecret : '';

const rawJwtExpiresIn = cleanStr(process.env.JWT_EXPIRES_IN);
const validJwtExpiresIn = /^\d+[smhdwy]$/i.test(rawJwtExpiresIn) ? rawJwtExpiresIn : '7d';

const rawAiUrl = cleanStr(process.env.AI_SERVICE_URL);
const validAiUrl = /^https?:\/\//i.test(rawAiUrl) ? rawAiUrl : '';

const rawThreshold = cleanStr(process.env.CONFIDENCE_THRESHOLD);
const parsedThreshold = rawThreshold ? Number(rawThreshold) : NaN;
const validThreshold =
  Number.isFinite(parsedThreshold) && parsedThreshold > 0 && parsedThreshold <= 1
    ? parsedThreshold
    : 0.45;

const rawSeedEmail = cleanStr(process.env.ADMIN_SEED_EMAIL);
const rawSeedPassword = cleanStr(process.env.ADMIN_SEED_PASSWORD);
const rawAppMode = cleanStr(process.env.APP_MODE);
const rawCorsOrigin = cleanStr(process.env.CORS_ORIGIN);

const env = {
  port: Number(process.env.PORT || 3000),
  nodeEnv: process.env.NODE_ENV || 'development',
  appMode: rawAppMode === 'demo' || rawAppMode === 'live' ? rawAppMode : 'live',
  mongodbUri: validMongoUri,
  jwtSecret:
    validJwtSecret ||
    (isTest ? 'ecoloop-test-only-jwt-secret-key-2026' : getOrCreateJwtSecret()),
  jwtExpiresIn: validJwtExpiresIn,
  corsOrigin: rawCorsOrigin || '*',
  aiServiceUrl: validAiUrl || 'http://127.0.0.1:8000',
  externalAiServiceConfigured: Boolean(validAiUrl),
  geminiApiKey: cleanStr(process.env.GEMINI_API_KEY),
  confidenceThreshold: validThreshold,
  adminSeedEmail: rawSeedEmail.includes('@') ? rawSeedEmail : 'admin@ecoloop.local',
  adminSeedPassword: rawSeedPassword.length >= 8 ? rawSeedPassword : 'EcoAdmin@2026!',
};

module.exports = env;
