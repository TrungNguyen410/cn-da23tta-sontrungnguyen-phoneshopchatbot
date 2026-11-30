export const SHIPPING_PROVINCES = [
  'An Giang',
  'Bắc Ninh',
  'Cà Mau',
  'Cao Bằng',
  'Cần Thơ',
  'Đà Nẵng',
  'Đắk Lắk',
  'Điện Biên',
  'Đồng Nai',
  'Đồng Tháp',
  'Gia Lai',
  'Hà Nội',
  'Hà Tĩnh',
  'Hải Phòng',
  'Hưng Yên',
  'Huế',
  'Khánh Hòa',
  'Lai Châu',
  'Lâm Đồng',
  'Lạng Sơn',
  'Lào Cai',
  'Nghệ An',
  'Ninh Bình',
  'Phú Thọ',
  'Quảng Ngãi',
  'Quảng Ninh',
  'Quảng Trị',
  'Sơn La',
  'Tây Ninh',
  'Thái Nguyên',
  'Thanh Hóa',
  'TP. Hồ Chí Minh',
  'Tuyên Quang',
  'Vĩnh Long',
];

const PROVIDER = 'PhoneShopAI Express';
const DEFAULT_PROVINCE_FEE = 40000;
const DEFAULT_THRESHOLD = 10000000;

const normalize = (value) => String(value || '').normalize('NFC').toLowerCase().trim();
const toNumber = (value, fallback) => {
  const number = Number(value);
  return Number.isFinite(number) && number >= 0 ? number : fallback;
};

export const shippingEta = (inZone) => (inZone ? '1 ngày' : '3-4 ngày');

// Mock-mode estimate only. The real backend measures the distance from the store's ward
// (OpenStreetMap) and ships free inside the configured radius; without a geocoder the mock
// treats the store's own province as the free zone.
export function getShippingQuote({ province = '', subtotal = 0, settings = {} } = {}) {
  const threshold = toNumber(settings.freeShippingThreshold, DEFAULT_THRESHOLD);
  const provinceFee = toNumber(settings.provinceShippingFee, DEFAULT_PROVINCE_FEE);
  const storeProvince = settings.storeProvince || '';
  const inZone = Boolean(province) && (storeProvince
    ? normalize(storeProvince) === normalize(province)
    : normalize(settings.address).includes(normalize(province)));
  // A threshold of 0 means "no threshold", matching the backend.
  const free = inZone || (threshold > 0 && Number(subtotal) >= threshold);
  return { fee: free ? 0 : provinceFee, eta: shippingEta(inZone), provider: PROVIDER, inZone };
}
