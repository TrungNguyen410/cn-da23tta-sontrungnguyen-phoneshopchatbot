const { body } = require('express-validator');
const { DOWN_PAYMENT_PERCENTS, INSTALLMENT_MONTHS, INSTALLMENT_STATUSES } = require('../utils/installment');

const onlyFields = (fields, message) => body().custom((payload) => {
  if (!payload || typeof payload !== 'object' || Object.keys(payload).some((key) => !fields.includes(key))) {
    throw new Error(message);
  }
  return true;
});

const create = [
  onlyFields(
    ['productId', 'variantId', 'downPaymentPercent', 'months', 'fullName', 'phone', 'email', 'note'],
    'Dữ liệu đăng ký chứa trường không được phép',
  ),
  body('productId').isString().trim().isLength({ min: 1, max: 100 }).withMessage('Sản phẩm không hợp lệ'),
  body('variantId').optional({ values: 'falsy' }).isString().trim().isLength({ max: 100 }).withMessage('Phiên bản không hợp lệ'),
  body('downPaymentPercent').isIn(DOWN_PAYMENT_PERCENTS.map(String).concat(DOWN_PAYMENT_PERCENTS))
    .withMessage('Mức trả trước không hợp lệ'),
  body('months').isIn(INSTALLMENT_MONTHS.map(String).concat(INSTALLMENT_MONTHS)).withMessage('Kỳ hạn không hợp lệ'),
  body('fullName').trim().notEmpty().withMessage('Vui lòng nhập họ tên').isLength({ max: 120 }),
  body('phone').trim().notEmpty().withMessage('Vui lòng nhập số điện thoại').isLength({ max: 20 }),
  body('email').optional({ values: 'falsy' }).trim().isEmail().withMessage('Email không hợp lệ').isLength({ max: 254 }),
  body('note').optional({ values: 'falsy' }).trim().isLength({ max: 500 }).withMessage('Ghi chú tối đa 500 ký tự'),
];

const update = [
  onlyFields(['status', 'adminNote'], 'Dữ liệu cập nhật chứa trường không được phép'),
  body('status').optional().isIn(INSTALLMENT_STATUSES).withMessage('Trạng thái không hợp lệ'),
  body('adminNote').optional().trim().isLength({ max: 1000 }).withMessage('Ghi chú tối đa 1000 ký tự'),
];

module.exports = { create, update };
