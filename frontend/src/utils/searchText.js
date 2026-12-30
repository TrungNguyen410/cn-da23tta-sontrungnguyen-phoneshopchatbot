// Lower case without Vietnamese accents, so "dong ho" finds "Đồng hồ" in the header and on the catalogue pages alike.
export const searchText = (value = '') => String(value)
  .toLowerCase()
  .normalize('NFD')
  .replace(/[\u0300-\u036f]/g, '')
  .replaceAll('đ', 'd');
