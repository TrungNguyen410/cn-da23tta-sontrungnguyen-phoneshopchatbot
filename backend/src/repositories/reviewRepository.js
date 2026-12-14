const BaseRepository = require('./baseRepository');
const Review = require('../models/Review');

class ReviewRepository extends BaseRepository {
  constructor() {
    super(Review);
  }

  async findByUserAndTarget(userId, { productId = 'general', accessoryId = null } = {}) {
    return Review.findOne({
      userId,
      productId,
      accessoryId,
      isDeleted: false,
    });
  }

  // Average and count of the approved, not deleted reviews of one phone or accessory.
  async summarizeApproved({ productId = null, accessoryId = null }) {
    const match = { status: 'approved', isDeleted: false };
    if (accessoryId) match.accessoryId = accessoryId;
    else match.productId = productId;
    const [row] = await Review.aggregate([
      { $match: match },
      { $group: { _id: null, average: { $avg: '$rating' }, count: { $sum: 1 } } },
    ]);
    return { average: row ? row.average : 0, count: row ? row.count : 0 };
  }
}

module.exports = new ReviewRepository();
