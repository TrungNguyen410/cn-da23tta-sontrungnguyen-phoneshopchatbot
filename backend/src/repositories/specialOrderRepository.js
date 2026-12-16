const BaseRepository = require('./baseRepository');
const OrderCounter = require('../models/OrderCounter');
const SpecialOrder = require('../models/SpecialOrder');
const { OPEN_STATUSES } = require('../utils/specialOrder');

class SpecialOrderRepository extends BaseRepository {
  // Daily sequence kept apart from order numbers ("YC" + date as the counter id).
  async nextSequence(datePart, session) {
    const counter = await OrderCounter.findOneAndUpdate(
      { _id: `YC${datePart}` },
      { $inc: { value: 1 } },
      { upsert: true, returnDocument: 'after', setDefaultsOnInsert: true, session },
    );
    return counter.value;
  }

  async findByCode(code, session) {
    const doc = await this.model.findOne({ code: String(code).toUpperCase(), isDeleted: false }).session(session || null);
    return doc?.toJSON() || null;
  }

  async listForUser(userId) {
    return this.findAll({ userId }, { sort: { createdAt: -1 }, limit: 100 });
  }

  async countOpenForUser(userId) {
    return this.model.countDocuments({ userId, isDeleted: false, status: { $in: OPEN_STATUSES } });
  }

  // Newest first; the admin page filters by status. A small shop has few requests.
  async listAdmin(status = '') {
    return this.findAll(status ? { status } : {}, { sort: { createdAt: -1 }, limit: 200 });
  }

  // Applies the change only if the request still matches `filter` (usually its status), so two
  // admins, the customer, the expiry job and the payment webhook cannot overwrite each other.
  async transition(id, filter, update, historyEntry, session) {
    const doc = await this.model.findOneAndUpdate(
      { _id: id, isDeleted: false, ...filter },
      { $set: update, ...(historyEntry ? { $push: { history: historyEntry } } : {}) },
      { returnDocument: 'after', runValidators: true, session },
    );
    return doc ? doc.toJSON() : null;
  }

  // Written first in a payment transaction so two transfers for one request conflict and one retries.
  async lockForPayment(id, session) {
    const doc = await this.model.findOneAndUpdate(
      { _id: id, isDeleted: false },
      { $inc: { paymentLockVersion: 1 } },
      { returnDocument: 'after', session },
    );
    return doc?.toJSON() || null;
  }

  async findExpiredQuotes(now) {
    return this.findAll({ status: 'quoted', 'quote.expiresAt': { $lt: now } }, { sort: { 'quote.expiresAt': 1 }, limit: 200 });
  }
}

module.exports = new SpecialOrderRepository(SpecialOrder);
