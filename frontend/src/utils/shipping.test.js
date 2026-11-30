import { describe, expect, it } from 'vitest';
import { getShippingQuote, SHIPPING_PROVINCES } from './shipping';

describe('shipping quotes', () => {
  it('uses the 34 current province-level administrative units', () => {
    expect(SHIPPING_PROVINCES).toHaveLength(34);
    expect(new Set(SHIPPING_PROVINCES).size).toBe(34);
  });

  it('ships free near the store and charges the flat fee elsewhere (mock estimate)', () => {
    const settings = { address: '123 Nguyễn Huệ, TP. Hồ Chí Minh' };
    expect(getShippingQuote({ province: 'TP. Hồ Chí Minh', subtotal: 1000000, settings })).toMatchObject({ fee: 0, inZone: true });
    expect(getShippingQuote({ province: 'Hà Nội', subtotal: 1000000, settings }).fee).toBe(40000);
    expect(getShippingQuote({ province: 'An Giang', subtotal: 10000000, settings }).fee).toBe(0);
  });

  it('follows the store address, flat fee and threshold settings', () => {
    const settings = { address: 'Ninh Kiều, Cần Thơ', provinceShippingFee: 35000, freeShippingThreshold: 5000000 };
    expect(getShippingQuote({ province: 'Cần Thơ', subtotal: 1000000, settings }).fee).toBe(0);
    expect(getShippingQuote({ province: 'TP. Hồ Chí Minh', subtotal: 1000000, settings }).fee).toBe(35000);
    expect(getShippingQuote({ province: 'TP. Hồ Chí Minh', subtotal: 5000000, settings }).fee).toBe(0);
  });
});
