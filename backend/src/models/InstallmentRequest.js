const mongoose = require('mongoose');
const softDeletePlugin = require('./plugins/softDeletePlugin');
const { baseSchemaOptions, stringId } = require('./baseSchemaOptions');
const { DOWN_PAYMENT_PERCENTS, INSTALLMENT_MONTHS, INSTALLMENT_STATUSES } = require('../utils/installment');

// A request to be called back about buying a phone on instalments. Only contact details and the
// plan are kept (no ID card or income data): the finance company collects those itself.
const installmentRequestSchema = new mongoose.Schema(
  {
    _id: stringId,
    productId: { type: String, required: true, index: true },
    productName: { type: String, required: true },
    variantId: { type: String, default: null },
    variantLabel: { type: String, default: '' },
    price: { type: Number, required: true, min: 0 },
    downPaymentPercent: { type: Number, enum: DOWN_PAYMENT_PERCENTS, required: true },
    months: { type: Number, enum: INSTALLMENT_MONTHS, required: true },
    monthlyEstimate: { type: Number, required: true, min: 0 },
    fullName: { type: String, required: true, trim: true },
    phone: { type: String, required: true },
    email: { type: String, default: '', trim: true, lowercase: true },
    note: { type: String, default: '', maxlength: 500 },
    userId: { type: String, ref: 'User', default: null },
    status: { type: String, enum: INSTALLMENT_STATUSES, default: 'new', index: true },
    adminNote: { type: String, default: '', maxlength: 1000 },
    contactedAt: { type: Date, default: null },
  },
  baseSchemaOptions,
);

installmentRequestSchema.plugin(softDeletePlugin);

module.exports = mongoose.model('InstallmentRequest', installmentRequestSchema);
