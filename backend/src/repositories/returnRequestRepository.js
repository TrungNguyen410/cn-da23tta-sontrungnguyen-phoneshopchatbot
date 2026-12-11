const BaseRepository = require('./baseRepository');
const ReturnRequest = require('../models/ReturnRequest');

class ReturnRequestRepository extends BaseRepository {
  async listForUser(userId) {
    return this.findAll({ userId }, { sort: { createdAt: -1 }, limit: 100 });
  }

  async listForOrder(orderId, options = {}) {
    return this.findAll({ orderId }, { sort: { createdAt: 1 }, ...options });
  }

  // Newest first; the admin page filters by status. A small shop has few requests.
  async listAdmin(status = '') {
    return this.findAll(status ? { status } : {}, { sort: { createdAt: -1 }, limit: 200 });
  }

  // Moves the request on only if nobody changed its status meanwhile.
  async transition(id, fromStatus, update, historyEntry, session) {
    const doc = await this.model.findOneAndUpdate(
      { _id: id, isDeleted: false, status: fromStatus },
      { $set: update, $push: { history: historyEntry } },
      { returnDocument: 'after', session },
    );
    return doc ? doc.toJSON() : null;
  }
}

module.exports = new ReturnRequestRepository(ReturnRequest);
