const BaseRepository = require('./baseRepository');
const ChatSession = require('../models/ChatSession');
const { buildRegex } = require('../utils/query');

class ChatSessionRepository extends BaseRepository {
  constructor() {
    super(ChatSession);
  }

  async recordExchange(id, { title } = {}) {
    const doc = await ChatSession.findOneAndUpdate(
      { _id: id, isDeleted: false },
      {
        $inc: { messageCount: 2 },
        $set: { lastMessageAt: new Date(), ...(title ? { title } : {}) },
      },
      { returnDocument: 'after' },
    );
    return doc?.toJSON() || null;
  }

  // Hands a guest conversation to the account that just logged in on the same browser. Only a session
  // with no owner yet and the same visitor id is taken, in one atomic update.
  async claimForUser(id, { visitorId, userId }) {
    const doc = await ChatSession.findOneAndUpdate(
      { _id: id, isDeleted: false, userId: null, visitorId },
      { $set: { userId } },
      { returnDocument: 'after' },
    );
    return doc?.toJSON() || null;
  }

  async updateContext(id, { minPrice = null, maxPrice = null, brand = '', need = '' } = {}) {
    const doc = await ChatSession.findOneAndUpdate(
      { _id: id, isDeleted: false },
      { $set: { context: { minPrice, maxPrice, brand, need, updatedAt: new Date() } } },
      { returnDocument: 'after' },
    );
    return doc?.toJSON() || null;
  }

  // excludeUserIds: accounts whose conversations are left out (the store's admins testing the bot).
  async findAdminPage({ page, limit, search = '', excludeUserIds = [] }) {
    const filter = {
      ...(search ? { title: buildRegex(search) } : {}),
      ...(excludeUserIds.length ? { userId: { $nin: excludeUserIds } } : {}),
    };
    const [items, total] = await Promise.all([
      this.findAll(filter, { sort: { lastMessageAt: -1 }, skip: (page - 1) * limit, limit }),
      this.count(filter),
    ]);
    return { items, total };
  }

  async countCustomer({ since = null, excludeUserIds = [] } = {}) {
    return this.count({
      ...(since ? { createdAt: { $gte: since } } : {}),
      ...(excludeUserIds.length ? { userId: { $nin: excludeUserIds } } : {}),
    });
  }

  async findIdsByUsers(userIds) {
    if (!userIds.length) return [];
    const docs = await ChatSession.find({ userId: { $in: userIds } }, { _id: 1 }).lean();
    return docs.map((doc) => doc._id);
  }
}

module.exports = new ChatSessionRepository();
