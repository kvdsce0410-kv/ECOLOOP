const Notification = require('../models/Notification');
const { AppError } = require('../middleware/errorHandler');
const { sendSuccess } = require('../utils/apiResponse');

async function getMyNotifications(req, res, next) {
  try {
    const notifications = await Notification.find({ userId: req.user._id })
      .sort({ createdAt: -1 })
      .limit(30);

    const unreadCount = notifications.filter((n) => !n.read).length;

    return sendSuccess(res, {
      message: 'Notifications retrieved',
      data: { notifications, unreadCount },
    });
  } catch (err) {
    return next(err);
  }
}

async function markRead(req, res, next) {
  try {
    const notification = await Notification.findOneAndUpdate(
      { _id: req.params.id, userId: req.user._id },
      { read: true },
      { new: true }
    );
    if (!notification) {
      return next(new AppError('Notification not found', 404));
    }
    return sendSuccess(res, {
      message: 'Notification marked as read',
      data: { notification },
    });
  } catch (err) {
    return next(err);
  }
}

async function markAllRead(req, res, next) {
  try {
    await Notification.updateMany({ userId: req.user._id, read: false }, { read: true });
    return sendSuccess(res, {
      message: 'All notifications marked as read',
    });
  } catch (err) {
    return next(err);
  }
}

module.exports = { getMyNotifications, markRead, markAllRead };
