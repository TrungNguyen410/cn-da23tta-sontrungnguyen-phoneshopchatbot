const mongoose = require('mongoose');
const softDeletePlugin = require('./plugins/softDeletePlugin');
const { baseSchemaOptions, stringId } = require('./baseSchemaOptions');

const productCardSchema = new mongoose.Schema(
  {
    id: { type: String, required: true },
    // special_order: the "Gửi yêu cầu đặt hàng" button for a phone the shop does not sell.
    type: { type: String, enum: ['product', 'accessory', 'special_order'], default: 'product' },
    name: { type: String, required: true },
    price: { type: Number, default: 0 },
    oldPrice: { type: Number, default: 0 },
    image: { type: String, default: '' },
    url: { type: String, default: '' },
    stock: { type: Number, default: 0 },
    hasVariants: Boolean,
    variantId: String,
    // "Từ ..." before the price: the versions the card stands for have different prices.
    priceFrom: Boolean,
    // The version the card is priced at, shown under the name ("1TB", "512GB Titan Sa Mạc") and read by follow-ups.
    versionLabel: String,
    version: {
      _id: false,
      type: new mongoose.Schema({ storage: String, color: String, ram: String }, { _id: false }),
      default: undefined,
    },
  },
  { _id: false },
);

const toolCallSchema = new mongoose.Schema(
  {
    name: { type: String, required: true },
    args: { type: mongoose.Schema.Types.Mixed, default: {} },
    ok: { type: Boolean, default: true },
  },
  { _id: false },
);

const chatMessageSchema = new mongoose.Schema(
  {
    _id: stringId,
    sessionId: { type: String, ref: 'ChatSession', required: true, index: true },
    role: { type: String, enum: ['user', 'assistant'], required: true },
    content: { type: String, required: true },
    products: { type: [productCardSchema], default: [] },
    toolCalls: { type: [toolCallSchema], default: [] },
    source: { type: String, enum: ['user', 'gemini', 'offline', 'fallback', 'cache'], default: 'user' },
    feedback: { type: String, enum: ['up', 'down', null], default: null },
    latencyMs: { type: Number, default: 0, min: 0 },
  },
  baseSchemaOptions,
);

chatMessageSchema.plugin(softDeletePlugin);
chatMessageSchema.index({ sessionId: 1, createdAt: 1 });

module.exports = mongoose.model('ChatMessage', chatMessageSchema);
