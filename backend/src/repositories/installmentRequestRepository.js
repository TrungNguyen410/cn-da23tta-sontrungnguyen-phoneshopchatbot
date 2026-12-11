const BaseRepository = require('./baseRepository');
const InstallmentRequest = require('../models/InstallmentRequest');

class InstallmentRequestRepository extends BaseRepository {
  async listAdmin(status = '') {
    return this.findAll(status ? { status } : {}, { sort: { createdAt: -1 }, limit: 200 });
  }

  // The same phone already waiting for a call about the same phone version.
  async findOpenDuplicate({ productId, variantId, phone }) {
    const doc = await this.model.findOne({
      productId, variantId: variantId || null, phone, status: 'new', isDeleted: false,
    });
    return doc ? doc.toJSON() : null;
  }
}

module.exports = new InstallmentRequestRepository(InstallmentRequest);
