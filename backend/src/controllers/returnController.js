const returnService = require('../services/returnService');
const asyncHandler = require('../utils/asyncHandler');
const { successResponse } = require('../utils/apiResponse');

const create = asyncHandler(async (req, res) => {
  successResponse(res, await returnService.create(req.body, req.user), 'Đã gửi yêu cầu đổi trả', 201);
});

const mine = asyncHandler(async (req, res) => {
  successResponse(res, await returnService.listMine(req.user), 'Return requests retrieved');
});

const eligibility = asyncHandler(async (req, res) => {
  successResponse(res, await returnService.eligibility(req.params.orderId, req.user), 'Return eligibility retrieved');
});

const cancelMine = asyncHandler(async (req, res) => {
  successResponse(res, await returnService.cancelMine(req.params.id, req.user), 'Đã huỷ yêu cầu đổi trả');
});

const listAdmin = asyncHandler(async (req, res) => {
  successResponse(res, await returnService.listAdmin(req.query.status || ''), 'Return requests retrieved');
});

const updateStatus = asyncHandler(async (req, res) => {
  const { status, adminNote } = req.body;
  successResponse(res, await returnService.updateStatus(req.params.id, { status, adminNote }), 'Đã cập nhật yêu cầu đổi trả');
});

module.exports = { cancelMine, create, eligibility, listAdmin, mine, updateStatus };
