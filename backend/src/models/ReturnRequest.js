const mongoose = require('mongoose');
const softDeletePlugin = require('./plugins/softDeletePlugin');
const { baseSchemaOptions, stringId } = require('./baseSchemaOptions');
const { RETURN_REASONS, RETURN_STATUSES, RETURN_TYPES } = require('../utils/returnPolicy');

const returnItemSchema = new mongoose.Schema(
  {
    // Position of the line in order.items, so two versions of one phone stay apart.
    itemIndex: { type: Number, required: true, min: 0 },
    productId: { type: String, default: null },
    accessoryId: { type: String, default: null },
    variantId: { type: String, default: null },
    variantLabel: { type: String, default: '' },
    type: { type: String, enum: ['product', 'accessory'], default: 'product' },
    name: { type: String, required: true },
    image: { type: String, default: '' },
    price: { type: Number, required: true, min: 0 },
    quantity: { type: Number, required: true, min: 1 },
  },
  { _id: false },
);

const historySchema = new mongoose.Schema(
  {
    status: { type: String, enum: RETURN_STATUSES, required: true },
    note: { type: String, default: '' },
    at: { type: Date, default: Date.now },
  },
  { _id: false },
);

// A customer's request to return (refund) or exchange items of a delivered order.
const returnRequestSchema = new mongoose.Schema(
  {
    _id: stringId,
    code: { type: String, required: true, unique: true },
    orderId: { type: String, ref: 'Order', required: true, index: true },
    orderNumber: { type: String, required: true },
    userId: { type: String, ref: 'User', required: true, index: true },
    type: { type: String, enum: RETURN_TYPES, required: true },
    reason: { type: String, enum: RETURN_REASONS, required: true },
    description: { type: String, required: true, trim: true, maxlength: 1000 },
    items: { type: [returnItemSchema], default: [] },
    itemsValue: { type: Number, default: 0, min: 0 },
    fee: { type: Number, default: 0, min: 0 },
    refundAmount: { type: Number, default: 0, min: 0 },
    // Where the refund is sent (returns only).
    refundAccount: {
      bankName: { type: String, default: '' },
      accountNumber: { type: String, default: '' },
      accountName: { type: String, default: '' },
    },
    status: { type: String, enum: RETURN_STATUSES, default: 'requested', index: true },
    adminNote: { type: String, default: '', maxlength: 1000 },
    history: { type: [historySchema], default: [] },
  },
  baseSchemaOptions,
);

returnRequestSchema.plugin(softDeletePlugin);

module.exports = mongoose.model('ReturnRequest', returnRequestSchema);
