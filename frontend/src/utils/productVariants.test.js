import { describe, expect, it } from 'vitest';
import { mockProducts } from '../mock/mockProducts';
import {
  cartLineId,
  colorOptions,
  defaultVariant,
  hasChoice,
  memoryOptions,
  normalizeVariants,
  variantLabel,
  variantTotals,
} from './productVariants';

const phone = {
  id: 'p1',
  variants: normalizeVariants([
    { storage: '256GB', color: 'Đen', price: 30990000, oldPrice: 34990000, stock: 0 },
    { storage: '256GB', color: 'Trắng', price: 30990000, oldPrice: 34990000, stock: 2 },
    { storage: '512GB', color: 'Đen', price: 37990000, oldPrice: 40990000, stock: 1 },
  ]),
};

describe('product versions', () => {
  it('labels, groups and summarises versions like the backend', () => {
    expect(variantLabel({ ram: '16GB', storage: '512GB', color: 'Bạc' })).toBe('16GB/512GB · Bạc');
    expect(memoryOptions(phone)).toEqual(['256GB', '512GB']);
    expect(colorOptions(phone, '512GB')).toEqual(['Đen']);
    expect(variantTotals(phone.variants)).toMatchObject({ price: 30990000, oldPrice: 34990000, discountPercent: 11, stock: 3, storage: '256GB / 512GB' });
    expect(phone.variants.map((variant) => variant.id)).toEqual(['256gb-den', '256gb-trang', '512gb-den']);
  });

  it('defaults to the cheapest version in stock and keys cart lines per version', () => {
    expect(defaultVariant(phone).id).toBe('256gb-trang');
    expect(hasChoice(phone)).toBe(true);
    expect(cartLineId('p1', '512gb-den')).toBe('p1:512gb-den');
    expect(cartLineId('p1')).toBe('p1');
  });

  it('gives the mock catalogue the sourced versions and keeps other phones single', () => {
    const ip16 = mockProducts.find((item) => item.name === 'iPhone 16 Pro Max');
    expect(ip16.variants).toHaveLength(12);
    expect(ip16.price).toBe(30990000);
    expect(ip16.stock).toBe(ip16.variants.reduce((sum, variant) => sum + variant.stock, 0));
    expect(mockProducts.find((item) => item.name === 'vivo X200 Pro').variants).toBeUndefined();
  });
});
