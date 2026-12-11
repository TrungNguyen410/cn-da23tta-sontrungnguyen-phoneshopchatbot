const mongoose = require('mongoose');
const softDeletePlugin = require('./plugins/softDeletePlugin');
const { baseSchemaOptions, stringId } = require('./baseSchemaOptions');

// "Báo tôi khi có hàng": a customer (signed in, or a guest by email) waiting for a sold-out
// product, accessory or phone version to come back in stock.
const stockAlertSchema = new mongoose.Schema(
  {
    _id: stringId,
    itemType: { type: String, enum: ['product', 'accessory'], required: true },
    itemId: { type: String, required: true },
    variantId: { type: String, default: null },
    userId: { type: String, ref: 'User', default: null },
    email: { type: String, default: '', trim: true, lowercase: true },
    status: { type: String, enum: ['waiting', 'notified'], default: 'waiting' },
    notifiedAt: { type: Date, default: null },
  },
  baseSchemaOptions,
);

stockAlertSchema.index({ itemType: 1, itemId: 1, status: 1 });
stockAlertSchema.plugin(softDeletePlugin);

module.exports = mongoose.model('StockAlert', stockAlertSchema);
