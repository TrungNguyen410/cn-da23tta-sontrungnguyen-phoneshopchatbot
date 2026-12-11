const AppError = require('../utils/AppError');
const accessoryRepository = require('../repositories/accessoryRepository');
const productRepository = require('../repositories/productRepository');
const stockAlertRepository = require('../repositories/stockAlertRepository');
const notificationService = require('./notificationService');
const { findVariant, hasVariants, variantLabel } = require('../utils/productVariants');

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const repositoryFor = (itemType) => (itemType === 'accessory' ? accessoryRepository : productRepository);
const pathFor = (itemType, id) => (itemType === 'accessory' ? `/accessories/${id}` : `/products/${id}`);

// Stock that matters for an alert: the version's when one was chosen, else the item's.
const stockOf = (item, variantId) => {
  const variant = variantId ? findVariant(item, variantId) : null;
  return variant ? Number(variant.stock) || 0 : Number(item.stock) || 0;
};

class StockAlertService {
  // Registers a "báo tôi khi có hàng" request. Only for items that are on sale but sold out:
  // something in stock can simply be bought.
  async subscribe({ itemType, itemId, variantId, email }, user = null) {
    const item = await repositoryFor(itemType).findById(itemId);
    if (!item || item.status !== 'active') throw new AppError('Sản phẩm hiện không còn kinh doanh', 404);

    let chosen = null;
    if (itemType === 'product' && hasVariants(item)) {
      chosen = variantId ? findVariant(item, variantId) : (item.variants.length === 1 ? item.variants[0] : null);
      if (!chosen) throw new AppError('Vui lòng chọn phiên bản muốn nhận thông báo', 422);
    }
    if (stockOf(item, chosen?.id) > 0) {
      throw new AppError('Sản phẩm đang còn hàng, bạn có thể đặt mua ngay', 400);
    }

    const owner = user?.id
      ? { userId: user.id, email: '' }
      : { userId: null, email: String(email || '').trim().toLowerCase() };
    if (!owner.userId && !EMAIL_PATTERN.test(owner.email)) {
      throw new AppError('Vui lòng nhập email để nhận thông báo khi có hàng', 422);
    }

    const alert = { itemType, itemId: item.id, variantId: chosen?.id || null, ...owner };
    const existing = await stockAlertRepository.findDuplicate(alert);
    if (existing) return { subscribed: true, alreadySubscribed: true };
    await stockAlertRepository.create(alert);
    return { subscribed: true, alreadySubscribed: false };
  }

  // Tells everyone waiting for this item (or one of its versions) that is back in stock.
  // Never throws: it runs after stock changes that are already saved.
  async notifyIfAvailable(itemType, itemId) {
    try {
      const waiting = await stockAlertRepository.findWaiting(itemType, itemId);
      if (!waiting.length) return 0;
      const item = await repositoryFor(itemType).findById(itemId);
      if (!item || item.status !== 'active') return 0;

      const ready = waiting.filter((alert) => stockOf(item, alert.variantId) > 0);
      for (const alert of ready) {
        const label = variantLabel(findVariant(item, alert.variantId));
        await notificationService.notify({
          userId: alert.userId,
          email: alert.email || undefined,
          type: 'stock',
          title: `${item.name}${label ? ` (${label})` : ''} đã có hàng trở lại`,
          message: 'Sản phẩm bạn đăng ký nhận tin đã về hàng tại PhoneShopAI. Số lượng có hạn, bạn đặt mua sớm nhé.',
          link: pathFor(itemType, item.id),
        });
      }
      await stockAlertRepository.markNotified(ready.map((alert) => alert.id));
      return ready.length;
    } catch (error) {
      console.error('Could not send back-in-stock notices:', error.message);
      return 0;
    }
  }

  // After stock was returned by a cancelled order.
  async notifyForItems(items = []) {
    const seen = new Set();
    for (const item of items) {
      const itemType = item.type === 'accessory' || item.accessoryId ? 'accessory' : 'product';
      const itemId = itemType === 'accessory' ? item.accessoryId || item.id : item.productId || item.id;
      const key = `${itemType}:${itemId}`;
      if (!itemId || seen.has(key)) continue;
      seen.add(key);
      await this.notifyIfAvailable(itemType, itemId);
    }
  }

  // Most-wanted sold-out items for the admin dashboard.
  async waitingSummary(limit = 10) {
    const groups = await stockAlertRepository.countWaitingByItem(limit);
    return Promise.all(groups.map(async ({ _id: key, waiting }) => {
      const item = await repositoryFor(key.itemType).findById(key.itemId);
      const label = variantLabel(item ? findVariant(item, key.variantId) : null);
      return {
        itemType: key.itemType,
        itemId: key.itemId,
        variantId: key.variantId,
        name: item?.name || '(đã xoá)',
        variantLabel: label,
        stock: item ? stockOf(item, key.variantId) : 0,
        waiting,
      };
    }));
  }
}

module.exports = new StockAlertService();
