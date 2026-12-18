const PickupRequest = require('../models/PickupRequest');
const { AppError } = require('../middleware/errorHandler');
const { sendSuccess } = require('../utils/apiResponse');
const pickupService = require('../services/pickupService');

async function createPickup(req, res, next) {
  try {
    const pickup = await pickupService.createPickup({
      citizenId: req.user._id,
      payload: req.body,
    });

    return sendSuccess(res, {
      statusCode: 201,
      message: 'Pickup request submitted successfully',
      data: { pickup },
    });
  } catch (err) {
    return next(err);
  }
}

async function getMyPickups(req, res, next) {
  try {
    const page = Math.max(1, Number(req.query.page || 1));
    const limit = Math.min(50, Math.max(1, Number(req.query.limit || 10)));
    const skip = (page - 1) * limit;

    const filter = { citizenId: req.user._id };
    if (req.query.status) filter.status = req.query.status;
    if (req.query.category) filter.wasteCategory = req.query.category;

    const [pickups, total] = await Promise.all([
      PickupRequest.find(filter)
        .populate('assignedAgentId', 'name phone email')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit),
      PickupRequest.countDocuments(filter),
    ]);

    return sendSuccess(res, {
      message: 'Citizen pickup requests retrieved',
      data: { pickups },
      meta: { page, limit, total, totalPages: Math.ceil(total / limit) },
    });
  } catch (err) {
    return next(err);
  }
}

async function getAllPickups(req, res, next) {
  try {
    const page = Math.max(1, Number(req.query.page || 1));
    const limit = Math.min(100, Math.max(1, Number(req.query.limit || 20)));
    const skip = (page - 1) * limit;

    const filter = {};
    if (req.user.role === 'agent') {
      filter.assignedAgentId = req.user._id;
    }
    if (req.query.status) filter.status = req.query.status;
    if (req.query.category) filter.wasteCategory = req.query.category;
    if (req.query.fromDate || req.query.toDate) {
      filter.pickupDate = {};
      if (req.query.fromDate) filter.pickupDate.$gte = new Date(req.query.fromDate);
      if (req.query.toDate) filter.pickupDate.$lte = new Date(req.query.toDate);
    }

    const [pickups, total] = await Promise.all([
      PickupRequest.find(filter)
        .populate('citizenId', 'name email phone address')
        .populate('assignedAgentId', 'name email phone')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit),
      PickupRequest.countDocuments(filter),
    ]);

    return sendSuccess(res, {
      message: 'Pickup requests retrieved',
      data: { pickups },
      meta: { page, limit, total, totalPages: Math.ceil(total / limit) },
    });
  } catch (err) {
    return next(err);
  }
}

async function getPickupById(req, res, next) {
  try {
    const pickup = await PickupRequest.findById(req.params.id)
      .populate('citizenId', 'name email phone address')
      .populate('assignedAgentId', 'name email phone')
      .populate('completionVerifiedBy', 'name email');

    if (!pickup) {
      return next(new AppError('Pickup request not found', 404));
    }

    const isOwner = pickup.citizenId?._id.toString() === req.user._id.toString();
    const isAssignedAgent =
      pickup.assignedAgentId && pickup.assignedAgentId._id.toString() === req.user._id.toString();

    if (req.user.role !== 'admin' && !isOwner && !isAssignedAgent) {
      return next(new AppError('You do not have permission to view this pickup request', 403));
    }

    return sendSuccess(res, {
      message: 'Pickup request details retrieved',
      data: { pickup },
    });
  } catch (err) {
    return next(err);
  }
}

async function assignPickup(req, res, next) {
  try {
    const pickup = await pickupService.assignAgent({
      pickupId: req.params.id,
      agentId: req.body.agentId,
      adminUser: req.user,
      remarks: req.body.remarks,
    });

    return sendSuccess(res, {
      message: 'Collection agent assigned successfully',
      data: { pickup },
    });
  } catch (err) {
    return next(err);
  }
}

async function verifyPickup(req, res, next) {
  try {
    const result = await pickupService.verifyCollection({
      pickupId: req.params.id,
      agentUser: req.user,
      payload: req.body,
    });

    return sendSuccess(res, {
      message: 'Waste collection verified; Eco-Points queued for Admin approval',
      data: result,
    });
  } catch (err) {
    return next(err);
  }
}

async function updatePickupStatus(req, res, next) {
  try {
    const pickup = await pickupService.updatePickupStatusControlled({
      pickupId: req.params.id,
      newStatus: req.body.status,
      adminUser: req.user,
      remarks: req.body.remarks,
      verifiedWeight: req.body.verifiedWeight,
      actualCategory: req.body.actualCategory,
    });

    return sendSuccess(res, {
      message: 'Pickup status updated',
      data: { pickup },
    });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  createPickup,
  getMyPickups,
  getAllPickups,
  getPickupById,
  assignPickup,
  verifyPickup,
  updatePickupStatus,
};
