const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const env = require('../config/env');
const User = require('../models/User');
const Collector = require('../models/Collector');
const { AppError } = require('../middleware/errorHandler');
const { sendSuccess } = require('../utils/apiResponse');

function signToken(user) {
  if (!env.jwtSecret) {
    throw new AppError('JWT_SECRET is not configured on the server', 500);
  }
  return jwt.sign({ id: user._id.toString(), role: user.role }, env.jwtSecret, {
    expiresIn: env.jwtExpiresIn,
  });
}

async function register(req, res, next) {
  try {
    const { name, email, phone, address, lat, lng, placeId, password, role = 'citizen' } = req.body;

    const existing = await User.findOne({ email: email.toLowerCase() });
    if (existing) {
      return next(new AppError('An account with this email already exists', 409));
    }

    const hasValidCoords =
      lat !== null &&
      lat !== undefined &&
      lat !== '' &&
      lng !== null &&
      lng !== undefined &&
      lng !== '' &&
      Number.isFinite(Number(lat)) &&
      Number.isFinite(Number(lng));

    const passwordHash = await bcrypt.hash(password, 12);
    const user = await User.create({
      name,
      email: email.toLowerCase(),
      phone,
      address,
      lat: hasValidCoords ? Number(lat) : null,
      lng: hasValidCoords ? Number(lng) : null,
      placeId: typeof placeId === 'string' && placeId.trim() ? placeId.trim() : null,
      passwordHash,
      role,
    });

    if (role === 'agent') {
      await Collector.create({
        userId: user._id,
        availability: 'available',
      });
    }

    const token = signToken(user);
    return sendSuccess(res, {
      statusCode: 201,
      message: 'Account registered successfully',
      data: { token, user },
    });
  } catch (err) {
    return next(err);
  }
}

async function login(req, res, next) {
  try {
    const { email, password } = req.body;
    const user = await User.findOne({ email: email.toLowerCase() }).select('+passwordHash');

    if (!user) {
      return next(new AppError('Invalid email or password', 401));
    }
    if (user.accountStatus !== 'active') {
      return next(new AppError('Account is deactivated. Contact administrator.', 403));
    }

    const isMatch = await bcrypt.compare(password, user.passwordHash);
    if (!isMatch) {
      return next(new AppError('Invalid email or password', 401));
    }

    const token = signToken(user);
    const safeUser = user.toJSON();

    return sendSuccess(res, {
      message: 'Login successful',
      data: { token, user: safeUser },
    });
  } catch (err) {
    return next(err);
  }
}

async function getMe(req, res, next) {
  try {
    return sendSuccess(res, {
      message: 'Authenticated profile retrieved',
      data: { user: req.user },
    });
  } catch (err) {
    return next(err);
  }
}

module.exports = { register, login, getMe, signToken };
