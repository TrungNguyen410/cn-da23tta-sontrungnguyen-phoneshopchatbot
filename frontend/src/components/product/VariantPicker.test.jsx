import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { normalizeVariants } from '../../utils/productVariants';
import VariantPicker from './VariantPicker';

const product = {
  id: 'p1',
  variants: normalizeVariants([
    { storage: '256GB', color: 'Đen', price: 30990000, stock: 2 },
    { storage: '256GB', color: 'Trắng', price: 30990000, stock: 0 },
    { storage: '512GB', color: 'Trắng', price: 37990000, stock: 1 },
    { storage: '512GB', color: 'Đen', price: 38990000, stock: 0 },
  ]),
};

describe('VariantPicker', () => {
  afterEach(cleanup);

  it('shows each memory with its lowest price and the colours of the chosen memory', () => {
    render(<VariantPicker product={product} value={product.variants[0]} onChange={vi.fn()} />);

    expect(screen.getByRole('button', { name: /256GB/ })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('button', { name: /512GB/ })).toHaveTextContent('37.990.000');
    expect(screen.getByText('Màu sắc: Đen')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Trắng/ })).toHaveTextContent('Hết hàng');
  });

  it('switches memory to a version in stock, keeping the colour when possible', () => {
    const onChange = vi.fn();
    render(<VariantPicker product={product} value={product.variants[0]} onChange={onChange} />);

    fireEvent.click(screen.getByRole('button', { name: /512GB/ }));

    expect(onChange).toHaveBeenCalledWith(expect.objectContaining({ storage: '512GB', color: 'Trắng' }));
  });
});
