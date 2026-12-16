const { body, query } = require('express-validator');
const { normalizeVietnamesePhone } = require('../utils/phone');
const { SPECIAL_ORDER_STATUSES } = require('../utils/specialOrder');

const create = [
  body('productName').isString().trim().isLength({ min: 2, max: 150 }).withMessage('Vui lòng nhập tên máy cần đặt (2-150 ký tự)'),
  body('variantNote').optional({ checkFalsy: true }).isString().trim().isLength({ max: 150 }).withMessage('Phiên bản/màu tối đa 150 ký tự'),
  body('budget').optional({ checkFalsy: true }).isInt({ min: 0, max: 1000000000 }).withMessage('Ngân sách không hợp lệ'),
  body('note').optional({ checkFalsy: true }).isString().trim().isLength({ max: 500 }).withMessage('Ghi chú tối đa 500 ký tự'),
  body('source').optional().isIn(['chatbot', 'web']),
  body('customer').isObject().withMessage('Vui lòng nhập thông tin nhận hàng'),
  body('customer.fullName').isString().trim().notEmpty().isLength({ max: 120 }).withMessage('Vui lòng nhập họ tên người nhận'),
  body('customer.email').optional({ checkFalsy: true }).isEmail().withMessage('Email không hợp lệ'),
  body('customer.phone').custom((value) => Boolean(normalizeVietnamesePhone(value))).withMessage('Số điện thoại không hợp lệ'),
  body('customer.address').isString().trim().notEmpty().isLength({ max: 255 }).withMessage('Vui lòng nhập địa chỉ nhận hàng'),
  body('customer.province').isString().trim().notEmpty().isLength({ max: 100 }).withMessage('Vui lòng chọn tỉnh/thành'),
  body('customer.ward').isString().trim().notEmpty().isLength({ max: 100 }).withMessage('Vui lòng chọn phường/xã'),
];

const cancel = [
  body('reason').optional({ checkFalsy: true }).isString().isLength({ max: 500 }).withMessage('Lý do tối đa 500 ký tự'),
  body('acceptForfeit').optional().isBoolean({ strict: true }),
];

const refundAccount = [
  body('bankName').isString().trim().notEmpty().isLength({ max: 100 }).withMessage('Vui lòng nhập tên ngân hàng'),
  // Customers often type the number in groups ("0123 456 789").
  body('accountNumber').isString().customSanitizer((value) => String(value).replace(/\s+/g, '')).matches(/^\d{6,20}$/).withMessage('Số tài khoản gồm 6-20 chữ số'),
  body('accountName').isString().trim().notEmpty().isLength({ max: 100 }).withMessage('Vui lòng nhập tên chủ tài khoản'),
];

const adminList = [query('status').optional({ values: 'falsy' }).isIn(SPECIAL_ORDER_STATUSES).withMessage('Trạng thái không hợp lệ')];

const quote = [
  body('price').isInt({ min: 1000, max: 1000000000 }).withMessage('Giá báo không hợp lệ'),
  body('shippingFee').optional({ values: 'null' }).isInt({ min: 0, max: 10000000 }).withMessage('Phí giao không hợp lệ'),
  body('estimatedDays').optional({ checkFalsy: true }).isInt({ min: 0, max: 90 }).withMessage('Số ngày dự kiến không hợp lệ'),
  body('note').optional({ checkFalsy: true }).isString().isLength({ max: 1000 }).withMessage('Ghi chú tối đa 1000 ký tự'),
];

const advance = [
  body('status').isIn(['ordered', 'shipping', 'completed']).withMessage('Trạng thái không hợp lệ'),
  body('note').optional({ checkFalsy: true }).isString().isLength({ max: 500 }),
];

const adminCancel = [
  body('reason').isString().trim().notEmpty().isLength({ max: 500 }).withMessage('Vui lòng ghi lý do hủy'),
  body('depositOutcome').optional({ checkFalsy: true }).isIn(['refund', 'forfeit']).withMessage('Cách xử lý tiền cọc không hợp lệ'),
];

const reference = [
  body('reference').isString().trim().notEmpty().isLength({ max: 150 }).withMessage('Vui lòng nhập mã giao dịch'),
  body('note').optional({ checkFalsy: true }).isString().isLength({ max: 300 }),
];

module.exports = { adminCancel, adminList, advance, cancel, create, quote, reference, refundAccount };
