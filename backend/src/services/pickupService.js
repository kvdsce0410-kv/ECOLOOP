const PickupRequest = require('../models/PickupRequest');
const Collector = require('../models/Collector');
const User = require('../models/User');
const WasteItem = require('../models/WasteItem');
const RecyclingIntake = require('../models/RecyclingIntake');
const { PICKUP_STATUS, VALID_STATUS_TRANSITIONS } = require('../config/constants');
const { AppError } = require('../middleware/errorHandler');
const { generateCode } = require('../utils/codeGenerator');
const {
  awardPointsForVerifiedPickup,
  approveRewardTransaction,
} = require('./rewardService');
const { createNotification } = require('./notificationService');

function isSameCalendarDay(d1, d2) {
  const a = new Date(d1);
  const b = new Date(d2);
  return (
    a.getUTCFullYear() === b.getUTCFullYear() &&
    a.getUTCMonth() === b.getUTCMonth() &&
    a.getUTCDate() === b.getUTCDate()
  );
}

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
    idempotencyKey = null,
  } = payload;

  const parsedDate = new Date(pickupDate);
  if (Number.isNaN(parsedDate.getTime())) {
    throw new AppError('Invalid pickup date provided', 400);
  }

  if (idempotencyKey) {
    const existingByKey = await PickupRequest.findOne({
      citizenId,
      idempotencyKey: String(idempotencyKey).trim(),
    });
    if (existingByKey) {
      return existingByKey;
    }
  }

  const normalizedAddress = String(address || '').trim().toLowerCase();
  const activeStatuses = [
    PICKUP_STATUS.REQUESTED,
    PICKUP_STATUS.ACCEPTED,
    PICKUP_STATUS.ASSIGNED,
    PICKUP_STATUS.ON_THE_WAY,
  ];
  const existingActive = await PickupRequest.find({
    citizenId,
    wasteCategory,
    timeSlot,
    status: { $in: activeStatuses },
  });

  const duplicateMatch = existingActive.find(
    (p) =>
      String(p.address || '').trim().toLowerCase() === normalizedAddress &&
      isSameCalendarDay(p.pickupDate, parsedDate)
  );
  if (duplicateMatch) {
    throw new AppError(
      `An active pickup request (${duplicateMatch.requestCode}) already exists for this category, address, and time slot.`,
      409
    );
  }

  const parsedLat = Number(lat);
  const parsedLng = Number(lng);
  const finalLat = Number.isFinite(parsedLat) && parsedLat >= -90 && parsedLat <= 90 ? parsedLat : 12.9716;
  const finalLng = Number.isFinite(parsedLng) && parsedLng >= -180 && parsedLng <= 180 ? parsedLng : 77.5946;

  const requestCode = generateCode('PKP');
  const pickup = await PickupRequest.create({
    requestCode,
    citizenId,
    wasteCategory,
    estimatedWeight: Number(estimatedWeight),
    pickupDate: parsedDate,
    timeSlot,
    address,
    lat: finalLat,
    lng: finalLng,
    location: {
      type: 'Point',
      coordinates: [finalLng, finalLat],
    },
    additionalInstructions,
    aiScanId: aiScanId || null,
    idempotencyKey: idempotencyKey ? String(idempotencyKey).trim() : null,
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

  const [citizenUser, admins] = await Promise.all([
    User.findById(citizenId).select('name').catch(() => null),
    User.find({ role: 'admin', accountStatus: 'active' }).select('_id').catch(() => []),
  ]);

  const citizenName = citizenUser?.name || 'Citizen';

  await Promise.all([
    createNotification({
      userId: citizenId,
      title: 'Pickup Request Submitted',
      message: `Your pickup request ${requestCode} (${wasteCategory}, ${timeSlot}) has been submitted and is awaiting coordinator review.`,
      type: 'pickup',
      relatedPickupId: pickup._id,
    }),
    ...admins.map((admin) =>
      createNotification({
        userId: admin._id,
        title: 'New Pickup Request',
        message: `${citizenName} submitted ${requestCode} (${wasteCategory}, ${timeSlot}) at ${address}.`,
        type: 'pickup',
        relatedPickupId: pickup._id,
      })
    ),
  ]).catch(() => {});

  return pickup;
}

async function assignAgent({ pickupId, agentId, adminUser, remarks = '' }) {
  const pickup = await PickupRequest.findById(pickupId);
  if (!pickup) {
    throw new AppError('Pickup request not found', 404);
  }

  if (
    pickup.status !== PICKUP_STATUS.REQUESTED &&
    pickup.status !== PICKUP_STATUS.ACCEPTED &&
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

  const notifications = [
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
      message: `Pickup ${pickup.requestCode} (${pickup.wasteCategory}, ${pickup.address}) assigned to you for ${pickup.timeSlot}.`,
      type: 'pickup',
      relatedPickupId: pickup._id,
    }),
  ];

  if (previousAgentId && previousAgentId !== agentId.toString()) {
    notifications.push(
      createNotification({
        userId: previousAgentId,
        title: 'Pickup Reassigned',
        message: `Pickup ${pickup.requestCode} has been reassigned to another collection agent.`,
        type: 'pickup',
        relatedPickupId: pickup._id,
      })
    );
  }

  await Promise.all(notifications).catch(() => {});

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

  const collectableStatuses = [
    PICKUP_STATUS.ASSIGNED,
    PICKUP_STATUS.ACCEPTED,
    PICKUP_STATUS.ON_THE_WAY,
  ];
  if (!collectableStatuses.includes(pickup.status)) {
    throw new AppError(
      `Invalid status transition: pickup must be 'Assigned', 'Accepted', or 'On the Way' before collection verification (current: '${pickup.status}')`,
      400
    );
  }

  const verifiedCategory = payload.actualCategory || pickup.wasteCategory;
  const verifiedWeight = Number(payload.verifiedWeight ?? pickup.estimatedWeight);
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
  const previousStatus = pickup.status;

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
    previousStatus,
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

  const admins = await User.find({ role: 'admin', accountStatus: 'active' })
    .select('_id')
    .catch(() => []);

  await Promise.all([
    createNotification({
      userId: pickup.citizenId,
      title: 'Waste Collected — Pending Admin Verification',
      message: `Pickup ${pickup.requestCode} collected (${verifiedCategory}, ${verifiedWeight.toFixed(
        2
      )} kg). Receipt ${receiptId} issued; ${rewardResult.pointsAwarded} Eco-Points queued for admin verification.`,
      type: 'verification',
      relatedPickupId: pickup._id,
    }),
    ...admins.map((admin) =>
      createNotification({
        userId: admin._id,
        title: 'Collection Ready for Verification & Eco-Points Approval',
        message: `Agent ${agentUser.name} collected ${pickup.requestCode} (${verifiedCategory}, ${verifiedWeight.toFixed(
          2
        )} kg, +${rewardResult.pointsAwarded} pts pending).`,
        type: 'verification',
        relatedPickupId: pickup._id,
      })
    ),
  ]).catch(() => {});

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

/**
 * Admin verifies completed pickup & atomically approves pending Eco-Points.
 */
async function verifyPickupCompletion({ pickupId, adminUser, remarks = '' }) {
  const pickup = await PickupRequest.findById(pickupId);
  if (!pickup) {
    throw new AppError('Pickup request not found', 404);
  }

  if (
    pickup.status !== PICKUP_STATUS.COLLECTED &&
    pickup.status !== PICKUP_STATUS.COMPLETED &&
    pickup.status !== PICKUP_STATUS.RECYCLED
  ) {
    throw new AppError(
      `Only collected or completed pickups can be verified by Admin (current: '${pickup.status}')`,
      400
    );
  }

  if (pickup.completionVerifiedByAdmin) {
    throw new AppError('Pickup completion has already been verified by an administrator', 409);
  }

  const now = new Date();
  const previousStatus = pickup.status;
  pickup.completionVerifiedByAdmin = true;
  pickup.completionVerifiedAt = now;
  pickup.completionVerifiedBy = adminUser._id;

  if (pickup.status === PICKUP_STATUS.COLLECTED) {
    pickup.status = PICKUP_STATUS.COMPLETED;
  }

  pickup.trackingHistory.push({
    previousStatus,
    newStatus: pickup.status,
    timestamp: now,
    updatedBy: adminUser._id,
    updatedByRole: 'admin',
    remarks: remarks || 'Pickup completion verified by administrator',
  });

  await pickup.save();

  const rewardApproval = await approveRewardTransaction({
    pickupId: pickup._id,
    adminUser,
    allowAlreadyProcessed: true,
  });

  const notifyPromises = [
    createNotification({
      userId: pickup.citizenId,
      title: 'Pickup Completion Verified',
      message: `Your pickup ${pickup.requestCode} has been verified complete by EcoLoop operations.`,
      type: 'verification',
      relatedPickupId: pickup._id,
    }),
  ];

  if (pickup.assignedAgentId) {
    notifyPromises.push(
      createNotification({
        userId: pickup.assignedAgentId,
        title: 'Pickup Completion Verified by Admin',
        message: `Admin verified completion for pickup ${pickup.requestCode}.`,
        type: 'verification',
        relatedPickupId: pickup._id,
      })
    );
  }

  await Promise.all(notifyPromises).catch(() => {});

  const populated = await PickupRequest.findById(pickup._id)
    .populate('citizenId', 'name email phone address')
    .populate('assignedAgentId', 'name email phone')
    .populate('completionVerifiedBy', 'name email');

  return {
    pickup: populated,
    rewardApproval,
  };
}

async function confirmRecyclingIntake({ pickupId, adminUser, payload }) {
  const pickup = await PickupRequest.findById(pickupId);
  if (!pickup) {
    throw new AppError('Pickup request not found', 404);
  }

  if (
    pickup.status !== PICKUP_STATUS.COLLECTED &&
    pickup.status !== PICKUP_STATUS.COMPLETED
  ) {
    throw new AppError(
      `Only 'Collected' or 'Completed' pickups can be confirmed at a waste disposal facility (current: '${pickup.status}')`,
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

  const now = new Date();
  const previousStatus = pickup.status;
  if (!pickup.completionVerifiedByAdmin) {
    pickup.completionVerifiedByAdmin = true;
    pickup.completionVerifiedAt = now;
    pickup.completionVerifiedBy = adminUser._id;
  }
  pickup.status = PICKUP_STATUS.RECYCLED;
  pickup.trackingHistory.push({
    previousStatus,
    newStatus: PICKUP_STATUS.RECYCLED,
    timestamp: now,
    updatedBy: adminUser._id,
    updatedByRole: 'admin',
    remarks: `Intake ${intake.intakeCode} confirmed at ${intake.facilityName} (Batch ${intake.batchNumber})`,
  });

  await pickup.save();

  // Ensure any pending Eco-Points transaction is approved and credited on final MRF intake
  await approveRewardTransaction({
    pickupId: pickup._id,
    adminUser,
    allowAlreadyProcessed: true,
  });

  const notifyPromises = [
    createNotification({
      userId: pickup.citizenId,
      title: 'Waste Disposal Completed',
      message: `Your pickup ${pickup.requestCode} has completed processing at ${intake.facilityName} (${intake.intakeCode}).`,
      type: 'pickup',
      relatedPickupId: pickup._id,
    }),
  ];

  if (pickup.assignedAgentId) {
    notifyPromises.push(
      createNotification({
        userId: pickup.assignedAgentId,
        title: 'Pickup Processing Completed',
        message: `Your collected pickup ${pickup.requestCode} passed MRF intake (${intake.intakeCode}).`,
        type: 'pickup',
        relatedPickupId: pickup._id,
      })
    );
  }

  await Promise.all(notifyPromises).catch(() => {});

  return { pickup, intake };
}

async function updatePickupStatusControlled({
  pickupId,
  newStatus,
  adminUser,
  remarks = '',
  verifiedWeight = null,
  actualCategory = null,
}) {
  const pickup = await PickupRequest.findById(pickupId);
  if (!pickup) {
    throw new AppError('Pickup request not found', 404);
  }

  if (adminUser.role === 'agent') {
    const isAssignedAgent =
      pickup.assignedAgentId && pickup.assignedAgentId.toString() === adminUser._id.toString();
    if (!isAssignedAgent) {
      throw new AppError('You are not assigned to update this pickup request', 403);
    }

    const agentAllowedTargets = [
      PICKUP_STATUS.ACCEPTED,
      PICKUP_STATUS.ON_THE_WAY,
      PICKUP_STATUS.COLLECTED,
      PICKUP_STATUS.COMPLETED,
      PICKUP_STATUS.REJECTED,
    ];
    if (!agentAllowedTargets.includes(newStatus)) {
      throw new AppError(
        `Agents cannot transition pickup status to '${newStatus}'`,
        403
      );
    }

    // Check transition validity first
    const allowedNext = VALID_STATUS_TRANSITIONS[pickup.status] || [];
    if (!allowedNext.includes(newStatus)) {
      throw new AppError(
        `Invalid status transition from '${pickup.status}' to '${newStatus}'`,
        400
      );
    }

    // Route Collected (or direct jump to Completed before verification) through verifyCollection
    if (newStatus === PICKUP_STATUS.COLLECTED) {
      const result = await verifyCollection({
        pickupId,
        agentUser: adminUser,
        payload: {
          actualCategory: actualCategory || pickup.wasteCategory,
          verifiedWeight: Number(verifiedWeight ?? pickup.estimatedWeight),
          remarks: remarks || 'Collected at doorstep',
        },
      });
      return result.pickup;
    }

    if (newStatus === PICKUP_STATUS.COMPLETED && pickup.status !== PICKUP_STATUS.COLLECTED) {
      await verifyCollection({
        pickupId,
        agentUser: adminUser,
        payload: {
          actualCategory: actualCategory || pickup.wasteCategory,
          verifiedWeight: Number(verifiedWeight ?? pickup.estimatedWeight),
          remarks: remarks || 'Collected at doorstep',
        },
      });
      // Reload after verifyCollection saved Collected, then advance Collected -> Completed
      const collectedPickup = await PickupRequest.findById(pickupId);
      collectedPickup.status = PICKUP_STATUS.COMPLETED;
      collectedPickup.trackingHistory.push({
        previousStatus: PICKUP_STATUS.COLLECTED,
        newStatus: PICKUP_STATUS.COMPLETED,
        timestamp: new Date(),
        updatedBy: adminUser._id,
        updatedByRole: 'agent',
        remarks: remarks || 'Pickup marked completed by agent — awaiting Admin verification',
      });
      await collectedPickup.save();

      const admins = await User.find({ role: 'admin', accountStatus: 'active' })
        .select('_id')
        .catch(() => []);
      await Promise.all([
        createNotification({
          userId: collectedPickup.citizenId,
          title: 'Pickup Completed',
          message: `Agent ${adminUser.name} marked pickup ${collectedPickup.requestCode} as completed. Pending Admin final verification.`,
          type: 'pickup',
          relatedPickupId: collectedPickup._id,
        }),
        ...admins.map((a) =>
          createNotification({
            userId: a._id,
            title: 'Pickup Marked Completed by Agent',
            message: `Agent ${adminUser.name} completed pickup ${collectedPickup.requestCode}; ready for Admin verification.`,
            type: 'pickup',
            relatedPickupId: collectedPickup._id,
          })
        ),
      ]).catch(() => {});

      return PickupRequest.findById(collectedPickup._id)
        .populate('citizenId', 'name email phone address')
        .populate('assignedAgentId', 'name email phone');
    }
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
        'Cannot complete final disposal status without an authorized waste facility intake record',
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
  if (newStatus === PICKUP_STATUS.REJECTED) {
    pickup.rejectionReason = String(remarks || 'Rejected during review').trim();
  }

  pickup.trackingHistory.push({
    previousStatus,
    newStatus,
    timestamp: new Date(),
    updatedBy: adminUser._id,
    updatedByRole: adminUser.role,
    remarks: remarks || `Status updated to ${newStatus}`,
  });

  await pickup.save();

  const notifyPromises = [];
  const activeAdmins = await User.find({ role: 'admin', accountStatus: 'active' })
    .select('_id')
    .catch(() => []);

  if (newStatus === PICKUP_STATUS.ACCEPTED) {
    if (adminUser.role === 'agent') {
      notifyPromises.push(
        createNotification({
          userId: pickup.citizenId,
          title: 'Agent Accepted Pickup',
          message: `Agent ${adminUser.name} has accepted your pickup ${pickup.requestCode} and will begin transit shortly.`,
          type: 'pickup',
          relatedPickupId: pickup._id,
        }),
        ...activeAdmins.map((admin) =>
          createNotification({
            userId: admin._id,
            title: 'Agent Accepted Assignment',
            message: `Agent ${adminUser.name} accepted pickup ${pickup.requestCode}.`,
            type: 'pickup',
            relatedPickupId: pickup._id,
          })
        )
      );
    } else {
      notifyPromises.push(
        createNotification({
          userId: pickup.citizenId,
          title: 'Pickup Request Accepted',
          message: `Your pickup request ${pickup.requestCode} has been accepted by EcoLoop operations and is pending agent assignment.`,
          type: 'pickup',
          relatedPickupId: pickup._id,
        })
      );
    }
  } else if (newStatus === PICKUP_STATUS.ON_THE_WAY) {
    notifyPromises.push(
      createNotification({
        userId: pickup.citizenId,
        title: 'Agent On the Way',
        message: `Agent ${adminUser.name} is on the way to collect your pickup ${pickup.requestCode}.`,
        type: 'pickup',
        relatedPickupId: pickup._id,
      }),
      ...activeAdmins.map((admin) =>
        createNotification({
          userId: admin._id,
          title: 'Agent En Route',
          message: `Agent ${adminUser.name} is on the way for pickup ${pickup.requestCode}.`,
          type: 'pickup',
          relatedPickupId: pickup._id,
        })
      )
    );
  } else if (newStatus === PICKUP_STATUS.COMPLETED) {
    notifyPromises.push(
      createNotification({
        userId: pickup.citizenId,
        title: 'Pickup Completed',
        message: `Pickup ${pickup.requestCode} has been marked completed and is awaiting Admin verification.`,
        type: 'pickup',
        relatedPickupId: pickup._id,
      }),
      ...activeAdmins.map((admin) =>
        createNotification({
          userId: admin._id,
          title: 'Pickup Marked Completed by Agent',
          message: `Agent ${adminUser.name} marked ${pickup.requestCode} as Completed; ready for Admin verification.`,
          type: 'pickup',
          relatedPickupId: pickup._id,
        })
      )
    );
  } else if (newStatus === PICKUP_STATUS.REJECTED) {
    if (pickup.assignedAgentId) {
      await Collector.updateOne(
        { userId: pickup.assignedAgentId },
        { $pull: { assignedPickupIds: pickup._id } }
      );
      if (adminUser.role === 'admin') {
        notifyPromises.push(
          createNotification({
            userId: pickup.assignedAgentId,
            title: 'Pickup Cancelled / Rejected',
            message: `Pickup ${pickup.requestCode} was cancelled/rejected (${pickup.rejectionReason}).`,
            type: 'pickup',
            relatedPickupId: pickup._id,
          })
        );
      }
    }

    if (adminUser.role === 'agent') {
      activeAdmins.forEach((admin) => {
        notifyPromises.push(
          createNotification({
            userId: admin._id,
            title: 'Pickup Flagged / Rejected by Agent',
            message: `Agent ${adminUser.name} marked ${pickup.requestCode} as Rejected: ${pickup.rejectionReason}`,
            type: 'pickup',
            relatedPickupId: pickup._id,
          })
        );
      });
    }

    notifyPromises.push(
      createNotification({
        userId: pickup.citizenId,
        title: 'Pickup Request Rejected',
        message: `Your pickup request ${pickup.requestCode} could not be fulfilled: ${pickup.rejectionReason}`,
        type: 'pickup',
        relatedPickupId: pickup._id,
      })
    );
  }

  await Promise.all(notifyPromises).catch(() => {});

  return PickupRequest.findById(pickup._id)
    .populate('citizenId', 'name email phone address')
    .populate('assignedAgentId', 'name email phone');
}

module.exports = {
  createPickup,
  assignAgent,
  verifyCollection,
  verifyPickupCompletion,
  confirmRecyclingIntake,
  updatePickupStatusControlled,
};
