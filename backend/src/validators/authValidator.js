const { body } = require('express-validator');

const registerValidator = [
  body('name')
    .trim()
    .isLength({ min: 2, max: 100 })
    .withMessage('Full name must be between 2 and 100 characters'),
  body('email').trim().isEmail().withMessage('Valid email is required').normalizeEmail(),
  body('phone')
    .trim()
    .isLength({ min: 7, max: 20 })
    .withMessage('Valid phone number is required'),
  body('address')
    .trim()
    .isLength({ min: 4, max: 300 })
    .withMessage('Address must be between 4 and 300 characters'),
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
  body('password')
    .isLength({ min: 8 })
    .withMessage('Password must be at least 8 characters long'),
  body('role')
    .optional()
    .isIn(['citizen', 'agent', 'admin'])
    .withMessage('Invalid role specified'),
];

const loginValidator = [
  body('email').trim().isEmail().withMessage('Valid email is required').normalizeEmail(),
  body('password').notEmpty().withMessage('Password is required'),
];

module.exports = { registerValidator, loginValidator };
