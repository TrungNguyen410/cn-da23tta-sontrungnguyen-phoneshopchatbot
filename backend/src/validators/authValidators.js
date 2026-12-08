const { body } = require('express-validator');
const {
  FIELD_LIMITS,
  SHIPPING_ADDRESS_FIELDS,
  isCompleteShippingAddress,
  toShippingAddress,
} = require('../utils/shippingAddress');
const { normalizeVietnamesePhone } = require('../utils/phone');

const vietnamesePhone = (field, message = 'Số điện thoại Việt Nam không hợp lệ') =>
  body(field)
    .trim()
    .customSanitizer((value) => normalizeVietnamesePhone(value) || value)
    .custom((value) => Boolean(normalizeVietnamesePhone(value)))
    .withMessage(message);

const register = [
  body('fullName').trim().notEmpty().withMessage('Họ và tên là bắt buộc'),
  vietnamesePhone('phone'),
  body('password').isLength({ min: 6 }).withMessage('Mật khẩu phải có ít nhất 6 ký tự'),
  body('role').not().exists().withMessage('Không được chỉ định vai trò khi đăng ký'),
  body('email').not().exists().withMessage('Đăng ký tài khoản không sử dụng email'),
  body('status').not().exists().withMessage('Không được chỉ định trạng thái khi đăng ký'),
  body('phoneVerified').not().exists().withMessage('Không được tự xác minh số điện thoại'),
  body('authProvider').not().exists().withMessage('Không được chỉ định cách đăng nhập khi đăng ký'),
  body('firebaseUid').not().exists().withMessage('Không được chỉ định tài khoản Firebase khi đăng ký'),
];

// Only the Firebase ID token is accepted; name, email and avatar come from its verified claims.
const socialLogin = [
  body('idToken')
    .isString().withMessage('Thiếu mã đăng nhập Google/Facebook')
    .bail()
    .isLength({ min: 20, max: 4096 }).withMessage('Mã đăng nhập Google/Facebook không hợp lệ'),
  body().custom((value) => {
    if (Object.keys(value || {}).some((field) => field !== 'idToken')) {
      throw new Error('Yêu cầu đăng nhập chứa trường không được phép');
    }
    return true;
  }),
];

const login = [
  body().custom((value) => {
    if (!value.identifier && !value.email && !value.phone) {
      throw new Error('Vui lòng nhập số điện thoại');
    }
    return true;
  }),
  body('password').notEmpty().withMessage('Mật khẩu là bắt buộc'),
];

const requestPasswordReset = [
  vietnamesePhone('identifier', 'Số điện thoại tài khoản không hợp lệ'),
  body('channel').not().exists().withMessage('Kênh OTP được cố định là SMS'),
];

const resetPassword = [
  ...requestPasswordReset,
  body('otp').trim().matches(/^\d{6}$/).withMessage('Mã OTP phải gồm 6 chữ số'),
  body('newPassword').isLength({ min: 6 }).withMessage('Mật khẩu mới phải có ít nhất 6 ký tự'),
];

const SAVED_ADDRESS_EXTRA_FIELDS = ['id', 'isDefault'];

const shippingAddressDto = (value, { extraFields = [] } = {}) => {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new Error('Địa chỉ nhận hàng không hợp lệ');
  }
  if (Object.keys(value).some((field) => !SHIPPING_ADDRESS_FIELDS.includes(field) && !extraFields.includes(field))) {
    throw new Error('Địa chỉ nhận hàng chứa trường không được phép');
  }
  if (SHIPPING_ADDRESS_FIELDS.some((field) => (
    value[field] !== undefined && (typeof value[field] !== 'string' || value[field].length > FIELD_LIMITS[field])
  ))) {
    throw new Error('Địa chỉ nhận hàng có trường không hợp lệ');
  }
  const address = toShippingAddress(value);
  if (!isCompleteShippingAddress(address)) {
    throw new Error('Vui lòng nhập đủ họ tên, số điện thoại, địa chỉ, tỉnh/thành và phường/xã');
  }
  if (address.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(address.email)) {
    throw new Error('Email nhận hàng không hợp lệ');
  }
  return true;
};

// The address book from the account page: each entry may carry its id and whether it is the default.
const shippingAddressesDto = (value) => {
  if (!Array.isArray(value)) throw new Error('Danh sách địa chỉ không hợp lệ');
  value.forEach((entry) => {
    shippingAddressDto(entry, { extraFields: SAVED_ADDRESS_EXTRA_FIELDS });
    if (entry.id !== undefined && (typeof entry.id !== 'string' || entry.id.length > 64)) {
      throw new Error('Mã địa chỉ không hợp lệ');
    }
    if (entry.isDefault !== undefined && typeof entry.isDefault !== 'boolean') {
      throw new Error('Địa chỉ mặc định không hợp lệ');
    }
  });
  return true;
};

const updateProfile = [
  body('fullName').optional().trim().notEmpty().withMessage('Họ và tên không được để trống'),
  body('phone').not().exists().withMessage('Không thể đổi số điện thoại đăng nhập'),
  body('address').optional().trim(),
  body('avatar').optional().trim(),
  body('shippingAddress').optional().custom((value) => shippingAddressDto(value)),
  body('shippingAddresses').optional().custom(shippingAddressesDto),
];

const changePassword = [
  body('currentPassword').notEmpty().withMessage('Mật khẩu hiện tại là bắt buộc'),
  body('newPassword').isLength({ min: 6 }).withMessage('Mật khẩu mới phải có ít nhất 6 ký tự'),
];

const refresh = [body('refreshToken').notEmpty().withMessage('Mã làm mới phiên đăng nhập là bắt buộc')];
const logout = [body('refreshToken').optional().isString()];

module.exports = {
  register,
  socialLogin,
  requestPasswordReset,
  resetPassword,
  login,
  updateProfile,
  changePassword,
  refresh,
  logout,
};
