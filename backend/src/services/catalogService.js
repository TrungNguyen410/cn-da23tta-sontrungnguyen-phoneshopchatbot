const AppError = require('../utils/AppError');
const { buildRegex, parsePagination } = require('../utils/query');
const { editedStock, hasVariants, mergeVariantEdits, normalizeVariants, variantTotals } = require('../utils/productVariants');
const stockAlertService = require('./stockAlertService');

// Orders can touch an item while the admin saves it; read it again and retry this many times.
const SAVE_ATTEMPTS = 5;

const sortMap = {
  newest: { createdAt: -1 },
  'price-asc': { price: 1 },
  'price-desc': { price: -1 },
  'best-selling': { sold: -1 },
  rating: { rating: -1 },
};

class CatalogService {
  constructor(repository, { brandRepository, categoryRepository, supportsVariants = false, itemType = null } = {}) {
    this.repository = repository;
    this.itemType = itemType;
    this.supportsVariants = supportsVariants;
    this.brandRepository = brandRepository;
    this.categoryRepository = categoryRepository;
  }

  async taxonomyId(repository, name) {
    if (!repository || !name) return undefined;
    return (await repository.findAll({ name }))[0]?.id;
  }

  async taxonomyIdsMatching(repository, keyword) {
    if (!repository || !keyword) return [];
    return (await repository.findAll({ name: buildRegex(keyword) })).map((item) => item.id);
  }

  async buildFilter(query = {}) {
    const filter = {};
    const keyword = query.q || query.search || query.keyword;
    if (keyword) {
      const [brandIds, categoryIds] = await Promise.all([
        this.taxonomyIdsMatching(this.brandRepository, keyword),
        this.taxonomyIdsMatching(this.categoryRepository, keyword),
      ]);
      filter.$or = [
        { name: buildRegex(keyword) },
        ...(brandIds.length ? [{ brandId: { $in: brandIds } }] : []),
        ...(categoryIds.length ? [{ categoryId: { $in: categoryIds } }] : []),
      ];
    }
    if (query.brand) filter.brandId = (await this.taxonomyId(this.brandRepository, query.brand)) || '__no-match__';
    if (query.category) filter.categoryId = (await this.taxonomyId(this.categoryRepository, query.category)) || '__no-match__';
    if (query.status) filter.status = query.status;
    return filter;
  }

  async denormalize(items) {
    if (!items) return items;
    const list = Array.isArray(items) ? items : [items];
    const brandIds = [...new Set(list.map((item) => item.brandId).filter(Boolean))];
    const categoryIds = [...new Set(list.map((item) => item.categoryId).filter(Boolean))];
    const [brands, categories] = await Promise.all([
      Promise.all(brandIds.map((id) => this.brandRepository.findById(id))),
      Promise.all(categoryIds.map((id) => this.categoryRepository.findById(id))),
    ]);
    const brandMap = new Map(brands.filter(Boolean).map((item) => [item.id, item.name]));
    const categoryMap = new Map(categories.filter(Boolean).map((item) => [item.id, item.name]));
    const result = list.map((item) => ({ ...item, brand: brandMap.get(item.brandId) || '', category: categoryMap.get(item.categoryId) || '' }));
    return Array.isArray(items) ? result : result[0];
  }

  async list(query = {}) {
    const filter = await this.buildFilter(query);
    const pagination = parsePagination(query);
    const sort = sortMap[query.sort] || sortMap.newest;
    if (!pagination) return this.denormalize(await this.repository.findAll(filter, { sort }));
    const skip = (pagination.page - 1) * pagination.limit;
    const [rawItems, total] = await Promise.all([
      this.repository.findAll(filter, { sort, skip, limit: pagination.limit }),
      this.repository.count(filter),
    ]);
    return { items: await this.denormalize(rawItems), pagination: { ...pagination, total, totalPages: Math.ceil(total / pagination.limit) } };
  }

  async listPublic(query = {}) {
    return this.list({ ...query, status: 'active' });
  }

  async getById(id) {
    const item = await this.repository.findById(id);
    if (!item) throw new AppError('Không tìm thấy dữ liệu yêu cầu', 404);
    return this.denormalize(item);
  }

  async getPublicById(id) {
    const item = await this.repository.findOne({ _id: id, status: 'active' });
    if (!item) throw new AppError('Không tìm thấy dữ liệu yêu cầu', 404);
    return this.denormalize(item);
  }

  normalizeImages(payload) {
    if (!Object.hasOwn(payload, 'images')) return payload;
    const images = [...new Set((payload.images || []).filter(Boolean))].slice(0, 5);
    return { ...payload, images, image: images[0] || payload.image || '' };
  }

  // Versions only exist on phones (products). When the admin sends them, the product-level price
  // and stock are recomputed from them; when a product already has versions and the admin edits
  // other fields, a stray price/stock in the payload must not overwrite the computed summaries.
  async applyVariants({ baseStock, ...fields }, existing = null) {
    const payload = existing && Object.hasOwn(fields, 'stock')
      ? { ...fields, stock: editedStock(fields.stock, baseStock, existing.stock) }
      : fields;
    if (!this.supportsVariants) {
      const { variants: _ignored, ...rest } = payload;
      return rest;
    }
    if (Array.isArray(payload.variants)) {
      const variants = existing
        ? mergeVariantEdits(payload.variants, existing.variants)
        : normalizeVariants(payload.variants);
      return { ...payload, variants, ...variantTotals(variants) };
    }
    if (hasVariants(existing)) {
      const { price: _price, oldPrice: _oldPrice, discountPercent: _discount, stock: _stock, sold: _sold, ...rest } = payload;
      return rest;
    }
    return payload;
  }

  async create(payload) {
    const data = await this.applyVariants(this.normalizeImages(payload));
    return this.denormalize(await this.repository.create(data));
  }

  async update(id, payload) {
    let saved = null;
    for (let attempt = 0; attempt < SAVE_ATTEMPTS && !saved; attempt += 1) {
      const existing = await this.repository.findById(id);
      if (!existing) throw new AppError('Không tìm thấy dữ liệu yêu cầu', 404);
      const data = await this.applyVariants(this.normalizeImages(payload), existing);
      saved = await this.repository.updateIfUnchanged(id, existing, data);
    }
    if (!saved) throw new AppError('Mặt hàng đang có đơn đặt liên tục, vui lòng lưu lại sau ít giây', 409);
    const updated = await this.denormalize(saved);
    // Restocked by the admin: tell customers waiting for it ("báo tôi khi có hàng").
    if (this.itemType && updated) await stockAlertService.notifyIfAvailable(this.itemType, id);
    return updated;
  }
  async remove(id) { return this.repository.softDelete(id); }
}

module.exports = CatalogService;
