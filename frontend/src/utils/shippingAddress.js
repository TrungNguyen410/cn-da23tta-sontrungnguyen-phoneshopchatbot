import { isValidEmail, isValidVietnamesePhone, validateRequired } from './validators';
import { matchWard } from './wards';

// Receiver details kept on the account (same fields as the backend `User.shippingAddress`).
export const SHIPPING_ADDRESS_FIELDS = ['fullName', 'email', 'phone', 'address', 'province', 'ward'];

export const pickShippingAddress = (source = {}) => Object.fromEntries(
  SHIPPING_ADDRESS_FIELDS.map((field) => [field, String(source?.[field] ?? '').trim()]),
);

// Checkout needs every field, email included, before a saved address can skip the form.
export const isUsableSavedAddress = (address) => (
  Boolean(address) && SHIPPING_ADDRESS_FIELDS.every((field) => String(address[field] || '').trim())
);

export const formatShippingAddress = (address = {}) => (
  [address.address, address.ward, address.province].filter(Boolean).join(', ')
);

export const emptyShippingAddress = (user = {}) => ({
  fullName: user.fullName || '',
  email: user.email || '',
  phone: user.phone || '',
  address: user.address || '',
  province: '',
  ward: '',
});

// `wards` is the province's list once loaded; before that the ward is only checked for presence.
export function validateShippingAddress(address, { wards = [], wardsReady = false } = {}) {
  const errors = validateRequired({
    fullName: address.fullName,
    email: address.email,
    phone: address.phone,
    address: address.address,
    province: address.province,
    ward: address.ward,
  });
  if (address.email && !isValidEmail(address.email)) errors.email = 'Email không đúng định dạng';
  if (address.phone && !isValidVietnamesePhone(address.phone)) errors.phone = 'Số điện thoại Việt Nam phải có 10 số';
  if (address.ward && wardsReady && wards.length && !matchWard(wards, address.ward)) {
    errors.ward = 'Chọn phường/xã/đặc khu có trong danh sách của tỉnh/thành đã chọn';
  }
  return errors;
}

// Store pickup: only the contact person is needed.
export function validatePickupContact(contact) {
  const { fullName, email, phone } = validateShippingAddress({ ...contact, address: '-', province: '-', ward: '' });
  return Object.fromEntries(Object.entries({ fullName, email, phone }).filter(([, message]) => message));
}

// ---------- Address book: "Địa chỉ 1, 2, 3..." (same rules as the backend utils/shippingAddress) ----------
const createAddressId = () => (
  `addr-${globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`}`
);

const REQUIRED_FIELDS = ['fullName', 'phone', 'address', 'province', 'ward'];
export const isCompleteShippingAddress = (address) => (
  Boolean(address) && REQUIRED_FIELDS.every((field) => String(address[field] || '').trim())
);

// Accounts saved before the address book only have `shippingAddress`; it becomes Địa chỉ 1.
export const savedAddressesOf = (user) => {
  if (Array.isArray(user?.shippingAddresses) && user.shippingAddresses.length) {
    return user.shippingAddresses.map((address) => ({ ...address }));
  }
  if (isCompleteShippingAddress(user?.shippingAddress)) {
    return [{ id: 'legacy-address', ...pickShippingAddress(user.shippingAddress), isDefault: true }];
  }
  return [];
};

export const defaultAddressOf = (addresses = []) => addresses.find((address) => address.isDefault) || addresses[0] || null;

const normalizeForMatch = (value) => String(value || '').normalize('NFC').trim().replace(/\s+/g, ' ').toLowerCase();
const phoneDigits = (value) => {
  const digits = String(value || '').replace(/\D/g, '');
  return digits.startsWith('84') && digits.length === 11 ? `0${digits.slice(2)}` : digits;
};
// Same receiver at the same place, ignoring case and spacing (email is not compared).
export const addressKey = (address = {}) => [
  normalizeForMatch(address.fullName),
  phoneDigits(address.phone),
  normalizeForMatch(address.address),
  normalizeForMatch(address.province),
  normalizeForMatch(address.ward),
].join('|');

// Keeps complete entries, drops duplicates and leaves exactly one default (the first when none is marked).
export const normalizeAddressBook = (addresses = []) => {
  const seen = new Set();
  const book = [];
  addresses.forEach((entry) => {
    const address = { id: entry?.id || createAddressId(), ...pickShippingAddress(entry), isDefault: entry?.isDefault === true };
    const key = addressKey(address);
    if (!isCompleteShippingAddress(address) || seen.has(key)) return;
    seen.add(key);
    book.push(address);
  });
  const defaultIndex = Math.max(0, book.findIndex((address) => address.isDefault));
  return book.map((address, index) => ({ ...address, isDefault: index === defaultIndex }));
};

// Adds an order's receiver unless already saved; `makeDefault` also selects it. Returns null for an incomplete address.
export const addToAddressBook = (addresses, customer, { makeDefault = false } = {}) => {
  const candidate = pickShippingAddress(customer);
  if (!isCompleteShippingAddress(candidate)) return null;
  const key = addressKey(candidate);
  const book = addresses.map((address) => ({ ...address }));
  let entry = book.find((address) => addressKey(address) === key);
  if (entry) {
    if (candidate.email) entry.email = candidate.email;
  } else {
    entry = { id: createAddressId(), ...candidate, isDefault: false };
    book.push(entry);
  }
  if (makeDefault || book.length === 1) {
    book.forEach((address) => { address.isDefault = address === entry; });
  }
  return book;
};

// The user fields that change with the book: the list and the copy of its default.
export const addressBookFields = (addresses) => {
  const shippingAddresses = normalizeAddressBook(addresses);
  const fallback = defaultAddressOf(shippingAddresses);
  return { shippingAddresses, shippingAddress: fallback ? pickShippingAddress(fallback) : null };
};
