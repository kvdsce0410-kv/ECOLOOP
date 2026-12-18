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

  test('supports /api/ai/classify-waste with acknowledgement, guidelines, Other category, and 0 scan points', async () => {
    axios.post.mockResolvedValueOnce({
      data: {
        mode: 'live_model',
        model_available: true,
        predicted_category: 'Other',
        confidence: 0.78,
        low_confidence: false,
        detected_label: 'cellular telephone',
        probabilities: { Other: 0.78, Plastic: 0.12 },
        message: 'Classified as Other (78.0% confidence).',
      },
    });

    const res = await request(app)
      .post('/api/ai/classify-waste')
      .set('Authorization', `Bearer ${token}`)
      .attach('image', Buffer.from([0x89, 0x50, 0x4e, 0x47]), {
        filename: 'device.png',
        contentType: 'image/png',
      });

    expect(res.status).toBe(200);
    expect(res.body.data.recognized).toBe(true);
    expect(res.body.data.category).toBe('Other');
    expect(res.body.data.isRecyclable).toBe(false);
    expect(res.body.data.acknowledgement).toContain('We detected Other Waste');
    expect(Array.isArray(res.body.data.recyclingInstructions)).toBe(true);
    expect(res.body.data.ecoPointsRate).toBe(5);
    expect(res.body.data.pointsAwardedOnScan).toBe(0);

    const meRes = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${token}`);
    expect(meRes.status).toBe(200);
    expect(meRes.body.data.user.ecoPointsBalance).toBe(0);
  });

  test('handles unrecognized_waste honestly without fabricating a category', async () => {
    axios.post.mockResolvedValueOnce({
      data: {
        mode: 'unrecognized_waste',
        model_available: true,
        predicted_category: null,
        confidence: 0.21,
        low_confidence: true,
        detected_label: 'web site',
        probabilities: {},
        message: 'No recognizable waste item was detected in this image.',
      },
    });

    const res = await request(app)
      .post('/api/ai/classify-waste')
      .set('Authorization', `Bearer ${token}`)
      .attach('image', Buffer.from([0x89, 0x50, 0x4e, 0x47]), {
        filename: 'screenshot.png',
        contentType: 'image/png',
      });

    expect(res.status).toBe(200);
    expect(res.body.data.mode).toBe('unrecognized_waste');
    expect(res.body.data.recognized).toBe(false);
    expect(res.body.data.category).toBeNull();
    expect(res.body.data.scanId).toBeNull();
  });

  test('validates and preprocesses real JPEG/PNG/WEBP images to 224x224 RGB tensors and maps all 6 classes', async () => {
    const sharp = require('sharp');
    const {
      validateAndPreprocessImage,
      mapImageNetLabelToCategory,
    } = require('../src/services/mobilenetClassifier');

    for (const fmt of ['jpeg', 'png', 'webp']) {
      const buf = await sharp({
        create: { width: 120, height: 90, channels: 3, background: { r: 22, g: 163, b: 74 } },
      })
        .toFormat(fmt)
        .toBuffer();
      const processed = await validateAndPreprocessImage(buf);
      expect(processed.rgbBuffer.length).toBe(224 * 224 * 3);
    }

    await expect(validateAndPreprocessImage(Buffer.from('not-an-image'))).rejects.toThrow(
      'Invalid or corrupted image file'
    );

    expect(mapImageNetLabelToCategory('water bottle')).toBe('Plastic');
    expect(mapImageNetLabelToCategory('carton')).toBe('Paper');
    expect(mapImageNetLabelToCategory('wine bottle')).toBe('Glass');
    expect(mapImageNetLabelToCategory('milk can')).toBe('Metal');
    expect(mapImageNetLabelToCategory('banana')).toBe('Organic');
    expect(mapImageNetLabelToCategory('cellular telephone')).toBe('Other');
    expect(mapImageNetLabelToCategory('Dungeness crab, Cancer magister')).toBeNull();
    expect(mapImageNetLabelToCategory('web site, website')).toBeNull();
  });

  test('returns clean weight-free friendly report for mixed waste without exposing ImageNet species names', async () => {
    axios.post.mockResolvedValueOnce({
      data: {
        mode: 'live_model',
        model_available: true,
        predicted_category: 'Paper',
        detected_categories: ['Paper', 'Plastic'],
        confidence: 0.84,
        low_confidence: false,
        detected_label: 'Paper and Plastic packaging',
        description: 'Mixed clean paper and plastic containers visible in frame.',
        probabilities: { Paper: 0.56, Plastic: 0.28 },
      },
    });

    const res = await request(app)
      .post('/api/ai/classify-waste')
      .set('Authorization', `Bearer ${token}`)
      .attach('image', Buffer.from([0x89, 0x50, 0x4e, 0x47]), {
        filename: 'mixed.png',
        contentType: 'image/png',
      });

    expect(res.status).toBe(200);
    expect(res.body.data.recognized).toBe(true);
    expect(res.body.data.mixedWaste).toBe(true);
    expect(res.body.data.detectedCategories).toEqual(['Paper', 'Plastic']);
    expect(res.body.data.friendlyHeadline).toBe('Waste Successfully Identified!');
    expect(res.body.data.acknowledgement).toContain('mixed recyclable waste');
    expect(res.body.data.closingMessage).toContain('Thank you for contributing');
    expect(JSON.stringify(res.body.data)).not.toMatch(/crab|magister/i);
  });
});

