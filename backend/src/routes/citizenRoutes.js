const express = require('express');
const { getProfile, updateProfile, getDashboard, getHistory } = require('../controllers/citizenController');
const { authenticate, authorizeRoles } = require('../middleware/auth');

const router = express.Router();

router.use(authenticate, authorizeRoles('citizen'));

router.get('/profile', getProfile);
router.put('/profile', updateProfile);
router.get('/dashboard', getDashboard);
router.get('/history', getHistory);

module.exports = router;
