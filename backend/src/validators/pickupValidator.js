const { body } = require('express-validator');
const { CATEGORY_NAMES, PICKUP_TIME_SLOTS, PICKUP_STATUS } = require('../config/constants');

const createPickupValidator = [
  body('wasteCategory')
    .isIn(CATEGORY_NAMES)
    .withMessage(`Waste category must be one of: ${CATEGORY_NAMES.join(', ')}`),
  body('estimatedWeight')
    .isFloat({ min: 0.1, max: 1000 })
    .withMessage('Estimated weight must be between 0.1 and 1000 kg'),
  body('pickupDate').isISO8601().withMessage('Valid pickup date is required'),
  body('timeSlot')
    .isIn(PICKUP_TIME_SLOTS)
    .withMessage(`Time slot must be one of: ${PICKUP_TIME_SLOTS.join(', ')}`),
  body('address')
    .trim()
    .isLength({ min: 5, max: 300 })
    .withMessage('Pickup address must be between 5 and 300 characters'),
  body('lat')
    .optional({ values: 'null' })
    .isFloat({ min: -90, max: 90 })
    .withMessage('Valid latitude (-90 to 90) is required'),
  body('lng')
    .optional({ values: 'null' })
    .isFloat({ min: -180, max: 180 })
    .withMessage('Valid longitude (-180 to 180) is required'),
  body('additionalInstructions').optional().isString().isLength({ max: 400 }),
  body('idempotencyKey').optional({ nullable: true }).isString().isLength({ max: 100 }),
];

const assignAgentValidator = [
  body('agentId').isMongoId().withMessage('Valid agent ID is required'),
  body('remarks').optional().isString().isLength({ max: 400 }),
];

const verifyPickupValidator = [
  body('actualCategory')
    .optional()
    .isIn(CATEGORY_NAMES)
    .withMessage('Invalid waste category'),
  body('verifiedWeight')
    .isFloat({ min: 0.05, max: 2000 })
    .withMessage('Verified weight must be between 0.05 and 2000 kg'),
  body('remarks').optional().isString().isLength({ max: 400 }),
];

const updateStatusValidator = [
  body('status')
    .isIn(Object.values(PICKUP_STATUS))
    .withMessage('Invalid pickup status'),
  body('remarks').optional().isString().isLength({ max: 400 }),
  body('verifiedWeight')
    .optional()
    .isFloat({ min: 0.05, max: 2000 })
    .withMessage('Verified weight must be between 0.05 and 2000 kg'),
  body('actualCategory')
    .optional()
    .isIn(CATEGORY_NAMES)
    .withMessage('Invalid waste category'),
];

module.exports = {
  createPickupValidator,
  assignAgentValidator,
  verifyPickupValidator,
  updateStatusValidator,
};
