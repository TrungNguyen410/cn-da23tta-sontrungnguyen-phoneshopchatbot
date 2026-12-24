const mongoose = require('mongoose');
const softDeletePlugin = require('./plugins/softDeletePlugin');
const { baseSchemaOptions, stringId } = require('./baseSchemaOptions');

const chatSessionSchema = new mongoose.Schema(
  {
    _id: stringId,
    userId: { type: String, ref: 'User', default: null, index: true },
    visitorId: { type: String, default: '', index: true },
    title: { type: String, default: 'Cuộc trò chuyện mới', trim: true },
    messageCount: { type: Number, default: 0, min: 0 },
    lastMessageAt: { type: Date, default: Date.now, index: true },
    // Shared across store, cached and Gemini replies.
    context: {
      minPrice: { type: Number, default: null },
      maxPrice: { type: Number, default: null },
      brand: { type: String, default: '' },
      excludedBrands: { type: [String], default: [] },
      minRam: { type: Number, default: null },
      need: { type: String, default: '' },
      // The phone and version of the last search or lookup, kept when the customer only changes the budget.
      keyword: { type: String, default: '' },
      storage: { type: String, default: '' },
      color: { type: String, default: '' },
      ram: { type: String, default: '' },
      updatedAt: { type: Date, default: null },
    },
  },
  baseSchemaOptions,
);

chatSessionSchema.plugin(softDeletePlugin);

module.exports = mongoose.model('ChatSession', chatSessionSchema);
