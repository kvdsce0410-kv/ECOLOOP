require('dotenv').config();

const isTest = process.env.NODE_ENV === 'test';

const env = {
  port: Number(process.env.PORT || 3000),
  nodeEnv: process.env.NODE_ENV || 'development',
  appMode: process.env.APP_MODE || 'live',
  mongodbUri: process.env.MONGODB_URI || '',
  jwtSecret:
    process.env.JWT_SECRET ||
    (isTest ? 'ecoloop-test-only-jwt-secret-key-2026' : ''),
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  corsOrigin: process.env.CORS_ORIGIN || '*',
  aiServiceUrl: process.env.AI_SERVICE_URL || 'http://127.0.0.1:8000',
};

if (!env.jwtSecret && !isTest) {
  // Never hardcode a production secret; warn loudly if missing in non-test environments.
  console.warn(
    '[EcoLoop Config] WARNING: JWT_SECRET is not set in environment variables. Auth token signing/verification will fail until configured.'
  );
}

module.exports = env;
