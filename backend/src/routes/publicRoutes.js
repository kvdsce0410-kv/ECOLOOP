const express = require('express');
const { health, getPublicStats } = require('../controllers/publicController');

const router = express.Router();

router.get('/health', health);
router.get('/public/stats', getPublicStats);

module.exports = router;
