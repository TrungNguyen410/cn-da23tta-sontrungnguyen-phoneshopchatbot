export const mockVouchers = [
  { id: 'voucher-1', code: 'TECH10', type: 'percent', value: 10, minOrder: 5000000, maxDiscount: 1000000, quantity: 100, startDate: '2026-01-01', endDate: '2026-12-31', active: true },
  { id: 'voucher-2', code: 'GIAM200K', type: 'fixed', value: 200000, minOrder: 3000000, maxDiscount: 200000, quantity: 200, startDate: '2026-01-01', endDate: '2026-12-31', active: true },
  { id: 'voucher-3', code: 'FREESHIP', type: 'shipping', value: 0, minOrder: 500000, maxDiscount: 0, quantity: 500, startDate: '2026-01-01', endDate: '2026-12-31', active: true },
  { id: 'voucher-noel-2026', code: 'NOEL2026', type: 'percent', value: 10, minOrder: 2000000, maxDiscount: 500000, quantity: 100, startDate: '2026-12-20T00:00:00+07:00', endDate: '2026-12-26T23:59:59+07:00', active: true },
  { id: 'voucher-tet-2027', code: 'TET2027', type: 'fixed', value: 2027000, minOrder: 20000000, maxDiscount: 2027000, quantity: 100, startDate: '2026-12-27T00:00:00+07:00', endDate: '2027-01-03T23:59:59+07:00', active: true },
];
