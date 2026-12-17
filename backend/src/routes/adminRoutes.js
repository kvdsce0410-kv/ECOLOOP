const express = require('express');
const { body } = require('express-validator');
const {
  getDashboard,
  getUsers,
  updateUser,
  getAgents,
  createAgent,
  getAnalytics,
  getReports,
  recordIntake,
  getIntakes,
  getCategories,
  updateCategory,
} = require('../controllers/adminController');
const { authenticate, authorizeRoles } = require('../middleware/auth');
const { validateRequest } = require('../middleware/validate');

const router = express.Router();

router.use(authenticate, authorizeRoles('admin'));

router.get('/dashboard', getDashboard);
router.get('/users', getUsers);
router.patch('/users/:id', updateUser);
router.get('/agents', getAgents);
router.post(
  '/agents',
  [
    body('name').trim().isLength({ min: 2, max: 100 }),
    body('email').isEmail().normalizeEmail(),
    body('phone').trim().isLength({ min: 7, max: 20 }),
    body('address').trim().isLength({ min: 4, max: 300 }),
    body('password').isLength({ min: 8 }),
  ],
  validateRequest,
  createAgent
);
router.get('/analytics', getAnalytics);
router.get('/reports', getReports);
router.get('/intakes', getIntakes);
router.post(
  '/intakes',
  [
    body('pickupId').isMongoId().withMessage('Valid pickup ID is required'),
    body('facilityName').trim().notEmpty().withMessage('Facility name is required'),
    body('batchNumber').trim().notEmpty().withMessage('Batch number is required'),
    body('acceptedWeight').optional().isFloat({ min: 0.01 }),
    body('rejectedWeight').optional().isFloat({ min: 0 }),
  ],
  validateRequest,
  recordIntake
);
router.get('/categories', getCategories);
router.put('/categories/:id', updateCategory);

module.exports = router;
