const jwt = require('jsonwebtoken');
const env = require('../config/env');
const User = require('../models/User');
const { AppError } = require('./errorHandler');

async function authenticate(req, _res, next) {
  try {
    const authHeader = req.headers.authorization || '';
    if (!authHeader.startsWith('Bearer ')) {
      return next(new AppError('Authentication token missing', 401));
    }

    const token = authHeader.slice(7).trim();
    if (!token) {
      return next(new AppError('Authentication token missing', 401));
    }

    if (!env.jwtSecret) {
      return next(new AppError('Server JWT configuration missing', 500));
    }

    let decoded;
    try {
      decoded = jwt.verify(token, env.jwtSecret);
    } catch (err) {
      const msg =
        err.name === 'TokenExpiredError' ? 'Session expired. Please login again.' : 'Invalid token.';
      return next(new AppError(msg, 401));
    }

    const user = await User.findById(decoded.id);
    if (!user) {
      return next(new AppError('User account no longer exists', 401));
    }
    if (user.accountStatus !== 'active') {
      return next(new AppError('Your account has been deactivated. Contact an administrator.', 403));
    }

    req.user = user;
    return next();
  } catch (err) {
    return next(err);
  }
}

function authorizeRoles(...allowedRoles) {
  return (req, _res, next) => {
    if (!req.user) {
      return next(new AppError('Authentication required', 401));
    }
    if (!allowedRoles.includes(req.user.role)) {
      return next(
        new AppError(
          `Access denied: role '${req.user.role}' is not authorized for this resource`,
          403
        )
      );
    }
    return next();
  };
}

module.exports = { authenticate, authorizeRoles };
