import { makeProductImage } from './imageFactory';
import { brandIdByName, categoryIdByName } from './mockTaxonomy';
import { mockVariantsFor } from './mockVariants';
import { normalizeVariants, variantTotals } from '../utils/productVariants';
import { withReviewStats } from '../utils/reviewStats';
import { mockReviews } from './mockReviews';

// Phones with sourced version prices get them; price/stock become the versions' summaries.
const withVariants = (product) => {
  const raw = mockVariantsFor(product.name, product.stock, product.sold);
  if (!raw.length) return product;
  const variants = normalizeVariants(raw);
  const totals = variantTotals(variants);
  return {
    ...product,
    variants,
    ...totals,
    specifications: {
      ...product.specifications,
      ...(totals.ram ? { RAM: totals.ram } : {}),
      ...(totals.storage ? { 'Bộ nhớ trong': totals.storage } : {}),
    },
  };
};

const catalog = [
  ['iPhone 16 Pro Max', 'Apple', 33990000, 36990000, '8GB', '256GB', '#2563eb'],
  ['iPhone 16 Pro', 'Apple', 28990000, 31990000, '8GB', '256GB', '#475569'],
  ['iPhone 16 Plus', 'Apple', 24990000, 27990000, '8GB', '128GB', '#ec4899'],
  ['iPhone 15 Pro Max', 'Apple', 26990000, 30990000, '8GB', '256GB', '#64748b'],
  ['iPhone 15', 'Apple', 18990000, 22990000, '6GB', '128GB', '#0ea5e9'],
  ['iPhone 14 Plus', 'Apple', 16990000, 19990000, '6GB', '128GB', '#a855f7'],
  ['Galaxy S25 Ultra', 'Samsung', 30990000, 33990000, '12GB', '256GB', '#1d4ed8'],
  ['Galaxy S25 Plus', 'Samsung', 23990000, 26990000, '12GB', '256GB', '#334155'],
  ['Galaxy S25', 'Samsung', 19990000, 22990000, '12GB', '256GB', '#38bdf8'],
  ['Galaxy Z Fold6', 'Samsung', 38990000, 43990000, '12GB', '512GB', '#64748b'],
  ['Galaxy Z Flip6', 'Samsung', 20990000, 25990000, '12GB', '256GB', '#f472b6'],
  ['Galaxy A56 5G', 'Samsung', 9990000, 11990000, '8GB', '256GB', '#22c55e'],
  ['Xiaomi 15 Ultra', 'Xiaomi', 29990000, 32990000, '16GB', '512GB', '#111827'],
  ['Xiaomi 15', 'Xiaomi', 21990000, 24990000, '12GB', '256GB', '#3b82f6'],
  ['Xiaomi 14T Pro', 'Xiaomi', 15990000, 17990000, '12GB', '512GB', '#f97316'],
  ['Redmi Note 14 Pro+', 'Xiaomi', 10990000, 12990000, '12GB', '256GB', '#8b5cf6'],
  ['Redmi Note 14', 'Xiaomi', 5990000, 6990000, '8GB', '128GB', '#0ea5e9'],
  ['OPPO Find X8 Pro', 'OPPO', 27990000, 30990000, '16GB', '512GB', '#0f766e'],
  ['OPPO Reno13 Pro', 'OPPO', 16990000, 18990000, '12GB', '512GB', '#7c3aed'],
  ['OPPO Reno13', 'OPPO', 13990000, 15990000, '12GB', '256GB', '#06b6d4'],
  ['OPPO A5 Pro', 'OPPO', 6990000, 7990000, '8GB', '256GB', '#14b8a6'],
  ['vivo X200 Pro', 'Vivo', 25990000, 29990000, '16GB', '512GB', '#2563eb'],
  ['vivo V50', 'Vivo', 12990000, 14990000, '12GB', '256GB', '#6366f1'],
  ['vivo Y39 5G', 'Vivo', 7490000, 8490000, '8GB', '256GB', '#0891b2'],
  ['HONOR Magic7 Pro', 'Honor', 24990000, 27990000, '12GB', '512GB', '#1e40af'],
  ['HONOR 400 Pro', 'Honor', 16990000, 18990000, '12GB', '512GB', '#9333ea'],
  ['realme GT 7 Pro', 'Realme', 18990000, 21990000, '16GB', '512GB', '#f59e0b'],
  ['realme 14 Pro+', 'Realme', 11990000, 13990000, '12GB', '256GB', '#06b6d4'],
  ['Nothing Phone (3a) Pro', 'Nothing', 13990000, 15990000, '12GB', '256GB', '#111827'],
  ['Google Pixel 9 Pro', 'Google', 23990000, 26990000, '16GB', '256GB', '#3b82f6'],
  ['OnePlus 13', 'OnePlus', 21990000, 24990000, '16GB', '512GB', '#ef4444'],
  ['ASUS ROG Phone 9', 'Asus', 24990000, 27990000, '16GB', '512GB', '#dc2626'],
];

const catalogProducts = catalog.map(([name, brand, price, oldPrice, ram, storage, color], index) => {
  const id = `phone-${index + 1}`;
  const image = makeProductImage(name, color);
  return {
    id,
    name,
    brand,
    category: 'Điện thoại',
    brandId: brandIdByName[brand],
    categoryId: categoryIdByName['Điện thoại'],
    price,
    oldPrice,
    discountPercent: Math.round(((oldPrice - price) / oldPrice) * 100),
    image,
    images: [image, makeProductImage(`${brand} - Mặt sau`, '#0f172a', '#e2e8f0')],
    ram,
    storage,
    screen: `${(6.1 + (index % 7) * 0.1).toFixed(1)} inch OLED, 120Hz`,
    battery: `${4400 + (index % 8) * 150} mAh`,
    camera: `${48 + (index % 4) * 16}MP, chống rung quang học`,
    chip: index % 3 === 0 ? 'Chip flagship thế hệ mới' : 'Chip 8 nhân hiệu năng cao',
    description: `${name} mang đến trải nghiệm cao cấp với hiệu năng mạnh mẽ, camera sắc nét và thời lượng pin bền bỉ. Sản phẩm được kiểm định kỹ lưỡng, bảo hành rõ ràng tại PhoneShopAI.`,
    specifications: {
      'Màn hình': `${(6.1 + (index % 7) * 0.1).toFixed(1)} inch OLED, 120Hz`,
      'Hệ điều hành': brand === 'Apple' ? 'iOS' : 'Android',
      RAM: ram,
      'Bộ nhớ trong': storage,
      Pin: `${4400 + (index % 8) * 150} mAh`,
      Camera: `${48 + (index % 4) * 16}MP`,
      'Kết nối': '5G, Wi-Fi 6, Bluetooth 5.3',
    },
    stock: 5 + ((index * 7) % 44),
    sold: 38 + ((index * 53) % 880),
    status: index % 11 === 0 ? 'inactive' : 'active',
    createdAt: new Date(2026, 4 - (index % 5), 28 - (index % 20)).toISOString(),
  };
}).map(withVariants);

// Stars come from the approved sample reviews, like the backend.
export const mockProducts = withReviewStats(catalogProducts, mockReviews, 'product');
