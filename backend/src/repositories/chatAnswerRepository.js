const BaseRepository = require('./baseRepository');
const ChatAnswer = require('../models/ChatAnswer');
const { createId } = require('../utils/id');

const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

class ChatAnswerRepository extends BaseRepository {
  constructor() {
    super(ChatAnswer);
  }

  async findByKey(questionKey) {
    const doc = await ChatAnswer.findOne({ questionKey, isDeleted: false });
    return doc ? doc.toJSON() : null;
  }

  // Writes the answer for a question, replacing an older one (also one an admin deleted, since the
  // question key is unique). The reuse count is kept when an answer is only rewritten.
  async saveAnswer(questionKey, { question, reply, products, toolCalls, fingerprint }) {
    const doc = await ChatAnswer.findOneAndUpdate(
      { questionKey },
      {
        $set: { question, reply, products, toolCalls, fingerprint, isDeleted: false, deletedAt: null },
        $setOnInsert: { _id: createId(), hits: 0 },
      },
      { upsert: true, returnDocument: 'after', runValidators: true, setDefaultsOnInsert: true },
    );
    return doc.toJSON();
  }

  async recordHit(id) {
    await ChatAnswer.updateOne({ _id: id, isDeleted: false }, { $inc: { hits: 1 }, $set: { lastUsedAt: new Date() } });
  }

  async list({ page = 1, limit = 20, search = '' } = {}) {
    const filter = search ? { question: { $regex: escapeRegex(search), $options: 'i' } } : {};
    const [items, total] = await Promise.all([
      this.findAll(filter, { sort: { hits: -1, updatedAt: -1 }, skip: (page - 1) * limit, limit }),
      this.count(filter),
    ]);
    return { items, total, page, limit };
  }

  async softDeleteAll() {
    const { modifiedCount } = await ChatAnswer.updateMany({ isDeleted: false }, { $set: { isDeleted: true, deletedAt: new Date() } });
    return modifiedCount;
  }
}

module.exports = new ChatAnswerRepository();
