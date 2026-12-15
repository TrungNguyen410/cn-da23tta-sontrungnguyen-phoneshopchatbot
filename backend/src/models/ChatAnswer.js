const mongoose = require('mongoose');
const softDeletePlugin = require('./plugins/softDeletePlugin');
const { baseSchemaOptions, stringId } = require('./baseSchemaOptions');

// A Gemini answer kept for a question asked again later. toolCalls are run again on every reuse and
// their results compared with fingerprint, so a stored answer is only reused while the data it was
// written from (vouchers, prices, stock, policies) is unchanged.
const chatAnswerSchema = new mongoose.Schema(
  {
    _id: stringId,
    // Accent-, case- and punctuation-free form of the question ("co ma giam gia nao khong").
    questionKey: { type: String, required: true, unique: true },
    question: { type: String, required: true, trim: true },
    reply: { type: String, required: true },
    products: { type: [mongoose.Schema.Types.Mixed], default: [] },
    toolCalls: {
      type: [new mongoose.Schema({ name: String, args: { type: mongoose.Schema.Types.Mixed, default: {} } }, { _id: false })],
      default: [],
    },
    fingerprint: { type: String, required: true },
    hits: { type: Number, default: 0, min: 0 },
    lastUsedAt: { type: Date, default: null },
  },
  baseSchemaOptions,
);

chatAnswerSchema.plugin(softDeletePlugin);

module.exports = mongoose.model('ChatAnswer', chatAnswerSchema);
