const crypto = require('crypto');
const AppError = require('../utils/AppError');
const env = require('../config/env');
const accessoryRepository = require('../repositories/accessoryRepository');
const orderRepository = require('../repositories/orderRepository');
const paymentTransactionRepository = require('../repositories/paymentTransactionRepository');
const paymentService = require('./paymentService');
const notificationService = require('./notificationService');
const stockAlertService = require('./stockAlertService');
const shippingService = require('./shippingService');
const productRepository = require('../repositories/productRepository');
const userRepository = require('../repositories/userRepository');
const voucherService = require('./voucherService');
const withTransaction = require('../utils/withTransaction');
const { normalizeVietnamesePhone } = require('../utils/phone');
const { vietnamDatePart } = require('../utils/vietnamTime');
const { addToAddressBook, addressBookUpdate, savedAddressesOf } = require('../utils/shippingAddress');
const { findVariant, hasVariants, variantLabel } = require('../utils/productVariants');

const ADMIN_CANNOT_ORDER_MESSAGE = 'Tài khoản quản trị không thể đặt hàng. Vui lòng dùng tài khoản khách hàng.';

const allowedStatuses = ['pending', 'confirmed', 'shipping', 'ready_for_pickup', 'delivered', 'completed', 'cancelled'];
// A store-pickup order goes confirmed -> ready_for_pickup -> delivered (collected) instead of shipping.
const PICKUP_HOLD_DAYS = 3;
const statusTransitions = {
  pending: ['confirmed', 'cancelled'],
  confirmed: ['shipping', 'ready_for_pickup', 'cancelled'],
  shipping: ['delivered', 'completed'],
  ready_for_pickup: ['delivered', 'completed', 'cancelled'],
  delivered: ['completed'],
  completed: [],
  cancelled: [],
};
const statusLabels = {
  pending: 'chờ xác nhận',
  confirmed: 'đã xác nhận',
  shipping: 'đang giao hàng',
  ready_for_pickup: 'chờ nhận tại cửa hàng',
  delivered: 'đã giao hàng',
  completed: 'hoàn thành',
  cancelled: 'đã hủy',
};
const safeUpdateFields = [
  'customer',
  'note',
  'shippingProvider',
  'trackingNumber',
  'estimatedDelivery',
];

class OrderService {
  canonicalCustomer(customer = {}) {
    const phone = normalizeVietnamesePhone(customer.phone);
    if (!phone) throw new AppError('Số điện thoại người nhận không hợp lệ', 422);
    return { ...customer, phone };
  }

  buildIdempotencyKey(rawKey, user, customer = {}) {
    const key = String(rawKey || '').trim().slice(0, 120);
    if (!key) return '';
    const canonicalCustomer = this.canonicalCustomer(customer);
    const principal = user?.id
      ? `user:${user.id}`
      : `guest:${String(canonicalCustomer.email || '').trim().toLowerCase()}:${canonicalCustomer.phone}`;
    return crypto.createHash('sha256').update(`${principal}:${key}`).digest('hex');
  }

  // The company invoice requested at checkout, trimmed; null when none was asked for.
  normalizeInvoice(invoice) {
    if (!invoice) return null;
    return {
      companyName: String(invoice.companyName || '').trim(),
      taxCode: String(invoice.taxCode || '').trim(),
      address: String(invoice.address || '').trim(),
      email: String(invoice.email || '').trim().toLowerCase(),
    };
  }

  buildRequestFingerprint(payload = {}) {
    const customer = this.canonicalCustomer(payload.customer);
    const items = (payload.items || [])
      .map((item) => {
        const type = item.type === 'accessory' || item.accessoryId ? 'accessory' : 'product';
        const id = type === 'accessory'
          ? item.accessoryId || item.productId || item.id
          : item.productId || item.id;
        return {
          id: String(id || ''),
          variantId: type === 'product' ? String(item.variantId || '') : '',
          quantity: Number(item.quantity),
          type,
        };
      })
      .sort((left, right) => (
        `${left.type}:${left.id}:${left.variantId}:${left.quantity}`
          .localeCompare(`${right.type}:${right.id}:${right.variantId}:${right.quantity}`)
      ));
    const intent = {
      items,
      customer: {
        fullName: String(customer.fullName || '').trim(),
        email: String(customer.email || '').trim().toLowerCase(),
        phone: customer.phone,
        address: String(customer.address || '').trim(),
        province: String(customer.province || '').trim(),
        district: String(customer.district || '').trim(),
        ward: String(customer.ward || '').trim(),
      },
      paymentMethod: payload.paymentMethod || 'cod',
      fulfillmentMethod: payload.fulfillmentMethod === 'pickup' ? 'pickup' : 'delivery',
      invoice: this.normalizeInvoice(payload.invoice),
      voucherCode: String(payload.voucherCode || '').trim().toUpperCase(),
      note: String(payload.note || '').trim(),
    };
    return crypto.createHash('sha256').update(JSON.stringify(intent)).digest('hex');
  }

  assertMatchingIntent(existing, requestFingerprint, paymentMethod) {
    const matches = existing.requestFingerprint
      ? existing.requestFingerprint === requestFingerprint
      : existing.paymentMethod === paymentMethod;
    if (!matches) {
      throw new AppError(
        'Yêu cầu thanh toán này đã được dùng cho một nội dung đơn hàng khác',
        409,
      );
    }
  }

  async generateOrderNumber(session) {
    const datePart = vietnamDatePart(new Date());
    const sequence = await orderRepository.nextSequence(datePart, session);
    return `TP${datePart}${String(sequence).padStart(4, '0')}`;
  }

  normalizeRequestedItems(items = []) {
    const grouped = new Map();
    for (const item of items) {
      const type = item.type === 'accessory' || item.accessoryId ? 'accessory' : 'product';
      const id = String(
        type === 'accessory'
          ? item.accessoryId || item.productId || item.id
          : item.productId || item.id,
      );
      const variantId = type === 'product' ? String(item.variantId || '') : '';
      const key = `${type}:${id}:${variantId}`;
      grouped.set(key, {
        type,
        id,
        variantId,
        quantity: (grouped.get(key)?.quantity || 0) + Number(item.quantity),
      });
    }
    return [...grouped.values()];
  }

  async normalizeItems(items = [], session) {
    const normalized = [];
    for (const item of items) {
      const type = item.type === 'accessory' || item.accessoryId ? 'accessory' : 'product';
      const itemId = type === 'accessory'
        ? item.accessoryId || item.productId || item.id
        : item.productId || item.id;
      const quantity = Number(item.quantity);
      const catalogItem = type === 'accessory'
        ? await accessoryRepository.findById(itemId, { session })
        : await productRepository.findById(itemId, { session });

      if (!catalogItem || catalogItem.status !== 'active') {
        throw new AppError(`${type === 'accessory' ? 'Phụ kiện' : 'Sản phẩm'} hiện không khả dụng`, 400);
      }
      const variant = type === 'product' ? this.resolveVariant(catalogItem, item.variantId) : null;
      const stock = variant ? variant.stock : catalogItem.stock;
      const label = variant ? variantLabel(variant) : '';
      if (stock < quantity) {
        throw new AppError(`${catalogItem.name}${label ? ` (${label})` : ''} không đủ số lượng tồn kho`, 400);
      }

      normalized.push({
        id: catalogItem.id,
        productId: type === 'product' ? catalogItem.id : null,
        accessoryId: type === 'accessory' ? catalogItem.id : null,
        variantId: variant?.id || null,
        variantLabel: label,
        name: catalogItem.name,
        image: catalogItem.image || '',
        price: Number(variant ? variant.price : catalogItem.price),
        quantity,
        type,
      });
    }
    return normalized;
  }

  // A phone with versions must be bought as one of them. A request without a version only works
  // when there is exactly one (older carts and links made before versions existed).
  resolveVariant(product, variantId) {
    if (!hasVariants(product)) {
      if (variantId) throw new AppError(`${product.name} không có phiên bản này`, 400);
      return null;
    }
    if (!variantId) {
      if (product.variants.length === 1) return product.variants[0];
      throw new AppError(`Vui lòng chọn phiên bản (dung lượng, màu) cho ${product.name}`, 400);
    }
    const variant = findVariant(product, variantId);
    if (!variant) throw new AppError(`Phiên bản đã chọn của ${product.name} không còn bán`, 400);
    return variant;
  }

  calculateDiscount(voucher, subtotal, shippingFee) {
    if (!voucher) return 0;
    if (voucher.type === 'percent') {
      // Rounded to whole đồng so the total matches bank transfers (VietQR/SePay).
      return Math.round(Math.min((subtotal * voucher.value) / 100, voucher.maxDiscount || Infinity));
    }
    if (voucher.type === 'fixed') return Math.min(voucher.value, subtotal);
    // A shipping voucher with value 0 (FREESHIP) waives the whole fee; a positive value caps the discount.
    if (voucher.type === 'shipping') return Number(voucher.value) > 0 ? Math.min(voucher.value, shippingFee) : shippingFee;
    return 0;
  }

  catalogRepository(type) {
    return type === 'accessory' ? accessoryRepository : productRepository;
  }

  async rollbackInventory(decrements, session) {
    for (const { repository, id, quantity, variantId } of decrements) {
      await repository.releaseStock(id, quantity, session, variantId);
    }
  }

  async decrementInventory(items, session) {
    const decrements = [];
    for (const item of items) {
      const repository = this.catalogRepository(item.type);
      const id = item.type === 'accessory' ? item.accessoryId : item.productId;
      const updated = await repository.reserveStock(id, item.quantity, session, item.variantId || null);

      if (!updated) {
        if (!session) await this.rollbackInventory(decrements);
        const label = item.variantLabel ? ` (${item.variantLabel})` : '';
        throw new AppError(`${item.name}${label} không đủ số lượng tồn kho`, 400);
      }

      decrements.push({ repository, id, quantity: item.quantity, variantId: item.variantId || null });
    }
    return decrements;
  }

  async restoreInventory(items = [], session) {
    for (const item of items) {
      const type = item.type === 'accessory' || item.accessoryId ? 'accessory' : 'product';
      const id = type === 'accessory' ? item.accessoryId || item.id : item.productId || item.id;
      const variantId = type === 'product' ? item.variantId || null : null;
      await this.catalogRepository(type).releaseStock(id, item.quantity, session, variantId);
    }
  }

  async create(payload, user, metadata = {}) {
    // Admin accounts manage the store; their orders would skew revenue stats and the admin's
    // "my orders" view (which lists every order), so buying needs a customer account.
    if (user?.role === 'admin') {
      throw new AppError(ADMIN_CANNOT_ORDER_MESSAGE, 403);
    }
    const order = await this.placeOrder(payload, user, metadata);
    if (order.fulfillmentMethod === 'pickup') return order;
    // `saveAddress` is the older name of the "make it my default address" flag.
    const makeDefault = payload.setDefaultAddress === true || payload.saveAddress === true;
    await this.rememberShippingAddress(user, order.customer, makeDefault);
    return order;
  }

  // Adds the receiver to the account's address book (Địa chỉ 1, 2, 3...) unless it is already there,
  // so a later checkout can pick it again. The first address becomes the default; afterwards a new
  // one only does when the customer asks for it.
  async rememberShippingAddress(user, customer, makeDefault) {
    if (!user?.id) return;
    try {
      const current = await userRepository.findById(user.id);
      if (!current) return;
      const book = addToAddressBook(savedAddressesOf(current), customer, { makeDefault });
      if (!book) return;
      await userRepository.update(user.id, addressBookUpdate(book));
    } catch (error) {
      // The order is already committed; a failed convenience save must not fail checkout.
      console.error('Could not save the shipping address', error.message);
    }
  }

  async placeOrder(payload, user, metadata = {}) {
    const pickup = payload.fulfillmentMethod === 'pickup';
    // A pickup order keeps no delivery address: the customer collects it at the store.
    const customer = pickup
      ? { ...this.canonicalCustomer(payload.customer), address: '', province: '', district: '', ward: '' }
      : this.canonicalCustomer(payload.customer);
    const paymentMethod = payload.paymentMethod || 'cod';
    const requestFingerprint = this.buildRequestFingerprint({
      ...payload,
      customer,
      paymentMethod,
      fulfillmentMethod: pickup ? 'pickup' : 'delivery',
    });
    const idempotencyKey = this.buildIdempotencyKey(
      metadata.idempotencyKey,
      user,
      customer,
    );
    await orderRepository.ensureIndexes();
    // A retry of an order that already exists is answered straight away, before any geocoding.
    if (idempotencyKey) {
      const existing = await orderRepository.findByIdempotencyKey(idempotencyKey);
      if (existing) {
        this.assertMatchingIntent(existing, requestFingerprint, paymentMethod);
        return existing;
      }
    }
    // The free-shipping zone may need the geocoding service, so it is resolved outside the transaction.
    const shippingSettings = await shippingService.settings();
    const shippingZone = pickup ? null : await shippingService.zoneFor(customer, shippingSettings);
    try {
      return await withTransaction(async (session) => {
        if (idempotencyKey) {
          const existing = await orderRepository.findByIdempotencyKey(
            idempotencyKey,
            session,
          );
          if (existing) {
            this.assertMatchingIntent(existing, requestFingerprint, paymentMethod);
            return existing;
          }
        }
        // Checked after the idempotent replay, so retrying an order that already exists still returns it.
        if (paymentMethod === 'bank' && !paymentService.getConfig().providers.bank.enabled) {
          throw new AppError('Cửa hàng chưa bật thanh toán chuyển khoản. Vui lòng chọn thanh toán khi nhận hàng.', 422);
        }

        const requestedItems = this.normalizeRequestedItems(payload.items);
        const items = await this.normalizeItems(requestedItems, session);
        if (!items.length) throw new AppError('Đơn hàng phải có ít nhất một sản phẩm', 422);
        const subtotal = items.reduce((sum, item) => sum + item.price * item.quantity, 0);
        const shipping = pickup ? { fee: 0, days: 0 } : shippingService.feeFor(shippingZone, subtotal, shippingSettings);
        const shippingFee = shipping.fee;
        const voucher = payload.voucherCode
          ? await voucherService.reserve(payload.voucherCode, subtotal, session, user)
          : null;
        // Throwing aborts the transaction, so the voucher use reserved above is not spent.
        if (voucher?.type === 'shipping' && pickup) {
          throw new AppError('Đơn nhận tại cửa hàng không mất phí vận chuyển nên không cần dùng mã miễn phí vận chuyển', 422);
        }
        if (voucher?.type === 'shipping' && shippingFee === 0) {
          throw new AppError('Đơn hàng đã được miễn phí vận chuyển nên không cần dùng mã miễn phí vận chuyển', 422);
        }
        const discount = this.calculateDiscount(voucher, subtotal, shippingFee);
        const total = Math.max(0, subtotal + shippingFee - discount);

        await this.decrementInventory(items, session);
        const orderNumber = await this.generateOrderNumber(session);
        const paymentDueAt = paymentMethod === 'bank'
          ? new Date(Date.now() + env.bank.transferTimeoutMinutes * 60 * 1000)
          : null;
        return orderRepository.create({
          orderNumber,
          idempotencyKey: idempotencyKey || undefined,
          requestFingerprint,
          userId: user?.id || null,
          items,
          subtotal,
          shippingFee,
          discount,
          total,
          customer,
          paymentMethod,
          paymentStatus: 'pending',
          paymentReference: payload.paymentReference || '',
          paymentDueAt,
          fulfillmentMethod: pickup ? 'pickup' : 'delivery',
          ...(pickup ? { pickupStore: { name: 'PhoneShopAI', address: shippingSettings.address } } : {}),
          shippingProvider: pickup ? '' : 'PhoneShopAI Express',
          // Derived from the unique order number so two orders created together never share one.
          trackingNumber: pickup ? '' : `TPX${orderNumber.slice(2)}`,
          estimatedDelivery: pickup ? null : new Date(Date.now() + shipping.days * 24 * 60 * 60 * 1000),
          note: payload.note || '',
          ...(payload.invoice ? { invoice: { ...this.normalizeInvoice(payload.invoice), requested: true, status: 'requested' } } : {}),
          voucherCode: voucher?.code || null,
          status: 'pending',
        }, session);
      });
    } catch (error) {
      if (idempotencyKey && error?.code === 11000) {
        const existing = await orderRepository.findByIdempotencyKey(idempotencyKey);
        if (existing) {
          this.assertMatchingIntent(existing, requestFingerprint, paymentMethod);
          return existing;
        }
      }
      throw error;
    }
  }

  async list(user, query = {}) {
    const filter = {};
    if (user.role !== 'admin') filter.userId = user.id;
    if (query.status) filter.status = query.status;
    if (user.role !== 'admin') {
      return orderRepository.findAll(filter, { sort: { createdAt: -1 } });
    }

    const page = Math.min(Math.max(Number(query.page) || 1, 1), 1000000);
    const limit = Math.min(Math.max(Number(query.limit) || 20, 1), 100);
    const search = String(query.search || '').trim().slice(0, 100);
    const { items, total } = await orderRepository.findAdminPage({
      page,
      limit,
      search,
      status: query.status || '',
    });
    return {
      items,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  async myOrders(userId) {
    return orderRepository.findAll({ userId }, { sort: { createdAt: -1 } });
  }

  async getById(id, user) {
    const order = await orderRepository.findById(id);
    if (!order) throw new AppError('Không tìm thấy đơn hàng', 404);
    if (user.role !== 'admin' && order.userId !== user.id) throw new AppError('Bạn không có quyền truy cập đơn hàng này', 403);
    return order;
  }

  async lookup(orderNumber, phone) {
    const canonicalPhone = normalizeVietnamesePhone(phone);
    if (!canonicalPhone) throw new AppError('Số điện thoại người nhận không hợp lệ', 422);
    const order = await orderRepository.findByOrderNumberAndPhone(orderNumber, canonicalPhone);
    if (!order) throw new AppError('Không tìm thấy đơn hàng phù hợp', 404);
    return this.publicLookup(order);
  }

  publicLookup(order) {
    const phone = order.customer.phone;
    return {
      id: order.id,
      orderNumber: order.orderNumber,
      createdAt: order.createdAt,
      status: order.status,
      items: order.items.map(({ id, name, image, price, quantity, type }) => ({
        id,
        name,
        image,
        price,
        quantity,
        type,
      })),
      total: order.total,
      fulfillmentMethod: order.fulfillmentMethod || 'delivery',
      pickupStore: order.pickupStore,
      pickupDeadline: order.pickupDeadline,
      shippingProvider: order.shippingProvider,
      trackingNumber: order.trackingNumber,
      estimatedDelivery: order.estimatedDelivery,
      customer: {
        fullName: `${order.customer.fullName.slice(0, 1)}***`,
        phone: `${phone.slice(0, 3)}****${phone.slice(-3)}`,
      },
    };
  }

  async update(id, payload) {
    const fields = Object.keys(payload || {});
    if (!fields.length || fields.some((field) => !safeUpdateFields.includes(field))) {
      throw new AppError('Chỉ được cập nhật thông tin khách hàng và giao hàng tại đây', 422);
    }
    const safePayload = Object.fromEntries(
      fields.map((field) => [field, payload[field]]),
    );
    if (safePayload.customer) {
      safePayload.customer = this.canonicalCustomer(safePayload.customer);
    }
    return orderRepository.update(id, safePayload);
  }

  async updateStatus(id, status) {
    if (!allowedStatuses.includes(status)) throw new AppError('Trạng thái đơn hàng không hợp lệ', 422);
    const order = await orderRepository.findById(id);
    if (!order) throw new AppError('Không tìm thấy đơn hàng', 404);
    if (order.status === status) return order;
    if (!statusTransitions[order.status].includes(status)) {
      throw new AppError(
        `Không thể đổi trạng thái đơn hàng từ ${statusLabels[order.status] || order.status} sang ${statusLabels[status] || status}`,
        400,
      );
    }
    const isPickup = order.fulfillmentMethod === 'pickup';
    if (isPickup && status === 'shipping') {
      throw new AppError('Đơn nhận tại cửa hàng không giao hàng. Hãy chuyển sang "Chờ nhận tại cửa hàng".', 400);
    }
    if (!isPickup && status === 'ready_for_pickup') {
      throw new AppError('Chỉ đơn nhận tại cửa hàng mới chuyển sang "Chờ nhận tại cửa hàng"', 400);
    }
    if (status === 'cancelled') {
      const cancelled = await this.cancelOrder(order.id);
      await notificationService.orderStatusChanged(cancelled);
      return cancelled;
    }
    // Bank-transfer orders ship only after the money arrived; COD is paid on delivery.
    const requiresPayment = ['shipping', 'ready_for_pickup', 'delivered', 'completed'].includes(status);
    if (requiresPayment && order.paymentMethod === 'bank' && order.paymentStatus !== 'paid') {
      throw new AppError('Đơn chuyển khoản chưa được thanh toán nên chưa thể giao hàng', 400);
    }
    const reachedCustomer = ['delivered', 'completed'].includes(status);
    const now = new Date();
    const changes = { status };
    if (reachedCustomer && !order.deliveredAt) changes.deliveredAt = now;
    if (status === 'ready_for_pickup') changes.pickupDeadline = new Date(now.getTime() + PICKUP_HOLD_DAYS * 24 * 60 * 60 * 1000);
    // The shipper collects COD money on delivery, so the order is paid from then on.
    const collectsCod = reachedCustomer && order.paymentMethod === 'cod' && order.paymentStatus === 'pending';
    if (collectsCod) {
      changes.paymentStatus = 'paid';
      changes.paymentAudit = {
        confirmedBy: null,
        confirmedAt: now,
        note: isPickup ? 'Đã thu tiền tại cửa hàng khi khách nhận hàng.' : 'Đã thu tiền mặt khi giao hàng (COD).',
      };
    }
    const updated = await orderRepository.updateState(
      id,
      {
        status: order.status,
        ...(requiresPayment && order.paymentMethod === 'bank' ? { paymentStatus: 'paid' } : {}),
        ...(collectsCod ? { paymentStatus: 'pending' } : {}),
      },
      changes,
    );
    if (!updated) throw new AppError('Đơn hàng vừa thay đổi. Vui lòng tải lại và thử lại.', 409);
    await notificationService.orderStatusChanged(updated);
    return updated;
  }

  // options.statuses narrows which statuses may be cancelled; options.reason is stored as cancelReason.
  // The shop issued the company invoice (on its e-invoice system) and records its number here.
  async issueInvoice(id, number) {
    const order = await orderRepository.findById(id);
    if (!order) throw new AppError('Không tìm thấy đơn hàng', 404);
    if (!order.invoice?.requested) throw new AppError('Khách không yêu cầu xuất hóa đơn công ty cho đơn này', 400);
    if (order.status === 'cancelled') throw new AppError('Đơn hàng đã hủy nên không xuất hóa đơn', 400);
    if (order.paymentStatus !== 'paid') throw new AppError('Chỉ xuất hóa đơn sau khi đơn hàng đã được thanh toán', 400);
    const updated = await orderRepository.update(id, {
      'invoice.status': 'issued',
      'invoice.number': String(number).trim(),
      'invoice.issuedAt': order.invoice.issuedAt || new Date(),
    });
    if (order.invoice.status !== 'issued') await notificationService.invoiceIssued(updated);
    return updated;
  }

  async cancelOrderInSession(id, user, session, options = {}) {
    const found = await orderRepository.findById(id, { session });
    if (!found) throw new AppError('Không tìm thấy đơn hàng', 404);
    if (user && user.role !== 'admin' && found.userId !== user.id) {
      throw new AppError('Bạn không có quyền truy cập đơn hàng này', 403);
    }
    if (found.status === 'cancelled') return found;
    // Same lock as the SePay webhook, so a transfer arriving during the cancel is not missed.
    const order = await orderRepository.lockForPayment(id, session);
    if (['paid', 'refund_required', 'refunded'].includes(order.paymentStatus)) {
      throw new AppError('Không thể tự động hủy đơn hàng đã thanh toán', 400);
    }
    if (['shipping', 'delivered', 'completed'].includes(order.status)) {
      throw new AppError('Đơn hàng không còn có thể hủy', 400);
    }
    // Customers may only cancel before the shop confirms; admins can still cancel confirmed orders.
    const isCustomer = Boolean(user) && user.role !== 'admin';
    if (isCustomer && order.status !== 'pending') {
      throw new AppError(
        'Đơn hàng đã được cửa hàng xác nhận nên bạn không thể tự hủy. Vui lòng liên hệ cửa hàng để được hỗ trợ.',
        400,
      );
    }

    const previous = await orderRepository.transitionToCancelled(
      id,
      options.statuses || (isCustomer ? ['pending'] : ['pending', 'confirmed', 'ready_for_pickup']),
      session,
      options.reason ? { cancelReason: options.reason } : {},
    );
    if (!previous) {
      const current = await orderRepository.findById(id, { session });
      if (current?.status === 'cancelled') return current;
      throw new AppError('Đơn hàng không còn có thể hủy', 400);
    }

    await this.restoreInventory(previous.items, session);
    if (previous.voucherCode && !previous.voucherUsageReleased) {
      await voucherService.release(previous.voucherCode, session);
      await orderRepository.claimVoucherUsageRelease(id, session);
    }
    await this.flagPartialTransfersForRefund(previous, session);
    return orderRepository.findById(id, { session });
  }

  // A bank order can be cancelled after the customer already sent part of the money
  // (split transfers); that money has to be refunded, so admins must see it.
  async flagPartialTransfersForRefund(order, session) {
    if (order.paymentMethod !== 'bank') return;
    const received = await paymentTransactionRepository.sumPartialTransfers(order.id, session);
    if (!received.total) return;
    await orderRepository.updateState(order.id, {}, {
      paymentStatus: 'refund_required',
      paymentAudit: {
        confirmedBy: null,
        confirmedAt: new Date(),
        note: [
          order.paymentAudit?.note,
          `Đơn bị hủy khi đã nhận ${received.total.toLocaleString('vi-VN')}đ qua ${received.count} lần chuyển khoản, cần hoàn cho khách.`,
        ].filter(Boolean).join(' '),
      },
    }, session);
  }

  async cancelOrder(id, user) {
    const cancelled = await withTransaction((session) => this.cancelOrderInSession(id, user, session));
    // The stock is back on sale: tell customers waiting for these items.
    await stockAlertService.notifyForItems(cancelled?.items);
    return cancelled;
  }

  // Bank-transfer orders still waiting for money after paymentDueAt are cancelled so their stock
  // goes back on sale. Only orders the shop has not confirmed yet; money arriving later is flagged
  // for refund by the payment service, the same as for any cancelled order.
  async expireUnpaidBankOrders(now = new Date()) {
    const overdue = await orderRepository.findOverdueBankOrders(now);
    const expired = [];
    for (const order of overdue) {
      try {
        const cancelled = await withTransaction((session) => this.cancelOrderInSession(
          order.id,
          null,
          session,
          { statuses: ['pending'], reason: 'payment_timeout' },
        ));
        if (cancelled?.cancelReason === 'payment_timeout') {
          expired.push(cancelled.orderNumber);
          await notificationService.orderStatusChanged(cancelled);
          await stockAlertService.notifyForItems(cancelled.items);
        }
      } catch (error) {
        // Paid or confirmed meanwhile: the order is no longer overdue, so it is left as it is.
        if (!(error instanceof AppError)) throw error;
      }
    }
    return expired;
  }

  // Pickup orders the customer did not collect within PICKUP_HOLD_DAYS go back on sale. Only
  // unpaid ones (paying at the store): a paid order needs a refund, so the shop handles it by hand.
  async expireUncollectedPickupOrders(now = new Date()) {
    const overdue = await orderRepository.findOverduePickupOrders(now);
    const expired = [];
    for (const order of overdue) {
      try {
        const cancelled = await withTransaction((session) => this.cancelOrderInSession(
          order.id,
          null,
          session,
          { statuses: ['ready_for_pickup'], reason: 'pickup_timeout' },
        ));
        if (cancelled?.cancelReason === 'pickup_timeout') {
          expired.push(cancelled.orderNumber);
          await notificationService.orderStatusChanged(cancelled);
          await stockAlertService.notifyForItems(cancelled.items);
        }
      } catch (error) {
        // Collected or paid meanwhile: the order is left as it is.
        if (!(error instanceof AppError)) throw error;
      }
    }
    return expired;
  }

  async cancel(id, user) {
    return this.cancelOrder(id, user);
  }

  async remove(id) {
    return withTransaction(async (session) => {
      let order = await orderRepository.findById(id, { session });
      if (!order) throw new AppError('Không tìm thấy đơn hàng', 404);

      if (['pending', 'confirmed'].includes(order.status)) {
        order = await this.cancelOrderInSession(id, { role: 'admin' }, session);
      }
      if (!['cancelled', 'completed'].includes(order.status)) {
        throw new AppError('Chỉ có thể lưu trữ đơn hàng đã hủy hoặc đã hoàn thành', 400);
      }

      const result = await orderRepository.softDelete(id, session);
      if (!result) throw new AppError('Không tìm thấy đơn hàng', 404);
      return result;
    });
  }
}

module.exports = new OrderService();
