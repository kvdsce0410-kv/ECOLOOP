const express = require('express');
const { param } = require('express-validator');
const {
  createPickup,
  getMyPickups,
  getAllPickups,
  getPickupById,
  assignPickup,
  verifyPickup,
  updatePickupStatus,
} = require('../controllers/pickupController');
const {
  createPickupValidator,
  assignAgentValidator,
  verifyPickupValidator,
  updateStatusValidator,
} = require('../validators/pickupValidator');
const { validateRequest } = require('../middleware/validate');
const { authenticate, authorizeRoles } = require('../middleware/auth');

const router = express.Router();
const idParamValidator = [param('id').isMongoId().withMessage('Valid pickup ID is required')];

router.use(authenticate);

router.post('/', authorizeRoles('citizen'), createPickupValidator, validateRequest, createPickup);
router.get('/my', authorizeRoles('citizen'), getMyPickups);
router.get('/', authorizeRoles('admin', 'agent'), getAllPickups);
router.get('/:id', idParamValidator, validateRequest, getPickupById);
router.patch(
  '/:id/assign',
  authorizeRoles('admin'),
  idParamValidator,
  assignAgentValidator,
  validateRequest,
  assignPickup
);
router.post(
  '/:id/verify',
  authorizeRoles('agent'),
  idParamValidator,
  verifyPickupValidator,
  validateRequest,
  verifyPickup
);
router.patch(
  '/:id/status',
  authorizeRoles('admin', 'agent'),
  idParamValidator,
  updateStatusValidator,
  validateRequest,
  updatePickupStatus
);

module.exports = router;
