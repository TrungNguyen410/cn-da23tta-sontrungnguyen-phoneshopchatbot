const AppError = require('../utils/AppError');
const settingRepository = require('../repositories/settingRepository');
const { normalizeVi } = require('../utils/vietnamese');
const geocodingService = require('./geocodingService');

const { distanceKm, GeocodingUnavailableError } = geocodingService;

// Used when the setting is missing from the database.
const DEFAULTS = {
  // The store's ward is the centre of the free zone (same ward-level lookup as customers).
  storeProvince: 'TP. Hồ Chí Minh',
  storeWard: 'Phường Sài Gòn',
  address: '123 Nguyễn Huệ, Phường Sài Gòn, TP. Hồ Chí Minh',
  freeShippingRadiusKm: 5,
  provinceShippingFee: 40000,
  freeShippingThreshold: 10000000,
};
const SETTING_KEYS = Object.keys(DEFAULTS);
const IN_ZONE_DAYS = 1;
const OUT_OF_ZONE_DAYS = 4;

const nonNegative = (value, fallback) => {
  const number = Number(value);
  return Number.isFinite(number) && number >= 0 ? number : fallback;
};

// "TP. Hồ Chí Minh", "Thành phố Hồ Chí Minh" and "Hồ Chí Minh" are one province.
const provinceKey = (value) => normalizeVi(value).replace(/[^a-z0-9]+/g, ' ').trim().replace(/^(?:tinh|thanh pho|tp) /, '');

class ShippingService {
  async settings() {
    const rows = await settingRepository.findAll({ key: { $in: SETTING_KEYS } });
    const values = Object.fromEntries(rows.map((row) => [row.key, row.value]));
    const hasValue = (key) => Object.prototype.hasOwnProperty.call(values, key);
    return {
      // An admin who cleared the ward falls back to the free-text address below.
      storeProvince: String(hasValue('storeProvince') ? values.storeProvince || '' : DEFAULTS.storeProvince).trim(),
      storeWard: String(hasValue('storeWard') ? values.storeWard || '' : DEFAULTS.storeWard).trim(),
      address: String(values.address || DEFAULTS.address).trim(),
      freeShippingRadiusKm: nonNegative(values.freeShippingRadiusKm, DEFAULTS.freeShippingRadiusKm),
      provinceShippingFee: nonNegative(values.provinceShippingFee, DEFAULTS.provinceShippingFee),
      freeShippingThreshold: nonNegative(values.freeShippingThreshold, DEFAULTS.freeShippingThreshold),
    };
  }

  // OpenStreetMap often misses house numbers or old district names, so the address is retried
  // with the house number removed and then with leading parts dropped, but never down to the
  // province alone (a province centre would put the free zone in the wrong place).
  async storeLocation(address) {
    const parts = String(address || '').split(',').map((part) => part.trim()).filter(Boolean);
    const candidates = [parts.join(', ')];
    if (parts.length && /^\d/.test(parts[0])) {
      candidates.push([parts[0].replace(/^[\d/\-\s]+/, ''), ...parts.slice(1)].filter(Boolean).join(', '));
    }
    for (let start = 1; parts.length - start >= 2; start += 1) candidates.push(parts.slice(start).join(', '));
    for (const query of [...new Set(candidates)]) {
      const location = await geocodingService.geocode(`${query}, Việt Nam`);
      if (location) return location;
    }
    return null;
  }

  // Centre of the free zone: the store's ward, or the street address when the ward is not set or
  // OpenStreetMap does not know that ward name (e.g. a ward renamed in the 2025 merger).
  async storeCentre(config) {
    if (config.storeWard && config.storeProvince) {
      const ward = await geocodingService.geocode(`${config.storeWard}, ${config.storeProvince}, Việt Nam`);
      if (ward) return ward;
      console.warn(`Store ward "${config.storeWard}, ${config.storeProvince}" not found on the map; using the store address`);
    }
    return this.storeLocation(config.address);
  }

  // Whether the customer's ward lies within the free-shipping radius around the store address.
  // Done before the order transaction because it may call the geocoding service.
  async zoneFor(customer = {}, settings = null) {
    const config = settings || await this.settings();
    const ward = String(customer.ward || '').trim();
    const province = String(customer.province || '').trim();
    if (!ward || !province || !config.freeShippingRadiusKm) return { inZone: false, distanceKm: null };

    let store;
    let destination;
    try {
      [store, destination] = await Promise.all([
        this.storeCentre(config),
        geocodingService.geocode(`${ward}, ${province}, Việt Nam`),
      ]);
    } catch (error) {
      if (error instanceof GeocodingUnavailableError) {
        // Whether that matters depends on the order: feeFor decides, for the quote and for the order alike.
        const storeProvince = provinceKey(config.storeProvince);
        return { inZone: false, distanceKm: null, unavailable: true, sameProvince: !storeProvince || storeProvince === provinceKey(province) };
      }
      throw error;
    }
    // An address that does not exist on the map is charged the normal fee rather than shipped free by mistake.
    if (!store || !destination) return { inZone: false, distanceKm: null };
    const distance = distanceKm(store, destination);
    return {
      inZone: distance <= config.freeShippingRadiusKm,
      distanceKm: Math.round(distance * 10) / 10,
    };
  }

  feeFor(zone, subtotal, settings) {
    // A threshold of 0 means "no threshold", not "everything ships free".
    if (settings.freeShippingThreshold > 0 && Number(subtotal) >= settings.freeShippingThreshold) {
      return { fee: 0, days: zone.inZone ? IN_ZONE_DAYS : OUT_OF_ZONE_DAYS };
    }
    // The map service is down. Only an address in the store's own province may lie inside the free radius, so only it has
    // to wait. Until 29/12/2026 every order was refused, those that always ship free included.
    if (zone.unavailable && zone.sameProvince) {
      throw new AppError('Chưa tính được phí vận chuyển lúc này. Vui lòng thử lại sau ít phút.', 503);
    }
    if (zone.inZone) return { fee: 0, days: IN_ZONE_DAYS };
    return { fee: settings.provinceShippingFee, days: OUT_OF_ZONE_DAYS };
  }

  async quote(customer = {}, subtotal = 0) {
    const settings = await this.settings();
    const zone = await this.zoneFor(customer, settings);
    return {
      ...this.feeFor(zone, subtotal, settings),
      inZone: zone.inZone,
      distanceKm: zone.distanceKm,
      freeShippingRadiusKm: settings.freeShippingRadiusKm,
      freeShippingThreshold: settings.freeShippingThreshold,
    };
  }
}

module.exports = new ShippingService();
