const BaseRepository = require('./baseRepository');

const toResource = (doc) => (doc && typeof doc.toJSON === 'function' ? doc.toJSON() : doc);

// Shared stock handling for sellable catalog items (products and accessories).
class StockedRepository extends BaseRepository {
  // Names of the items on sale, from which the chatbot learns the models customers may name.
  activeNames() {
    return this.model.distinct('name', { status: 'active', isDeleted: false });
  }

  async findOne(filter = {}) {
    const doc = await this.model.findOne({ ...filter, isDeleted: false });
    return toResource(doc);
  }

  // Saves an admin edit only if no order or other edit touched the item since `seen` was read;
  // returns null otherwise so the caller can read it again.
  async updateIfUnchanged(id, seen, payload) {
    // Records written before a field existed read as 0 but hold nothing.
    const count = (value) => value || { $in: [0, null] };
    const doc = await this.model.findOneAndUpdate(
      { _id: id, isDeleted: false, stock: count(seen.stock), sold: count(seen.sold), updatedAt: seen.updatedAt ?? null },
      payload,
      { returnDocument: 'after', runValidators: true },
    );
    return toResource(doc);
  }

  // Atomically takes `quantity` out of stock; returns null when the item is unavailable or short.
  // With a variantId the version's stock is checked and both it and the product total move together.
  async reserveStock(id, quantity, session, variantId = null) {
    const filter = { _id: id, isDeleted: false, status: 'active', stock: { $gte: quantity } };
    const change = { stock: -quantity, sold: quantity };
    if (variantId) {
      filter.variants = { $elemMatch: { id: variantId, stock: { $gte: quantity } } };
      change['variants.$.stock'] = -quantity;
      change['variants.$.sold'] = quantity;
    }
    const doc = await this.model.findOneAndUpdate(
      filter,
      { $inc: change },
      { returnDocument: 'after', runValidators: true, session },
    );
    return toResource(doc);
  }

  // Hands out a replacement unit for an exchange: stock goes down but it is not a new sale.
  async takeStock(id, quantity, session, variantId = null) {
    const filter = { _id: id, isDeleted: false, stock: { $gte: quantity } };
    const change = { stock: -quantity };
    if (variantId) {
      filter.variants = { $elemMatch: { id: variantId, stock: { $gte: quantity } } };
      change['variants.$.stock'] = -quantity;
    }
    const doc = await this.model.findOneAndUpdate(filter, { $inc: change }, { returnDocument: 'after', session });
    return toResource(doc);
  }

  async findTopSelling(limit = 5) {
    return this.findAll({}, { sort: { sold: -1, createdAt: -1 }, limit });
  }

  // Items still on sale whose stock has fallen to the warning threshold or below.
  async findLowStock(threshold, limit) {
    const filter = { status: 'active', stock: { $lte: threshold } };
    const [items, total] = await Promise.all([
      this.findAll(filter, { sort: { stock: 1, name: 1 }, limit }),
      this.count(filter),
    ]);
    return { items, total };
  }

  // Puts stock back. If the version was removed meanwhile, only the product total is restored.
  async releaseStock(id, quantity, session, variantId = null) {
    if (variantId) {
      const result = await this.model.updateOne(
        { _id: id, 'variants.id': variantId },
        { $inc: { stock: quantity, sold: -quantity, 'variants.$.stock': quantity, 'variants.$.sold': -quantity } },
        { session },
      );
      if (result.matchedCount) return;
    }
    await this.model.updateOne(
      { _id: id },
      { $inc: { stock: quantity, sold: -quantity } },
      { session },
    );
  }
}

module.exports = StockedRepository;
