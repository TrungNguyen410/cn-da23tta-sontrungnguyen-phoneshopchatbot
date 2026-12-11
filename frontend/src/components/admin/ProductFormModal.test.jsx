import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { adminApi } from '../../api/adminApi';
import ProductFormModal from './ProductFormModal';

vi.mock('../../api/adminApi', () => ({ adminApi: {
  brands: { getAll: vi.fn() },
  categories: { getAll: vi.fn() },
} }));

describe('ProductFormModal', () => {
  it('submits selected taxonomy ids', async () => {
    adminApi.brands.getAll.mockResolvedValue([{ id: 'brand-1', name: 'Apple', active: true }]);
    adminApi.categories.getAll.mockResolvedValue([{ id: 'category-1', name: 'Điện thoại', active: true }]);
    const onSubmit = vi.fn();
    render(<ProductFormModal open kind="product" onClose={vi.fn()} onSubmit={onSubmit} />);
    await waitFor(() => expect(screen.getByRole('option', { name: 'Apple' })).toBeInTheDocument());
    fireEvent.change(screen.getByLabelText(/tên sản phẩm/i), { target: { value: 'iPhone Test' } });
    fireEvent.change(screen.getByLabelText(/thương hiệu/i), { target: { value: 'brand-1' } });
    fireEvent.change(screen.getByLabelText(/danh mục/i), { target: { value: 'category-1' } });
    fireEvent.change(screen.getByLabelText(/giá bán/i), { target: { value: '1000000' } });
    fireEvent.change(screen.getByLabelText(/mô tả/i), { target: { value: 'Test' } });
    fireEvent.click(screen.getByRole('button', { name: 'Thêm mới' }));
    expect(onSubmit).toHaveBeenCalledWith(expect.objectContaining({ brandId: 'brand-1', categoryId: 'category-1' }));
  });
});

describe('ProductFormModal versions', () => {
  it('sends the versions and the price and stock computed from them', async () => {
    cleanup();
    adminApi.brands.getAll.mockResolvedValue([{ id: 'brand-1', name: 'Apple', active: true }]);
    adminApi.categories.getAll.mockResolvedValue([{ id: 'category-1', name: 'Điện thoại', active: true }]);
    const onSubmit = vi.fn();
    render(<ProductFormModal open kind="product" onClose={vi.fn()} onSubmit={onSubmit} />);
    await waitFor(() => expect(screen.getByRole('option', { name: 'Apple' })).toBeInTheDocument());
    fireEvent.change(screen.getByLabelText(/tên sản phẩm/i), { target: { value: 'iPhone 15' } });
    fireEvent.change(screen.getByLabelText(/thương hiệu/i), { target: { value: 'brand-1' } });
    fireEvent.change(screen.getByLabelText(/danh mục/i), { target: { value: 'category-1' } });
    fireEvent.change(screen.getByLabelText(/mô tả/i), { target: { value: 'Test' } });

    fireEvent.click(screen.getByRole('button', { name: /thêm phiên bản/i }));
    fireEvent.click(screen.getByRole('button', { name: /thêm phiên bản/i }));
    expect(screen.queryByLabelText(/^giá bán \*/i)).not.toBeInTheDocument();
    [['128GB', '21990000', '22990000', '3'], ['256GB', '24990000', '25990000', '2']].forEach(([storage, price, oldPrice, stock], index) => {
      fireEvent.change(screen.getByLabelText(`Dung lượng phiên bản ${index + 1}`), { target: { value: storage } });
      fireEvent.change(screen.getByLabelText(`Màu phiên bản ${index + 1}`), { target: { value: 'Đen' } });
      fireEvent.change(screen.getByLabelText(`Giá bán phiên bản ${index + 1}`), { target: { value: price } });
      fireEvent.change(screen.getByLabelText(`Giá gốc phiên bản ${index + 1}`), { target: { value: oldPrice } });
      fireEvent.change(screen.getByLabelText(`Tồn kho phiên bản ${index + 1}`), { target: { value: stock } });
    });
    fireEvent.click(screen.getByRole('button', { name: 'Thêm mới' }));

    expect(onSubmit).toHaveBeenCalledWith(expect.objectContaining({
      price: 21990000,
      oldPrice: 22990000,
      stock: 5,
      storage: '128GB / 256GB',
      variants: [
        expect.objectContaining({ id: '128gb-den', price: 21990000, stock: 3 }),
        expect.objectContaining({ id: '256gb-den', price: 24990000, stock: 2 }),
      ],
    }));
  });
});
