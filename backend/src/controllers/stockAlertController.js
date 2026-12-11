const stockAlertService = require('../services/stockAlertService');
const asyncHandler = require('../utils/asyncHandler');
const { successResponse } = require('../utils/apiResponse');

const subscribe = asyncHandler(async (req, res) => {
  const { itemType, itemId, variantId, email } = req.body;
  const result = await stockAlertService.subscribe({ itemType, itemId, variantId, email }, req.user || null);
  successResponse(res, result, result.alreadySubscribed
    ? 'Bạn đã đăng ký nhận thông báo cho sản phẩm này'
    : 'Đã đăng ký nhận thông báo khi có hàng', 201);
});

const waitingSummary = asyncHandler(async (_req, res) => {
  successResponse(res, await stockAlertService.waitingSummary(10), 'Stock alerts retrieved');
});

module.exports = { subscribe, waitingSummary };
