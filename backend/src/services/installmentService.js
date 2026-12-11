const AppError = require('../utils/AppError');
const productRepository = require('../repositories/productRepository');
const installmentRequestRepository = require('../repositories/installmentRequestRepository');
const { normalizeVietnamesePhone } = require('../utils/phone');
const { findVariant, hasVariants, variantLabel } = require('../utils/productVariants');
const { INSTALLMENT_STATUSES, installmentEstimate } = require('../utils/installment');

class InstallmentService {
  // Saves a call-back request. The price comes from the catalogue, never from the browser.
  async create(payload, user = null) {
    const product = await productRepository.findById(payload.productId);
    if (!product || product.status !== 'active') throw new AppError('Sản phẩm hiện không còn kinh doanh', 404);

    let variant = null;
    if (hasVariants(product)) {
      variant = payload.variantId ? findVariant(product, payload.variantId) : (product.variants.length === 1 ? product.variants[0] : null);
      if (!variant) throw new AppError('Vui lòng chọn phiên bản muốn tư vấn trả góp', 422);
    }
    const phone = normalizeVietnamesePhone(payload.phone);
    if (!phone) throw new AppError('Số điện thoại không hợp lệ', 422);

    const price = Number(variant ? variant.price : product.price) || 0;
    const downPaymentPercent = Number(payload.downPaymentPercent);
    const months = Number(payload.months);
    const duplicate = await installmentRequestRepository.findOpenDuplicate({
      productId: product.id, variantId: variant?.id || null, phone,
    });
    if (duplicate) return { ...duplicate, alreadyRequested: true };

    const created = await installmentRequestRepository.create({
      productId: product.id,
      productName: product.name,
      variantId: variant?.id || null,
      variantLabel: variantLabel(variant),
      price,
      downPaymentPercent,
      months,
      monthlyEstimate: installmentEstimate(price, downPaymentPercent, months).monthly,
      fullName: String(payload.fullName).trim(),
      phone,
      email: String(payload.email || '').trim().toLowerCase(),
      note: String(payload.note || '').trim(),
      userId: user?.id || null,
    });
    return { ...created, alreadyRequested: false };
  }

  async listAdmin(status = '') {
    return installmentRequestRepository.listAdmin(INSTALLMENT_STATUSES.includes(status) ? status : '');
  }

  async update(id, { status, adminNote }) {
    const current = await installmentRequestRepository.findById(id);
    if (!current) throw new AppError('Không tìm thấy yêu cầu tư vấn', 404);
    const changes = {};
    if (status !== undefined) {
      changes.status = status;
      if (status === 'contacted' && !current.contactedAt) changes.contactedAt = new Date();
    }
    if (adminNote !== undefined) changes.adminNote = String(adminNote).trim();
    return installmentRequestRepository.update(id, changes);
  }
}

module.exports = new InstallmentService();
