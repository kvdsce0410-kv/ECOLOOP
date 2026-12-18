const PickupRequest = require('../models/PickupRequest');
const Collector = require('../models/Collector');
const Notification = require('../models/Notification');
const { PICKUP_STATUS } = require('../config/constants');
const { sendSuccess } = require('../utils/apiResponse');

async function getDashboard(req, res, next) {
  try {
    const agentId = req.user._id;
    const startOfToday = new Date();
    startOfToday.setHours(0, 0, 0, 0);

    const [
      assignedCount,
      pendingCount,
      completedCount,
      dailyAgg,
      collector,
      unreadNotifications,
    ] = await Promise.all([
      PickupRequest.countDocuments({ assignedAgentId: agentId }),
      PickupRequest.countDocuments({
        assignedAgentId: agentId,
        status: { $in: [PICKUP_STATUS.ASSIGNED, PICKUP_STATUS.ACCEPTED, PICKUP_STATUS.ON_THE_WAY] },
      }),
      PickupRequest.countDocuments({
        assignedAgentId: agentId,
        status: { $in: [PICKUP_STATUS.COLLECTED, PICKUP_STATUS.COMPLETED, PICKUP_STATUS.RECYCLED] },
      }),
      PickupRequest.aggregate([
        {
          $match: {
            assignedAgentId: agentId,
            status: { $in: [PICKUP_STATUS.COLLECTED, PICKUP_STATUS.COMPLETED, PICKUP_STATUS.RECYCLED] },
            'receipt.issuedAt': { $gte: startOfToday },
          },
        },
        {
          $group: {
            _id: null,
            dailyWeight: { $sum: { $ifNull: ['$verifiedWeight', 0] } },
          },
        },
      ]),
      Collector.findOne({ userId: agentId }),
      Notification.countDocuments({ userId: agentId, read: false }),
    ]);

    return sendSuccess(res, {
      message: 'Agent dashboard retrieved',
      data: {
        summary: {
          assignedPickups: assignedCount,
          pendingPickups: pendingCount,
          completedPickups: completedCount,
          dailyCollectionWeight: Number((dailyAgg[0]?.dailyWeight || 0).toFixed(2)),
          availability: collector?.availability || 'available',
          totalVerifiedWeight: Number((collector?.totalVerifiedWeight || 0).toFixed(2)),
          unreadNotifications,
        },
      },
    });
  } catch (err) {
    return next(err);
  }
}

async function getAssignedPickups(req, res, next) {
  try {
    const filter = { assignedAgentId: req.user._id };
    if (req.query.status) filter.status = req.query.status;

    const pickups = await PickupRequest.find(filter)
      .populate('citizenId', 'name phone email address')
      .sort({ pickupDate: 1, createdAt: -1 });

    return sendSuccess(res, {
      message: 'Assigned pickups retrieved',
      data: { pickups },
    });
  } catch (err) {
    return next(err);
  }
}

async function getPerformance(req, res, next) {
  try {
    const agentId = req.user._id;
    const [collector, categoryBreakdown] = await Promise.all([
      Collector.findOne({ userId: agentId }),
      PickupRequest.aggregate([
        {
          $match: {
            assignedAgentId: agentId,
            status: { $in: [PICKUP_STATUS.COLLECTED, PICKUP_STATUS.COMPLETED, PICKUP_STATUS.RECYCLED] },
          },
        },
        {
          $group: {
            _id: { $ifNull: ['$verifiedCategory', '$wasteCategory'] },
            totalWeight: { $sum: { $ifNull: ['$verifiedWeight', 0] } },
            count: { $sum: 1 },
          },
        },
      ]),
    ]);

    return sendSuccess(res, {
      message: 'Agent performance metrics retrieved',
      data: {
        collector: collector || {
          availability: 'available',
          completedPickupCount: 0,
          totalVerifiedWeight: 0,
          performanceMetrics: { completionRate: 100 },
        },
        categoryBreakdown: categoryBreakdown.map((c) => ({
          category: c._id,
          totalWeight: Number(c.totalWeight.toFixed(2)),
          count: c.count,
        })),
      },
    });
  } catch (err) {
    return next(err);
  }
}

async function updateAvailability(req, res, next) {
  try {
    const { availability } = req.body;
    const collector = await Collector.findOneAndUpdate(
      { userId: req.user._id },
      { availability },
      { new: true, upsert: true, runValidators: true }
    );
    return sendSuccess(res, {
      message: 'Availability updated',
      data: { collector },
    });
  } catch (err) {
    return next(err);
  }
}

module.exports = { getDashboard, getAssignedPickups, getPerformance, updateAvailability };
