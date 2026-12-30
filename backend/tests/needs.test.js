const { cheapestForNeed, needDetail, parseNeed, rankByNeed } = require('../src/utils/needs');
const { normalizeVi } = require('../src/utils/vietnamese');

const need = (text) => parseNeed(normalizeVi(text));

describe('parseNeed', () => {
  it.each([
    ['máy pin trâu trên 20 triệu', 'battery'],
    ['điện thoại pin khỏe dùng lâu', 'battery'],
    ['máy chụp ảnh đẹp', 'camera'],
    ['quay phim, selfie tốt', 'camera'],
    ['điện thoại chơi game mượt', 'gaming'],
    ['máy hiệu năng mạnh', 'gaming'],
    ['màn hình lớn để xem phim', 'big_screen'],
    ['máy nhỏ gọn cầm vừa tay', 'compact'],
  ])('reads "%s" as %s', (text, expected) => {
    expect(need(text)).toBe(expected);
  });

  it('does not read budget words as a need', () => {
    expect(need('nhỏ hơn 20 củ')).toBeNull();
    expect(need('điện thoại trên 20 triệu')).toBeNull();
  });
});

describe('rankByNeed', () => {
  const phones = [
    { id: 'a', battery: '4500 mAh', camera: '48MP camera system', ram: '8GB', screen: '6.3 inch OLED, 120Hz', price: 20000000 },
    { id: 'b', battery: '5340 mAh', camera: '76MP camera system', ram: '16GB', screen: '6.8 inch OLED, 120Hz', price: 25000000 },
    { id: 'c', battery: '4980 mAh', camera: '60MP camera system', ram: '16GB', screen: '6.6 inch OLED, 120Hz', price: 30000000 },
  ];
  const ids = (list) => list.map((item) => item.id);

  it('orders phones by the spec that matters for the need', () => {
    expect(ids(rankByNeed(phones, 'battery'))).toEqual(['b', 'c', 'a']);
    expect(ids(rankByNeed(phones, 'camera'))).toEqual(['b', 'c', 'a']);
    expect(ids(rankByNeed(phones, 'gaming'))).toEqual(['c', 'b', 'a']);
    expect(ids(rankByNeed(phones, 'big_screen'))).toEqual(['b', 'c', 'a']);
    expect(ids(rankByNeed(phones, 'compact'))).toEqual(['a', 'c', 'b']);
  });

  it('ranks a battery given only in hours after the capacities in mAh', () => {
    const withHours = [{ id: 'iphone', battery: 'Hãng không công bố mAh (xem video tới 33 giờ)' }, ...phones, { id: 'dots', battery: '3.349 mAh' }];
    expect(ids(rankByNeed(withHours, 'battery'))).toEqual(['b', 'c', 'a', 'dots', 'iphone']);
  });

  it('keeps the original order without a need and does not mutate the input', () => {
    expect(ids(rankByNeed(phones, null))).toEqual(['a', 'b', 'c']);
    rankByNeed(phones, 'battery');
    expect(ids(phones)).toEqual(['a', 'b', 'c']);
  });

  it('puts the cheapest phone good at the need first when a low price is asked', () => {
    const list = [
      { id: 'big', battery: '8000 mAh', ram: '12GB', price: 9480000 }, { id: 'small', battery: '5000 mAh', ram: '4GB', price: 2690000 },
      { id: 'good', battery: '6700 mAh', ram: '8GB', price: 3890000 }, { id: 'fair', battery: '6000 mAh', ram: '8GB', price: 4790000 },
      { id: 'unknown', battery: 'Hãng không công bố', ram: '', price: 1990000 },
    ];
    // Good is the middle capacity (6000 mAh) or more; a phone without a recorded capacity comes last.
    expect(ids(cheapestForNeed(list, 'battery'))).toEqual(['good', 'fair', 'big', 'small', 'unknown']);
    expect(ids(cheapestForNeed(list, 'gaming')).slice(0, 3)).toEqual(['good', 'fair', 'big']);
    expect(ids(cheapestForNeed([{ id: 'x', price: 2 }, { id: 'y', price: 1 }], 'battery'))).toEqual(['x', 'y']);
    expect(ids(cheapestForNeed(phones, null))).toEqual(['a', 'b', 'c']);
  });

  it('describes the spec behind a need', () => {
    expect(needDetail(phones[1], 'battery')).toBe('pin 5340 mAh');
    expect(needDetail(phones[1], 'camera')).toBe('camera 76MP camera system');
    expect(needDetail(phones[1], 'gaming')).toBe('RAM 16GB');
    expect(needDetail(phones[1], 'big_screen')).toBe('màn hình 6.8 inch OLED, 120Hz');
    expect(needDetail(phones[1], null)).toBe('');
  });
});
