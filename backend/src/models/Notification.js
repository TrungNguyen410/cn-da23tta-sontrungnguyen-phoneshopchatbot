const mongoose = require('mongoose');
const softDeletePlugin = require('./plugins/softDeletePlugin');
const { baseSchemaOptions, stringId } = require('./baseSchemaOptions');

// A message shown in the customer's notification bell (and, when SMTP is set up, emailed).
const notificationSchema = new mongoose.Schema(
  {
    _id: stringId,
    userId: { type: String, ref: 'User', required: true, index: true },
    type: {
      type: String,
      enum: ['order', 'payment', 'return', 'stock', 'installment', 'special_order'],
      required: true,
    },
    title: { type: String, required: true, trim: true, maxlength: 200 },
    message: { type: String, required: true, trim: true, maxlength: 1000 },
    // Path inside the shop, e.g. /account?tab=orders.
    link: { type: String, default: '' },
    orderId: { type: String, ref: 'Order', default: null },
    readAt: { type: Date, default: null },
  },
  baseSchemaOptions,
);

notificationSchema.index({ userId: 1, createdAt: -1 });
notificationSchema.plugin(softDeletePlugin);

module.exports = mongoose.model('Notification', notificationSchema);
