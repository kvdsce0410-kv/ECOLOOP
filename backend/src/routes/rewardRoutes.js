const express = require('express');
const { body } = require('express-validator');
const {
  getWallet,
  getTransactions,
  getVouchers,
  redeemVoucher,
} = require('../controllers/rewardController');
const { authenticate, authorizeRoles } = require('../middleware/auth');
const { validateRequest } = require('../middleware/validate');

const router = express.Router();

router.use(authenticate);

router.get('/wallet', authorizeRoles('citizen'), getWallet);
router.get('/transactions', authorizeRoles('citizen'), getTransactions);
router.get('/vouchers', getVouchers);
router.post(
  '/redeem',
  authorizeRoles('citizen'),
  [body('voucherId').isMongoId().withMessage('Valid voucher ID is required')],
  validateRequest,
  redeemVoucher
);

module.exports = router;
