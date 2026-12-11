import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import ProductDetail from './ProductDetail';

vi.mock('../api/productApi', () => ({
  productApi: {
    getById: vi.fn().mockResolvedValue({
      id: 'p1', name: 'Promo Phone', slug: 'promo-phone', status: 'active', price: 10000000, oldPrice: 0, stock: 3,
      image: '', images: [], brand: 'Test', chip: 'Chip', ram: '8GB', storage: '256GB', screen: '6.1 inch', battery: '4000 mAh',
      camera: '48MP', description: 'Mô tả', specifications: {}, rating: 0, reviewCount: 0,
    }),
    getAll: vi.fn().mockResolvedValue([]),
    list: vi.fn().mockResolvedValue({ items: [] }),
  },
}));
vi.mock('../api/accessoryApi', () => ({ accessoryApi: { getAll: vi.fn().mockResolvedValue([]), list: vi.fn().mockResolvedValue({ items: [] }) } }));
vi.mock('../hooks/useAuth', () => ({ useAuth: () => ({ isAuthenticated: false, user: null }) }));
vi.mock('../hooks/useCart', () => ({ useCart: () => ({ addToCart: vi.fn() }) }));
vi.mock('../hooks/useStoreSettings', () => ({
  useStoreSettings: () => ({ freeShippingRadiusKm: 5, freeShippingThreshold: 10000000, address: '123 Nguyễn Huệ' }),
}));
vi.mock('../components/product/ProductViewer', () => ({ default: () => null }));
vi.mock('../components/product/ProductReview', () => ({ default: () => null }));
vi.mock('../components/product/RecentlyViewed', () => ({ default: () => null }));

describe('ProductDetail benefits box', () => {
  afterEach(cleanup);

  it('lists only benefits the shop really offers', async () => {
    render(
      <MemoryRouter initialEntries={['/products/p1']}>
        <Routes><Route path="/products/:id" element={<ProductDetail />} /></Routes>
      </MemoryRouter>,
    );
    expect(await screen.findByText('Quyền lợi khi mua tại PhoneShopAI')).toBeInTheDocument();
    expect(screen.getByText(/Miễn phí giao hàng trong 5 km quanh cửa hàng hoặc đơn từ 10.000.000/)).toBeInTheDocument();
    expect(screen.queryByText(/Giảm thêm 200.000đ|bảo hành mở rộng|Miễn phí giao hàng toàn quốc/)).not.toBeInTheDocument();
  });
});
