const mongoose = require('mongoose');
const softDeletePlugin = require('./plugins/softDeletePlugin');
const { baseSchemaOptions, stringId } = require('./baseSchemaOptions');
const { DEPOSIT_STATUSES, SPECIAL_ORDER_STATUSES } = require('../utils/specialOrder');

const customerSchema = new mongoose.Schema(
  {
    fullName: { type: String, required: true },
    email: { type: String, default: '' },
    phone: { type: String, required: true },
    address: { type: String, required: true },
    province: { type: String, required: true },
    ward: { type: String, required: true },
  },
  { _id: false },
);

// Set by the admin; shipping follows the normal order rules for the customer's address.
const quoteSchema = new mongoose.Schema(
  {
    price: { type: Number, required: true, min: 0 },
    shippingFee: { type: Number, default: 0, min: 0 },
    depositPercent: { type: Number, required: true, min: 1, max: 100 },
    depositAmount: { type: Number, required: true, min: 0 },
    // Days the supplier needs to deliver the phone to the shop.
    estimatedDays: { type: Number, default: 0, min: 0 },
    note: { type: String, default: '', maxlength: 1000 },
    quotedAt: { type: Date, required: true },
    expiresAt: { type: Date, required: true, index: true },
  },
  { _id: false },
);

const historySchema = new mongoose.Schema(
  {
    status: { type: String, enum: SPECIAL_ORDER_STATUSES, required: true },
    note: { type: String, default: '' },
    at: { type: Date, default: Date.now },
  },
  { _id: false },
);

// A customer's request for a phone the shop does not sell ("Đặt hàng theo yêu cầu").
const specialOrderSchema = new mongoose.Schema(
  {
    _id: stringId,
    code: { type: String, required: true, unique: true },
    userId: { type: String, ref: 'User', required: true, index: true },
    productName: { type: String, required: true, trim: true, maxlength: 150 },
    // Version, colour or anything else that tells the shop exactly which phone.
    variantNote: { type: String, default: '', trim: true, maxlength: 150 },
    budget: { type: Number, default: 0, min: 0 },
    note: { type: String, default: '', trim: true, maxlength: 500 },
    customer: { type: customerSchema, required: true },
    // Where the request was started ("chatbot" when the customer came from the chat button).
    source: { type: String, enum: ['chatbot', 'web'], default: 'web' },
    status: { type: String, enum: SPECIAL_ORDER_STATUSES, default: 'requested', index: true },
    quote: { type: quoteSchema, default: null },
    depositStatus: { type: String, enum: DEPOSIT_STATUSES, default: 'none' },
    // Everything the customer has transferred: the deposit, plus any of the rest paid ahead.
    paidAmount: { type: Number, default: 0, min: 0 },
    // When the deposit was covered.
    depositPaidAt: { type: Date, default: null },
    depositReference: { type: String, default: '' },
    // Money owed back to the customer while depositStatus is refund_required.
    refundAmount: { type: Number, default: 0, min: 0 },
    // Where the customer wants the refund sent, entered on the account page when a refund is due.
    refundAccount: {
      bankName: { type: String, default: '' },
      accountNumber: { type: String, default: '' },
      accountName: { type: String, default: '' },
    },
    refundReference: { type: String, default: '' },
    refundedAt: { type: Date, default: null },
    cancelledBy: { type: String, enum: ['', 'customer', 'admin', 'system'], default: '' },
    cancelReason: { type: String, default: '', maxlength: 500 },
    adminNote: { type: String, default: '', maxlength: 2000 },
    history: { type: [historySchema], default: [] },
    // Bumped inside payment transactions so concurrent transfers for one request are serialised.
    paymentLockVersion: { type: Number, default: 0 },
  },
  baseSchemaOptions,
);

specialOrderSchema.plugin(softDeletePlugin);

module.exports = mongoose.model('SpecialOrder', specialOrderSchema);
