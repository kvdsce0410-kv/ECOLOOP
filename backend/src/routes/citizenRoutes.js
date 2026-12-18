const express = require('express');
const { body } = require('express-validator');
const { getProfile, updateProfile, getDashboard, getHistory } = require('../controllers/citizenController');
const { authenticate, authorizeRoles } = require('../middleware/auth');
const { validateRequest } = require('../middleware/validate');

const router = express.Router();

router.use(authenticate, authorizeRoles('citizen'));

router.get('/profile', getProfile);
router.put(
  '/profile',
  [
    body('name').optional().trim().isLength({ min: 2, max: 100 }).withMessage('Name must be 2-100 characters'),
    body('phone').optional().trim().isLength({ min: 7, max: 20 }).withMessage('Phone must be 7-20 characters'),
    body('address').optional().trim().isLength({ min: 4, max: 300 }).withMessage('Address must be 4-300 characters'),
    body('lat')
      .optional({ values: 'null' })
      .isFloat({ min: -90, max: 90 })
      .withMessage('Valid latitude (-90 to 90) is required'),
    body('lng')
      .optional({ values: 'null' })
      .isFloat({ min: -180, max: 180 })
      .withMessage('Valid longitude (-180 to 180) is required'),
    body('placeId')
      .optional({ values: 'null' })
      .isString()
      .trim()
      .isLength({ max: 200 })
      .withMessage('Place ID must be at most 200 characters'),
  ],
  validateRequest,
  updateProfile
);
router.get('/dashboard', getDashboard);
router.get('/history', getHistory);

module.exports = router;
