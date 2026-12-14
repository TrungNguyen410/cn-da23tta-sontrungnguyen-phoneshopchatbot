// Stars come only from approved reviews, as on the backend (reviewService.refreshTargetRating).
const isAccessoryReview = (review) => Boolean(review.accessoryId);

export const reviewStatsFor = (reviews, { productId = null, accessoryId = null }) => {
  const approved = reviews.filter((review) =>
    review.status === 'approved'
    && (accessoryId
      ? review.accessoryId === accessoryId
      : !isAccessoryReview(review) && review.productId === productId));
  if (!approved.length) return { rating: 0, reviewCount: 0 };
  const average = approved.reduce((sum, review) => sum + Number(review.rating || 0), 0) / approved.length;
  return { rating: Math.round(average * 10) / 10, reviewCount: approved.length };
};

export const withReviewStats = (items, reviews, kind) =>
  items.map((item) => ({
    ...item,
    ...reviewStatsFor(reviews, kind === 'accessory' ? { accessoryId: item.id } : { productId: item.id }),
  }));

export const hasReviews = (item) => Number(item?.reviewCount) > 0;

// "4.5 (12 đánh giá)" or "Chưa có đánh giá" for an item nobody has reviewed yet.
export const ratingLabel = (item) =>
  hasReviews(item) ? `${Number(item.rating).toFixed(1)} (${item.reviewCount} đánh giá)` : 'Chưa có đánh giá';
