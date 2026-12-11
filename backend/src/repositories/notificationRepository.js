const BaseRepository = require('./baseRepository');
const Notification = require('../models/Notification');

class NotificationRepository extends BaseRepository {
  async listForUser(userId, limit) {
    return this.findAll({ userId }, { sort: { createdAt: -1 }, limit });
  }

  async countUnread(userId) {
    return this.count({ userId, readAt: null });
  }

  // Marks one of the user's own notifications as read; returns null when it is not theirs.
  async markRead(userId, id) {
    const updated = await this.model.findOneAndUpdate(
      { _id: id, userId, isDeleted: false, readAt: null },
      { $set: { readAt: new Date() } },
      { returnDocument: 'after' },
    );
    if (updated) return updated.toJSON();
    // Already read (or not this user's): return it unchanged, or null.
    const existing = await this.model.findOne({ _id: id, userId, isDeleted: false });
    return existing ? existing.toJSON() : null;
  }

  async markAllRead(userId) {
    const result = await this.model.updateMany(
      { userId, readAt: null, isDeleted: false },
      { $set: { readAt: new Date() } },
    );
    return result.modifiedCount;
  }
}

module.exports = new NotificationRepository(Notification);
