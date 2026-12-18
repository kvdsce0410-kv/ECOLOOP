const express = require('express');
const { param } = require('express-validator');
const {
  getMyNotifications,
  markRead,
  markAllRead,
} = require('../controllers/notificationController');
const { authenticate } = require('../middleware/auth');
const { validateRequest } = require('../middleware/validate');

const router = express.Router();

router.use(authenticate);

router.get('/', getMyNotifications);
router.patch('/read-all', markAllRead);
router.patch(
  '/:id/read',
  [param('id').isMongoId().withMessage('Valid notification ID is required')],
  validateRequest,
  markRead
);

module.exports = router;
