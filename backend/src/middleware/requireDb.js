const mongoose = require('mongoose');
const { AppError } = require('./errorHandler');

function requireDatabase(_req, _res, next) {
  if (mongoose.connection.readyState !== 1) {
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
