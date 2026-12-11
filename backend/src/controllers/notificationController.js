const notificationService = require('../services/notificationService');
const asyncHandler = require('../utils/asyncHandler');
const { successResponse } = require('../utils/apiResponse');

const list = asyncHandler(async (req, res) => {
  const result = await notificationService.listForUser(req.user.id);
  successResponse(res, result, 'Notifications retrieved');
});

const markRead = asyncHandler(async (req, res) => {
  const notification = await notificationService.markRead(req.user.id, req.params.id);
  successResponse(res, notification, 'Notification marked as read');
});

const markAllRead = asyncHandler(async (req, res) => {
  const result = await notificationService.markAllRead(req.user.id);
  successResponse(res, result, 'All notifications marked as read');
});

module.exports = { list, markRead, markAllRead };
