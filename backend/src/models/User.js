const mongoose = require('mongoose');
const softDeletePlugin = require('./plugins/softDeletePlugin');
const { baseSchemaOptions, stringId } = require('./baseSchemaOptions');

const shippingAddressSchema = new mongoose.Schema(
  {
    fullName: { type: String, trim: true, default: '' },
    email: { type: String, lowercase: true, trim: true, default: '' },
    phone: { type: String, trim: true, default: '' },
    address: { type: String, trim: true, default: '' },
    province: { type: String, trim: true, default: '' },
    ward: { type: String, trim: true, default: '' },
  },
  { _id: false },
);

// One entry of the address book ("Địa chỉ 1, 2, 3..."): the receiver fields plus a string id and the default flag.
const savedAddressSchema = new mongoose.Schema(
  {
    id: { type: String, required: true, trim: true },
    ...shippingAddressSchema.obj,
    isDefault: { type: Boolean, default: false },
  },
  { _id: false, id: false },
);

const userSchema = new mongoose.Schema(
  {
    _id: stringId,
    fullName: { type: String, required: true, trim: true },
    email: { type: String, lowercase: true, trim: true },
    // Google/Facebook accounts have no phone or password; the receiver phone is entered at checkout.
    phone: { type: String, trim: true },
    password: { type: String, select: false },
    authProvider: { type: String, enum: ['phone', 'google', 'facebook'], default: 'phone' },
    firebaseUid: { type: String, trim: true },
    role: { type: String, enum: ['customer', 'admin'], default: 'customer', index: true },
    status: { type: String, enum: ['active', 'locked', 'inactive'], default: 'active', index: true },
    address: { type: String, default: '' },
    // Every address the customer has shipped to or added; one of them is the default picked at checkout.
    shippingAddresses: { type: [savedAddressSchema], default: [] },
    // Copy of the default entry (older accounts only have this field; it becomes "Địa chỉ 1").
    shippingAddress: { type: shippingAddressSchema, default: null },
    avatar: { type: String, default: '' },
    wishlist: { type: [String], default: [] },
    emailVerified: { type: Boolean, default: true, index: true },
    emailVerifiedAt: { type: Date, default: null },
    phoneVerified: { type: Boolean, default: true, index: true },
    phoneVerifiedAt: { type: Date, default: null },
  },
  baseSchemaOptions,
);

userSchema.plugin(softDeletePlugin);
userSchema.index(
  { phone: 1 },
  {
    name: 'user_phone_set_active_unique',
    unique: true,
    partialFilterExpression: { phone: { $type: 'string' }, isDeleted: false },
  },
);
userSchema.index(
  { email: 1 },
  {
    name: 'user_email_active_unique',
    unique: true,
    partialFilterExpression: { email: { $type: 'string' }, isDeleted: false },
  },
);

userSchema.index(
  { firebaseUid: 1 },
  {
    name: 'user_firebase_uid_active_unique',
    unique: true,
    partialFilterExpression: { firebaseUid: { $type: 'string' }, isDeleted: false },
  },
);

module.exports = mongoose.model('User', userSchema);
