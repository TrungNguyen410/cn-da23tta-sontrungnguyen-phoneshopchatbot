import { USE_MOCK } from '../utils/constants';
import { mockDb } from '../mock/mockDb';
import axiosClient from './axiosClient';
import { reviewStatsFor } from '../utils/reviewStats';

// Mock mode keeps the reviewed item's stars in sync, as reviewService does on the backend.
const refreshMockRating = async (review) => {
  if (!review) return;
  const isStoreReview = !review.accessoryId && (!review.productId || review.productId === 'general');
  if (isStoreReview) return;
  const reviews = await mockDb.list('reviews');
  const target = review.accessoryId ? { accessoryId: review.accessoryId } : { productId: review.productId };
  const collection = review.accessoryId ? 'accessories' : 'products';
  await mockDb.save(collection, { id: review.accessoryId || review.productId, ...reviewStatsFor(reviews, target) });
};

const moderateMock = async (id, change) => {
  const before = (await mockDb.list('reviews')).find((review) => review.id === id);
  const result = change ? await mockDb.save('reviews', { id, ...change }) : await mockDb.remove('reviews', id);
  await refreshMockRating(before);
  return result;
};

export const reviewApi = {
  getAll: async () => {
    if (!USE_MOCK) return axiosClient.get('/reviews');
    return (await mockDb.list('reviews')).filter((review) => review.status === 'approved');
  },
  getByProduct: async (productId) => {
    if (!USE_MOCK) return axiosClient.get(`/reviews/product/${productId}`);
    const reviews = await mockDb.list('reviews');
    return reviews.filter((review) => review.productId === productId && review.status === 'approved');
  },
  getByAccessory: async (accessoryId) => {
    if (!USE_MOCK) return axiosClient.get(`/reviews/accessory/${accessoryId}`);
    const reviews = await mockDb.list('reviews');
    return reviews.filter((review) => review.accessoryId === accessoryId && review.status === 'approved');
  },
  create: (payload) => (USE_MOCK ? mockDb.save('reviews', payload) : axiosClient.post('/reviews', payload)),
  getAllAdmin: () => (USE_MOCK ? mockDb.list('reviews') : axiosClient.get('/admin/reviews')),
  approve: (id) =>
    USE_MOCK ? moderateMock(id, { status: 'approved' }) : axiosClient.put(`/admin/reviews/${id}/approve`),
  reject: (id) =>
    USE_MOCK ? moderateMock(id, { status: 'rejected' }) : axiosClient.put(`/admin/reviews/${id}/reject`),
  remove: (id) => (USE_MOCK ? moderateMock(id) : axiosClient.delete(`/admin/reviews/${id}`)),
};
