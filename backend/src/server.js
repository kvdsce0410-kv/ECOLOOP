const env = require('./config/env');
const { connectDatabase } = require('./config/database');
const { ensureDefaultCategories, ensureDefaultVouchers } = require('./services/seedDefaults');
const app = require('./app');

async function startServer() {
  if (env.mongodbUri) {
    try {
      await connectDatabase(env.mongodbUri);
      await ensureDefaultCategories();
      await ensureDefaultVouchers();
      console.log('[EcoLoop DB] Connected to MongoDB successfully.');
    } catch (err) {
      console.error('[EcoLoop DB] Failed to connect to MongoDB:', err.message);
      if (env.appMode === 'live') {
        console.warn('[EcoLoop DB] API starting without active DB connection; health endpoint will report disconnected.');
      }
    }
  } else {
    console.warn('[EcoLoop DB] MONGODB_URI not set; starting API without active DB connection.');
  }

  app.listen(env.port, '0.0.0.0', () => {
    console.log(`[EcoLoop API] Server running on http://0.0.0.0:${env.port} (${env.nodeEnv})`);
  });
}

startServer();
