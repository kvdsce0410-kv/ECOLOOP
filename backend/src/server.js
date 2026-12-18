const env = require('./config/env');
const { connectDatabase, activateEmbeddedDatabase } = require('./config/database');
const {
  ensureDefaultCategories,
  ensureDefaultVouchers,
  ensureInitialSeedAccounts,
} = require('./services/seedDefaults');
const { getMobileNetModel } = require('./services/mobilenetClassifier');
const app = require('./app');

async function startServer() {
  let connectedLiveMongo = false;

  if (env.mongodbUri) {
    try {
      await connectDatabase(env.mongodbUri);
      connectedLiveMongo = true;
      console.log('[EcoLoop DB] Connected to MongoDB successfully.');
    } catch (err) {
      console.warn('[EcoLoop DB] MongoDB unavailable (' + err.message + '); activating persistent embedded store.');
    }
  } else {
    console.log('[EcoLoop DB] MONGODB_URI not set; activating persistent embedded store.');
  }

  if (!connectedLiveMongo) {
    activateEmbeddedDatabase();
  }

  await ensureDefaultCategories();
  await ensureDefaultVouchers();
  if (!connectedLiveMongo) {
    await ensureInitialSeedAccounts();
  }

  app.listen(env.port, '0.0.0.0', () => {
    console.log(`[EcoLoop API] Server running on http://0.0.0.0:${env.port} (${env.nodeEnv})`);
    // Pre-warm MobileNetV2 classifier asynchronously so first user scan is fast
    getMobileNetModel()
      .then(() => console.log('[EcoLoop AI] MobileNetV2 classifier loaded and ready.'))
      .catch((err) => console.warn('[EcoLoop AI] Pre-warm deferred:', err.message));
  });
}

startServer();
