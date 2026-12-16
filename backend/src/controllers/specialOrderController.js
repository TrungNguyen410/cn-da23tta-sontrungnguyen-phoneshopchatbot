const specialOrderService = require('../services/specialOrderService');
const asyncHandler = require('../utils/asyncHandler');
const { successResponse } = require('../utils/apiResponse');

const create = asyncHandler(async (req, res) => {
  successResponse(res, await specialOrderService.create(req.body, req.user), 'Đã gửi yêu cầu đặt hàng', 201);
});

const mine = asyncHandler(async (req, res) => {
  successResponse(res, await specialOrderService.listMine(req.user), 'Special orders retrieved');
});

const getMine = asyncHandler(async (req, res) => {
  successResponse(res, await specialOrderService.getMine(req.params.id, req.user), 'Special order retrieved');
});

const cancelMine = asyncHandler(async (req, res) => {
  const { reason, acceptForfeit } = req.body || {};
  successResponse(res, await specialOrderService.cancelMine(req.params.id, req.user, { reason, acceptForfeit }), 'Đã hủy yêu cầu đặt hàng');
});

const setRefundAccount = asyncHandler(async (req, res) => {
  successResponse(res, await specialOrderService.setRefundAccount(req.params.id, req.user, req.body), 'Đã lưu tài khoản nhận tiền hoàn');
});

const listAdmin = asyncHandler(async (req, res) => {
  successResponse(res, await specialOrderService.listAdmin(req.query.status || ''), 'Special orders retrieved');
});

const quote = asyncHandler(async (req, res) => {
  successResponse(res, await specialOrderService.quote(req.params.id, req.body), 'Đã gửi báo giá cho khách');
});

const advance = asyncHandler(async (req, res) => {
  successResponse(res, await specialOrderService.advance(req.params.id, req.body), 'Đã cập nhật yêu cầu đặt hàng');
});

const cancelByAdmin = asyncHandler(async (req, res) => {
  successResponse(res, await specialOrderService.cancelByAdmin(req.params.id, req.body), 'Đã hủy yêu cầu đặt hàng');
});

const confirmDeposit = asyncHandler(async (req, res) => {
  successResponse(res, await specialOrderService.confirmDeposit(req.params.id, req.body, req.user), 'Đã xác nhận tiền cọc');
});

const markRefunded = asyncHandler(async (req, res) => {
  successResponse(res, await specialOrderService.markRefunded(req.params.id, req.body), 'Đã ghi nhận hoàn tiền');
});

module.exports = {
  advance, cancelByAdmin, cancelMine, confirmDeposit, create, getMine, listAdmin, markRefunded, mine, quote, setRefundAccount,
};
