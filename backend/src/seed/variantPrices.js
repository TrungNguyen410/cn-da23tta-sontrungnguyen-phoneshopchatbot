// Version prices copied from retailer product pages on 11/12/2026 (price = giá bán, oldPrice =
// giá niêm yết gạch ngang; 0 when the page shows none). Colours are the names on those pages.
// Stock is the shop's own demo data, not from the sources. Phones whose prices could not be found
// on a retailer page (vivo X200 Pro, HONOR Magic7 Pro, Google Pixel 9 Pro) keep one version.
// Also used by scripts/migrateProductVariants.js to update an existing database.
const variantSources = {
  'iPhone 16 Pro Max': {
    source: 'https://cellphones.com.vn/iphone-16-pro-max.html (và trang -512gb, -1tb)',
    options: [
      { storage: '256GB', price: 30990000, oldPrice: 34990000, colors: ['Titan Đen', 'Titan Trắng', 'Titan Tự Nhiên', 'Titan Sa Mạc'] },
      { storage: '512GB', price: 37990000, oldPrice: 40990000, colors: ['Titan Đen', 'Titan Trắng', 'Titan Tự Nhiên'] },
      { storage: '512GB', price: 38990000, oldPrice: 40990000, colors: ['Titan Sa Mạc'] },
      { storage: '1TB', price: 42990000, oldPrice: 46990000, colors: ['Titan Đen', 'Titan Trắng', 'Titan Tự Nhiên', 'Titan Sa Mạc'] },
    ],
  },
  'iPhone 15': {
    source: 'https://cellphones.com.vn/iphone-15.html (và trang -256gb)',
    options: [
      { storage: '128GB', price: 21990000, oldPrice: 22990000, colors: ['Xanh dương', 'Xanh lá', 'Hồng', 'Vàng', 'Đen'] },
      { storage: '256GB', price: 24990000, oldPrice: 25990000, colors: ['Xanh dương', 'Xanh lá', 'Hồng', 'Vàng', 'Đen'] },
    ],
  },
  'Galaxy S25 Ultra': {
    source: 'https://cellphones.com.vn/dien-thoai-samsung-galaxy-s25-ultra.html (và trang -512gb, -1tb)',
    options: [
      { storage: '256GB', price: 25490000, oldPrice: 33380000, colors: ['Xanh dương', 'Đen', 'Xám', 'Trắng bạc'] },
      { storage: '512GB', price: 25990000, oldPrice: 39490000, colors: ['Xanh dương', 'Đen', 'Xám', 'Trắng bạc'] },
      { storage: '1TB', price: 35490000, oldPrice: 43980000, colors: ['Xanh dương', 'Đen', 'Xám', 'Trắng bạc'] },
    ],
  },
  'Xiaomi 15 Ultra': {
    source: 'https://cellphones.com.vn/dien-thoai-xiaomi-15-ultra.html (và trang -1tb)',
    options: [
      { ram: '16GB', storage: '512GB', price: 24990000, oldPrice: 34360000, colors: ['Bạc', 'Đen'] },
      { ram: '16GB', storage: '1TB', price: 26990000, oldPrice: 38250000, colors: ['Bạc'] },
    ],
  },
  'OPPO Find X8 Pro': {
    source: 'https://www.thegioididong.com/dtdd/oppo-find-x8-pro',
    options: [
      { ram: '16GB', storage: '512GB', price: 29990000, oldPrice: 0, colors: ['Trắng', 'Đen'] },
    ],
  },
  'realme GT 7 Pro': {
    source: 'https://www.viettablet.com/realme-gt-7-pro (và trang -16gb-256gb)',
    options: [
      { ram: '12GB', storage: '256GB', price: 12799000, oldPrice: 0, colors: ['Xám', 'Trắng', 'Cam'] },
      { ram: '16GB', storage: '256GB', price: 11499000, oldPrice: 0, colors: ['Xám', 'Trắng', 'Cam'] },
    ],
  },
};

// Demo stock for each version: a small spread, with iPhone 15 kept low for the low-stock widget.
const demoStock = (name, index) => {
  if (name === 'iPhone 15') return index === 4 || index === 7 ? 1 : 0;
  return 2 + ((index * 5 + name.length) % 9);
};

// Expands the source table into version records for one phone; [] when the phone has none.
const variantsFor = (name) => {
  const entry = variantSources[name];
  if (!entry) return [];
  const variants = [];
  entry.options.forEach((option) => {
    option.colors.forEach((color) => {
      variants.push({
        ram: option.ram || '',
        storage: option.storage,
        color,
        price: option.price,
        oldPrice: option.oldPrice,
        stock: demoStock(name, variants.length),
        sold: 0,
      });
    });
  });
  return variants;
};

module.exports = { variantSources, variantsFor };
