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

describe('ProductFormModal editing', () => {
  const phone = {
    id: 'p1', name: 'iPhone 15', brandId: 'brand-1', brand: 'Apple', categoryId: 'category-1', category: 'Điện thoại',
    price: 21990000, oldPrice: 0, stock: 5, sold: 9, status: 'active', description: 'Mô tả',
    ram: '6GB', storage: '128GB / 256GB', screen: '6.1 inch', battery: '3349 mAh', camera: '48MP', chip: 'A16',
    image: 'a.png', images: ['a.png'],
    specifications: { Display: '6.1 inch', Battery: '3349 mAh (ghi chú)', Chip: 'A16', NFC: 'Có', SIM: '2 SIM', 'Camera trước': '12MP' },
    variants: [
      { id: 'a', storage: '128GB', color: 'Đen', price: 21990000, oldPrice: 0, stock: 3, sold: 5 },
      { id: 'b', storage: '256GB', color: 'Đen', price: 24990000, oldPrice: 0, stock: 2, sold: 4 },
    ],
  };
  const openForm = async (item, kind = 'product') => {
    cleanup();
    adminApi.brands.getAll.mockResolvedValue([{ id: 'brand-1', name: 'Apple', active: true }]);
    adminApi.categories.getAll.mockResolvedValue([{ id: 'category-1', name: 'Điện thoại', active: true }]);
    const onSubmit = vi.fn();
    render(<ProductFormModal open item={item} kind={kind} onClose={vi.fn()} onSubmit={onSubmit} />);
    await waitFor(() => expect(screen.getByRole('option', { name: 'Apple' })).toBeInTheDocument());
    return () => {
      fireEvent.click(screen.getByRole('button', { name: 'Lưu thay đổi' }));
      return onSubmit.mock.calls[0][0];
    };
  };

  it('shows the price range and stock of the versions at the top of the form', async () => {
    await openForm(phone);
    expect(screen.getByText(/21\.990\.000.*đến.*24\.990\.000/)).toBeInTheDocument();
    expect(screen.getByText(/2 phiên bản, tồn kho 5/)).toBeInTheDocument();
    expect(screen.getByLabelText('Giá bán phiên bản 1')).toHaveValue(21990000);
  });

  it('keeps every specification when only the description changes', async () => {
    const save = await openForm(phone);
    fireEvent.change(screen.getByLabelText(/mô tả/i), { target: { value: 'Mô tả mới' } });
    const payload = save();
    expect(payload.description).toBe('Mô tả mới');
    expect(payload.specifications).toEqual(phone.specifications);
  });

  it('changes only the specification that was edited, under its existing name', async () => {
    const save = await openForm(phone);
    fireEvent.change(screen.getByLabelText('Pin'), { target: { value: '4000 mAh' } });
    expect(save().specifications).toEqual({ ...phone.specifications, Battery: '4000 mAh' });
  });

  it('sends the stock shown when the form opened next to the stock typed', async () => {
    const save = await openForm(phone);
    fireEvent.change(screen.getByLabelText('Tồn kho phiên bản 1'), { target: { value: '13' } });
    const payload = save();
    expect(payload).toMatchObject({ baseStock: 5 });
    expect(payload.variants[0]).toMatchObject({ id: 'a', stock: 13, baseStock: 3 });
    expect(payload.variants[1]).toMatchObject({ id: 'b', stock: 2, baseStock: 2 });
  });

  it('does not add a warranty to an accessory that has none', async () => {
    const specifications = { Brand: 'Apple', 'Công suất': '20W' };
    const save = await openForm({ ...phone, variants: undefined, specifications }, 'accessory');
    expect(save().specifications).toEqual(specifications);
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
