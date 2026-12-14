// Vietnamese text for the demo categories and sample reviews. The first seed wrote them without
// accents or in English ("Sac", "Dong ho", "Great product quality..."). seed.js uses the new values;
// src/scripts/migrateVietnameseLabels.js rewrites databases seeded before the change.
const categoryLabels = {
  'category-1': { from: 'Dien thoai', name: 'Điện thoại', description: 'Điện thoại thông minh và máy cao cấp' },
  'category-2': { from: 'Tai nghe', name: 'Tai nghe', description: 'Tai nghe không dây và thiết bị âm thanh' },
  'category-3': { from: 'Sac', name: 'Sạc', description: 'Củ sạc và cáp sạc' },
  'category-4': { from: 'Dong ho', name: 'Đồng hồ', description: 'Đồng hồ thông minh và thiết bị đeo' },
  'category-5': { from: 'Phu kien', name: 'Phụ kiện', description: 'Phụ kiện khác' },
  'category-6': { from: 'Pin du phong', name: 'Pin dự phòng', description: 'Pin sạc dự phòng' },
};

const reviewerNames = {
  'Nguyen Minh Anh': 'Nguyễn Minh Anh',
  'Tran Hoang Nam': 'Trần Hoàng Nam',
};

const sampleReviewComments = {
  'review-1': { from: 'Great product quality and fast delivery.', comment: 'Máy đẹp, chất lượng tốt, giao hàng nhanh.' },
  'review-2': { from: 'Helpful staff and transparent warranty policy.', comment: 'Nhân viên tư vấn nhiệt tình, chính sách bảo hành rõ ràng.' },
  'review-3': { from: 'Good camera, waiting for admin approval.', comment: 'Camera chụp đẹp, pin dùng được cả ngày.' },
  'review-4': { from: 'Rejected review sample for moderation tests.', comment: 'Đánh giá mẫu bị từ chối để thử chức năng duyệt.' },
  'review-5': { from: 'Noise cancellation works very well.', comment: 'Chống ồn rất tốt, đeo lâu không đau tai.' },
};

const categoryName = (id) => categoryLabels[id].name;

module.exports = { categoryLabels, categoryName, reviewerNames, sampleReviewComments };
