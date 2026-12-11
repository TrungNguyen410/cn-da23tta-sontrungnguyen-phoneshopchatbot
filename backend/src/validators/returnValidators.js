const { body, param, query } = require('express-validator');
const { RETURN_REASONS, RETURN_STATUSES, RETURN_TYPES } = require('../utils/returnPolicy');

const create = [
  body('orderId').isString().trim().isLength({ min: 1, max: 100 }).withMessage('Đơn hàng không hợp lệ'),
  body('type').isIn(RETURN_TYPES).withMessage('Hình thức đổi trả không hợp lệ'),
  body('reason').isIn(RETURN_REASONS).withMessage('Lý do đổi trả không hợp lệ'),
  body('description').isString().trim().isLength({ min: 10, max: 1000 }).withMessage('Vui lòng mô tả tình trạng sản phẩm (10-1000 ký tự)'),
  body('items').isArray({ min: 1, max: 50 }).withMessage('Vui lòng chọn sản phẩm cần đổi trả'),
  body('items.*.itemIndex').isInt({ min: 0, max: 49 }).withMessage('Sản phẩm đổi trả không hợp lệ'),
  body('items.*.quantity').isInt({ min: 1 }).withMessage('Số lượng đổi trả không hợp lệ'),
  body('refundAccount').optional().isObject(),
  body('refundAccount.bankName').optional().isString().isLength({ max: 100 }),
  body('refundAccount.accountNumber').optional().isString().isLength({ max: 30 }),
  body('refundAccount.accountName').optional().isString().isLength({ max: 100 }),
];

const orderIdParam = [param('orderId').isString().trim().isLength({ min: 1, max: 100 })];

const adminList = [query('status').optional({ values: 'falsy' }).isIn(RETURN_STATUSES).withMessage('Trạng thái không hợp lệ')];

const updateStatus = [
  body('status').isIn(RETURN_STATUSES).withMessage('Trạng thái không hợp lệ'),
  body('adminNote').optional().isString().isLength({ max: 1000 }).withMessage('Ghi chú tối đa 1000 ký tự'),
];

module.exports = { adminList, create, orderIdParam, updateStatus };
