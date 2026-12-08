import { useState } from 'react';
import { FiEdit2, FiMapPin, FiPlus, FiStar, FiTrash2 } from 'react-icons/fi';
import { toast } from 'react-toastify';
import ConfirmModal from '../common/ConfirmModal';
import ShippingAddressFields from './ShippingAddressFields';
import { useWards } from '../../hooks/useWards';
import {
  emptyShippingAddress,
  formatShippingAddress,
  pickShippingAddress,
  savedAddressesOf,
  validateShippingAddress,
} from '../../utils/shippingAddress';
import { matchWard } from '../../utils/wards';

const NEW_ADDRESS = 'new';

// The account's address book: "Địa chỉ 1, 2, 3...". Every change sends the whole list to the profile
// endpoint, which keeps exactly one default (the one checkout picks first).
export default function AddressBook({ user, updateProfile }) {
  const [addresses, setAddresses] = useState(() => savedAddressesOf(user));
  const [editingId, setEditingId] = useState(null);
  const [draft, setDraft] = useState(() => emptyShippingAddress(user));
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const [deleteId, setDeleteId] = useState(null);
  const { wards, ready: wardsReady, failed: wardsFailed } = useWards(editingId ? draft.province : '');

  const persist = async (book, successMessage) => {
    setSaving(true);
    try {
      const updated = await updateProfile({ shippingAddresses: book });
      setAddresses(savedAddressesOf(updated));
      toast.success(successMessage);
      return true;
    } catch (error) {
      toast.error(error.friendlyMessage || error.message);
      return false;
    } finally {
      setSaving(false);
    }
  };

  const startAdding = () => {
    setEditingId(NEW_ADDRESS);
    setDraft(emptyShippingAddress(user));
    setErrors({});
  };
  const startEditing = (address) => {
    setEditingId(address.id);
    setDraft(pickShippingAddress(address));
    setErrors({});
  };
  const stopEditing = () => {
    setEditingId(null);
    setErrors({});
  };
  const updateDraft = (key, value) => {
    setDraft((current) => ({ ...current, [key]: value }));
    setErrors((current) => ({ ...current, [key]: '' }));
  };

  const saveDraft = async (event) => {
    event.preventDefault();
    const nextErrors = validateShippingAddress(draft, { wards, wardsReady });
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length) {
      toast.error('Vui lòng kiểm tra lại địa chỉ nhận hàng');
      return;
    }
    const address = pickShippingAddress({
      ...draft,
      ward: (wardsReady && matchWard(wards, draft.ward)) || draft.ward,
    });
    const book = editingId === NEW_ADDRESS
      ? [...addresses, { ...address, isDefault: addresses.length === 0 }]
      : addresses.map((item) => (item.id === editingId ? { ...item, ...address } : item));
    if (await persist(book, editingId === NEW_ADDRESS ? 'Đã thêm địa chỉ mới' : 'Đã cập nhật địa chỉ')) stopEditing();
  };

  const makeDefault = (id) => persist(
    addresses.map((item) => ({ ...item, isDefault: item.id === id })),
    'Đã đặt làm địa chỉ mặc định',
  );

  const removeAddress = async () => {
    const id = deleteId;
    setDeleteId(null);
    if (await persist(addresses.filter((item) => item.id !== id), 'Đã xoá địa chỉ') && editingId === id) stopEditing();
  };

  const form = (
    <form className="address-book-form" onSubmit={saveDraft}>
      <h3>{editingId === NEW_ADDRESS ? `Thêm địa chỉ ${addresses.length + 1}` : 'Sửa địa chỉ'}</h3>
      <ShippingAddressFields
        idPrefix="profile-address"
        value={draft}
        errors={errors}
        onChange={updateDraft}
        wards={wards}
        wardsFailed={wardsFailed}
      />
      <div className="address-book-form-actions">
        <button className="btn btn-primary" disabled={saving}>{saving ? 'Đang lưu…' : 'Lưu địa chỉ'}</button>
        <button type="button" className="btn btn-outline" onClick={stopEditing} disabled={saving}>Huỷ</button>
      </div>
    </form>
  );

  return (
    <section className="account-address-book">
      <div className="content-heading">
        <h2>Sổ địa chỉ nhận hàng</h2>
        <p>Địa chỉ mới dùng khi đặt hàng được tự lưu vào đây. Địa chỉ mặc định được chọn sẵn khi thanh toán. Địa chỉ theo đơn vị hành chính mới (tỉnh/thành, phường/xã).</p>
      </div>
      {addresses.length === 0 && editingId !== NEW_ADDRESS && (
        <p className="address-book-empty"><FiMapPin aria-hidden="true" /> Bạn chưa lưu địa chỉ nào.</p>
      )}
      {addresses.length > 0 && (
        <ul className="address-book-list">
          {addresses.map((address, index) => (
            editingId === address.id ? <li key={address.id} className="is-editing">{form}</li> : (
              <li key={address.id} className={address.isDefault ? 'is-default' : ''}>
                <div className="address-book-text">
                  <strong>
                    Địa chỉ {index + 1}
                    {address.isDefault && <span className="address-default-badge">Mặc định</span>}
                  </strong>
                  <span>{address.fullName} · {address.phone}</span>
                  <p>{formatShippingAddress(address)}</p>
                  {address.email && <small>{address.email}</small>}
                </div>
                <div className="address-book-actions">
                  {!address.isDefault && (
                    <button type="button" onClick={() => makeDefault(address.id)} disabled={saving}>
                      <FiStar /> Đặt mặc định
                    </button>
                  )}
                  <button type="button" onClick={() => startEditing(address)} disabled={saving} aria-label={`Sửa địa chỉ ${index + 1}`}>
                    <FiEdit2 /> Sửa
                  </button>
                  <button type="button" className="danger" onClick={() => setDeleteId(address.id)} disabled={saving} aria-label={`Xoá địa chỉ ${index + 1}`}>
                    <FiTrash2 /> Xoá
                  </button>
                </div>
              </li>
            )
          ))}
        </ul>
      )}
      {editingId === NEW_ADDRESS ? form : (
        <button type="button" className="btn btn-outline address-book-add" onClick={startAdding} disabled={saving}>
          <FiPlus /> Thêm địa chỉ
        </button>
      )}
      <ConfirmModal
        open={Boolean(deleteId)}
        title="Xoá địa chỉ này?"
        confirmText="Xoá"
        message="Địa chỉ sẽ bị xoá khỏi sổ địa chỉ. Nếu đây là địa chỉ mặc định, địa chỉ đầu tiên còn lại sẽ thành mặc định."
        onCancel={() => setDeleteId(null)}
        onConfirm={removeAddress}
      />
    </section>
  );
}
