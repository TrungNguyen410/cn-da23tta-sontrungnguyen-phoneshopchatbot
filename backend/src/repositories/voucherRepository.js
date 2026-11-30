const BaseRepository = require('./baseRepository');
const Voucher = require('../models/Voucher');
const { DAY_MS, vietnamDayStart } = require('../utils/vietnamTime');

class VoucherRepository extends BaseRepository {
  constructor() {
    super(Voucher);
  }

  async findByCode(code) {
    const voucher = await Voucher.findOne({
      code: code.trim().toUpperCase(),
      isDeleted: false,
    });
    return voucher?.toJSON() || null;
  }

  async findAssignedTo(userId) {
    return this.findAll({ assignedUserId: userId }, { sort: { createdAt: -1 } });
  }

  async reserve(code, subtotal, now = new Date(), session, userId = null) {
    // Valid when today (Vietnam calendar) lies between the start day and the end day, inclusive.
    const dayStart = vietnamDayStart(now);
    const nextDayStart = new Date(dayStart.getTime() + DAY_MS);
    const voucher = await Voucher.findOneAndUpdate(
      {
        code: code.trim().toUpperCase(),
        isDeleted: false,
        active: true,
        minOrder: { $lte: Number(subtotal) },
        startDate: { $lt: nextDayStart },
        endDate: { $gte: dayStart },
        // Public vouchers have no owner; a gift voucher is reserved only by its owner.
        assignedUserId: { $in: userId ? [null, userId] : [null] },
        $or: [
          { quantity: 0 },
          { $expr: { $lt: ['$used', '$quantity'] } },
        ],
      },
      { $inc: { used: 1 } },
      { returnDocument: 'after', runValidators: true, session },
    );
    return voucher?.toJSON() || null;
  }

  async release(code, session) {
    if (!code) return null;
    const voucher = await Voucher.findOneAndUpdate(
      {
        code: code.trim().toUpperCase(),
        isDeleted: false,
        used: { $gt: 0 },
      },
      { $inc: { used: -1 } },
      { returnDocument: 'after', runValidators: true, session },
    );
    return voucher?.toJSON() || null;
  }
}

module.exports = new VoucherRepository();
