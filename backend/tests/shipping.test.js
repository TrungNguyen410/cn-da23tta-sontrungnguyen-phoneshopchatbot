const request = require('supertest');
const { app } = require('./helpers');
const Setting = require('../src/models/Setting');
const geocodingService = require('../src/services/geocodingService');

const { GeocodingUnavailableError } = geocodingService;
const shippingService = require('../src/services/shippingService');

// Store near Bến Thành; Phường Sài Gòn ~1 km away, Phường Thủ Đức ~12 km away, Cần Thơ far away.
const COORDINATES = {
  store: { lat: 10.7725, lon: 106.6980 },
  'phường sài gòn, tp. hồ chí minh, việt nam': { lat: 10.7769, lon: 106.7009 },
  'phường thủ đức, tp. hồ chí minh, việt nam': { lat: 10.8494, lon: 106.7537 },
  'phường ninh kiều, cần thơ, việt nam': { lat: 10.0341, lon: 105.7880 },
};

const fakeGeocoder = (query) => {
  const key = String(query).toLowerCase();
  if (key.includes('nguyễn huệ') || key.includes('nguyen hue')) return COORDINATES.store;
  return COORDINATES[key] || null;
};

describe('shipping fee by distance from the store', () => {
  beforeEach(() => geocodingService.setGeocoder(fakeGeocoder));
  afterAll(() => geocodingService.setGeocoder(null));

  it('ships free inside the radius and charges the flat fee outside it', async () => {
    const near = await shippingService.quote({ province: 'TP. Hồ Chí Minh', ward: 'Phường Sài Gòn' }, 1000000);
    expect(near).toMatchObject({ fee: 0, days: 1, inZone: true });

    const sameCityFar = await shippingService.quote({ province: 'TP. Hồ Chí Minh', ward: 'Phường Thủ Đức' }, 1000000);
    expect(sameCityFar).toMatchObject({ fee: 40000, inZone: false });

    const province = await shippingService.quote({ province: 'Cần Thơ', ward: 'Phường Ninh Kiều' }, 1000000);
    expect(province).toMatchObject({ fee: 40000, days: 4, inZone: false });
  });

  it('follows the store address and radius from the admin settings', async () => {
    await Setting.create({ key: 'freeShippingRadiusKm', value: 15 });
    const widened = await shippingService.quote({ province: 'TP. Hồ Chí Minh', ward: 'Phường Thủ Đức' }, 1000000);
    expect(widened).toMatchObject({ fee: 0, inZone: true });

    // Moving the store to Cần Thơ moves the free zone with it.
    await Setting.create({ key: 'storeProvince', value: 'Cần Thơ' });
    await Setting.create({ key: 'storeWard', value: 'Phường Ninh Kiều' });
    const moved = await shippingService.quote({ province: 'Cần Thơ', ward: 'Phường Ninh Kiều' }, 1000000);
    expect(moved).toMatchObject({ fee: 0, inZone: true });
    const oldArea = await shippingService.quote({ province: 'TP. Hồ Chí Minh', ward: 'Phường Sài Gòn' }, 1000000);
    expect(oldArea).toMatchObject({ fee: 40000, inZone: false });
  });

  it('falls back to the street address when no store ward is set, retrying without the house number', async () => {
    await Setting.create({ key: 'storeWard', value: '' });
    await Setting.create({ key: 'address', value: '123 Nguyễn Huệ, Phường Sài Gòn, TP. Hồ Chí Minh' });
    const lookups = [];
    geocodingService.setGeocoder((query) => {
      lookups.push(query);
      if (/^\d/.test(query)) return null;
      return fakeGeocoder(query);
    });
    const near = await shippingService.quote({ province: 'TP. Hồ Chí Minh', ward: 'Phường Sài Gòn' }, 1000000);
    expect(near).toMatchObject({ fee: 0, inZone: true });
    expect(lookups).toContain('Nguyễn Huệ, Phường Sài Gòn, TP. Hồ Chí Minh, Việt Nam');
  });

  it('uses the configured flat fee and free-shipping threshold', async () => {
    await Setting.create({ key: 'provinceShippingFee', value: 35000 });
    await Setting.create({ key: 'freeShippingThreshold', value: 5000000 });
    const charged = await shippingService.quote({ province: 'Cần Thơ', ward: 'Phường Ninh Kiều' }, 1000000);
    expect(charged.fee).toBe(35000);
    const overThreshold = await shippingService.quote({ province: 'Cần Thơ', ward: 'Phường Ninh Kiều' }, 5000000);
    expect(overThreshold.fee).toBe(0);
  });

  it('charges the flat fee when an address cannot be located', async () => {
    const unknown = await shippingService.quote({ province: 'Cần Thơ', ward: 'Phường Không Tồn Tại' }, 1000000);
    expect(unknown).toMatchObject({ fee: 40000, inZone: false, distanceKm: null });
  });

  it('exposes the quote through the public API', async () => {
    const response = await request(app)
      .get('/api/orders/shipping-quote')
      .query({ province: 'TP. Hồ Chí Minh', ward: 'Phường Sài Gòn', subtotal: 1000000 })
      .expect(200);
    expect(response.body.data).toMatchObject({ fee: 0, inZone: true, freeShippingRadiusKm: 5 });

    await request(app).get('/api/orders/shipping-quote').query({ ward: 'Phường Sài Gòn' }).expect(422);
  });

  it('does not remember a temporary geocoding failure', async () => {
    let attempts = 0;
    geocodingService.setGeocoder(() => {
      attempts += 1;
      if (attempts === 1) throw new Error('HTTP 429');
      return { lat: 10, lon: 106 };
    });
    await expect(geocodingService.geocode('Phường Thử Lại, Cần Thơ')).rejects.toThrow(GeocodingUnavailableError);
    expect(await geocodingService.geocode('Phường Thử Lại, Cần Thơ')).toEqual({ lat: 10, lon: 106 });
  });

  it('asks to retry instead of quoting the flat fee when the map service is down', async () => {
    geocodingService.setGeocoder(() => { throw new Error('timeout'); });
    await expect(shippingService.quote({ province: 'TP. Hồ Chí Minh', ward: 'Phường Sài Gòn' }, 1000000))
      .rejects.toMatchObject({ statusCode: 503 });
    await request(app)
      .get('/api/orders/shipping-quote')
      .query({ province: 'TP. Hồ Chí Minh', ward: 'Phường Sài Gòn', subtotal: 1000000 })
      .expect(503);
  });

  // 29/12/2026: with Nominatim overloaded nobody could check out, not even a 35 triệu order that always ships free.
  describe('when the map service is down', () => {
    beforeEach(() => geocodingService.setGeocoder(() => { throw new Error('HTTP 429'); }));

    it('still quotes every fee that does not depend on the distance', async () => {
      const large = await shippingService.quote({ province: 'TP. Hồ Chí Minh', ward: 'Phường Sài Gòn' }, 10000000);
      expect(large).toMatchObject({ fee: 0, inZone: false, distanceKm: null });
      const otherProvince = await shippingService.quote({ province: 'Cần Thơ', ward: 'Phường Ninh Kiều' }, 1000000);
      expect(otherProvince).toMatchObject({ fee: 40000, days: 4, inZone: false, distanceKm: null });
      const response = await request(app)
        .get('/api/orders/shipping-quote')
        .query({ province: 'Cần Thơ', ward: 'Phường Ninh Kiều', subtotal: 1000000 })
        .expect(200);
      expect(response.body.data).not.toHaveProperty('unavailable');
    });

    it.each(['TP. Hồ Chí Minh', 'Thành phố Hồ Chí Minh', 'tp hồ chí minh', 'Hồ Chí Minh'])(
      'asks to retry for a small order in the province of the store, written "%s"',
      async (province) => {
        await expect(shippingService.quote({ province, ward: 'Phường Sài Gòn' }, 9999999)).rejects.toMatchObject({ statusCode: 503 });
      },
    );

    it('asks to retry when the province of the store is not set, and without a threshold in its province', async () => {
      await Setting.create({ key: 'freeShippingThreshold', value: 0 });
      await expect(shippingService.quote({ province: 'TP. Hồ Chí Minh', ward: 'Phường Sài Gòn' }, 50000000))
        .rejects.toMatchObject({ statusCode: 503 });
      await Setting.create({ key: 'storeProvince', value: '' });
      await expect(shippingService.quote({ province: 'Cần Thơ', ward: 'Phường Ninh Kiều' }, 1000000))
        .rejects.toMatchObject({ statusCode: 503 });
    });
  });

  it('uses the store address when the store ward is not on the map', async () => {
    await Setting.create({ key: 'storeWard', value: 'Phường Mới Đổi Tên' });
    await Setting.create({ key: 'address', value: '123 Nguyễn Huệ, TP. Hồ Chí Minh' });
    const near = await shippingService.quote({ province: 'TP. Hồ Chí Minh', ward: 'Phường Sài Gòn' }, 1000000);
    expect(near).toMatchObject({ fee: 0, inZone: true });
  });

  it('treats a free-shipping threshold of 0 as no threshold', async () => {
    await Setting.create({ key: 'freeShippingThreshold', value: 0 });
    const quote = await shippingService.quote({ province: 'Cần Thơ', ward: 'Phường Ninh Kiều' }, 50000000);
    expect(quote.fee).toBe(40000);
  });

  it('turns lookups away instead of queueing them without limit', async () => {
    let release;
    const gate = new Promise((resolve) => { release = resolve; });
    const queued = [1, 2, 3].map(() => geocodingService.throttled(() => gate));
    await expect(geocodingService.throttled(() => gate)).rejects.toThrow('queue is full');
    release(null);
    await Promise.all(queued);
  });
});
