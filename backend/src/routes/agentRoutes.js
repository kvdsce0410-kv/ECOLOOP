const express = require('express');
const { body } = require('express-validator');
const {
  getDashboard,
  getAssignedPickups,
  getPerformance,
  updateAvailability,
} = require('../controllers/agentController');
const { authenticate, authorizeRoles } = require('../middleware/auth');
const { validateRequest } = require('../middleware/validate');

const router = express.Router();

router.use(authenticate, authorizeRoles('agent'));

router.get('/dashboard', getDashboard);
router.get('/assigned-pickups', getAssignedPickups);
router.get('/performance', getPerformance);
router.patch(
  '/availability',
  [body('availability').isIn(['available', 'busy', 'offline']).withMessage('Invalid availability')],
  validateRequest,
  updateAvailability
);

module.exports = router;
