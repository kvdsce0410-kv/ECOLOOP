const mongoose = require('mongoose');
const { enableEmbeddedStore, isEmbeddedStoreActive } = require('./embeddedStore');

mongoose.set('bufferCommands', false);

let isConnected = false;

async function connectDatabase(uri) {
  if (!uri) {
    throw new Error('MONGODB_URI is not configured.');
  }
  if (mongoose.connection.readyState === 1) {
    isConnected = true;
    return mongoose.connection;
  }

  mongoose.set('strictQuery', true);
  await mongoose.connect(uri, {
    serverSelectionTimeoutMS: 5000,
  });
  isConnected = true;
  return mongoose.connection;
}

function activateEmbeddedDatabase() {
  enableEmbeddedStore();
  isConnected = true;
}

function getDatabaseStatus() {
  if (isEmbeddedStoreActive()) {
    return {
      connected: true,
      state: 'connected',
      mode: 'embedded',
    };
  }
  const state = mongoose.connection.readyState;
  const labels = {
    0: 'disconnected',
    1: 'connected',
    2: 'connecting',
    3: 'disconnecting',
  };
  return {
    connected: state === 1,
    state: labels[state] || 'unknown',
    mode: state === 1 ? 'mongodb' : 'none',
  };
}

module.exports = { connectDatabase, activateEmbeddedDatabase, getDatabaseStatus };
