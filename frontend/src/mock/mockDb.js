import { ADMIN_CANNOT_ORDER_MESSAGE, STORAGE_KEYS } from '../utils/constants';
import { calculateVoucherDiscount } from '../utils/checkoutPricing';
import { getShippingQuote } from '../utils/shipping';
import { getStoreSettings } from '../utils/storeSettings';
import { storage } from '../utils/storage';
import { getNextOrderStatuses, getOrderStatus } from '../utils/orderStatus';
import { mockAccessories } from './mockAccessories';
import { mockBanners } from './mockBanners';
import { mockOrders } from './mockOrders';
import { mockContacts } from './mockContacts';
import { mockProducts } from './mockProducts';
import { mockReviews } from './mockReviews';
import { mockUsers } from './mockUsers';
import { mockVouchers } from './mockVouchers';
import { mockBrands, mockCategories } from './mockTaxonomy';
import { buildDashboard, buildRevenue } from './mockDashboard';
import { buildInventory } from '../utils/inventory';
import { orderStatusNotice, paymentNotice, returnNotice, specialOrderNotice } from './mockNotifications';
import { DOWN_PAYMENT_PERCENTS, INSTALLMENT_MONTHS, INSTALLMENT_STATUS, installmentEstimate } from '../utils/installment';
import {
  EXCHANGE_DAYS,
  EXCHANGE_REASONS,
  OPEN_RETURN_STATUSES,
  RETURN_DAYS,
  nextReturnStatuses,
  returnDeadlines,
  returnFee,
  returnStatusLabel,
} from '../utils/returnPolicy';
import {
  ADVANCE_LABELS,
  CUSTOMER_CANCEL_STATUSES,
  MAX_OPEN_PER_CUSTOMER,
  NEXT_ADMIN_STATUSES,
  OPEN_SPECIAL_ORDER_STATUSES,
  QUOTE_VALID_DAYS,
  cancelOutcome,
  depositFor,
  depositPercentFrom,
  presentSpecialOrder,
  specialOrderStatusLabel,
} from '../utils/specialOrder';
import { editedStock, findVariant, hasVariants, mergeVariantEdits, normalizeVariants, variantLabel, variantTotals } from '../utils/productVariants';
import { normalizeVietnamesePhone } from '../utils/validators';
import {
  addToAddressBook,
  addressBookFields,
  pickShippingAddress,
  savedAddressesOf,
} from '../utils/shippingAddress';

const wait = (value, delay = 180) => new Promise((resolve) => setTimeout(() => resolve(value), delay));
const fail = (message, status = 400) => {
  const error = new Error(message);
  error.response = { status, data: { message } };
  throw error;
};
const clone = (value) => JSON.parse(JSON.stringify(value));
const slugify = (value = '') => value.toString().normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');

const collections = {
  users: [STORAGE_KEYS.mockUsers, mockUsers],
  products: [STORAGE_KEYS.mockProducts, mockProducts],
  accessories: [STORAGE_KEYS.mockAccessories, mockAccessories],
  orders: [STORAGE_KEYS.mockOrders, mockOrders],
  reviews: [STORAGE_KEYS.mockReviews, mockReviews],
  vouchers: [STORAGE_KEYS.mockVouchers, mockVouchers],
  banners: [STORAGE_KEYS.mockBanners, mockBanners],
  categories: [STORAGE_KEYS.mockCategories, mockCategories],
  brands: [STORAGE_KEYS.mockBrands, mockBrands],
  contacts: [STORAGE_KEYS.mockContacts, mockContacts],
  notifications: [STORAGE_KEYS.mockNotifications, []],
  stockAlerts: [STORAGE_KEYS.mockStockAlerts, []],
  returnRequests: [STORAGE_KEYS.mockReturnRequests, []],
  installmentRequests: [STORAGE_KEYS.mockInstallmentRequests, []],
  specialOrders: [STORAGE_KEYS.mockSpecialOrders, []],
};

const readCollection = (name) => {
  const [key, initial] = collections[name];
  const value = storage.get(key);
  if (value) return value;
  storage.set(key, initial);
  return clone(initial);
};

const write = (name, value) => {
  storage.set(collections[name][0], value);
  return clone(value);
};

// Stores an in-site notification for a customer (mock counterpart of notificationService.notify).
const pushNotification = (notice) => {
  if (!notice?.userId) return;
  const now = new Date().toISOString();
  write('notifications', [
    { id: `notification-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`, readAt: null, createdAt: now, updatedAt: now, ...notice },
    ...readCollection('notifications'),
  ]);
};

// Mock counterpart of stockAlertService.notifyIfAvailable: tells signed-in customers waiting for
// an item that is back in stock (guest e-mails cannot be sent in mock mode; they are just closed).
const stockOfAlert = (item, variantId) => {
  const variant = variantId ? findVariant(item, variantId) : null;
  return Number(variant ? variant.stock : item.stock) || 0;
};
const notifyRestocked = (itemType, itemId) => {
  const alerts = readCollection('stockAlerts');
  const waiting = alerts.filter((alert) => alert.status === 'waiting' && alert.itemType === itemType && alert.itemId === itemId);
  if (!waiting.length) return;
  const item = readCollection(itemType === 'accessory' ? 'accessories' : 'products').find((entry) => entry.id === itemId);
  if (!item || item.status !== 'active') return;
  const now = new Date().toISOString();
  waiting.filter((alert) => stockOfAlert(item, alert.variantId) > 0).forEach((alert) => {
    const label = variantLabel(findVariant(item, alert.variantId));
    pushNotification({
      userId: alert.userId,
      type: 'stock',
      title: `${item.name}${label ? ` (${label})` : ''} đã có hàng trở lại`,
      message: 'Sản phẩm bạn đăng ký nhận tin đã về hàng tại PhoneShopAI. Số lượng có hạn, bạn đặt mua sớm nhé.',
      link: itemType === 'accessory' ? `/accessories/${item.id}` : `/products/${item.id}`,
    });
    alert.status = 'notified';
    alert.notifiedAt = now;
  });
  write('stockAlerts', alerts);
};
const notifyRestockedItems = (items = []) => {
  [...new Set(items.map((item) => {
    const type = item.type === 'accessory' || item.accessoryId ? 'accessory' : 'product';
    return `${type}|${type === 'accessory' ? item.accessoryId || item.id : item.productId || item.id}`;
  }))].forEach((key) => {
    const [type, id] = key.split('|');
    notifyRestocked(type, id);
  });
};

// Same minutes as the backend default (BANK_TRANSFER_TIMEOUT_MINUTES).
export const MOCK_BANK_TRANSFER_TIMEOUT_MINUTES = 15;

// Puts a cancelled order's items back in stock and frees its voucher use.
const releaseOrderStock = (order) => {
  const products = readCollection('products');
  const accessories = readCollection('accessories');
  (order.items || []).forEach((item) => {
    const catalog = item.type === 'accessory' ? accessories : products;
    const current = catalog.find(
      (entry) => entry.id === (item.accessoryId || item.productId || item.id),
    );
    if (current) {
      current.stock = Number(current.stock || 0) + Number(item.quantity);
      current.sold = Math.max(0, Number(current.sold || 0) - Number(item.quantity));
      const variant = item.variantId ? findVariant(current, item.variantId) : null;
      if (variant) {
        variant.stock = Number(variant.stock || 0) + Number(item.quantity);
        variant.sold = Math.max(0, Number(variant.sold || 0) - Number(item.quantity));
      }
    }
  });
  if (order.voucherCode && !order.voucherUsageReleased) {
    const vouchers = readCollection('vouchers');
    const voucher = vouchers.find((item) => item.code === order.voucherCode);
    if (voucher) voucher.used = Math.max(0, Number(voucher.used || 0) - 1);
    write('vouchers', vouchers);
    order.voucherUsageReleased = true;
  }
  write('products', products);
  write('accessories', accessories);
  notifyRestockedItems(order.items);
};

// Mock-mode counterpart of the backend job: unpaid bank-transfer orders past paymentDueAt
// that the shop has not confirmed are cancelled and their stock released.
const expireOverdueBankOrders = (now = Date.now()) => {
  const orders = readCollection('orders');
  const overdue = orders.filter((order) => (
    order.paymentMethod === 'bank'
    && order.status === 'pending'
    && ['pending', 'failed', undefined].includes(order.paymentStatus)
    && order.paymentDueAt
    && new Date(order.paymentDueAt).getTime() <= now
  ));
  if (!overdue.length) return;
  overdue.forEach((order) => {
    releaseOrderStock(order);
    order.status = 'cancelled';
    order.cancelReason = 'payment_timeout';
    order.updatedAt = new Date(now).toISOString();
  });
  write('orders', orders);
  overdue.forEach((order) => pushNotification(orderStatusNotice(order)));
};

const read = (name) => {
  if (name === 'orders') expireOverdueBankOrders();
  return readCollection(name);
};

const publicUser = ({ password: _password, ...user }) => user;
const tokenFor = (user) => `mock-jwt-${user.id}-${Date.now()}`;
const createId = (prefix) => `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
const readOtpRequests = () => storage.get(STORAGE_KEYS.mockOtpRequests, []);
const writeOtpRequests = (items) => storage.set(STORAGE_KEYS.mockOtpRequests, items);
const mockOtp = '123456';
const currentMockUser = () => {
  const currentUser = storage.get(STORAGE_KEYS.currentUser);
  return currentUser?.id && storage.get(STORAGE_KEYS.token) ? currentUser : null;
};
const requireActiveCheckoutUser = () => {
  const session = currentMockUser();
  if (!session) fail('Vui lòng đăng nhập để đặt hàng', 401);
  const user = read('users').find((item) => item.id === session.id);
  if (!user || user.status !== 'active') fail('Tài khoản không thể đặt hàng', 403);
  if (user.role === 'admin') fail(ADMIN_CANNOT_ORDER_MESSAGE, 403);
  return user;
};
const REQUIRED_ADDRESS_FIELDS = ['fullName', 'phone', 'address', 'province', 'ward'];
const hasCompleteAddress = (address) => (
  Boolean(address) && REQUIRED_ADDRESS_FIELDS.every((field) => String(address[field] || '').trim())
);
// Same rule as orderService.rememberShippingAddress: every new receiver joins the address book;
// the first one is the default, later ones only when the customer asks for it.
const withPhone = (address) => ({ ...address, phone: normalizeVietnamesePhone(address.phone) || address.phone });
const rememberShippingAddress = (userId, customer, makeDefault) => {
  const users = read('users');
  const user = users.find((item) => item.id === userId);
  if (!user) return;
  const book = addToAddressBook(savedAddressesOf(user), withPhone(pickShippingAddress(customer)), { makeDefault });
  if (!book) return;
  Object.assign(user, addressBookFields(book));
  write('users', users);
};
const GIFT_CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const giftCode = () => `TRIAN${Array.from({ length: 6 }, () => (
  GIFT_CODE_ALPHABET[Math.floor(Math.random() * GIFT_CODE_ALPHABET.length)]
)).join('')}`;
const voucherEnd = (voucher) => new Date(`${String(voucher.endDate).slice(0, 10)}T23:59:59`);
// A gift voucher belongs to one customer; to anyone else it looks like an unknown code.
const voucherVisibleTo = (voucher, userId) => !voucher.assignedUserId || voucher.assignedUserId === userId;
const voucherStatus = (voucher, now = new Date()) => {
  if (Number(voucher.quantity) && Number(voucher.used || 0) >= Number(voucher.quantity)) return 'used';
  if (now > voucherEnd(voucher)) return 'expired';
  if (!voucher.active) return 'inactive';
  if (now < new Date(voucher.startDate)) return 'upcoming';
  return 'available';
};
const scopedCheckoutKey = (userId, idempotencyKey) => {
  const key = String(idempotencyKey || '').trim().slice(0, 120);
  if (!key) return '';
  return `user:${userId}:${key}`;
};

const publicLookupOrder = (order) => {
  const phone = String(order.customer?.phone || '');
  return {
    id: order.id,
    orderNumber: order.orderNumber,
    createdAt: order.createdAt,
    status: order.status,
    items: (order.items || []).map(({ id, name, image, price, quantity, type }) => ({
      id, name, image, price, quantity, type,
    })),
    total: order.total,
    shippingProvider: order.shippingProvider,
    trackingNumber: order.trackingNumber,
    estimatedDelivery: order.estimatedDelivery,
    customer: {
      fullName: `${String(order.customer?.fullName || '').slice(0, 1)}***`,
      phone: `${phone.slice(0, 3)}****${phone.slice(-3)}`,
    },
  };
};

export const mockDb = {
  async login(identifier, password) {
    const normalizedPhone = normalizeVietnamesePhone(identifier);
    const user = read('users').find(
      (item) => (item.email && item.email.toLowerCase() === identifier.toLowerCase())
        || item.phone === normalizedPhone,
    );
    if (!user || user.password !== password) fail('Số điện thoại hoặc mật khẩu không đúng', 401);
    if (user.status !== 'active') fail('Tài khoản không thể đăng nhập', 403);
    return wait({ token: tokenFor(user), user: publicUser(user) });
  },

  async register(payload) {
    const users = read('users');
    const phone = normalizeVietnamesePhone(payload.phone);
    if (!phone) fail('Số điện thoại Việt Nam không hợp lệ');
    if (payload.email && users.some((user) => user.email?.toLowerCase() === payload.email.toLowerCase())) {
      fail('Email đã được sử dụng');
    }
    if (users.some((user) => user.phone === phone)) fail('Số điện thoại đã được sử dụng');
    const user = {
      id: createId('user'),
      role: 'customer',
      status: 'active',
      address: '',
      createdAt: new Date().toISOString(),
      ...payload,
      phone,
      authProvider: 'phone',
      phoneVerified: false,
      phoneVerifiedAt: null,
    };
    write('users', [...users, user]);
    // Like the backend: the account is created but no session is opened.
    return wait({ user: publicUser(user) });
  },

  async requestPasswordReset(identifier) {
    const phone = normalizeVietnamesePhone(identifier);
    const user = read('users').find((item) => item.phone === phone);
    if (!user) return wait({ message: 'Nếu tài khoản tồn tại, mã OTP đã được gửi.' });
    const request = {
      id: createId('otp'),
      purpose: 'password-reset',
      identifier: phone,
      target: user.phone,
      channel: 'sms',
      userId: user.id,
      otp: mockOtp,
      expiresAt: Date.now() + 10 * 60 * 1000,
    };
    writeOtpRequests([
      request,
      ...readOtpRequests().filter((item) => !(item.purpose === request.purpose && item.userId === user.id)),
    ]);
    return wait({ deliveryTarget: `${phone.slice(0, 3)}***${phone.slice(-3)}`, expiresInSeconds: 600, debugOtp: mockOtp });
  },

  async resetPassword(identifier, otp, newPassword) {
    const phone = normalizeVietnamesePhone(identifier);
    const request = readOtpRequests().find(
      (item) =>
        item.purpose === 'password-reset'
        && item.identifier === phone
        && item.channel === 'sms'
        && item.expiresAt > Date.now(),
    );
    if (!request || request.otp !== otp) fail('Mã OTP không hợp lệ hoặc đã hết hạn');
    const users = read('users');
    const user = users.find((item) => item.id === request.userId);
    user.password = newPassword;
    write('users', users);
    writeOtpRequests(readOtpRequests().filter((item) => item.id !== request.id));
    return wait({ message: 'Đặt lại mật khẩu thành công' });
  },

  async updateUser(userId, updates) {
    const users = read('users');
    const updated = users.map((user) => (user.id === userId ? { ...user, ...updates } : user));
    const user = updated.find((item) => item.id === userId);
    if (!user) fail('Không tìm thấy người dùng', 404);
    write('users', updated);
    return wait(publicUser(user));
  },

  async updateProfile(userId, updates) {
    const allowed = ['fullName', 'address', 'avatar'];
    const safeUpdates = Object.fromEntries(
      Object.entries(updates || {}).filter(([key]) => allowed.includes(key)),
    );
    const checkAddress = (entry) => {
      const address = pickShippingAddress(entry);
      if (!hasCompleteAddress(address)) fail('Vui lòng nhập đủ họ tên, số điện thoại, địa chỉ, tỉnh/thành và phường/xã', 422);
      const phone = normalizeVietnamesePhone(address.phone);
      if (!phone) fail('Số điện thoại Việt Nam không hợp lệ', 422);
      return { ...entry, ...address, phone };
    };
    if (Array.isArray(updates?.shippingAddresses)) {
      Object.assign(safeUpdates, addressBookFields(updates.shippingAddresses.map(checkAddress)));
    } else if (updates?.shippingAddress) {
      const user = read('users').find((item) => item.id === userId);
      if (!user) fail('Không tìm thấy người dùng', 404);
      Object.assign(safeUpdates, addressBookFields(
        addToAddressBook(savedAddressesOf(user), checkAddress(updates.shippingAddress), { makeDefault: true }),
      ));
    }
    return this.updateUser(userId, safeUpdates);
  },

  async getWishlist(userId) {
    const user = read('users').find((item) => item.id === userId);
    if (!user) fail('Không tìm thấy người dùng', 404);
    return wait([...(user.wishlist || [])]);
  },

  async updateWishlist(userId, items) {
    const users = read('users');
    const user = users.find((item) => item.id === userId);
    if (!user) fail('Không tìm thấy người dùng', 404);
    user.wishlist = [...new Set((items || []).filter((item) => typeof item === 'string'))].slice(0, 100);
    write('users', users);
    return wait([...user.wishlist]);
  },

  async changePassword(userId, currentPassword, newPassword) {
    const users = read('users');
    const user = users.find((item) => item.id === userId);
    if (!user || user.password !== currentPassword) fail('Mật khẩu hiện tại không đúng');
    user.password = newPassword;
    write('users', users);
    return wait({ message: 'Đổi mật khẩu thành công' });
  },

  async list(name) {
    return wait(clone(read(name)));
  },

  async get(name, id) {
    const item = read(name).find((entry) => entry.id === id);
    if (!item) fail('Không tìm thấy dữ liệu', 404);
    return wait(clone(item));
  },

  async listPublicCatalog(name) {
    if (!['products', 'accessories'].includes(name)) fail('Danh mục công khai không hợp lệ', 404);
    return wait(clone(read(name).filter((item) => item.status === 'active')));
  },

  async getPublicCatalogItem(name, id) {
    if (!['products', 'accessories'].includes(name)) fail('Danh mục công khai không hợp lệ', 404);
    const item = read(name).find((entry) => entry.id === id && entry.status === 'active');
    if (!item) fail('Không tìm thấy dữ liệu', 404);
    return wait(clone(item));
  },

  async save(name, payload) {
    if ((name === 'categories' || name === 'brands') && payload.name && !payload.slug) payload = { ...payload, slug: slugify(payload.name) };
    // Same as the backend: versions drive the phone's price and stock summaries.
    // Stock is changed by the admin's own edit only, and sales and ratings are never taken from the form.
    const items = read(name);
    const existing = payload.id && ['products', 'accessories'].includes(name) ? items.find((item) => item.id === payload.id) : null;
    if (existing) {
      const { baseStock, sold: _sold, rating: _rating, reviewCount: _reviewCount, ...fields } = payload;
      payload = Object.hasOwn(fields, 'stock') ? { ...fields, stock: editedStock(fields.stock, baseStock, existing.stock) } : fields;
    }
    if (name === 'products' && Array.isArray(payload.variants)) {
      const variants = existing ? mergeVariantEdits(payload.variants, existing.variants) : normalizeVariants(payload.variants);
      payload = { ...payload, variants, ...variantTotals(variants) };
    }
    const now = new Date().toISOString();
    if (payload.id) {
      const updated = items.map((item) =>
        item.id === payload.id ? { ...item, ...payload, updatedAt: now } : item,
      );
      write(name, updated);
      if (name === 'products' || name === 'accessories') notifyRestocked(name === 'products' ? 'product' : 'accessory', payload.id);
      return wait(clone(updated.find((item) => item.id === payload.id)));
    }
    const item = { ...payload, id: createId(name.slice(0, -1)), createdAt: now, updatedAt: now };
    write(name, [item, ...items]);
    return wait(clone(item));
  },

  async remove(name, id) {
    const items = read(name);
    write(name, items.filter((item) => item.id !== id));
    return wait({ success: true });
  },

  async createOrder(payload, idempotencyKey) {
    const user = requireActiveCheckoutUser();
    if (!['cod', 'bank'].includes(payload.paymentMethod || 'cod')) {
      fail('Phương thức thanh toán không hợp lệ', 422);
    }
    const orders = read('orders');
    const scopedKey = scopedCheckoutKey(user.id, idempotencyKey);
    const existing = scopedKey
      ? orders.find((order) => order.idempotencyKey === scopedKey)
      : null;
    if (existing) return wait(clone(existing));

    const products = read('products');
    const accessories = read('accessories');
    const items = (payload.items || []).map((item) => {
      const type = item.type === 'accessory' || item.accessoryId ? 'accessory' : 'product';
      const catalog = type === 'accessory' ? accessories : products;
      const itemId = type === 'accessory'
        ? item.accessoryId || item.productId || item.id
        : item.productId || item.id;
      const current = catalog.find((entry) => entry.id === itemId);
      const quantity = Number(item.quantity);
      if (!current || current.status !== 'active') {
        fail(`${type === 'accessory' ? 'Phụ kiện' : 'Sản phẩm'} hiện không khả dụng`);
      }
      // Same version rules as the backend (orderService.resolveVariant).
      let variant = null;
      if (type === 'product' && hasVariants(current)) {
        if (!item.variantId && current.variants.length > 1) fail(`Vui lòng chọn phiên bản (dung lượng, màu) cho ${current.name}`);
        variant = item.variantId ? findVariant(current, item.variantId) : current.variants[0];
        if (!variant) fail(`Phiên bản đã chọn của ${current.name} không còn bán`);
      }
      const label = variantLabel(variant);
      const available = variant ? variant.stock : current.stock;
      if (!Number.isInteger(quantity) || quantity < 1 || available < quantity) {
        fail(`${current.name}${label ? ` (${label})` : ''} không đủ số lượng tồn kho`);
      }
      current.stock -= quantity;
      current.sold = Number(current.sold || 0) + quantity;
      if (variant) {
        variant.stock -= quantity;
        variant.sold = Number(variant.sold || 0) + quantity;
      }
      return {
        id: current.id,
        productId: type === 'product' ? current.id : null,
        accessoryId: type === 'accessory' ? current.id : null,
        variantId: variant?.id || null,
        variantLabel: label,
        name: current.name,
        image: current.image || '',
        price: Number(variant ? variant.price : current.price),
        quantity,
        type,
      };
    });
    if (!items.length) fail('Đơn hàng phải có ít nhất một sản phẩm', 422);

    const subtotal = items.reduce((sum, item) => sum + item.price * item.quantity, 0);
    const shipping = getShippingQuote({ province: payload.customer?.province, subtotal, settings: getStoreSettings() });
    const voucher = payload.voucherCode
      ? read('vouchers').find(
          (item) => item.code.toLowerCase() === String(payload.voucherCode).trim().toLowerCase(),
        )
      : null;
    if (payload.voucherCode) {
      const now = new Date();
      const usable = voucher
        && voucherVisibleTo(voucher, user.id)
        && voucher.active
        && subtotal >= Number(voucher.minOrder || 0)
        && now >= new Date(voucher.startDate)
        && now <= new Date(`${voucher.endDate}T23:59:59`)
        && (!Number(voucher.quantity) || Number(voucher.used || 0) < Number(voucher.quantity));
      if (!usable) fail('Mã giảm giá không hợp lệ');
      if (voucher.type === 'shipping' && shipping.fee === 0) {
        fail('Đơn hàng đã được miễn phí vận chuyển nên không cần dùng mã miễn phí vận chuyển', 422);
      }
    }
    if (voucher) voucher.used = Number(voucher.used || 0) + 1;
    const discount = calculateVoucherDiscount(voucher, subtotal, shipping.fee);
    const now = new Date();
    const { saveAddress, setDefaultAddress, ...orderFields } = payload;
    const order = {
      ...orderFields,
      userId: user.id,
      items,
      subtotal,
      shippingFee: shipping.fee,
      discount,
      total: Math.max(0, subtotal + shipping.fee - discount),
      voucherCode: voucher?.code || null,
      voucherUsageReleased: false,
      idempotencyKey: scopedKey || undefined,
      id: createId('order'),
      orderNumber: `TP${now.toISOString().slice(2, 10).replaceAll('-', '')}${String(orders.length + 1).padStart(2, '0')}`,
      status: 'pending',
      paymentStatus: 'pending',
      paymentDueAt: (payload.paymentMethod || 'cod') === 'bank'
        ? new Date(now.getTime() + MOCK_BANK_TRANSFER_TIMEOUT_MINUTES * 60 * 1000).toISOString()
        : null,
      createdAt: now.toISOString(),
      updatedAt: now.toISOString(),
    };
    write('products', products);
    write('accessories', accessories);
    if (voucher) {
      write('vouchers', read('vouchers').map(
        (item) => (item.code === voucher.code ? voucher : item),
      ));
    }
    write('orders', [order, ...orders]);
    rememberShippingAddress(user.id, order.customer, setDefaultAddress === true || saveAddress === true);
    return wait(clone(order));
  },

  async ordersForUser(userId) {
    return wait(clone(read('orders').filter((order) => order.userId === userId)));
  },

  async findOrder(orderNumber, phone) {
    const canonicalPhone = normalizeVietnamesePhone(phone);
    const order = read('orders').find(
      (item) =>
        item.orderNumber.toLowerCase() === String(orderNumber || '').toLowerCase()
          && item.customer.phone === canonicalPhone,
    );
    if (!order) fail('Không tìm thấy đơn hàng phù hợp', 404);
    return wait(publicLookupOrder(order));
  },

  // `silent` skips the customer notification (the customer cancelled the order themself).
  async updateOrderStatus(id, status, { silent = false } = {}) {
    const orders = read('orders');
    const order = orders.find((item) => item.id === id);
    if (!order) fail('Không tìm thấy đơn hàng', 404);
    if (status !== order.status && !getNextOrderStatuses(order.status).includes(status)) {
      fail(
        `Không thể chuyển đơn từ ${getOrderStatus(order.status).label.toLowerCase()} sang ${getOrderStatus(status).label.toLowerCase()}`,
        400,
      );
    }
    if (status === 'cancelled' && order.status !== 'cancelled') {
      if (['paid', 'refund_required', 'refunded'].includes(order.paymentStatus)) {
        fail('Không thể tự động hủy đơn hàng đã thanh toán', 400);
      }
      if (['shipping', 'delivered', 'completed'].includes(order.status)) {
        fail('Đơn hàng không còn có thể hủy', 400);
      }
      releaseOrderStock(order);
    }
    const now = new Date().toISOString();
    if (['delivered', 'completed'].includes(status)) {
      if (!order.deliveredAt) order.deliveredAt = now;
      // The shipper collects COD money on delivery, as in the backend.
      if (order.paymentMethod === 'cod' && ['pending', undefined].includes(order.paymentStatus)) {
        order.paymentStatus = 'paid';
        order.paymentAudit = { confirmedBy: null, confirmedAt: now, note: 'Đã thu tiền mặt khi giao hàng (COD).' };
      }
    }
    const changed = order.status !== status;
    order.status = status;
    order.updatedAt = now;
    write('orders', orders);
    if (changed && !silent) pushNotification(orderStatusNotice(order));
    return wait(clone(order));
  },

  // Customer self-service cancel: same rule as the backend, only before the shop confirms.
  async cancelMyOrder(id) {
    const session = currentMockUser();
    if (!session) fail('Vui lòng đăng nhập để tiếp tục', 401);
    const order = read('orders').find((item) => item.id === id);
    if (!order) fail('Không tìm thấy đơn hàng', 404);
    if (session.role !== 'admin' && order.userId !== session.id) {
      fail('Bạn không có quyền truy cập đơn hàng này', 403);
    }
    if (order.status === 'cancelled') return wait(clone(order));
    if (session.role !== 'admin' && order.status !== 'pending') {
      fail('Đơn hàng đã được cửa hàng xác nhận nên bạn không thể tự hủy. Vui lòng liên hệ cửa hàng để được hỗ trợ.', 400);
    }
    return this.updateOrderStatus(id, 'cancelled', { silent: true });
  },

  // ----- Installment consultation (same rules as backend installmentService) -----
  async createInstallmentRequest(payload) {
    const session = currentMockUser();
    const product = readCollection('products').find((item) => item.id === payload.productId);
    if (!product || product.status !== 'active') fail('Sản phẩm hiện không còn kinh doanh', 404);
    let variant = null;
    if (hasVariants(product)) {
      variant = payload.variantId ? findVariant(product, payload.variantId) : (product.variants.length === 1 ? product.variants[0] : null);
      if (!variant) fail('Vui lòng chọn phiên bản muốn tư vấn trả góp', 422);
    }
    const downPaymentPercent = Number(payload.downPaymentPercent);
    const months = Number(payload.months);
    if (!DOWN_PAYMENT_PERCENTS.includes(downPaymentPercent)) fail('Mức trả trước không hợp lệ', 422);
    if (!INSTALLMENT_MONTHS.includes(months)) fail('Kỳ hạn không hợp lệ', 422);
    const fullName = String(payload.fullName || '').trim();
    if (!fullName) fail('Vui lòng nhập họ tên', 422);
    const phone = normalizeVietnamesePhone(payload.phone);
    if (!phone) fail('Số điện thoại không hợp lệ', 422);
    const all = readCollection('installmentRequests');
    const duplicate = all.find((item) => item.productId === product.id
      && (item.variantId || null) === (variant?.id || null) && item.phone === phone && item.status === 'new');
    if (duplicate) return wait({ ...clone(duplicate), alreadyRequested: true });
    const price = Number(variant ? variant.price : product.price) || 0;
    const now = new Date().toISOString();
    const request = {
      id: createId('installment'),
      productId: product.id,
      productName: product.name,
      variantId: variant?.id || null,
      variantLabel: variantLabel(variant),
      price,
      downPaymentPercent,
      months,
      monthlyEstimate: installmentEstimate(price, downPaymentPercent, months).monthly,
      fullName,
      phone,
      email: String(payload.email || '').trim().toLowerCase(),
      note: String(payload.note || '').trim().slice(0, 500),
      userId: session?.id || null,
      status: 'new',
      adminNote: '',
      contactedAt: null,
      createdAt: now,
      updatedAt: now,
    };
    write('installmentRequests', [request, ...all]);
    return wait({ ...clone(request), alreadyRequested: false });
  },

  async adminInstallmentRequests(status = '') {
    return wait(clone(readCollection('installmentRequests').filter((item) => !status || item.status === status)));
  },

  async updateInstallmentRequest(id, { status, adminNote }) {
    const all = readCollection('installmentRequests');
    const request = all.find((item) => item.id === id);
    if (!request) fail('Không tìm thấy yêu cầu tư vấn', 404);
    if (status !== undefined) {
      if (!INSTALLMENT_STATUS[status]) fail('Trạng thái không hợp lệ', 422);
      request.status = status;
      if (status === 'contacted' && !request.contactedAt) request.contactedAt = new Date().toISOString();
    }
    if (adminNote !== undefined) request.adminNote = String(adminNote).trim().slice(0, 1000);
    request.updatedAt = new Date().toISOString();
    write('installmentRequests', all);
    return wait(clone(request));
  },

  async updateOrderShipping(id, payload) {
    const orders = read('orders');
    const order = orders.find((item) => item.id === id);
    if (!order) fail('Không tìm thấy đơn hàng', 404);
    Object.assign(order, payload, { updatedAt: new Date().toISOString() });
    write('orders', orders);
    return wait(clone(order));
  },

  async reconcileManualPayment(id, payload) {
    const actor = currentMockUser();
    if (!actor || actor.role !== 'admin' || actor.status !== 'active') {
      fail('Bạn không có đủ quyền để thực hiện thao tác này', 403);
    }
    const allowedFields = ['status', 'reference', 'note'];
    if (
      !payload
      || typeof payload !== 'object'
      || Array.isArray(payload)
      || Object.keys(payload).some((field) => !allowedFields.includes(field))
      || !['paid', 'failed'].includes(payload.status)
      || (payload.reference !== undefined && typeof payload.reference !== 'string')
      || (payload.note !== undefined && typeof payload.note !== 'string')
    ) {
      fail('Dữ liệu đối soát không hợp lệ', 422);
    }
    const reference = String(payload.reference || '').trim();
    const note = String(payload.note || '').trim();
    if (reference.length > 150 || note.length > 1000) {
      fail('Dữ liệu đối soát vượt quá độ dài cho phép', 422);
    }
    if (payload.status === 'paid' && !reference) {
      fail('Mã tham chiếu là bắt buộc', 422);
    }

    const orders = read('orders');
    const order = orders.find((item) => item.id === id);
    if (!order) fail('Không tìm thấy đơn hàng', 404);
    if (order.paymentMethod !== 'bank') {
      fail('Đơn hàng không dùng thanh toán thủ công', 409);
    }
    if (!['pending', 'failed'].includes(order.paymentStatus) || order.paymentStatus === payload.status) {
      fail('Thanh toán đã được đối soát', 409);
    }
    order.paymentStatus = payload.status;
    order.paymentReference = reference;
    order.paymentAudit = {
      confirmedBy: actor.id,
      confirmedAt: new Date().toISOString(),
      note,
    };
    if (payload.status === 'paid' && order.status === 'pending') order.status = 'confirmed';
    order.updatedAt = new Date().toISOString();
    write('orders', orders);
    if (order.paymentStatus === 'paid') pushNotification(paymentNotice(order));
    return wait(clone(order));
  },

  // Same rules as stockAlertService.subscribe.
  async subscribeStockAlert({ itemType, itemId, variantId, email }) {
    const session = currentMockUser();
    const item = readCollection(itemType === 'accessory' ? 'accessories' : 'products').find((entry) => entry.id === itemId);
    if (!item || item.status !== 'active') fail('Sản phẩm hiện không còn kinh doanh', 404);
    let chosen = null;
    if (itemType === 'product' && hasVariants(item)) {
      chosen = variantId ? findVariant(item, variantId) : (item.variants.length === 1 ? item.variants[0] : null);
      if (!chosen) fail('Vui lòng chọn phiên bản muốn nhận thông báo', 422);
    }
    if (stockOfAlert(item, chosen?.id) > 0) fail('Sản phẩm đang còn hàng, bạn có thể đặt mua ngay', 400);
    const owner = session ? { userId: session.id, email: '' } : { userId: null, email: String(email || '').trim().toLowerCase() };
    if (!owner.userId && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(owner.email)) fail('Vui lòng nhập email để nhận thông báo khi có hàng', 422);
    const alerts = readCollection('stockAlerts');
    const duplicate = alerts.find((alert) => alert.status === 'waiting' && alert.itemType === itemType && alert.itemId === itemId
      && (alert.variantId || null) === (chosen?.id || null)
      && (owner.userId ? alert.userId === owner.userId : alert.email === owner.email));
    if (duplicate) return wait({ subscribed: true, alreadySubscribed: true });
    write('stockAlerts', [...alerts, {
      id: createId('stock-alert'), itemType, itemId, variantId: chosen?.id || null, ...owner, status: 'waiting', createdAt: new Date().toISOString(),
    }]);
    return wait({ subscribed: true, alreadySubscribed: false });
  },

  async stockAlertSummary() {
    const groups = new Map();
    readCollection('stockAlerts').filter((alert) => alert.status === 'waiting').forEach((alert) => {
      const key = `${alert.itemType}|${alert.itemId}|${alert.variantId || ''}`;
      groups.set(key, { ...(groups.get(key) || { itemType: alert.itemType, itemId: alert.itemId, variantId: alert.variantId || null, waiting: 0 }) });
      groups.get(key).waiting += 1;
    });
    const summary = [...groups.values()].map((group) => {
      const item = readCollection(group.itemType === 'accessory' ? 'accessories' : 'products').find((entry) => entry.id === group.itemId);
      return {
        ...group,
        name: item?.name || '(đã xoá)',
        variantLabel: variantLabel(item ? findVariant(item, group.variantId) : null),
        stock: item ? stockOfAlert(item, group.variantId) : 0,
      };
    });
    return wait(summary.sort((left, right) => right.waiting - left.waiting).slice(0, 10));
  },

  // ----- Return / exchange requests (same rules as backend returnService) -----
  returnEligibilityOf(order, requests, now = new Date()) {
    const deadlines = ['delivered', 'completed'].includes(order.status) ? returnDeadlines(order) : null;
    const open = requests.find((request) => OPEN_RETURN_STATUSES.includes(request.status)) || null;
    const taken = new Map();
    requests.filter((request) => !['rejected', 'cancelled'].includes(request.status)).forEach((request) => {
      request.items.forEach((item) => taken.set(item.itemIndex, (taken.get(item.itemIndex) || 0) + item.quantity));
    });
    const items = (order.items || []).map((item, itemIndex) => ({
      itemIndex,
      name: item.name,
      variantLabel: item.variantLabel || '',
      price: item.price,
      image: item.image || '',
      remaining: Math.max(0, item.quantity - (taken.get(itemIndex) || 0)),
    }));
    const hasItems = items.some((item) => item.remaining > 0);
    return {
      canReturn: Boolean(deadlines && !open && hasItems && now <= deadlines.returnUntil),
      canExchange: Boolean(deadlines && !open && hasItems && now <= deadlines.exchangeUntil),
      returnUntil: deadlines?.returnUntil.toISOString() || null,
      exchangeUntil: deadlines?.exchangeUntil.toISOString() || null,
      openRequest: open ? { id: open.id, code: open.code, status: open.status } : null,
      items,
    };
  },

  ownOrderForReturn(orderId) {
    const session = currentMockUser();
    if (!session) fail('Vui lòng đăng nhập để tiếp tục', 401);
    const order = read('orders').find((item) => item.id === orderId);
    if (!order || order.userId !== session.id) fail('Không tìm thấy đơn hàng', 404);
    return { session, order };
  },

  async returnEligibility(orderId) {
    const { order } = this.ownOrderForReturn(orderId);
    const requests = readCollection('returnRequests').filter((request) => request.orderId === order.id);
    return wait(this.returnEligibilityOf(order, requests));
  },

  async createReturnRequest(payload) {
    const { session, order } = this.ownOrderForReturn(payload.orderId);
    const all = readCollection('returnRequests');
    const requests = all.filter((request) => request.orderId === order.id);
    const rules = this.returnEligibilityOf(order, requests);
    const type = payload.type === 'exchange' ? 'exchange' : 'return';
    const day = (value) => new Date(value).toLocaleDateString('vi-VN');
    if (!['delivered', 'completed'].includes(order.status) || !rules.exchangeUntil) fail('Chỉ gửi yêu cầu đổi trả cho đơn hàng đã giao');
    if (rules.openRequest) fail(`Đơn hàng đang có yêu cầu ${rules.openRequest.code} chưa xử lý xong`, 409);
    if (type === 'return' && !rules.canReturn) fail(`Đã quá ${RETURN_DAYS} ngày kể từ khi nhận hàng (hạn ${day(rules.returnUntil)}) nên không thể trả hàng`);
    if (type === 'exchange' && !rules.canExchange) fail(`Đã quá ${EXCHANGE_DAYS} ngày kể từ khi nhận hàng (hạn ${day(rules.exchangeUntil)}) nên không thể đổi máy`);
    if (type === 'exchange' && !EXCHANGE_REASONS.includes(payload.reason)) fail('Đổi máy mới chỉ áp dụng khi máy lỗi do nhà sản xuất hoặc giao nhầm sản phẩm', 422);
    const description = String(payload.description || '').trim();
    if (description.length < 10) fail('Vui lòng mô tả tình trạng sản phẩm (10-1000 ký tự)', 422);
    const items = (payload.items || []).map((line) => {
      const source = order.items?.[Number(line.itemIndex)];
      const available = rules.items[Number(line.itemIndex)]?.remaining || 0;
      const quantity = Number(line.quantity);
      if (!source) fail('Sản phẩm đổi trả không thuộc đơn hàng này', 422);
      if (!Number.isInteger(quantity) || quantity < 1 || quantity > available) fail(`${source.name}: số lượng đổi trả tối đa là ${available}`, 422);
      return {
        itemIndex: Number(line.itemIndex),
        productId: source.productId || null,
        accessoryId: source.accessoryId || null,
        variantId: source.variantId || null,
        variantLabel: source.variantLabel || '',
        type: source.type === 'accessory' || source.accessoryId ? 'accessory' : 'product',
        name: source.name,
        image: source.image || '',
        price: source.price,
        quantity,
      };
    });
    if (!items.length) fail('Vui lòng chọn sản phẩm cần đổi trả', 422);
    const account = {
      bankName: String(payload.refundAccount?.bankName || '').trim(),
      accountNumber: String(payload.refundAccount?.accountNumber || '').trim(),
      accountName: String(payload.refundAccount?.accountName || '').trim(),
    };
    if (type === 'return' && (!account.bankName || !/^\d{6,20}$/.test(account.accountNumber) || !account.accountName)) {
      fail('Vui lòng nhập tài khoản ngân hàng nhận tiền hoàn (ngân hàng, số tài khoản 6-20 chữ số, tên chủ tài khoản)', 422);
    }
    const itemsValue = items.reduce((sum, item) => sum + item.price * item.quantity, 0);
    const fee = returnFee(type, itemsValue);
    const now = new Date().toISOString();
    const request = {
      id: createId('return'),
      code: `DT${order.orderNumber.slice(2)}-${requests.length + 1}`,
      orderId: order.id,
      orderNumber: order.orderNumber,
      userId: session.id,
      type,
      reason: payload.reason,
      description: description.slice(0, 1000),
      items,
      itemsValue,
      fee,
      refundAmount: type === 'return' ? itemsValue - fee : 0,
      refundAccount: type === 'return' ? account : { bankName: '', accountNumber: '', accountName: '' },
      status: 'requested',
      adminNote: '',
      history: [{ status: 'requested', note: '', at: now }],
      createdAt: now,
      updatedAt: now,
    };
    write('returnRequests', [request, ...all]);
    return wait(clone(request));
  },

  async myReturnRequests() {
    const session = currentMockUser();
    if (!session) fail('Vui lòng đăng nhập để tiếp tục', 401);
    return wait(clone(readCollection('returnRequests').filter((request) => request.userId === session.id)));
  },

  async cancelReturnRequest(id) {
    const session = currentMockUser();
    if (!session) fail('Vui lòng đăng nhập để tiếp tục', 401);
    const all = readCollection('returnRequests');
    const request = all.find((item) => item.id === id && item.userId === session.id);
    if (!request) fail('Không tìm thấy yêu cầu đổi trả', 404);
    if (request.status !== 'cancelled') {
      if (request.status !== 'requested') fail('Cửa hàng đã xử lý yêu cầu này nên bạn không thể huỷ. Vui lòng liên hệ hotline.');
      request.status = 'cancelled';
      request.updatedAt = new Date().toISOString();
      request.history = [...request.history, { status: 'cancelled', note: '', at: request.updatedAt }];
      write('returnRequests', all);
    }
    return wait(clone(request));
  },

  async adminReturnRequests(status = '') {
    return wait(clone(readCollection('returnRequests').filter((request) => !status || request.status === status)));
  },

  async updateReturnRequest(id, { status, adminNote = '' }) {
    const all = readCollection('returnRequests');
    const request = all.find((item) => item.id === id);
    if (!request) fail('Không tìm thấy yêu cầu đổi trả', 404);
    if (!nextReturnStatuses(request).includes(status)) {
      fail(`Không thể chuyển yêu cầu từ "${returnStatusLabel(request.status)}" sang "${returnStatusLabel(status)}"`);
    }
    const note = String(adminNote || '').trim().slice(0, 1000);
    if (status === 'rejected' && !note) fail('Vui lòng ghi lý do từ chối để báo cho khách', 422);
    if (status === 'refunded') {
      const orders = read('orders');
      const order = orders.find((item) => item.id === request.orderId);
      if (!order) fail('Không tìm thấy đơn hàng của yêu cầu', 404);
      order.refundedAmount = Number(order.refundedAmount || 0) + request.refundAmount;
      if (order.refundedAmount >= order.total) order.paymentStatus = 'refunded';
      write('orders', orders);
    }
    if (status === 'exchanged') {
      const products = read('products');
      const accessories = read('accessories');
      request.items.forEach((item) => {
        const catalog = item.type === 'accessory' ? accessories : products;
        const current = catalog.find((entry) => entry.id === (item.type === 'accessory' ? item.accessoryId : item.productId));
        const variant = current && item.variantId ? findVariant(current, item.variantId) : null;
        const available = variant ? variant.stock : current?.stock;
        if (!current || !(available >= item.quantity)) {
          fail(`${item.name}${item.variantLabel ? ` (${item.variantLabel})` : ''} đã hết hàng nên chưa thể đổi máy mới`);
        }
        current.stock -= item.quantity;
        if (variant) variant.stock -= item.quantity;
      });
      write('products', products);
      write('accessories', accessories);
    }
    const now = new Date().toISOString();
    request.status = status;
    if (note) request.adminNote = note;
    request.updatedAt = now;
    request.history = [...request.history, { status, note, at: now }];
    write('returnRequests', all);
    pushNotification(returnNotice(request));
    return wait(clone(request));
  },

  async notifications() {
    const session = currentMockUser();
    if (!session) fail('Vui lòng đăng nhập để tiếp tục', 401);
    const own = readCollection('notifications')
      .filter((item) => item.userId === session.id)
      .sort((left, right) => new Date(right.createdAt) - new Date(left.createdAt));
    return wait(clone({ items: own.slice(0, 30), unread: own.filter((item) => !item.readAt).length }));
  },

  async markNotificationRead(id) {
    const session = currentMockUser();
    if (!session) fail('Vui lòng đăng nhập để tiếp tục', 401);
    const items = readCollection('notifications');
    const notification = items.find((item) => item.id === id && item.userId === session.id);
    if (!notification) fail('Không tìm thấy thông báo', 404);
    if (!notification.readAt) notification.readAt = new Date().toISOString();
    write('notifications', items);
    return wait(clone(notification));
  },

  async markAllNotificationsRead() {
    const session = currentMockUser();
    if (!session) fail('Vui lòng đăng nhập để tiếp tục', 401);
    const now = new Date().toISOString();
    let updated = 0;
    const items = readCollection('notifications').map((item) => {
      if (item.userId !== session.id || item.readAt) return item;
      updated += 1;
      return { ...item, readAt: now };
    });
    write('notifications', items);
    return wait({ updated });
  },

  async checkVoucher(code, subtotal) {
    const voucher = read('vouchers').find(
      (item) => item.code.toLowerCase() === code.trim().toLowerCase() && item.active,
    );
    if (!voucher || !voucherVisibleTo(voucher, currentMockUser()?.id)) fail('Mã giảm giá không hợp lệ');
    if (Number(voucher.quantity) && Number(voucher.used || 0) >= Number(voucher.quantity)) {
      fail('Mã giảm giá đã hết lượt sử dụng');
    }
    if (subtotal < voucher.minOrder) fail(`Đơn hàng chưa đạt giá trị tối thiểu ${voucher.minOrder}`);
    const today = new Date();
    if (today < new Date(voucher.startDate) || today > new Date(`${voucher.endDate}T23:59:59`)) {
      fail('Mã giảm giá đã hết hạn');
    }
    return wait(clone(voucher));
  },

  async dashboard(period = {}) {
    return wait(buildDashboard({
      products: read('products'),
      accessories: read('accessories'),
      orders: read('orders'),
      users: read('users'),
      ...period,
    }));
  },

  async revenue(period = {}) {
    return wait(buildRevenue(read('orders'), period));
  },

  async inventory() {
    return wait(buildInventory({ products: read('products'), accessories: read('accessories'), orders: read('orders') }));
  },

  async myVouchers() {
    const session = currentMockUser();
    if (!session) fail('Vui lòng đăng nhập để tiếp tục', 401);
    return wait(read('vouchers')
      .filter((voucher) => voucher.assignedUserId === session.id)
      .sort((left, right) => new Date(right.createdAt || 0) - new Date(left.createdAt || 0))
      .map((voucher) => ({ ...clone(voucher), status: voucherStatus(voucher) })));
  },

  async giftVoucher(customerId, payload = {}) {
    const actor = currentMockUser();
    if (!actor || actor.role !== 'admin') fail('Bạn không có đủ quyền để thực hiện thao tác này', 403);
    const customer = read('users').find((user) => user.id === customerId && user.role === 'customer');
    if (!customer) fail('Không tìm thấy khách hàng', 404);
    const value = Number(payload.value);
    if (!['percent', 'fixed', 'shipping'].includes(payload.type)) fail('Loại mã giảm giá không hợp lệ', 422);
    if (!(value > 0) || (payload.type === 'percent' && value > 100)) fail('Giá trị giảm không hợp lệ', 422);
    if (!payload.endDate || voucherEnd(payload) < new Date()) fail('Ngày hết hạn phải từ hôm nay trở đi', 422);
    const now = new Date().toISOString();
    const voucher = {
      id: createId('voucher'),
      code: giftCode(),
      type: payload.type,
      value,
      minOrder: Number(payload.minOrder || 0),
      maxDiscount: payload.type === 'percent' ? Number(payload.maxDiscount || 0) : 0,
      quantity: 1,
      used: 0,
      startDate: now.slice(0, 10),
      endDate: String(payload.endDate).slice(0, 10),
      active: true,
      assignedUserId: customer.id,
      note: String(payload.note || '').trim() || `Tri ân khách hàng ${customer.fullName}`,
      createdAt: now,
      updatedAt: now,
    };
    write('vouchers', [voucher, ...read('vouchers')]);
    return wait(clone(voucher));
  },

  // ----- "Đặt hàng theo yêu cầu" (mock of backend specialOrderService; no bank webhook in mock mode,
  // so the admin confirms the deposit by hand) -----
  specialOrderOf(id, own = false) {
    const all = readCollection('specialOrders');
    const request = all.find((item) => item.id === id);
    if (own) {
      const session = currentMockUser();
      if (!session) fail('Vui lòng đăng nhập để tiếp tục', 401);
      if (!request || request.userId !== session.id) fail('Không tìm thấy yêu cầu đặt hàng', 404);
    } else if (!request) fail('Không tìm thấy yêu cầu đặt hàng', 404);
    return { all, request };
  },

  saveSpecialOrder(all, request, update, entry, event) {
    const now = new Date().toISOString();
    Object.assign(request, update, { updatedAt: now });
    if (entry) request.history = [...(request.history || []), { note: '', ...entry, at: now }];
    write('specialOrders', all);
    const shown = presentSpecialOrder(request);
    if (event) pushNotification(specialOrderNotice(shown, event));
    return wait(clone(shown));
  },

  async createSpecialOrder(payload = {}) {
    const session = currentMockUser();
    if (!session) fail('Vui lòng đăng nhập để gửi yêu cầu đặt hàng', 401);
    if (session.role === 'admin') fail(ADMIN_CANNOT_ORDER_MESSAGE, 403);
    const all = readCollection('specialOrders');
    if (all.filter((item) => item.userId === session.id && OPEN_SPECIAL_ORDER_STATUSES.includes(item.status)).length >= MAX_OPEN_PER_CUSTOMER) {
      fail(`Bạn đang có ${MAX_OPEN_PER_CUSTOMER} yêu cầu đặt hàng chưa xong. Vui lòng chờ cửa hàng xử lý trước khi gửi thêm.`, 429);
    }
    const productName = String(payload.productName || '').trim();
    if (productName.length < 2 || productName.length > 150) fail('Vui lòng nhập tên máy cần đặt (2-150 ký tự)', 422);
    const customer = payload.customer || {};
    const phone = normalizeVietnamesePhone(customer.phone);
    if (!String(customer.fullName || '').trim()) fail('Vui lòng nhập họ tên người nhận', 422);
    if (!phone) fail('Số điện thoại không hợp lệ', 422);
    if (!String(customer.address || '').trim() || !customer.province || !customer.ward) fail('Vui lòng nhập đầy đủ địa chỉ nhận hàng', 422);
    const now = new Date();
    const day = `${String(now.getFullYear()).slice(2)}${String(now.getMonth() + 1).padStart(2, '0')}${String(now.getDate()).padStart(2, '0')}`;
    const sameDay = all.filter((item) => item.code.startsWith(`YC${day}`)).length;
    const request = {
      id: createId('special-order'),
      code: `YC${day}${String(sameDay + 1).padStart(4, '0')}`,
      userId: session.id,
      productName,
      variantNote: String(payload.variantNote || '').trim().slice(0, 150),
      budget: Math.max(0, Math.round(Number(payload.budget) || 0)),
      note: String(payload.note || '').trim().slice(0, 500),
      customer: {
        fullName: String(customer.fullName).trim(),
        email: String(customer.email || '').trim().toLowerCase(),
        phone,
        address: String(customer.address).trim(),
        province: customer.province,
        ward: customer.ward,
      },
      source: payload.source === 'chatbot' ? 'chatbot' : 'web',
      status: 'requested',
      quote: null,
      depositStatus: 'none',
      paidAmount: 0,
      refundAmount: 0,
      refundAccount: { bankName: '', accountNumber: '', accountName: '' },
      refundReference: '',
      cancelledBy: '',
      cancelReason: '',
      adminNote: '',
      history: [{ status: 'requested', note: '', at: now.toISOString() }],
      createdAt: now.toISOString(),
      updatedAt: now.toISOString(),
    };
    write('specialOrders', [request, ...all]);
    return wait(clone(presentSpecialOrder(request)));
  },

  async mySpecialOrders() {
    const session = currentMockUser();
    if (!session) fail('Vui lòng đăng nhập để tiếp tục', 401);
    this.expireSpecialOrderQuotes();
    return wait(clone(readCollection('specialOrders').filter((item) => item.userId === session.id).map(presentSpecialOrder)));
  },

  async mySpecialOrder(id) {
    return wait(clone(presentSpecialOrder(this.specialOrderOf(id, true).request)));
  },

  async cancelMySpecialOrder(id, { reason = '', acceptForfeit = false } = {}) {
    const { all, request } = this.specialOrderOf(id, true);
    if (request.status === 'cancelled') return wait(clone(presentSpecialOrder(request)));
    if (!CUSTOMER_CANCEL_STATUSES.includes(request.status)) {
      fail('Máy đang được giao nên bạn không thể tự hủy. Vui lòng liên hệ hotline của cửa hàng.');
    }
    const outcome = cancelOutcome(request, 'customer');
    if (outcome.keptAmount > 0 && !acceptForfeit) {
      fail(`Cửa hàng đã đặt máy với nhà cung cấp nên khi hủy bạn sẽ không được hoàn ${outcome.keptAmount.toLocaleString('vi-VN')}đ tiền cọc. Vui lòng xác nhận nếu vẫn muốn hủy.`, 409);
    }
    return this.cancelSpecialOrder(all, request, 'customer', String(reason || '').trim().slice(0, 500) || 'Khách hủy yêu cầu', outcome);
  },

  cancelSpecialOrder(all, request, by, reason, outcome) {
    const money = (value) => `${value.toLocaleString('vi-VN')}đ`;
    const kept = outcome.keptAmount ? ` Cửa hàng giữ ${money(outcome.keptAmount)} tiền cọc.` : '';
    const refund = outcome.refundAmount ? ` Cần hoàn ${money(outcome.refundAmount)} cho khách.` : '';
    return this.saveSpecialOrder(all, request, {
      status: 'cancelled',
      cancelledBy: by,
      cancelReason: reason,
      depositStatus: outcome.depositStatus,
      refundAmount: outcome.refundAmount,
    }, { status: 'cancelled', note: `${reason.replace(/[.\s]+$/, '')}.${kept}${refund}` }, 'cancelled');
  },

  async setSpecialOrderRefundAccount(id, account = {}) {
    const { all, request } = this.specialOrderOf(id, true);
    if (request.depositStatus !== 'refund_required') fail('Yêu cầu này không có khoản tiền cần hoàn');
    const refundAccount = {
      bankName: String(account.bankName || '').trim(),
      accountNumber: String(account.accountNumber || '').replace(/\s+/g, ''),
      accountName: String(account.accountName || '').trim().toUpperCase(),
    };
    if (!refundAccount.bankName || !/^\d{6,20}$/.test(refundAccount.accountNumber) || !refundAccount.accountName) {
      fail('Vui lòng nhập ngân hàng, số tài khoản (6-20 chữ số) và tên chủ tài khoản', 422);
    }
    return this.saveSpecialOrder(all, request, { refundAccount });
  },

  // Quotes not covered within QUOTE_VALID_DAYS are cancelled (the backend runs this every 10 minutes).
  expireSpecialOrderQuotes(now = Date.now()) {
    const all = readCollection('specialOrders');
    all.filter((item) => item.status === 'quoted' && new Date(item.quote?.expiresAt).getTime() <= now).forEach((request) => {
      this.cancelSpecialOrder(all, request, 'system', `Quá hạn đặt cọc (${QUOTE_VALID_DAYS} ngày kể từ khi báo giá)`, cancelOutcome(request, 'system'));
    });
  },

  async adminSpecialOrders(status = '') {
    this.expireSpecialOrderQuotes();
    return wait(clone(readCollection('specialOrders').filter((item) => !status || item.status === status).map(presentSpecialOrder)));
  },

  async quoteSpecialOrder(id, payload = {}) {
    const { all, request } = this.specialOrderOf(id);
    if (!['requested', 'quoted'].includes(request.status)) fail('Chỉ báo giá được yêu cầu đang chờ báo giá hoặc chờ đặt cọc');
    const price = Math.round(Number(payload.price));
    if (!Number.isFinite(price) || price < 1000) fail('Giá báo không hợp lệ', 422);
    const settings = getStoreSettings();
    const typedFee = payload.shippingFee;
    const shippingFee = typedFee === undefined || typedFee === null || typedFee === ''
      ? getShippingQuote({ province: request.customer.province, subtotal: price, settings }).fee
      : Math.max(0, Math.round(Number(typedFee) || 0));
    const depositPercent = depositPercentFrom(settings.specialOrderDepositPercent);
    const now = new Date();
    const quote = {
      price,
      shippingFee,
      depositPercent,
      depositAmount: depositFor(price, depositPercent),
      estimatedDays: Math.max(0, Math.round(Number(payload.estimatedDays) || 0)),
      note: String(payload.note || '').trim().slice(0, 1000),
      quotedAt: now.toISOString(),
      expiresAt: new Date(now.getTime() + QUOTE_VALID_DAYS * 24 * 60 * 60 * 1000).toISOString(),
    };
    const covered = request.paidAmount > 0 && request.paidAmount >= quote.depositAmount;
    const note = request.status === 'quoted'
      ? 'Cửa hàng cập nhật báo giá'
      : `Báo giá ${price.toLocaleString('vi-VN')}đ, phí giao ${shippingFee.toLocaleString('vi-VN')}đ`;
    return this.saveSpecialOrder(
      all,
      request,
      covered ? { status: 'deposited', quote, depositStatus: 'paid', depositPaidAt: now.toISOString() } : { status: 'quoted', quote },
      { status: covered ? 'deposited' : 'quoted', note },
      covered ? 'deposited' : 'quoted',
    );
  },

  async advanceSpecialOrder(id, { status, note = '' } = {}) {
    const { all, request } = this.specialOrderOf(id);
    if (!(NEXT_ADMIN_STATUSES[request.status] || []).includes(status)) {
      fail(`Không thể chuyển yêu cầu từ "${specialOrderStatusLabel(request.status)}" sang "${ADVANCE_LABELS[status] ? specialOrderStatusLabel(status) : status}"`);
    }
    return this.saveSpecialOrder(all, request, { status }, { status, note: String(note || '').trim().slice(0, 500) }, status);
  },

  async cancelSpecialOrderByAdmin(id, { reason = '', depositOutcome = '' } = {}) {
    const { all, request } = this.specialOrderOf(id);
    if (!OPEN_SPECIAL_ORDER_STATUSES.includes(request.status)) fail('Yêu cầu đã kết thúc, không thể hủy');
    const text = String(reason || '').trim().slice(0, 500);
    if (!text) fail('Vui lòng ghi lý do hủy để báo cho khách', 422);
    if (['ordered', 'shipping'].includes(request.status) && request.paidAmount > 0 && !['refund', 'forfeit'].includes(depositOutcome)) {
      fail('Vui lòng chọn hoàn cọc hoặc không hoàn cọc', 422);
    }
    return this.cancelSpecialOrder(all, request, 'admin', text, cancelOutcome(request, 'admin', depositOutcome));
  },

  async confirmSpecialOrderDeposit(id, { reference = '', note = '' } = {}) {
    const { all, request } = this.specialOrderOf(id);
    const ref = String(reference || '').trim().slice(0, 150);
    if (!ref) fail('Vui lòng nhập mã giao dịch ngân hàng', 422);
    if (request.status !== 'quoted') fail('Chỉ xác nhận cọc cho yêu cầu đang chờ đặt cọc');
    const paidAmount = Math.max(request.paidAmount || 0, request.quote.depositAmount);
    const extra = String(note || '').trim().slice(0, 300);
    return this.saveSpecialOrder(all, request, {
      status: 'deposited',
      paidAmount,
      depositStatus: 'paid',
      depositPaidAt: new Date().toISOString(),
      depositReference: ref,
      adminNote: [request.adminNote, `Xác nhận cọc thủ công (${ref})${extra ? `: ${extra}` : ''}`].filter(Boolean).join('\n'),
    }, { status: 'deposited', note: `Nhận cọc ${paidAmount.toLocaleString('vi-VN')}đ (${ref})` }, 'deposited');
  },

  async markSpecialOrderRefunded(id, { reference = '' } = {}) {
    const { all, request } = this.specialOrderOf(id);
    if (request.depositStatus !== 'refund_required') fail('Yêu cầu này không có khoản tiền cần hoàn');
    if (!request.refundAccount?.accountNumber) fail('Khách chưa nhập tài khoản nhận tiền hoàn');
    const ref = String(reference || '').trim().slice(0, 150);
    if (!ref) fail('Vui lòng nhập mã giao dịch chuyển tiền hoàn', 422);
    return this.saveSpecialOrder(
      all,
      request,
      { depositStatus: 'refunded', refundReference: ref, refundedAt: new Date().toISOString() },
      { status: request.status, note: `Đã hoàn ${request.refundAmount.toLocaleString('vi-VN')}đ (${ref})` },
      'refunded',
    );
  },

  reset() {
    Object.values(collections).forEach(([key]) => storage.remove(key));
    storage.remove(STORAGE_KEYS.mockOtpRequests);
  },
};
