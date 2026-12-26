// Spec rows the admin form can edit, with every name the same row has in the data (imported phones use
// English names). Rows the form does not know (NFC, SIM, camera trước...) are never touched.
const PHONE_ROWS = [
  { field: 'screen', names: ['Màn hình', 'Display'] },
  { field: 'ram', names: ['RAM'] },
  { field: 'storage', names: ['Bộ nhớ trong', 'Storage'] },
  { field: 'battery', names: ['Pin', 'Battery'] },
  { field: 'camera', names: ['Camera'] },
  { field: 'chip', names: ['Chip'] },
];
const ACCESSORY_ROWS = [
  { field: 'brand', names: ['Thương hiệu', 'Brand'] },
  { field: 'category', names: ['Loại phụ kiện', 'Type'] },
];

const text = (value) => String(value ?? '').trim();

const mergeSpecs = (rows, item, values) => {
  const current = item?.specifications || {};
  const isEmpty = !Object.keys(current).length;
  const specs = { ...current };
  rows.forEach(({ field, names }) => {
    const value = text(values[field]);
    // A field left as it was keeps its row, which may say more than the field ("4685 mAh (ghi chú)").
    if (!isEmpty && value === text(item[field])) return;
    const name = names.find((entry) => Object.hasOwn(current, entry)) || names[0];
    if (value) specs[name] = value;
    else delete specs[name];
  });
  return specs;
};

export const phoneSpecifications = (item, values) => mergeSpecs(PHONE_ROWS, item, values);

export const accessorySpecifications = (item, values) => ({
  ...mergeSpecs(ACCESSORY_ROWS, item, values),
  ...(item ? {} : { 'Bảo hành': '12 tháng' }),
});
