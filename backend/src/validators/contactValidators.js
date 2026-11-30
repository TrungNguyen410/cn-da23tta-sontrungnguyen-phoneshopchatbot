const { body } = require('express-validator');

const create = [
  body('fullName').trim().notEmpty().withMessage('Họ và tên là bắt buộc')
    .isLength({ max: 120 }).withMessage('Họ và tên tối đa 120 ký tự'),
  body('email').isEmail().normalizeEmail().withMessage('Email không hợp lệ')
    .isLength({ max: 254 }).withMessage('Email quá dài'),
  body('phone').trim().isLength({ min: 9, max: 15 }).withMessage('Số điện thoại phải có từ 9 đến 15 ký tự'),
  body('subject').trim().notEmpty().withMessage('Chủ đề là bắt buộc')
    .isLength({ max: 200 }).withMessage('Chủ đề tối đa 200 ký tự'),
  body('message').trim().isLength({ min: 10, max: 5000 }).withMessage('Nội dung phải có từ 10 đến 5000 ký tự'),
];

const update = [
  body('status').optional().isIn(['new', 'read', 'resolved']).withMessage('Trạng thái liên hệ không hợp lệ'),
  body('adminNote').optional().trim().isLength({ max: 2000 }).withMessage('Ghi chú tối đa 2000 ký tự'),
];

module.exports = { create, update };
