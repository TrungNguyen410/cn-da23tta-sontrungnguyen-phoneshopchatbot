// Phone specifications read from the makers' own spec pages on 24/12/2026. A value a maker does not publish comes
// from a Vietnamese retailer's spec table (CellphoneS, Thế Giới Di Động) and that page is cited; a value found on
// neither is written as not published, never guessed. Prices, versions and stock are not here (see variantPrices.js
// and seed.js). Battery is the typical capacity when the page gives both typical and rated values; batteryNote, when
// there is one, says what the figure is and goes into the specifications only.
// Cameras list the rear cameras, the main one first.
const phoneSpecs = {
  'iPhone 16 Pro Max': {
    sources: [
      'https://support.apple.com/en-us/121032',
      // The rated capacity is on the EU product information sheet Apple filed for model A3296, which Apple's model
      // list gives as the iPhone 16 Pro Max for other countries and regions. Apple's spec page gives hours only.
      'https://eprel.ec.europa.eu/fiches/smartphonestablets20231669/Fiche_2251149_EN.pdf (pin định mức, model A3296)',
      'https://eprel.ec.europa.eu/screen/product/smartphonestablets20231669/2251149',
      'https://support.apple.com/vi-vn/108044 (A3296 là iPhone 16 Pro Max)',
      // Apple does not publish the RAM; the retailers' tables give it.
      'https://www.thegioididong.com/dtdd/iphone-16-pro-max (RAM)',
      'https://cellphones.com.vn/iphone-16-pro-max.html (RAM)',
    ],
    chip: 'Apple A18 Pro',
    ram: '8GB',
    screen: '6.9 inch Super Retina XDR OLED, 120Hz',
    battery: '4685 mAh',
    batteryNote: 'dung lượng định mức của model A3296; Apple công bố xem video tới 33 giờ',
    camera: '48MP chính + 48MP góc siêu rộng + 12MP tele 5x',
    connectivity: '5G, Wi-Fi 7, Bluetooth 5.3',
  },
  'Galaxy S25 Ultra': {
    sources: [
      'https://www.samsung.com/vn/smartphones/galaxy-s25-ultra/specs/',
      'https://news.samsung.com/global/samsung-galaxy-s25-series-sets-the-standard-of-ai-phone-as-a-true-ai-companion (bảng thông số)',
    ],
    chip: 'Snapdragon 8 Elite',
    ram: '12GB',
    screen: '6.9 inch Dynamic AMOLED 2X, 120Hz',
    battery: '5000 mAh',
    camera: '200MP chính + 50MP góc siêu rộng + 50MP tele 5x + 10MP tele 3x',
    connectivity: '5G, Wi-Fi 7, Bluetooth 5.4',
  },
  'Xiaomi 15 Ultra': {
    sources: ['https://www.mi.com/global/product/xiaomi-15-ultra/specs/'],
    chip: 'Snapdragon 8 Elite',
    ram: '16GB',
    screen: '6.73 inch AMOLED, 120Hz',
    battery: '5410 mAh',
    camera: '50MP chính + 200MP tele + 50MP tele + 50MP góc siêu rộng',
    connectivity: '5G, Wi-Fi 7, Bluetooth 6.0',
  },
  'OPPO Find X8 Pro': {
    sources: ['https://www.oppo.com/en/smartphones/series-find-x/find-x8-pro/specs/'],
    chip: 'MediaTek Dimensity 9400',
    ram: '16GB',
    screen: '6.78 inch AMOLED, 120Hz',
    battery: '5910 mAh',
    camera: '50MP chính + 50MP góc siêu rộng + 50MP tele + 50MP siêu tele',
    connectivity: '5G, Wi-Fi 7, Bluetooth 5.4',
  },
  'vivo X200 Pro': {
    // The page does not say which rear camera is which.
    sources: ['https://www.vivo.com/en/products/param/x200-pro'],
    chip: 'Dimensity 9400',
    ram: '16GB',
    screen: '6.78 inch AMOLED, 120Hz',
    battery: '6000 mAh',
    camera: '50MP + 50MP + 200MP',
    connectivity: '5G, Wi-Fi 7, Bluetooth 5.4',
  },
  'HONOR Magic7 Pro': {
    // honor.com fills its spec table with JavaScript, so it could not be read. The retailer's table lists the
    // 16GB/1TB at 5850 mAh; the same page quotes HONOR's official 12GB/512GB, the version this shop sells.
    // It gives no Wi-Fi or Bluetooth version.
    sources: ['https://cellphones.com.vn/dien-thoai-honor-magic-7-pro.html'],
    chip: 'Snapdragon 8 Elite',
    ram: '12GB',
    screen: '6.8 inch LTPO OLED, 120Hz',
    battery: '5850 mAh',
    camera: '50MP chính + 50MP góc siêu rộng + 200MP tele',
    connectivity: '5G',
  },
  'realme GT 7 Pro': {
    sources: ['https://www.realme.com/global/realme-gt-7-pro/specs'],
    chip: 'Snapdragon 8 Elite',
    ram: '16GB',
    screen: '6.78 inch 8T LTPO, 120Hz',
    battery: '6500 mAh',
    camera: '50MP chính + 50MP tele + 8MP góc siêu rộng',
    connectivity: '5G, Wi-Fi 802.11be, Bluetooth 5.4',
  },
  'Google Pixel 9 Pro': {
    sources: ['https://support.google.com/pixelphone/answer/7158570'],
    chip: 'Google Tensor G4',
    ram: '16GB',
    screen: '6.3 inch Super Actua LTPO OLED, 120Hz',
    battery: '4700 mAh',
    camera: '50MP chính + 48MP góc siêu rộng + 48MP tele 5x',
    connectivity: '5G, Wi-Fi 7, Bluetooth 5.3',
  },
  'iPhone 15': {
    sources: [
      'https://support.apple.com/en-us/111831',
      'https://www.thegioididong.com/dtdd/iphone-15 (RAM, pin, tần số quét)',
    ],
    chip: 'Apple A16 Bionic',
    ram: '6GB',
    screen: '6.1 inch Super Retina XDR OLED, 60Hz',
    battery: '3349 mAh',
    camera: '48MP chính + 12MP góc siêu rộng',
    connectivity: '5G, Wi-Fi 6, Bluetooth 5.3',
  },
};

// The fields a product takes from its sourced specifications.
const specsFor = (name) => {
  const specs = phoneSpecs[name];
  if (!specs) return {};
  const { chip, ram, screen, battery, batteryNote, camera, connectivity } = specs;
  return {
    chip,
    ram,
    screen,
    battery,
    camera,
    specifications: {
      Display: screen,
      RAM: ram,
      Battery: batteryNote ? `${battery} (${batteryNote})` : battery,
      Chip: chip,
      Camera: camera,
      Connectivity: connectivity,
    },
  };
};

module.exports = { phoneSpecs, specsFor };
