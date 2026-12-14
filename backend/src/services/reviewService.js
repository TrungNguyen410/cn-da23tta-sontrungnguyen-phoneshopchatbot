const AppError = require('../utils/AppError');
const reviewRepository = require('../repositories/reviewRepository');
const orderRepository = require('../repositories/orderRepository');
const accessoryRepository = require('../repositories/accessoryRepository');
const productRepository = require('../repositories/productRepository');
const pick = require('../utils/pick');

const GENERAL_TARGET = 'general';
const reviewCreateFields = ['productId', 'accessoryId', 'rating', 'comment', 'images'];
const reviewUpdateFields = ['rating', 'comment', 'images', 'status'];

class ReviewService {
  async listPublic() {
    return reviewRepository.findAll({ status: 'approved' }, { sort: { createdAt: -1 } });
  }

  async listAdmin() {
    return reviewRepository.findAll({}, { sort: { createdAt: -1 } });
  }

  async getByProduct(productId) {
    return reviewRepository.findAll({ productId, status: 'approved' }, { sort: { createdAt: -1 } });
  }

  async getByAccessory(accessoryId) {
    return reviewRepository.findAll({ accessoryId, status: 'approved' }, { sort: { createdAt: -1 } });
  }

  async create(payload, user) {
    const dto = pick(payload, reviewCreateFields);
    const userId = user?.id;
    const productId = dto.productId || GENERAL_TARGET;
    const accessoryId = dto.accessoryId || null;
    // A store review (from /reviews) has no phone or accessory behind it.
    const isStoreReview = !accessoryId && productId === GENERAL_TARGET;
    if (!isStoreReview) {
      const target = accessoryId
        ? await accessoryRepository.findById(accessoryId)
        : await productRepository.findById(productId);
      if (!target || target.isDeleted || target.status !== 'active') {
        throw new AppError('Sản phẩm đánh giá không tồn tại', 404);
      }
    }
    let verifiedPurchase = false;
    const orders = await orderRepository.findAll({ userId }, { sort: { createdAt: -1 } });
    verifiedPurchase = orders.some((order) =>
      ['delivered', 'completed'].includes(order.status)
      && order.items.some((item) =>
        isStoreReview
        || (accessoryId && item.accessoryId === accessoryId)
        || (!accessoryId && item.productId === productId)),
    );
    const existingReview = await reviewRepository.findByUserAndTarget(userId, { productId, accessoryId });
    if (existingReview) {
      throw new AppError('Bạn đã đánh giá mặt hàng này rồi', 409);
    }

    try {
      return await reviewRepository.create({
        ...dto,
        userId,
        userName: user?.fullName,
        productId,
        accessoryId,
        images: Array.isArray(dto.images) ? dto.images.slice(0, 5) : [],
        verifiedPurchase,
        status: 'pending',
      });
    } catch (error) {
      if (error?.code === 11000) {
        throw new AppError('Bạn đã đánh giá mặt hàng này rồi', 409);
      }
      throw error;
    }
  }

  async update(id, payload) {
    const dto = pick(payload, reviewUpdateFields);
    if (Object.keys(dto).length === 0) throw new AppError('Dữ liệu cập nhật không hợp lệ', 422);
    const review = await reviewRepository.update(id, dto);
    await this.refreshTargetRating(review);
    return review;
  }

  async approve(id) {
    const review = await reviewRepository.update(id, { status: 'approved' });
    await this.refreshTargetRating(review);
    return review;
  }

  async reject(id) {
    const review = await reviewRepository.update(id, { status: 'rejected' });
    await this.refreshTargetRating(review);
    return review;
  }

  async remove(id) {
    const review = await reviewRepository.findById(id);
    if (!review) throw new AppError('Không tìm thấy đánh giá', 404);
    const removed = await reviewRepository.softDelete(id);
    await this.refreshTargetRating(review);
    return removed;
  }

  // The stars shown on a phone or accessory are the average of its approved reviews.
  async refreshTargetRating(review) {
    if (!review) return;
    const accessoryId = review.accessoryId || null;
    const productId = review.productId || GENERAL_TARGET;
    if (!accessoryId && productId === GENERAL_TARGET) return;
    const { average, count } = await reviewRepository.summarizeApproved({ productId, accessoryId });
    const values = { rating: Math.round(average * 10) / 10, reviewCount: count };
    try {
      if (accessoryId) await accessoryRepository.update(accessoryId, values);
      else await productRepository.update(productId, values);
    } catch (error) {
      // A review of an item that was deleted later can still be moderated.
      if (error?.statusCode !== 404) throw error;
    }
  }
}

module.exports = new ReviewService();
