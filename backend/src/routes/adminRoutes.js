const express = require('express');
const { body, param } = require('express-validator');
const {
  getDashboard,
  getUsers,
  updateUser,
  getAgents,
  createAgent,
  getAnalytics,
  getReports,
  verifyPickupCompletion,
  getRewards,
  approveReward,
  rejectReward,
  recordIntake,
  getIntakes,
  getCategories,
  updateCategory,
} = require('../controllers/adminController');
const { authenticate, authorizeRoles } = require('../middleware/auth');
const { validateRequest } = require('../middleware/validate');

const router = express.Router();
const idParamValidator = [param('id').isMongoId().withMessage('Valid ID parameter is required')];

router.use(authenticate, authorizeRoles('admin'));

router.get('/dashboard', getDashboard);
router.get('/users', getUsers);
router.patch(
  '/users/:id',
  [
    ...idParamValidator,
    body('name').optional().trim().isLength({ min: 2, max: 100 }),
    body('phone').optional().trim().isLength({ min: 7, max: 20 }),
    body('address').optional().trim().isLength({ min: 4, max: 300 }),
    body('accountStatus').optional().isIn(['active', 'inactive']),
  ],
  validateRequest,
  updateUser
);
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
router.post(
  '/pickups/:id/verify-completion',
  [
    ...idParamValidator,
    body('remarks').optional().isString().isLength({ max: 400 }),
  ],
  validateRequest,
  verifyPickupCompletion
);
router.get('/rewards', getRewards);
router.patch('/rewards/:id/approve', idParamValidator, validateRequest, approveReward);
router.patch(
  '/rewards/:id/reject',
  [
    ...idParamValidator,
    body('reason').optional().isString().isLength({ max: 400 }),
  ],
  validateRequest,
  rejectReward
);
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
router.put(
  '/categories/:id',
  [
    ...idParamValidator,
    body('pointsPerKg').optional().isFloat({ min: 1, max: 10000 }),
    body('carbonFactorPerKg').optional().isFloat({ min: 0.01, max: 100 }),
    body('recyclingInstructions').optional().isString().isLength({ max: 500 }),
    body('active').optional().isBoolean(),
  ],
  validateRequest,
  updateCategory
);

module.exports = router;
