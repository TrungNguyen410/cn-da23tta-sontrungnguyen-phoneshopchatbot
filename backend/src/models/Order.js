const mongoose = require('mongoose');
const softDeletePlugin = require('./plugins/softDeletePlugin');
const { baseSchemaOptions, stringId } = require('./baseSchemaOptions');

const orderItemSnapshotSchema = new mongoose.Schema(
  {
    id: { type: String },
    productId: { type: String, default: null },
    accessoryId: { type: String, default: null },
    variantId: { type: String, default: null },
    variantLabel: { type: String, default: '' },
    name: { type: String, required: true },
    image: { type: String, default: '' },
    price: { type: Number, required: true, min: 0 },
    quantity: { type: Number, required: true, min: 1 },
    type: { type: String, enum: ['product', 'accessory'], default: 'product' },
  },
  { _id: false },
);

const customerSchema = new mongoose.Schema(
  {
    fullName: { type: String, required: true },
    // Accounts registered by phone or Facebook may have no email, so it is optional (matches the validator).
    email: { type: String, default: '' },
    phone: { type: String, required: true },
    // Empty for store-pickup orders, which need no delivery address.
    address: { type: String, default: '' },
    province: { type: String, default: '' },
    district: { type: String, default: '' },
    ward: { type: String, default: '' },
  },
  { _id: false },
);

const orderSchema = new mongoose.Schema(
  {
    _id: stringId,
    orderNumber: { type: String, required: true, unique: true, index: true },
    idempotencyKey: { type: String, unique: true, sparse: true, index: true },
    requestFingerprint: { type: String, default: '' },
    userId: { type: String, ref: 'User', default: null, index: true },
    status: {
      type: String,
      enum: ['pending', 'confirmed', 'shipping', 'ready_for_pickup', 'delivered', 'completed', 'cancelled'],
      default: 'pending',
      index: true,
    },
    items: { type: [orderItemSnapshotSchema], default: [] },
    subtotal: { type: Number, required: true, min: 0 },
    shippingFee: { type: Number, default: 0, min: 0 },
    discount: { type: Number, default: 0, min: 0 },
    total: { type: Number, required: true, min: 0 },
    // 'pickup': the customer collects the order at the store (no shipping fee, no address).
    fulfillmentMethod: { type: String, enum: ['delivery', 'pickup'], default: 'delivery' },
    pickupStore: {
      name: { type: String, default: '' },
      address: { type: String, default: '' },
    },
    // Set when a pickup order becomes ready; an unpaid order not collected by then is cancelled.
    pickupDeadline: { type: Date, default: null },
    paymentMethod: { type: String, enum: ['cod', 'bank'], default: 'cod' },
    paymentStatus: {
      type: String,
      enum: ['pending', 'paid', 'failed', 'refund_required', 'refunded'],
      default: 'pending',
    },
    paymentReference: { type: String, default: '' },
    // Bank-transfer orders only: past this time an unpaid order is cancelled automatically.
    paymentDueAt: { type: Date, default: null },
    // Bumped inside every payment/cancel transaction so concurrent ones conflict and retry in order.
    paymentLockVersion: { type: Number, default: 0 },
    paymentAudit: {
      confirmedBy: { type: String, ref: 'User', default: null },
      confirmedAt: { type: Date, default: null },
      note: { type: String, default: '' },
    },
    shippingProvider: { type: String, default: 'PhoneShopAI Express' },
    trackingNumber: { type: String, default: '' },
    estimatedDelivery: { type: Date, default: null },
    // When the order reached the customer; revenue is counted on this date.
    deliveredAt: { type: Date, default: null },
    // Money paid back through accepted returns; revenue counts total minus this.
    refundedAmount: { type: Number, default: 0, min: 0 },
    // Set when the system cancelled the order: 'payment_timeout' for an unpaid bank transfer,
    // 'pickup_timeout' for a pickup order not collected in time; empty otherwise.
    cancelReason: { type: String, enum: ['', 'payment_timeout', 'pickup_timeout'], default: '' },
    customer: { type: customerSchema, required: true },
    note: { type: String, default: '' },
    // Company (VAT) invoice the customer asked for at checkout; the shop marks it issued with
    // the invoice number once the order is paid.
    invoice: {
      requested: { type: Boolean, default: false },
      companyName: { type: String, default: '' },
      taxCode: { type: String, default: '' },
      address: { type: String, default: '' },
      email: { type: String, default: '' },
      status: { type: String, enum: ['none', 'requested', 'issued'], default: 'none' },
      number: { type: String, default: '' },
      issuedAt: { type: Date, default: null },
    },
    voucherCode: { type: String, default: null },
    voucherUsageReleased: { type: Boolean, default: false },
  },
  baseSchemaOptions,
);

orderSchema.plugin(softDeletePlugin);

module.exports = mongoose.model('Order', orderSchema);
