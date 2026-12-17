const PickupRequest = require('../models/PickupRequest');
const Collector = require('../models/Collector');
const User = require('../models/User');
const WasteItem = require('../models/WasteItem');
const RecyclingIntake = require('../models/RecyclingIntake');
const { PICKUP_STATUS, VALID_STATUS_TRANSITIONS } = require('../config/constants');
const { AppError } = require('../middleware/errorHandler');
const { generateCode } = require('../utils/codeGenerator');
const { awardPointsForVerifiedPickup } = require('./rewardService');
const { createNotification } = require('./notificationService');

async function createPickup({ citizenId, payload }) {
  const {
    wasteCategory,
    estimatedWeight,
    pickupDate,
    timeSlot,
    address,
    lat,
    lng,
    additionalInstructions = '',
    aiScanId = null,
  } = payload;

  const parsedDate = new Date(pickupDate);
  if (Number.isNaN(parsedDate.getTime())) {
    throw new AppError('Invalid pickup date provided', 400);
  }

  const requestCode = generateCode('PKP');
  const pickup = await PickupRequest.create({
    requestCode,
    citizenId,
    wasteCategory,
    estimatedWeight: Number(estimatedWeight),
    pickupDate: parsedDate,
    timeSlot,
    address,
    lat: Number(lat),
    lng: Number(lng),
    location: {
      type: 'Point',
      coordinates: [Number(lng), Number(lat)],
    },
    additionalInstructions,
    aiScanId: aiScanId || null,
    status: PICKUP_STATUS.REQUESTED,
    trackingHistory: [
      {
        previousStatus: null,
        newStatus: PICKUP_STATUS.REQUESTED,
        timestamp: new Date(),
        updatedBy: citizenId,
        updatedByRole: 'citizen',
        remarks: additionalInstructions || 'Pickup request submitted by citizen',
      },
    ],
  });

  if (aiScanId) {
    await WasteItem.updateOne(
      { _id: aiScanId, citizenId },
      { $set: { pickupId: pickup._id } }
    );
  }

  return pickup;
}

async function assignAgent({ pickupId, agentId, adminUser, remarks = '' }) {
  const pickup = await PickupRequest.findById(pickupId);
  if (!pickup) {
    throw new AppError('Pickup request not found', 404);
  }

  if (
    pickup.status !== PICKUP_STATUS.REQUESTED &&
    pickup.status !== PICKUP_STATUS.ASSIGNED
  ) {
    throw new AppError(
      `Cannot assign agent when pickup status is '${pickup.status}'`,
      400
    );
  }

  const agentUser = await User.findOne({ _id: agentId, role: 'agent', accountStatus: 'active' });
  if (!agentUser) {
    throw new AppError('Selected collection agent not found or inactive', 404);
  }

  const previousAgentId = pickup.assignedAgentId ? pickup.assignedAgentId.toString() : null;
  const previousStatus = pickup.status;

  if (previousAgentId && previousAgentId !== agentId.toString()) {
    await Collector.updateOne(
      { userId: previousAgentId },
      { $pull: { assignedPickupIds: pickup._id } }
    );
  }

  pickup.assignedAgentId = agentUser._id;
  pickup.status = PICKUP_STATUS.ASSIGNED;
  pickup.trackingHistory.push({
    previousStatus,
    newStatus: PICKUP_STATUS.ASSIGNED,
    timestamp: new Date(),
    updatedBy: adminUser._id,
    updatedByRole: 'admin',
    remarks: remarks || `Assigned to collection agent ${agentUser.name}`,
  });

  await pickup.save();

  await Collector.findOneAndUpdate(
    { userId: agentUser._id },
    {
      $setOnInsert: { userId: agentUser._id, availability: 'available' },
      $addToSet: { assignedPickupIds: pickup._id },
    },
    { upsert: true, new: true }
  );

  await Promise.all([
    createNotification({
      userId: pickup.citizenId,
      title: 'Collection Agent Assigned',
      message: `Agent ${agentUser.name} has been assigned to your pickup ${pickup.requestCode}.`,
      type: 'pickup',
      relatedPickupId: pickup._id,
    }),
    createNotification({
      userId: agentUser._id,
      title: 'New Pickup Assigned',
      message: `Pickup ${pickup.requestCode} (${pickup.wasteCategory}, ~${pickup.estimatedWeight} kg) assigned to you.`,
      type: 'pickup',
      relatedPickupId: pickup._id,
    }),
  ]);

  return PickupRequest.findById(pickup._id)
    .populate('citizenId', 'name email phone address')
    .populate('assignedAgentId', 'name email phone');
}

async function verifyCollection({ pickupId, agentUser, payload }) {
  const pickup = await PickupRequest.findById(pickupId);
  if (!pickup) {
    throw new AppError('Pickup request not found', 404);
  }

  if (!pickup.assignedAgentId || pickup.assignedAgentId.toString() !== agentUser._id.toString()) {
    throw new AppError('You are not assigned to verify this pickup request', 403);
  }

  if (pickup.status !== PICKUP_STATUS.ASSIGNED) {
    throw new AppError(
      `Invalid status transition: pickup must be 'Assigned' before collection verification (current: '${pickup.status}')`,
      400
    );
  }

  const verifiedCategory = payload.actualCategory || pickup.wasteCategory;
  const verifiedWeight = Number(payload.verifiedWeight);
  if (!Number.isFinite(verifiedWeight) || verifiedWeight <= 0) {
    throw new AppError('Verified weight must be a positive number', 400);
  }

  const rewardResult = await awardPointsForVerifiedPickup({
    citizenId: pickup.citizenId,
    pickupId: pickup._id,
    requestCode: pickup.requestCode,
    category: verifiedCategory,
    verifiedWeight,
  });

  const receiptId = generateCode('RCP');
  const now = new Date();

  pickup.verifiedCategory = verifiedCategory;
  pickup.verifiedWeight = verifiedWeight;
  pickup.status = PICKUP_STATUS.COLLECTED;
  pickup.receipt = {
    receiptId,
    issuedAt: now,
    pointsAwarded: rewardResult.pointsAwarded,
    co2Saved: rewardResult.co2Saved,
    remarks: payload.remarks || 'Verified and collected at doorstep',
  };
  pickup.trackingHistory.push({
    previousStatus: PICKUP_STATUS.ASSIGNED,
    newStatus: PICKUP_STATUS.COLLECTED,
    timestamp: now,
    updatedBy: agentUser._id,
    updatedByRole: 'agent',
    remarks:
      payload.remarks ||
      `Verified ${verifiedWeight.toFixed(2)} kg of ${verifiedCategory}. Receipt ${receiptId}.`,
  });

  await pickup.save();

  if (pickup.aiScanId) {
    await WasteItem.findByIdAndUpdate(pickup.aiScanId, {
      pickupId: pickup._id,
      category: verifiedCategory,
      verifiedWeight,
      pointsAwarded: rewardResult.pointsAwarded,
      co2Saved: rewardResult.co2Saved,
    });
  } else {
    await WasteItem.create({
      pickupId: pickup._id,
      citizenId: pickup.citizenId,
      category: verifiedCategory,
      aiMode: 'manual',
      verifiedWeight,
      pointsAwarded: rewardResult.pointsAwarded,
      co2Saved: rewardResult.co2Saved,
    });
  }

  const collector = await Collector.findOneAndUpdate(
    { userId: agentUser._id },
    {
      $inc: { completedPickupCount: 1, totalVerifiedWeight: verifiedWeight },
      $set: { 'performanceMetrics.lastCompletedAt': now },
    },
    { new: true, upsert: true }
  );

  if (collector && collector.assignedPickupIds?.length) {
    const completionRate = Math.min(
      100,
      Math.round((collector.completedPickupCount / collector.assignedPickupIds.length) * 100)
    );
    collector.performanceMetrics.completionRate = completionRate;
    await collector.save();
  }

  await createNotification({
    userId: pickup.citizenId,
    title: 'Pickup Collected & Verified',
    message: `Pickup ${pickup.requestCode} verified (${verifiedWeight.toFixed(
      2
    )} kg ${verifiedCategory}). Receipt ${receiptId} issued.`,
    type: 'verification',
    relatedPickupId: pickup._id,
  });

  const populated = await PickupRequest.findById(pickup._id)
    .populate('citizenId', 'name email phone address')
    .populate('assignedAgentId', 'name email phone');

  return {
    pickup: populated,
    receipt: {
      receiptId,
      issuedAt: now,
      requestCode: pickup.requestCode,
      citizen: populated.citizenId,
      agent: populated.assignedAgentId,
      wasteCategory: verifiedCategory,
      verifiedWeight,
      pointsAwarded: rewardResult.pointsAwarded,
      co2Saved: rewardResult.co2Saved,
      remarks: pickup.receipt.remarks,
    },
    reward: rewardResult,
  };
}

async function confirmRecyclingIntake({ pickupId, adminUser, payload }) {
  const pickup = await PickupRequest.findById(pickupId);
  if (!pickup) {
    throw new AppError('Pickup request not found', 404);
  }

  if (pickup.status !== PICKUP_STATUS.COLLECTED) {
    throw new AppError(
      `Only 'Collected' pickups can be confirmed at a recycling center (current: '${pickup.status}')`,
      400
    );
  }

  const existingIntake = await RecyclingIntake.findOne({ pickupId: pickup._id });
  if (existingIntake) {
    throw new AppError('Recycling center intake has already been recorded for this pickup', 409);
  }

  const intake = await RecyclingIntake.create({
    intakeCode: generateCode('INT'),
    pickupId: pickup._id,
    facilityName: payload.facilityName,
    batchNumber: payload.batchNumber,
    acceptedCategory: payload.acceptedCategory || pickup.verifiedCategory || pickup.wasteCategory,
    acceptedWeight: Number(payload.acceptedWeight ?? pickup.verifiedWeight),
    rejectedWeight: Number(payload.rejectedWeight || 0),
    verifiedByAdminId: adminUser._id,
    notes: payload.notes || '',
  });

  pickup.status = PICKUP_STATUS.RECYCLED;
  pickup.trackingHistory.push({
    previousStatus: PICKUP_STATUS.COLLECTED,
    newStatus: PICKUP_STATUS.RECYCLED,
    timestamp: new Date(),
    updatedBy: adminUser._id,
    updatedByRole: 'admin',
    remarks: `Intake ${intake.intakeCode} confirmed at ${intake.facilityName} (Batch ${intake.batchNumber})`,
  });

  await pickup.save();

  await createNotification({
    userId: pickup.citizenId,
    title: 'Waste Recycled Successfully',
    message: `Your pickup ${pickup.requestCode} has completed processing at ${intake.facilityName} (${intake.intakeCode}).`,
    type: 'pickup',
    relatedPickupId: pickup._id,
  });

  return { pickup, intake };
}

async function updatePickupStatusControlled({ pickupId, newStatus, adminUser, remarks = '' }) {
  const pickup = await PickupRequest.findById(pickupId);
  if (!pickup) {
    throw new AppError('Pickup request not found', 404);
  }

  const allowedNext = VALID_STATUS_TRANSITIONS[pickup.status] || [];
  if (!allowedNext.includes(newStatus)) {
    throw new AppError(
      `Invalid status transition from '${pickup.status}' to '${newStatus}'`,
      400
    );
  }

  if (newStatus === PICKUP_STATUS.RECYCLED) {
    const intake = await RecyclingIntake.findOne({ pickupId: pickup._id });
    if (!intake) {
      throw new AppError(
        'Cannot mark pickup as Recycled without an authorized recycling center intake record',
        400
      );
    }
  }

  if (newStatus === PICKUP_STATUS.COLLECTED && !pickup.verifiedWeight) {
    throw new AppError(
      'Cannot mark pickup as Collected without agent verification weight',
      400
    );
  }

  const previousStatus = pickup.status;
  pickup.status = newStatus;
  pickup.trackingHistory.push({
    previousStatus,
    newStatus,
    timestamp: new Date(),
    updatedBy: adminUser._id,
    updatedByRole: adminUser.role,
    remarks: remarks || `Status updated to ${newStatus}`,
  });

  await pickup.save();
  return pickup;
}

module.exports = {
  createPickup,
  assignAgent,
  verifyCollection,
  confirmRecyclingIntake,
  updatePickupStatusControlled,
};
