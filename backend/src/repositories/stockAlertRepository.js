const BaseRepository = require('./baseRepository');
const StockAlert = require('../models/StockAlert');

class StockAlertRepository extends BaseRepository {
  async findWaiting(itemType, itemId) {
    return this.findAll({ itemType, itemId, status: 'waiting' }, { sort: { createdAt: 1 }, limit: 500 });
  }

  // The same person already waiting for the same item and version.
  async findDuplicate({ itemType, itemId, variantId, userId, email }) {
    const owner = userId ? { userId } : { email };
    return this.findOne({ itemType, itemId, variantId: variantId || null, status: 'waiting', ...owner });
  }

  async findOne(filter) {
    const doc = await this.model.findOne({ ...filter, isDeleted: false });
    return doc ? doc.toJSON() : null;
  }

  async markNotified(ids, now = new Date()) {
    if (!ids.length) return;
    await this.model.updateMany(
      { _id: { $in: ids }, status: 'waiting' },
      { $set: { status: 'notified', notifiedAt: now } },
    );
  }

  // How many customers wait for each item/version, most-wanted first (admin dashboard).
  async countWaitingByItem(limit = 10) {
    return this.model.aggregate([
      { $match: { status: 'waiting', isDeleted: false } },
      { $group: { _id: { itemType: '$itemType', itemId: '$itemId', variantId: '$variantId' }, waiting: { $sum: 1 } } },
      { $sort: { waiting: -1, '_id.itemId': 1 } },
      { $limit: limit },
    ]);
  }
}

module.exports = new StockAlertRepository(StockAlert);
