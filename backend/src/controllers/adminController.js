const bcrypt = require('bcryptjs');
const User = require('../models/User');
const Collector = require('../models/Collector');
const PickupRequest = require('../models/PickupRequest');
const RecyclingIntake = require('../models/RecyclingIntake');
const WasteCategory = require('../models/WasteCategory');
const RewardTransaction = require('../models/RewardTransaction');
const Notification = require('../models/Notification');
const { PICKUP_STATUS } = require('../config/constants');
const { AppError } = require('../middleware/errorHandler');
const { sendSuccess } = require('../utils/apiResponse');
const pickupService = require('../services/pickupService');
const rewardService = require('../services/rewardService');
const { getAdminAnalytics } = require('../services/analyticsService');

function escapeRegex(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

async function getDashboard(req, res, next) {
  try {
    const [
      registeredCitizens,
      registeredAgents,
      totalPickups,
      pendingPickups,
      completedPickups,
      awaitingCompletionVerification,
      pendingRewardApprovals,
      totalsAgg,
      pointsAgg,
      unreadNotifications,
    ] = await Promise.all([
      User.countDocuments({ role: 'citizen' }),
      User.countDocuments({ role: 'agent' }),
      PickupRequest.countDocuments(),
      PickupRequest.countDocuments({
        status: {
          $in: [
            PICKUP_STATUS.REQUESTED,
            PICKUP_STATUS.ACCEPTED,
            PICKUP_STATUS.ASSIGNED,
            PICKUP_STATUS.ON_THE_WAY,
          ],
        },
      }),
      PickupRequest.countDocuments({
        status: { $in: [PICKUP_STATUS.COLLECTED, PICKUP_STATUS.COMPLETED, PICKUP_STATUS.RECYCLED] },
      }),
      PickupRequest.countDocuments({
        status: { $in: [PICKUP_STATUS.COLLECTED, PICKUP_STATUS.COMPLETED] },
        completionVerifiedByAdmin: false,
      }),
      RewardTransaction.countDocuments({
        transactionType: 'earn',
        approvalStatus: 'pending',
      }),
      PickupRequest.aggregate([
        {
          $match: {
            status: { $in: [PICKUP_STATUS.COLLECTED, PICKUP_STATUS.COMPLETED, PICKUP_STATUS.RECYCLED] },
          },
        },
        {
          $group: {
            _id: null,
            totalRecycledWeight: { $sum: { $ifNull: ['$verifiedWeight', 0] } },
            totalCo2Saved: { $sum: { $ifNull: ['$receipt.co2Saved', 0] } },
          },
        },
      ]),
      RewardTransaction.aggregate([
        {
          $match: {
            transactionType: 'earn',
            approvalStatus: { $nin: ['pending', 'rejected'] },
          },
        },
        { $group: { _id: null, totalEcoPointsDistributed: { $sum: '$points' } } },
      ]),
      req.user?._id
        ? Notification.countDocuments({ userId: req.user._id, read: false })
        : Promise.resolve(0),
    ]);

    return sendSuccess(res, {
      message: 'Admin dashboard overview retrieved',
      data: {
        overview: {
          registeredCitizens,
          registeredAgents,
          totalPickups,
          pendingPickups,
          completedPickups,
          awaitingCompletionVerification,
          pendingRewardApprovals,
          totalRecycledWeight: Number((totalsAgg[0]?.totalRecycledWeight || 0).toFixed(2)),
          totalCo2Saved: Number((totalsAgg[0]?.totalCo2Saved || 0).toFixed(2)),
          totalEcoPointsDistributed: pointsAgg[0]?.totalEcoPointsDistributed || 0,
          unreadNotifications,
        },
      },
    });
  } catch (err) {
    return next(err);
  }
}

async function getUsers(req, res, next) {
  try {
    const page = Math.max(1, Number(req.query.page || 1));
    const limit = Math.min(100, Math.max(1, Number(req.query.limit || 20)));
    const skip = (page - 1) * limit;

    const filter = {};
    if (req.query.role) filter.role = req.query.role;
    if (req.query.status) filter.accountStatus = req.query.status;
    if (req.query.search) {
      const regex = new RegExp(escapeRegex(req.query.search.trim()), 'i');
      filter.$or = [{ name: regex }, { email: regex }, { phone: regex }];
    }

    const [users, total] = await Promise.all([
      User.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit),
      User.countDocuments(filter),
    ]);

    return sendSuccess(res, {
      message: 'Users retrieved',
      data: { users },
      meta: { page, limit, total, totalPages: Math.ceil(total / limit) },
    });
  } catch (err) {
    return next(err);
  }
}

async function updateUser(req, res, next) {
  try {
    const { name, phone, address, accountStatus } = req.body;
    const updates = {};
    if (name !== undefined) updates.name = String(name).trim();
    if (phone !== undefined) updates.phone = String(phone).trim();
    if (address !== undefined) updates.address = String(address).trim();
    if (accountStatus !== undefined) {
      if (!['active', 'inactive'].includes(accountStatus)) {
        return next(new AppError('Invalid accountStatus value', 400));
      }
      if (req.params.id === req.user._id.toString() && accountStatus === 'inactive') {
        return next(new AppError('Administrators cannot deactivate their own account', 400));
      }
      updates.accountStatus = accountStatus;
    }

    const user = await User.findByIdAndUpdate(req.params.id, updates, {
      new: true,
      runValidators: true,
    });
    if (!user) {
      return next(new AppError('User not found', 404));
    }

    return sendSuccess(res, {
      message: 'User updated successfully',
      data: { user },
    });
  } catch (err) {
    return next(err);
  }
}

async function getAgents(_req, res, next) {
  try {
    const agentUsers = await User.find({ role: 'agent' }).sort({ createdAt: -1 });
    const collectors = await Collector.find();
    const collectorByUser = Object.fromEntries(
      collectors.map((c) => [c.userId.toString(), c])
    );

    const agents = agentUsers.map((u) => {
      const col = collectorByUser[u._id.toString()];
      return {
        ...u.toJSON(),
        availability: col?.availability || 'available',
        serviceArea: col?.serviceArea || 'City Central',
        assignedCount: col?.assignedPickupIds?.length || 0,
        completedPickupCount: col?.completedPickupCount || 0,
        totalVerifiedWeight: Number((col?.totalVerifiedWeight || 0).toFixed(2)),
        completionRate: col?.performanceMetrics?.completionRate ?? 100,
      };
    });

    return sendSuccess(res, {
      message: 'Collection agents retrieved',
      data: { agents },
    });
  } catch (err) {
    return next(err);
  }
}

async function createAgent(req, res, next) {
  try {
    const { name, email, phone, address, password, serviceArea = 'City Central' } = req.body;
    const existing = await User.findOne({ email: email.toLowerCase() });
    if (existing) {
      return next(new AppError('An account with this email already exists', 409));
    }

    const passwordHash = await bcrypt.hash(password, 12);
    const agentUser = await User.create({
      name,
      email: email.toLowerCase(),
      phone,
      address,
      passwordHash,
      role: 'agent',
    });

    const collector = await Collector.create({
      userId: agentUser._id,
      availability: 'available',
      serviceArea,
    });

    return sendSuccess(res, {
      statusCode: 201,
      message: 'Collection agent provisioned successfully',
      data: { agent: agentUser, collector },
    });
  } catch (err) {
    return next(err);
  }
}

async function getAnalytics(_req, res, next) {
  try {
    const analytics = await getAdminAnalytics();
    return sendSuccess(res, {
      message: 'Platform analytics retrieved',
      data: analytics,
    });
  } catch (err) {
    return next(err);
  }
}

async function getReports(_req, res, next) {
  try {
    const [analytics, intakes] = await Promise.all([
      getAdminAnalytics(),
      RecyclingIntake.find()
        .populate('pickupId', 'requestCode wasteCategory verifiedWeight')
        .populate('verifiedByAdminId', 'name email')
        .sort({ confirmedAt: -1 })
        .limit(50),
    ]);

    return sendSuccess(res, {
      message: 'Environmental & operational reports retrieved',
      data: {
        generatedAt: new Date().toISOString(),
        ...analytics,
        recentIntakes: intakes,
      },
    });
  } catch (err) {
    return next(err);
  }
}

async function verifyPickupCompletion(req, res, next) {
  try {
    const result = await pickupService.verifyPickupCompletion({
      pickupId: req.params.id,
      adminUser: req.user,
      remarks: req.body.remarks,
    });

    return sendSuccess(res, {
      message: 'Pickup completion verified and Eco-Points approved',
      data: result,
    });
  } catch (err) {
    return next(err);
  }
}

async function getRewards(req, res, next) {
  try {
    const page = Math.max(1, Number(req.query.page || 1));
    const limit = Math.min(100, Math.max(1, Number(req.query.limit || 50)));
    const skip = (page - 1) * limit;

    const filter = { transactionType: 'earn' };
    if (req.query.approvalStatus) {
      filter.approvalStatus = req.query.approvalStatus;
    }

    const [transactions, total, pendingCount] = await Promise.all([
      RewardTransaction.find(filter)
        .populate('citizenId', 'name email phone ecoPointsBalance')
        .populate('pickupId', 'requestCode wasteCategory verifiedCategory verifiedWeight status completionVerifiedByAdmin')
        .populate('approvedByAdminId', 'name email')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit),
      RewardTransaction.countDocuments(filter),
      RewardTransaction.countDocuments({ transactionType: 'earn', approvalStatus: 'pending' }),
    ]);

    return sendSuccess(res, {
      message: 'Eco-Points transactions retrieved',
      data: { transactions, pendingCount },
      meta: { page, limit, total, totalPages: Math.ceil(total / limit) },
    });
  } catch (err) {
    return next(err);
  }
}

async function approveReward(req, res, next) {
  try {
    const result = await rewardService.approveRewardTransaction({
      transactionId: req.params.id,
      adminUser: req.user,
      allowAlreadyProcessed: false,
    });

    return sendSuccess(res, {
      message: 'Eco-Points transaction approved and credited to citizen wallet',
      data: result,
    });
  } catch (err) {
    return next(err);
  }
}

async function rejectReward(req, res, next) {
  try {
    const result = await rewardService.rejectRewardTransaction({
      transactionId: req.params.id,
      adminUser: req.user,
      reason: req.body.reason,
    });

    return sendSuccess(res, {
      message: 'Eco-Points transaction rejected',
      data: result,
    });
  } catch (err) {
    return next(err);
  }
}

async function recordIntake(req, res, next) {
  try {
    const { pickupId, facilityName, batchNumber, acceptedCategory, acceptedWeight, rejectedWeight, notes } =
      req.body;

    const result = await pickupService.confirmRecyclingIntake({
      pickupId,
      adminUser: req.user,
      payload: {
        facilityName,
        batchNumber,
        acceptedCategory,
        acceptedWeight,
        rejectedWeight,
        notes,
      },
    });

    return sendSuccess(res, {
      statusCode: 201,
      message: 'Recycling center intake confirmed and pickup marked as Recycled',
      data: result,
    });
  } catch (err) {
    return next(err);
  }
}

async function getIntakes(_req, res, next) {
  try {
    const intakes = await RecyclingIntake.find()
      .populate('pickupId', 'requestCode wasteCategory verifiedWeight citizenId')
      .populate('verifiedByAdminId', 'name email')
      .sort({ confirmedAt: -1 });

    return sendSuccess(res, {
      message: 'Recycling center intakes retrieved',
      data: { intakes },
    });
  } catch (err) {
    return next(err);
  }
}

async function getCategories(_req, res, next) {
  try {
    const categories = await WasteCategory.find().sort({ name: 1 });
    return sendSuccess(res, {
      message: 'Waste categories retrieved',
      data: { categories },
    });
  } catch (err) {
    return next(err);
  }
}

async function updateCategory(req, res, next) {
  try {
    const { pointsPerKg, carbonFactorPerKg, recyclingInstructions, active } = req.body;
    const updates = {};
    if (pointsPerKg !== undefined) updates.pointsPerKg = Number(pointsPerKg);
    if (carbonFactorPerKg !== undefined) updates.carbonFactorPerKg = Number(carbonFactorPerKg);
    if (recyclingInstructions !== undefined) updates.recyclingInstructions = recyclingInstructions;
    if (active !== undefined) updates.active = Boolean(active);

    const category = await WasteCategory.findByIdAndUpdate(req.params.id, updates, {
      new: true,
      runValidators: true,
    });
    if (!category) {
      return next(new AppError('Waste category not found', 404));
    }

    return sendSuccess(res, {
      message: 'Waste category configuration updated',
      data: { category },
    });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  getDashboard,
  getUsers,
  updateUser,
  getAgents,
  createAgent,
  getAnalytics,
  getReports,
  verifyPickupCompletion,
  getRewards,
  approveReward,
  rejectReward,
  recordIntake,
  getIntakes,
  getCategories,
  updateCategory,
};
