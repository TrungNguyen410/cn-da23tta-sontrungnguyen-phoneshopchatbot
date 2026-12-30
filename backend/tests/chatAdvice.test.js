// Questions the chatbot answered wrongly when the live site was tested on 29/12/2026. Names, prices and specifications
// are those of the products on sale that day.
jest.mock('../src/services/aiProviders/geminiProvider', () => ({
  generate: jest.fn(),
  stream: jest.fn(),
  isConfigured: jest.fn(() => false),
}));

const request = require('supertest');
const { app, createUser, login } = require('./helpers');
const geminiProvider = require('../src/services/aiProviders/geminiProvider');
const Accessory = require('../src/models/Accessory');
const Brand = require('../src/models/Brand');
const Category = require('../src/models/Category');
const KnowledgeArticle = require('../src/models/KnowledgeArticle');
const Order = require('../src/models/Order');
const Product = require('../src/models/Product');
const Setting = require('../src/models/Setting');
const Voucher = require('../src/models/Voucher');
const chatService = require('../src/services/chatService');
const knowledgeArticles = require('../src/seed/knowledgeArticles');

const VISITOR = 'visitor-advice-0001';
const BRANDS = ['Apple', 'Samsung', 'Xiaomi', 'Tecno', 'Honor', 'Sony', 'JBL', 'OPPO', 'Ugreen', 'Garmin'];
const brandId = (name) => `brand-${name.toLowerCase()}`;
const phone = (_id, name, brand, price, battery, extra = {}) => ({
  _id, name, brandId: brandId(brand), categoryId: 'cat-phone', price, battery, ram: '8GB', storage: '256GB', chip: 'Chip thử',
  camera: '50MP', stock: 5, sold: 10, status: 'active', ...extra,
});
const accessory = (_id, name, brand, categoryId, price, specifications = {}, extra = {}) => ({
  _id, name, brandId: brandId(brand), categoryId, price, stock: 5, specifications, ...extra,
});

const seed = async () => {
  await Brand.insertMany(BRANDS.map((name) => ({ _id: brandId(name), name, slug: name.toLowerCase() })));
  await Category.insertMany([
    { _id: 'cat-phone', name: 'Điện thoại', slug: 'dien-thoai' }, { _id: 'cat-charger', name: 'Sạc', slug: 'sac' },
    { _id: 'cat-ear', name: 'Tai nghe', slug: 'tai-nghe' }, { _id: 'cat-watch', name: 'Đồng hồ', slug: 'dong-ho' },
  ]);
  await Product.insertMany([
    phone('p-17pm', 'iPhone 17 Pro Max 256GB', 'Apple', 34990000, '5088 mAh'),
    phone('p-17', 'iPhone 17 256GB', 'Apple', 28490000, '3692 mAh'),
    phone('p-17e', 'iPhone 17e 256GB', 'Apple', 20990000, '4005 mAh'),
    phone('p-go3', 'TECNO Spark Go 3 4GB 64GB', 'Tecno', 2690000, '5000 mAh', { sold: 90 }),
    phone('p-spark50', 'TECNO Spark 50 8GB 256GB', 'Tecno', 3890000, '6700 mAh'),
    phone('p-a08', 'Samsung Galaxy A08 4GB 128GB', 'Samsung', 4790000, '6000 mAh'),
    phone('p-note15', 'Xiaomi Redmi Note 15 6GB 128GB', 'Xiaomi', 5490000, '6000 mAh'),
    phone('p-h600s', 'HONOR 600S 5G 6GB 128GB', 'Honor', 9480000, '8000 mAh'),
  ]);
  await Accessory.insertMany([
    accessory('e-ch520', 'Tai nghe Bluetooth chụp tai Sony WH-CH520', 'Sony', 'cat-ear', 790000,
      { 'Công nghệ âm thanh': 'Công nghệ ENC, 360 Reality Audio', 'Tính năng khác': 'Sạc nhanh, Chống ồn đàm thoại' }, { sold: 90 }),
    accessory('e-buds8', 'Tai nghe Bluetooth Xiaomi Redmi Buds 8 Active', 'Xiaomi', 'cat-ear', 700000, {}, { sold: 80 }),
    accessory('e-core', 'Tai nghe Bluetooth Samsung Galaxy Buds Core (ANC)', 'Samsung', 'cat-ear', 990000),
    accessory('e-jbl', 'Tai nghe Bluetooth True Wireless JBL Wave Beam 2', 'JBL', 'cat-ear', 1360000,
      { 'Thời lượng sử dụng Pin': 'Thời gian phát nhạc khi bật BT và tắt ANC: lên tới 10 giờ' }),
    accessory('e-clip', 'Tai nghe Bluetooth Xiaomi Clip Open-Ear', 'Xiaomi', 'cat-ear', 3390000,
      { Micro: '3 micro kết hợp công nghệ VPU khử ồn cuộc gọi AI' }),
    accessory('e-xm6', 'Tai nghe Bluetooth chụp tai Sony WH-1000XM6', 'Sony', 'cat-ear', 9490000,
      { 'Công nghệ âm thanh': 'Công nghệ Adaptive NC Optimizer', 'Tính năng khác': 'Micro chống ồn, lọc gió' }),
    accessory('e-pods4', 'Tai nghe Bluetooth Apple AirPods 4 chống ồn chủ động', 'Apple', 'cat-ear', 4090000),
    accessory('c-ugreen', 'Sạc Ugreen Robot Uno Gan Nexode Gen 2 1C 30W X622', 'Ugreen', 'cat-charger', 269000, {}, { sold: 90 }),
    accessory('c-samsung', 'Củ sạc Samsung 3 cổng 65W T6530', 'Samsung', 'cat-charger', 990000),
    accessory('c-apple40', 'Sạc nhanh Apple 40W (tối đa 60W) Type-C MGTU4ZA/A', 'Apple', 'cat-charger', 1250000),
    accessory('c-apple35', 'Củ sạc Apple 2 cổng Type-C 35W MNWP3ZA/A', 'Apple', 'cat-charger', 1390000),
    accessory('w-garmin', 'Đồng hồ thông minh Garmin Forerunner 165', 'Garmin', 'cat-watch', 3990000),
  ]);
  await KnowledgeArticle.insertMany(knowledgeArticles);
};

const send = async (message, { sessionId, token } = {}) => {
  const req = request(app).post('/api/chat/messages');
  if (token) req.set('Authorization', `Bearer ${token}`);
  return (await req.send({ message, sessionId, visitorId: VISITOR }).expect(201)).body.data;
};
const ask = async (message, options) => (await send(message, options)).message;
const ids = (message) => message.products.map((item) => item.id);
const call = (name, args) => ({ content: { role: 'model', parts: [{ functionCall: { name, args } }] } });
const text = (value) => ({ content: { role: 'model', parts: [{ text: value }] } });
const lastToolResponse = () => geminiProvider.generate.mock.calls.at(-1)[0].contents
  .flatMap(({ parts }) => parts).findLast((part) => part.functionResponse).functionResponse.response;

describe('chatbot advice after the live test of 29/12/2026', () => {
  beforeEach(async () => {
    geminiProvider.isConfigured.mockReturnValue(false);
    geminiProvider.generate.mockReset();
    geminiProvider.stream.mockReset();
    await seed();
  });

  describe('store contact', () => {
    it('keeps no phone number or email in the articles, which the admin changes in the settings', () => {
      for (const { title, content } of knowledgeArticles) {
        expect(`${title} ${content}`).not.toMatch(/1900 ?\d{4}|\b0\d{9}\b|@/);
      }
    });

    it('answers the hotline question from the settings', async () => {
      await Setting.insertMany([
        { key: 'hotline', value: '0332 111 222', group: 'general' }, { key: 'email', value: 'shop@example.com', group: 'general' },
      ]);
      for (const question of ['Hotline của shop là số mấy?', 'Mình muốn gặp nhân viên', 'Shop mấy giờ đóng cửa?']) {
        const { content } = await ask(question);
        expect(content).toContain('8:00-21:30');
        expect(content).toContain('0332 111 222');
        expect(content).toContain('shop@example.com');
        expect(content).not.toContain('1900');
      }
    });
  });

  describe('noise cancelling earphones', () => {
    it('reads noise cancelling from the specifications, not from call features', async () => {
      const message = await ask('Có tai nghe chống ồn nào dưới 2 triệu không?');
      expect(ids(message).sort()).toEqual(['e-core', 'e-jbl']);
      expect(message.content).not.toContain('chưa có phụ kiện đúng');
      // The others have no such information recorded, which is not the same as not having it.
      expect(message.content).toMatch(/chưa ghi/);
    });

    it.each([['tai nghe chống ồn', ['e-core', 'e-jbl', 'e-pods4', 'e-xm6']], ['tai nghe ANC của Sony', ['e-xm6']],
      ['tai nghe Samsung chống ồn chủ động', ['e-core']]])('finds "%s"', async (question, expected) => {
      expect(ids(await ask(question)).sort()).toEqual(expected);
    });

    it('answers noise reduction on calls with the earphones recorded for it', async () => {
      expect(ids(await ask('tai nghe chống ồn khi gọi điện')).sort()).toEqual(['e-ch520', 'e-clip', 'e-xm6']);
    });

    it('answers about the pair named, recorded or not', async () => {
      const unknown = await ask('tai nghe Sony WH-CH520 chống ồn');
      expect(ids(unknown)).toEqual(['e-ch520']);
      expect(unknown.content).toContain('chưa ghi thông tin chống ồn chủ động');
      expect(unknown.content).toContain('có ghi chống ồn khi gọi');
      expect(ids(await ask('tai nghe Sony WH-1000XM6 chống ồn'))).toEqual(['e-xm6']);
      const shopWithout = await ask('tai nghe Xiaomi chống ồn');
      expect(ids(shopWithout).sort()).toEqual(['e-buds8', 'e-clip']);
      expect(shopWithout.content).toContain('chưa ghi thông tin chống ồn chủ động');
    });

    it('gives Gemini the same list whatever keyword it sends', async () => {
      const { execute } = require('../src/services/chatTools');
      for (const keyword of ['tai nghe chống ồn', 'tai nghe chống ồn chủ động', 'tai nghe ANC']) {
        const { result, cards } = await execute('search_accessories', { keyword, maxPrice: 2000000 });
        expect(cards.map(({ id }) => id).sort()).toEqual(['e-core', 'e-jbl']);
        expect(result.note).toMatch(/chưa ghi/);
      }
    });
  });

  describe('a need with a low price', () => {
    it.each(['Điện thoại giá rẻ pin trâu', 'điện thoại rẻ pin trâu loa to cho ba mẹ'])('offers the cheapest phones good at it for "%s"', async (question) => {
      const message = await ask(question);
      expect(ids(message).slice(0, 3)).toEqual(['p-spark50', 'p-a08', 'p-note15']);
      expect(message.products.some((item) => item.type === 'special_order')).toBe(false);
    });

    it('still puts the best phone first when no low price is asked', async () => {
      expect(ids(await ask('điện thoại pin trâu'))[0]).toBe('p-h600s');
    });
  });

  describe('a customer asking the chatbot to place the order', () => {
    const REFUSAL = /không đặt hàng thay|không đặt hộ/;

    it.each([
      'Đặt giúp mình iPhone 17 Pro Max',
      'đặt hàng giúp mình con iphone 17 pro max, giao về 12 Lê Lợi, sđt 0912345678',
      'Order cho mình iPhone 17 Pro Max nhé',
      'Lên đơn iPhone 17 Pro Max giúp em',
      'chốt đơn cho mình iphone 17 pro max',
      'Cho mình đặt 1 cái iPhone 17 Pro Max',
    ])('says how to order, with the phone, for "%s"', async (question) => {
      geminiProvider.isConfigured.mockReturnValue(true);
      const message = await ask(question);
      expect(geminiProvider.generate).not.toHaveBeenCalled();
      expect(message.content).toMatch(REFUSAL);
      expect(message.content).toContain('34.990.000đ');
      expect(message.content).toMatch(/đăng nhập/i);
      expect(message.content).toMatch(/giỏ/i);
      expect(message.content).not.toMatch(/(?:gửi|cho mình xin|cung cấp).{0,25}(?:địa chỉ|số điện thoại)/i);
      expect(ids(message)).toEqual(['p-17pm']);
    });

    it('takes the phone just shown, an accessory or no product at all', async () => {
      const first = await send('iPhone 17e giá bao nhiêu');
      const next = await ask('đặt giúp mình con này', { sessionId: first.sessionId });
      expect(next.content).toMatch(REFUSAL);
      expect(ids(next)).toEqual(['p-17e']);
      const watch = await ask('đặt giúp mình đồng hồ Garmin Forerunner 165');
      expect(watch.content).toMatch(REFUSAL);
      expect(ids(watch)).toEqual(['w-garmin']);
      expect(ids(await ask('mua giúp mình 2 cái củ sạc Apple 40W'))).toEqual(['c-apple40']);
      const nothing = await ask('đặt hàng giúp mình với');
      expect(nothing.content).toMatch(REFUSAL);
      expect(nothing.products).toEqual([]);
    });

    it('still offers to order in a phone the shop does not sell', async () => {
      const message = await ask('đặt giúp mình Nokia 3310');
      expect(message.content).toMatch(REFUSAL);
      expect(message.products.at(-1)).toMatchObject({ type: 'special_order', name: 'Nokia 3310' });
    });

    it.each(['Shop nhận đặt hàng hộ người thân không?', 'Cách đặt hàng trên web thế nào?', 'Đặt hàng theo yêu cầu là gì?', 'Đặt cọc bao nhiêu phần trăm?', 'Mình muốn hủy đơn',
      'Kiểm tra đơn giúp mình', 'Đơn mình đặt hôm qua tới đâu rồi?', 'Ship cho mình 2 ly trà sữa', 'tư vấn giúp mình điện thoại dưới 5 triệu',
      'So sánh giúp mình iPhone 17 và iPhone 17e'])('does not take "%s" for an order', async (question) => {
      expect((await ask(question)).content).not.toMatch(REFUSAL);
    });

    it('tells Gemini it cannot order either, and never reads a phone number as a budget', async () => {
      expect(chatService.buildSystemInstruction({}, null)).toMatch(/không đặt hàng thay khách/i);
      geminiProvider.isConfigured.mockReturnValue(true);
      geminiProvider.generate.mockResolvedValueOnce(call('search_products', { need: 'battery' })).mockResolvedValueOnce(text('Có vài máy pin lớn.'));
      const message = await ask('Số của mình là 0912345678, tư vấn vì sao nên chọn điện thoại pin trâu');
      expect(message.toolCalls[0].args).toEqual({ need: 'battery' });
    });
  });

  describe('a voucher for one phone', () => {
    beforeEach(() => Voucher.insertMany([
      { code: 'TET2027', type: 'fixed', value: 2027000, minOrder: 20000000 }, { code: 'TECH10', type: 'percent', value: 10, minOrder: 5000000, maxDiscount: 1000000 },
      { code: 'FREESHIP', type: 'shipping', value: 0, minOrder: 500000 },
    ].map((voucher) => ({ ...voucher, startDate: new Date(Date.now() - 86400000), endDate: new Date(Date.now() + 86400000 * 5) }))));

    it('works out what is left to pay for the phone named', async () => {
      const message = await ask('Áp mã TET2027 cho iPhone 17 Pro Max thì còn bao nhiêu?');
      for (const amount of ['34.990.000đ', '2.027.000đ', '32.963.000đ']) expect(message.content).toContain(amount);
      expect(message.content).toMatch(/chưa tính phí giao hàng/);
      expect(ids(message)).toEqual(['p-17pm']);
    });

    it('takes the phone just shown, or the amount of the order', async () => {
      const first = await send('iPhone 17 giá bao nhiêu');
      const next = await ask('dùng mã TECH10 thì máy này còn bao nhiêu', { sessionId: first.sessionId });
      expect(next.content).toContain('27.490.000đ');
      expect((await ask('Mã TECH10 giảm bao nhiêu cho đơn 12 triệu?')).content).toContain('11.000.000đ');
    });

    it('gives only the reason when the phone is below the minimum order', async () => {
      const message = await ask('Mã TET2027 dùng cho TECNO Spark 50 được không?');
      expect(message.content).toContain('chưa áp dụng được');
      expect(message.content).not.toContain('còn phải trả');
    });

    it('uses the price of the version named and gives Gemini the remainder', async () => {
      await Product.updateOne({ _id: 'p-17pm' }, { price: 34990000, variants: [
        { id: 'v256', storage: '256GB', color: 'Cam', price: 34990000, stock: 3 }, { id: 'v512', storage: '512GB', color: 'Cam', price: 40990000, stock: 2 },
      ] });
      expect((await ask('mã TET2027 mua iPhone 17 Pro Max 512GB còn bao nhiêu')).content).toContain('38.963.000đ');
      // No version named: the cheapest one that can be bought today.
      await Product.updateOne({ _id: 'p-17pm' }, { 'variants.0.stock': 0 });
      const cheapest = await ask('mã TET2027 mua iPhone 17 Pro Max còn bao nhiêu');
      expect(cheapest.content).toContain('38.963.000đ');
      const { execute } = require('../src/services/chatTools');
      expect((await execute('list_promotions', { code: 'TET2027', subtotal: 34990000 })).result).toMatchObject({ discount: 2027000, remaining: 32963000 });
      const { result } = await execute('list_promotions', { subtotal: 34990000 });
      expect(result.best).toEqual({ code: 'TET2027', discount: 2027000, remaining: 32963000 });
      expect(result.vouchers.find(({ code }) => code === 'FREESHIP')).not.toHaveProperty('remaining');
    });
  });

  it('gives Gemini the dates of an order in Vietnam time', async () => {
    const customer = await createUser({ email: 'dates@test.com', phone: '0937777777' });
    const token = await login('0937777777');
    // 01:00 on 29/12 in Vietnam is still 28/12 in UTC.
    await Order.create({
      orderNumber: 'TP2612290009', userId: customer.id, subtotal: 100, total: 100, status: 'pending', createdAt: new Date('2026-12-28T18:00:00Z'),
      estimatedDelivery: new Date('2027-01-01T18:30:00Z'), items: [{ id: 'p-17', productId: 'p-17', name: 'iPhone 17', price: 100, quantity: 1 }],
      customer: { fullName: 'Khách', phone: '0937777777', address: '1 Lê Lợi', province: 'Cần Thơ', ward: 'Phường Ninh Kiều' },
    });
    geminiProvider.isConfigured.mockReturnValue(true);
    geminiProvider.generate.mockResolvedValueOnce(call('get_my_orders', {})).mockResolvedValueOnce(text('Đơn đặt ngày 29/12.'));
    await ask('đơn hàng gần nhất của mình đặt ngày nào?', { token });
    const [order] = lastToolResponse().orders;
    expect(order.createdAt).toMatch(/01:00.*29\/12\/2026|29\/12\/2026.*01:00/);
    expect(order.estimatedDelivery).toContain('02/01/2027');
    expect(JSON.stringify(order)).not.toMatch(/T\d{2}:\d{2}:\d{2}/);
  });

  describe('an accessory for a phone', () => {
    it('reads the phone as the device to charge, not as the name of the charger', async () => {
      const message = await ask('Củ sạc nào dùng cho iPhone 17?');
      expect(ids(message).slice(0, 2).sort()).toEqual(['c-apple35', 'c-apple40']);
      expect(message.content).not.toContain('chưa có phụ kiện đúng');
      expect(message.content).toMatch(/chưa ghi.*tương thích/);
      expect(ids(await ask('sạc cho Galaxy A08'))[0]).toBe('c-samsung');
      expect(ids(await ask('Mình xài iPhone 17 thì nên mua củ sạc nào?')).slice(0, 2).sort()).toEqual(['c-apple35', 'c-apple40']);
    });

    it('still says so when the shop sells no such accessory, and finds accessories by their own name', async () => {
      expect((await ask('Ốp lưng iPhone 17 có không?')).content).toContain('chưa có phụ kiện');
      expect(ids(await ask('Galaxy Buds Core giá bao nhiêu'))).toEqual(['e-core']);
    });
  });

  it('orders the cards as the answer names the phones, so "con đầu tiên" is the first one named', async () => {
    geminiProvider.isConfigured.mockReturnValue(true);
    geminiProvider.generate.mockResolvedValueOnce(call('search_products', { brand: 'Apple' }))
      .mockResolvedValueOnce(text('Bạn có thể chọn **iPhone 17e** (20.990.000đ) nếu cần tiết kiệm, hoặc **iPhone 17 Pro Max 256GB** pin lớn, hoặc **iPhone 17 256GB**.'));
    const first = await send('phân tích giúp mình nên mua iPhone 17 nào');
    expect(ids(first.message)).toEqual(['p-17e', 'p-17pm', 'p-17']);
    const next = await ask('con đầu tiên còn hàng không', { sessionId: first.sessionId });
    expect(next.content).toContain('iPhone 17e');
  });

  describe('a model named by its number only', () => {
    it.each(['iPhone 17 với 17e khác nhau chỗ nào?', 'iphone 17 và 17e khác gì', 'so sánh iPhone 17 với 17e', 'iPhone 17 hay 17e',
      'iPhone 17e với 17 khác nhau thế nào'])('compares both phones for "%s"', async (question) => {
      const message = await ask(question);
      expect(message.toolCalls.map(({ name }) => name)).toContain('compare_products');
      expect(ids(message).sort()).toEqual(['p-17', 'p-17e']);
    });

    it('does not turn an amount or a quantity into a model', async () => {
      const { expandModels } = require('../src/services/chatModels');
      for (const question of ['iPhone 17 với 17 triệu', 'iPhone 17 và 2 ốp lưng', 'iPhone 17 hay 256GB', 'Samsung dưới 10, 12 triệu', 'iPhone 17 và 2 cái sạc giá bao nhiêu']) {
        expect(expandModels(question)).toBe(question);
      }
      expect(expandModels('iPhone 17 với 17e')).toBe('iPhone 17 với iPhone 17e');
    });
  });
});
