const express = require('express');
const request = require('supertest');
const mongoose = require('mongoose');
const { requireDatabase } = require('../src/middleware/requireDb');
const { errorHandler } = require('../src/middleware/errorHandler');

describe('Database Connection Guard Middleware', () => {
  test('returns 503 immediately instead of buffering when mongoose is disconnected', async () => {
    const miniApp = express();
    miniApp.get('/probe', requireDatabase, (_req, res) => res.json({ ok: true }));
    miniApp.use(errorHandler);

    const originalDescriptor = Object.getOwnPropertyDescriptor(mongoose.connection, 'readyState');
    Object.defineProperty(mongoose.connection, 'readyState', {
      configurable: true,
      get: () => 0,
    });

    try {
      const res = await request(miniApp).get('/probe');
      expect(res.status).toBe(503);
      expect(res.body.success).toBe(false);
      expect(res.body.message).toMatch(/Database is not connected/i);
    } finally {
      if (originalDescriptor) {
        Object.defineProperty(mongoose.connection, 'readyState', originalDescriptor);
      } else {
        delete mongoose.connection.readyState;
      }
    }
  });
});
