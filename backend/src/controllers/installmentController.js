const installmentService = require('../services/installmentService');
const asyncHandler = require('../utils/asyncHandler');
const { successResponse } = require('../utils/apiResponse');

const create = asyncHandler(async (req, res) => {
  const result = await installmentService.create(req.body, req.user || null);
  successResponse(res, result, result.alreadyRequested
    ? 'Bạn đã đăng ký tư vấn cho sản phẩm này, nhân viên sẽ sớm liên hệ'
    : 'Đã nhận đăng ký tư vấn trả góp', 201);
});

const listAdmin = asyncHandler(async (req, res) => {
  successResponse(res, await installmentService.listAdmin(req.query.status), 'Installment requests retrieved');
});

const update = asyncHandler(async (req, res) => {
  successResponse(res, await installmentService.update(req.params.id, req.body), 'Installment request updated');
});

module.exports = { create, listAdmin, update };
