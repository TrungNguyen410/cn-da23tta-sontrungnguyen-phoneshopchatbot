const { createId } = require('./id');
const { normalizeVietnamesePhone } = require('./phone');

// The receiver details a customer can keep on their account for the next checkout.
// There is no district level: since 01/07/2025 addresses are province + ward/commune.
const SHIPPING_ADDRESS_FIELDS = ['fullName', 'email', 'phone', 'address', 'province', 'ward'];
const REQUIRED_FIELDS = ['fullName', 'phone', 'address', 'province', 'ward'];
const FIELD_LIMITS = {
  fullName: 120,
  email: 254,
  phone: 20,
  address: 255,
  province: 100,
  ward: 100,
};

const toShippingAddress = (source = {}) => {
  const address = Object.fromEntries(
    SHIPPING_ADDRESS_FIELDS.map((field) => [field, String(source?.[field] ?? '').trim()]),
  );
  address.email = address.email.toLowerCase();
  address.phone = normalizeVietnamesePhone(address.phone) || '';
  return address;
};

const isCompleteShippingAddress = (address) => (
  Boolean(address) && REQUIRED_FIELDS.every((field) => String(address[field] || '').trim())
);

// ---------- Address book: "Địa chỉ 1, 2, 3..." on the account ----------
// Each entry is a shipping address plus an `id` and an `isDefault` flag; exactly one entry is the
// default. `User.shippingAddress` keeps a copy of the default so older readers still work.
const ADDRESS_ID_PATTERN = /^[A-Za-z0-9_-]{1,64}$/;

const toSavedAddress = (source = {}) => ({
  id: ADDRESS_ID_PATTERN.test(String(source?.id || '')) ? String(source.id) : createId(),
  ...toShippingAddress(source),
  isDefault: source?.isDefault === true,
});

// Accounts created before the address book have only `shippingAddress`; it becomes Địa chỉ 1.
const savedAddressesOf = (user = {}) => {
  if (Array.isArray(user?.shippingAddresses) && user.shippingAddresses.length) {
    return user.shippingAddresses.map((address) => ({ ...address }));
  }
  if (isCompleteShippingAddress(user?.shippingAddress)) {
    return [{ id: 'legacy-address', ...toShippingAddress(user.shippingAddress), isDefault: true }];
  }
  return [];
};

// Two addresses are the same place for the same receiver when these fields match, ignoring case and spacing.
const ADDRESS_MATCH_FIELDS = ['fullName', 'phone', 'address', 'province', 'ward'];
const normalizeForMatch = (value) => String(value || '').normalize('NFC').trim().replace(/\s+/g, ' ').toLowerCase();
const addressKey = (address = {}) => ADDRESS_MATCH_FIELDS
  .map((field) => normalizeForMatch(field === 'phone' ? normalizeVietnamesePhone(address.phone) || address.phone : address[field]))
  .join('|');

// Keeps complete entries, drops duplicates and leaves exactly one default (the first one when none is marked).
const normalizeAddressBook = (addresses = []) => {
  const seenKeys = new Set();
  const seenIds = new Set();
  const book = [];
  for (const entry of addresses) {
    const address = toSavedAddress(entry);
    if (!isCompleteShippingAddress(address)) continue;
    const key = addressKey(address);
    if (seenKeys.has(key)) continue;
    if (seenIds.has(address.id)) address.id = createId();
    seenKeys.add(key);
    seenIds.add(address.id);
    book.push(address);
  }
  const defaultIndex = Math.max(0, book.findIndex((address) => address.isDefault));
  return book.map((address, index) => ({ ...address, isDefault: index === defaultIndex }));
};

// The fields to write on the user: the list and the copy of its default.
const addressBookUpdate = (addresses) => {
  const shippingAddresses = normalizeAddressBook(addresses);
  const fallback = shippingAddresses.find((address) => address.isDefault);
  return {
    shippingAddresses,
    shippingAddress: fallback ? toShippingAddress(fallback) : null,
  };
};

// Adds the receiver of an order to the book unless it is already there; `makeDefault` also selects it.
const addToAddressBook = (addresses, customer, { makeDefault = false } = {}) => {
  const candidate = toShippingAddress(customer);
  if (!isCompleteShippingAddress(candidate)) return null;
  const key = addressKey(candidate);
  const book = addresses.map((address) => ({ ...address }));
  let entry = book.find((address) => addressKey(address) === key);
  if (entry) {
    if (candidate.email) entry.email = candidate.email;
  } else {
    entry = { id: createId(), ...candidate, isDefault: false };
    book.push(entry);
  }
  if (makeDefault || book.length === 1) {
    book.forEach((address) => { address.isDefault = address === entry; });
  }
  return book;
};

module.exports = {
  FIELD_LIMITS,
  SHIPPING_ADDRESS_FIELDS,
  addToAddressBook,
  addressBookUpdate,
  addressKey,
  isCompleteShippingAddress,
  normalizeAddressBook,
  savedAddressesOf,
  toShippingAddress,
};
