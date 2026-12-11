const { body, query } = require('express-validator');
const { normalizeVietnamesePhone } = require('../utils/phone');

const statuses = ['pending', 'confirmed', 'shipping', 'ready_for_pickup', 'delivered', 'completed', 'cancelled'];
const MAX_ORDER_ITEMS = 50;
const MAX_ITEM_ID_LENGTH = 100;
const checkoutFields = [
  'items', 'customer', 'note', 'paymentMethod', 'fulfillmentMethod', 'voucherCode', 'saveAddress', 'setDefaultAddress',
  'invoice',
];
const invoiceFields = ['companyName', 'taxCode', 'address', 'email'];
// Mã số thuế: 10 digits for a company, or 10 digits + '-' + 3 digits for a branch.
const TAX_CODE_PATTERN = /^\d{10}(-\d{3})?$/;
const wantsInvoice = (value, { req }) => req.body?.invoice !== undefined && req.body?.invoice !== null;
// A store-pickup order needs no delivery address.
const isDelivery = (value, { req }) => req.body?.fulfillmentMethod !== 'pickup';
const customerFields = ['fullName', 'email', 'phone', 'address', 'province', 'district', 'ward'];
const itemFields = ['id', 'productId', 'accessoryId', 'variantId', 'type', 'quantity'];

const isRecord = (value) => Boolean(value) && typeof value === 'object' && !Array.isArray(value);
const hasOnlyFields = (value, fields) => (
  isRecord(value) && Object.keys(value).every((field) => fields.includes(field))
);

const checkoutDto = body().custom((payload) => {
  if (!hasOnlyFields(payload, checkoutFields)) {
    throw new Error('Dữ liệu đơn hàng chứa trường không được phép');
  }
  if (!hasOnlyFields(payload.customer, customerFields)) {
    throw new Error('Thông tin khách hàng chứa trường không được phép');
  }
  if (!Array.isArray(payload.items) || payload.items.some((item) => !hasOnlyFields(item, itemFields))) {
    throw new Error('Sản phẩm trong đơn hàng chứa trường không được phép');
  }
  if (payload.invoice !== undefined && payload.invoice !== null && !hasOnlyFields(payload.invoice, invoiceFields)) {
    throw new Error('Thông tin hóa đơn chứa trường không được phép');
  }
  return true;
});

const commonCreate = [
  checkoutDto,
  body('items').isArray({ min: 1, max: MAX_ORDER_ITEMS })
    .withMessage(`Đơn hàng phải có từ 1 đến ${MAX_ORDER_ITEMS} dòng sản phẩm`),
  body('items.*').custom((item) => {
    if (!isRecord(item) || (!item.id && !item.productId && !item.accessoryId)) {
      throw new Error('Mỗi sản phẩm trong đơn hàng phải có mã định danh');
    }
    return true;
  }),
  body('items.*.id').optional({ checkFalsy: true }).isString().trim()
    .isLength({ min: 1, max: MAX_ITEM_ID_LENGTH }),
  body('items.*.productId').optional({ checkFalsy: true }).isString().trim()
    .isLength({ min: 1, max: MAX_ITEM_ID_LENGTH }),
  body('items.*.accessoryId').optional({ checkFalsy: true }).isString().trim()
    .isLength({ min: 1, max: MAX_ITEM_ID_LENGTH }),
  body('items.*.variantId').optional({ checkFalsy: true }).isString().trim()
    .isLength({ min: 1, max: MAX_ITEM_ID_LENGTH }),
  body('items.*.type').optional().isIn(['product', 'accessory']).withMessage('Loại mặt hàng không hợp lệ'),
  // No fixed per-line cap: orderService checks the quantity against current stock.
  body('items.*.quantity').isInt({ min: 1 }).withMessage('Số lượng mặt hàng không hợp lệ'),
  body('customer.fullName').trim().notEmpty().isLength({ max: 120 }),
  body('customer.email').optional({ checkFalsy: true }).isEmail().normalizeEmail(),
  body('customer.phone').trim().custom((value) => Boolean(normalizeVietnamesePhone(value))),
  body('fulfillmentMethod').optional().isIn(['delivery', 'pickup'])
    .withMessage('Hình thức nhận hàng không hợp lệ'),
  body('customer.address').if(isDelivery).trim().notEmpty().isLength({ max: 255 }),
  body('customer.province').if(isDelivery).trim().notEmpty().isLength({ max: 100 }),
  body('customer.district').optional({ checkFalsy: true }).trim().isLength({ max: 100 }),
  body('customer.ward').if(isDelivery).trim().notEmpty().isLength({ max: 100 }),
  body('invoice.companyName').if(wantsInvoice).trim().notEmpty().withMessage('Vui lòng nhập tên công ty')
    .isLength({ max: 200 }),
  body('invoice.taxCode').if(wantsInvoice).trim().matches(TAX_CODE_PATTERN)
    .withMessage('Mã số thuế gồm 10 chữ số, hoặc 10 chữ số kèm "-" và 3 chữ số với chi nhánh'),
  body('invoice.address').if(wantsInvoice).trim().notEmpty().withMessage('Vui lòng nhập địa chỉ công ty')
    .isLength({ max: 255 }),
  body('invoice.email').if(wantsInvoice).trim().isEmail().withMessage('Email nhận hóa đơn không hợp lệ')
    .isLength({ max: 120 }),
  body('voucherCode').optional({ checkFalsy: true }).trim().isLength({ max: 50 }),
  body('note').optional({ checkFalsy: true }).trim().isLength({ max: 1000 }),
  body('saveAddress').optional().isBoolean({ strict: true })
    .withMessage('Lựa chọn lưu địa chỉ không hợp lệ'),
  body('setDefaultAddress').optional().isBoolean({ strict: true })
    .withMessage('Lựa chọn địa chỉ mặc định không hợp lệ'),
];

const createDirect = [
  ...commonCreate,
  body('paymentMethod').optional().isIn(['cod', 'bank'])
    .withMessage('Phương thức thanh toán không hợp lệ'),
];

const update = [
  body().custom((payload) => {
    const safeFields = [
      'customer',
      'note',
      'shippingProvider',
      'trackingNumber',
      'estimatedDelivery',
    ];
    const fields = Object.keys(payload || {});
    if (!fields.length || fields.some((field) => !safeFields.includes(field))) {
      throw new Error('Chỉ được cập nhật thông tin khách hàng và giao hàng tại đây');
    }
    return true;
  }),
  body('customer').optional().isObject().withMessage('Thông tin khách hàng phải là một đối tượng'),
  body('note').optional().trim(),
  body('shippingProvider').optional().trim().isLength({ max: 100 }),
  body('trackingNumber').optional().trim().isLength({ max: 100 }),
  body('estimatedDelivery').optional({ nullable: true }).isISO8601().toDate(),
];

const updateStatus = [body('status').isIn(statuses).withMessage('Trạng thái đơn hàng không hợp lệ')];

const issueInvoice = [
  body().custom((payload) => {
    if (!hasOnlyFields(payload, ['number'])) throw new Error('Dữ liệu hóa đơn chứa trường không được phép');
    return true;
  }),
  body('number').trim().notEmpty().withMessage('Vui lòng nhập số hóa đơn').isLength({ max: 50 }),
];

const reconcilePayment = [
  body().custom((payload) => {
    const safeFields = ['status', 'reference', 'note'];
    if (!hasOnlyFields(payload, safeFields)) {
      throw new Error('Dữ liệu đối soát chứa trường không được phép');
    }
    return true;
  }),
  body('status').isIn(['paid', 'failed']).withMessage('Trạng thái thanh toán không hợp lệ'),
  body('reference').optional().trim().isLength({ max: 150 }),
  body('reference').custom((value, { req }) => {
    if (req.body.status === 'paid' && !String(value || '').trim()) {
      throw new Error('Mã tham chiếu là bắt buộc khi xác nhận đã thanh toán');
    }
    return true;
  }),
  body('note').optional().trim().isLength({ max: 1000 }),
];

const lookup = [
  query('orderNumber').trim().notEmpty().withMessage('Mã đơn hàng là bắt buộc'),
  query('phone').trim().notEmpty().withMessage('Số điện thoại là bắt buộc'),
];

const shippingQuote = [
  query('province').trim().notEmpty().isLength({ max: 100 }).withMessage('Tỉnh/thành là bắt buộc'),
  query('ward').optional({ checkFalsy: true }).trim().isLength({ max: 100 }),
  query('subtotal').optional().isFloat({ min: 0 }).withMessage('Tạm tính phải là số không âm'),
];

module.exports = {
  createDirect, update, updateStatus, issueInvoice, reconcilePayment, lookup, shippingQuote,
};
