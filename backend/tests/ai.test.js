const request = require('supertest');
const axios = require('axios');
const app = require('../src/app');

jest.mock('axios');

describe('AI Classification Proxy Endpoint (/api/ai/classify)', () => {
  let token;

  beforeEach(async () => {
    jest.clearAllMocks();
    const res = await request(app).post('/api/auth/register').send({
      name: 'AI Tester',
      email: `ai-${Date.now()}@test.ecoloop`,
      phone: '+91 98765 99999',
      address: '10 AI Park',
      password: 'Password123!',
      role: 'citizen',
    });
    token = res.body.data.token;
  });

  test('rejects invalid non-image upload via Multer filter', async () => {
    const res = await request(app)
      .post('/api/ai/classify')
      .set('Authorization', `Bearer ${token}`)
      .attach('image', Buffer.from('not an image'), {
        filename: 'doc.txt',
        contentType: 'text/plain',
      });
    expect(res.status).toBe(400);
  });

  test('handles model_not_configured honestly without fabricating predictions', async () => {
    axios.post.mockResolvedValueOnce({
      data: {
        mode: 'model_not_configured',
        model_available: false,
        predicted_category: null,
        confidence: null,
        low_confidence: true,
        probabilities: {},
        message: 'Trained six-class MobileNetV2 model is not configured.',
      },
    });

    const res = await request(app)
      .post('/api/ai/classify')
      .set('Authorization', `Bearer ${token}`)
      .attach('image', Buffer.from([0x89, 0x50, 0x4e, 0x47]), {
        filename: 'sample.png',
        contentType: 'image/png',
      });

    expect(res.status).toBe(200);
    expect(res.body.data.mode).toBe('model_not_configured');
    expect(res.body.data.predictedCategory).toBeNull();
  });

  test('returns enriched category instructions & rate on valid live_model classification', async () => {
    axios.post.mockResolvedValueOnce({
      data: {
        mode: 'live_model',
        model_available: true,
        predicted_category: 'E-Waste',
        confidence: 0.48,
        low_confidence: true,
        probabilities: { 'E-Waste': 0.48, Plastic: 0.22 },
        message: 'Low confidence prediction (48.0%). Please confirm category manually.',
      },
    });

    const res = await request(app)
      .post('/api/ai/classify')
      .set('Authorization', `Bearer ${token}`)
      .attach('image', Buffer.from([0x89, 0x50, 0x4e, 0x47]), {
        filename: 'router.png',
        contentType: 'image/png',
      });

    expect(res.status).toBe(200);
    expect(res.body.data.predictedCategory).toBe('E-Waste');
    expect(res.body.data.lowConfidence).toBe(true);
    expect(res.body.data.pointsPerKg).toBe(100);
    expect(res.body.data.scanId).toBeTruthy();
  });

  test('returns 503 when FastAPI AI microservice is unreachable', async () => {
    axios.post.mockRejectedValueOnce(new Error('connect ECONNREFUSED 127.0.0.1:8000'));

    const res = await request(app)
      .post('/api/ai/classify')
      .set('Authorization', `Bearer ${token}`)
      .attach('image', Buffer.from([0x89, 0x50, 0x4e, 0x47]), {
        filename: 'bottle.png',
        contentType: 'image/png',
      });

    expect(res.status).toBe(503);
    expect(res.body.success).toBe(false);
  });
});
