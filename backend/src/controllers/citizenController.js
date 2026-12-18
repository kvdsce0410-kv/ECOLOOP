const User = require('../models/User');
const PickupRequest = require('../models/PickupRequest');
const Notification = require('../models/Notification');
const { PICKUP_STATUS } = require('../config/constants');
const { sendSuccess } = require('../utils/apiResponse');

async function getProfile(req, res, next) {
  try {
    return sendSuccess(res, {
      message: 'Citizen profile retrieved',
      data: { user: req.user },
    });
  } catch (err) {
    return next(err);
  }
}

async function updateProfile(req, res, next) {
  try {
    const { name, phone, address } = req.body;
    const updates = {};
    if (name) updates.name = name.trim();
    if (phone) updates.phone = phone.trim();
    if (address) updates.address = address.trim();

    const updated = await User.findByIdAndUpdate(req.user._id, updates, {
      new: true,
      runValidators: true,
    });

    return sendSuccess(res, {
      message: 'Profile updated successfully',
      data: { user: updated },
    });
  } catch (err) {
    return next(err);
  }
}

async function getDashboard(req, res, next) {
  try {
    const citizenId = req.user._id;
    const [activePickups, recentPickups, unreadNotifications] = await Promise.all([
      PickupRequest.countDocuments({
        citizenId,
        status: {
          $in: [PICKUP_STATUS.REQUESTED, PICKUP_STATUS.ACCEPTED, PICKUP_STATUS.ASSIGNED],
        },
      }),
      PickupRequest.find({ citizenId })
        .populate('assignedAgentId', 'name phone')
        .sort({ createdAt: -1 })
        .limit(5),
      Notification.countDocuments({ userId: citizenId, read: false }),
    ]);

    return sendSuccess(res, {
      message: 'Citizen dashboard retrieved',
      data: {
        summary: {
          ecoPointsBalance: req.user.ecoPointsBalance,
          totalPointsEarned: req.user.totalPointsEarned,
          totalWeightRecycled: Number((req.user.totalWeightRecycled || 0).toFixed(2)),
          totalCo2Saved: Number((req.user.totalCo2Saved || 0).toFixed(2)),
          activePickups,
          unreadNotifications,
        },
        recentActivities: recentPickups,
      },
    });
  } catch (err) {
    return next(err);
  }
}

async function getHistory(req, res, next) {
  try {
    const page = Math.max(1, Number(req.query.page || 1));
    const limit = Math.min(50, Math.max(1, Number(req.query.limit || 10)));
    const skip = (page - 1) * limit;

    const filter = { citizenId: req.user._id };
    if (req.query.status) filter.status = req.query.status;

    const [pickups, total] = await Promise.all([
      PickupRequest.find(filter)
        .populate('assignedAgentId', 'name phone')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit),
      PickupRequest.countDocuments(filter),
    ]);

    return sendSuccess(res, {
      message: 'Citizen recycling history retrieved',
      data: { pickups },
      meta: { page, limit, total, totalPages: Math.ceil(total / limit) },
    });
  } catch (err) {
    return next(err);
  }
}

module.exports = { getProfile, updateProfile, getDashboard, getHistory };
