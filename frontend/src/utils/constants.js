import { runtimeConfig } from './runtimeConfig';

export const APP_NAME = 'PhoneShopAI';
export const API_URL = runtimeConfig.apiUrl;
export const USE_MOCK = runtimeConfig.useMock;

export const STORAGE_KEYS = {
  token: 'token',
  refreshToken: 'refreshToken',
  currentUser: 'currentUser',
  cart: 'cart_items',
  voucher: 'cart_voucher',
  wishlist: 'wishlist_items',
  mockUsers: 'mock_users',
  mockProducts: 'mock_products',
  mockAccessories: 'mock_accessories',
  mockOrders: 'mock_orders',
  mockReviews: 'mock_reviews',
  mockVouchers: 'mock_vouchers',
  mockBanners: 'mock_banners',
  mockSettings: 'mock_settings',
  mockCategories: 'mock_categories',
  mockBrands: 'mock_brands',
  mockContacts: 'mock_contacts',
  mockOtpRequests: 'mock_otp_requests',
  mockNotifications: 'mock_notifications',
  mockStockAlerts: 'mock_stock_alerts',
  mockReturnRequests: 'mock_return_requests',
  mockInstallmentRequests: 'mock_installment_requests',
  mockSpecialOrders: 'mock_special_orders',
};

// Admin accounts manage the store and cannot buy; the backend rejects their orders with 403.
export const ADMIN_CANNOT_ORDER_MESSAGE = 'Tài khoản quản trị không thể đặt hàng. Vui lòng dùng tài khoản khách hàng.';

export const PAYMENT_METHODS = [
  { value: 'cod', label: 'Thanh toán khi nhận hàng (COD)' },
  { value: 'bank', label: 'Chuyển khoản ngân hàng' },
];

export const ORDER_STATUSES = ['pending', 'confirmed', 'shipping', 'delivered', 'completed', 'cancelled'];
