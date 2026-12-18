const express = require('express');
const { classify } = require('../controllers/aiController');
const { authenticate } = require('../middleware/auth');
const { uploadWasteImage } = require('../middleware/upload');
const { aiRateLimiter } = require('../middleware/rateLimiter');

const router = express.Router();

router.post('/classify', authenticate, aiRateLimiter, uploadWasteImage.single('image'), classify);
router.post(
  '/classify-waste',
  authenticate,
  aiRateLimiter,
  uploadWasteImage.single('image'),
  classify
);

module.exports = router;
