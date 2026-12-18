const PickupRequest = require('../models/PickupRequest');
const Collector = require('../models/Collector');
const { PICKUP_STATUS } = require('../config/constants');

async function getAdminAnalytics() {
  const now = new Date();
  const sevenDaysAgo = new Date(now.getTime() - 6 * 24 * 60 * 60 * 1000);
  sevenDaysAgo.setHours(0, 0, 0, 0);

  const sixMonthsAgo = new Date(now.getFullYear(), now.getMonth() - 5, 1);

  const [
    categoryDist,
    statusDist,
    weeklyRaw,
    monthlyRaw,
    collectorPerf,
  ] = await Promise.all([
    PickupRequest.aggregate([
      {
        $match: {
          status: { $in: [PICKUP_STATUS.COLLECTED, PICKUP_STATUS.COMPLETED, PICKUP_STATUS.RECYCLED] },
        },
      },
      {
        $group: {
          _id: { $ifNull: ['$verifiedCategory', '$wasteCategory'] },
          totalWeight: { $sum: { $ifNull: ['$verifiedWeight', 0] } },
          totalCo2: { $sum: { $ifNull: ['$receipt.co2Saved', 0] } },
          count: { $sum: 1 },
        },
      },
      { $sort: { totalWeight: -1 } },
    ]),
    PickupRequest.aggregate([
      {
        $group: {
          _id: '$status',
          count: { $sum: 1 },
        },
      },
    ]),
    PickupRequest.aggregate([
      {
        $match: {
          status: { $in: [PICKUP_STATUS.COLLECTED, PICKUP_STATUS.COMPLETED, PICKUP_STATUS.RECYCLED] },
          'receipt.issuedAt': { $gte: sevenDaysAgo },
        },
      },
      {
        $group: {
          _id: {
            $dateToString: { format: '%Y-%m-%d', date: '$receipt.issuedAt' },
          },
          weight: { $sum: { $ifNull: ['$verifiedWeight', 0] } },
          co2Saved: { $sum: { $ifNull: ['$receipt.co2Saved', 0] } },
          pickups: { $sum: 1 },
        },
      },
      { $sort: { _id: 1 } },
    ]),
    PickupRequest.aggregate([
      {
        $match: {
          status: { $in: [PICKUP_STATUS.COLLECTED, PICKUP_STATUS.COMPLETED, PICKUP_STATUS.RECYCLED] },
          'receipt.issuedAt': { $gte: sixMonthsAgo },
        },
      },
      {
        $group: {
          _id: {
            $dateToString: { format: '%Y-%m', date: '$receipt.issuedAt' },
          },
          weight: { $sum: { $ifNull: ['$verifiedWeight', 0] } },
          co2Saved: { $sum: { $ifNull: ['$receipt.co2Saved', 0] } },
          points: { $sum: { $ifNull: ['$receipt.pointsAwarded', 0] } },
        },
      },
      { $sort: { _id: 1 } },
    ]),
    Collector.find()
      .populate('userId', 'name email accountStatus')
      .sort({ completedPickupCount: -1 })
      .limit(10),
  ]);

  return {
    categoryDistribution: categoryDist.map((item) => ({
      category: item._id,
      weight: Number(item.totalWeight.toFixed(2)),
      co2Saved: Number(item.totalCo2.toFixed(2)),
      pickups: item.count,
    })),
    statusDistribution: statusDist.map((item) => ({
      status: item._id,
      count: item.count,
    })),
    weeklyVolume: weeklyRaw.map((item) => ({
      date: item._id,
      weight: Number(item.weight.toFixed(2)),
      co2Saved: Number(item.co2Saved.toFixed(2)),
      pickups: item.pickups,
    })),
    monthlyTrends: monthlyRaw.map((item) => ({
      month: item._id,
      weight: Number(item.weight.toFixed(2)),
      co2Saved: Number(item.co2Saved.toFixed(2)),
      points: item.points,
    })),
    agentPerformance: collectorPerf.map((col) => ({
      agentId: col.userId?._id,
      name: col.userId?.name || 'Agent',
      availability: col.availability,
      completedPickups: col.completedPickupCount,
      assignedCount: col.assignedPickupIds?.length || 0,
      verifiedWeight: Number((col.totalVerifiedWeight || 0).toFixed(2)),
      completionRate: col.performanceMetrics?.completionRate ?? 100,
    })),
  };
}

module.exports = { getAdminAnalytics };
