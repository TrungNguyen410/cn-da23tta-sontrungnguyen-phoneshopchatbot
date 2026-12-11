const { body } = require('express-validator');

const subscribe = [
  body('itemType').isIn(['product', 'accessory']).withMessage('Loại sản phẩm không hợp lệ'),
  body('itemId').isString().trim().isLength({ min: 1, max: 100 }).withMessage('Sản phẩm không hợp lệ'),
  body('variantId').optional({ values: 'falsy' }).isString().trim().isLength({ max: 100 }).withMessage('Phiên bản không hợp lệ'),
  body('email').optional({ values: 'falsy' }).trim().isEmail().withMessage('Email không hợp lệ').isLength({ max: 254 }),
];

module.exports = { subscribe };
