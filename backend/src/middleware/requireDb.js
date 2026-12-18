const { getDatabaseStatus } = require('../config/database');
const { AppError } = require('./errorHandler');

function requireDatabase(_req, _res, next) {
  if (!getDatabaseStatus().connected) {
    return next(
      new AppError(
        'Database is not connected. Verify MONGODB_URI in backend/.env and ensure MongoDB is running.',
        503
      )
    );
  }
  return next();
}

module.exports = { requireDatabase };
