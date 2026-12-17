const crypto = require('crypto');

function generateCode(prefix) {
  const random = crypto.randomBytes(3).toString('hex').toUpperCase();
  const stamp = Date.now().toString(36).toUpperCase().slice(-4);
  return `${prefix}-${stamp}-${random}`;
}

function generateCouponCode() {
  const partA = crypto.randomBytes(2).toString('hex').toUpperCase();
  const partB = crypto.randomBytes(2).toString('hex').toUpperCase();
  return `ECO-${partA}-${partB}`;
}

module.exports = { generateCode, generateCouponCode };
