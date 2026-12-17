const Notification = require('../models/Notification');

async function createNotification({ userId, title, message, type = 'system', relatedPickupId = null }) {
  if (!userId) return null;
  return Notification.create({
    userId,
    title,
    message,
    type,
    relatedPickupId,
  });
}

module.exports = { createNotification };
