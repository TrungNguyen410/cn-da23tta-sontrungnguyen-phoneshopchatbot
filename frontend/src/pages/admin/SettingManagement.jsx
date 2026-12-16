import { useEffect, useState } from 'react';
import { FiGlobe, FiMail, FiMapPin, FiPhone, FiSave, FiSend, FiSettings, FiTruck } from 'react-icons/fi';
import { toast } from 'react-toastify';
import { settingsApi } from '../../api/settingsApi';
import { getStoreSettings, saveStoreSettings } from '../../utils/storeSettings';
import { isValidEmail, validateRequired } from '../../utils/validators';
import AdminImageUpload from '../../components/admin/AdminImageUpload';
import { useWards } from '../../hooks/useWards';
import { SHIPPING_PROVINCES } from '../../utils/shipping';
import { matchWard } from '../../utils/wards';

const SHIPPING_NUMBER_FIELDS = [
  ['freeShippingRadiusKm', 'Bán kính miễn phí'],
  ['provinceShippingFee', 'Phí giao ngoài bán kính'],
  ['freeShippingThreshold', 'Ngưỡng miễn phí'],
];

export default function SettingManagement() {
  const [form, setForm] = useState(getStoreSettings);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  useEffect(() => {
    let active = true;
    settingsApi.getPublic()
      .then((settings) => {
        if (active) setForm(saveStoreSettings(settings));
      })
      .catch((error) => {
        if (active) toast.error(error.friendlyMessage || error.message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, []);

  const { wards } = useWards(form.storeProvince);
  const update = (key, value) => setForm((current) => ({ ...current, [key]: value }));
  const save = async (event) => {
    event.preventDefault();
    if (saving) return;
    if (event.currentTarget.querySelector('[data-uploading="true"]')) {
      toast.error('Vui lòng chờ ảnh tải lên hoàn tất');
      return;
    }
    const errors = validateRequired({
      storeName: form.storeName,
      hotline: form.hotline,
      email: form.email,
      address: form.address,
    });
    if (form.email && !isValidEmail(form.email)) errors.email = 'Email không đúng định dạng';
    for (const [key, label] of SHIPPING_NUMBER_FIELDS) {
      const value = Number(form[key]);
      if (String(form[key]).trim() === '' || !Number.isFinite(value) || value < 0) errors[key] = `${label} phải là số không âm`;
    }
    const depositPercent = Number(form.specialOrderDepositPercent);
    if (!Number.isInteger(depositPercent) || depositPercent < 1 || depositPercent > 100) {
      errors.specialOrderDepositPercent = 'Tỉ lệ đặt cọc phải là số nguyên từ 1 đến 100';
    }
    if (Object.keys(errors).length) return toast.error(Object.values(errors)[0]);
    const nextSettings = Object.fromEntries(
      Object.entries(form).map(([key, value]) => {
        if (SHIPPING_NUMBER_FIELDS.some(([field]) => field === key) || key === 'specialOrderDepositPercent') return [key, Number(value)];
        return [key, typeof value === 'string' ? value.trim() : value];
      }),
    );
    setSaving(true);
    try {
      const saved = await settingsApi.saveAll(nextSettings);
      setForm(saveStoreSettings(saved));
      toast.success('Đã lưu cài đặt hệ thống');
    } catch (error) {
      toast.error(error.friendlyMessage || error.message);
    } finally {
      setSaving(false);
    }
  };
  return (
    <form className="settings-layout" onSubmit={save}>
      <section className="admin-card settings-card">
        <div className="settings-heading"><FiSettings /><div><h2>Thông tin cửa hàng</h2><p>Thông tin hiển thị trên website.</p></div></div>
        <div className="form-grid">
          <label className="form-field full"><span>Tên cửa hàng</span><input value={form.storeName} onChange={(event) => update('storeName', event.target.value)} /></label>
          <label className="form-field"><span><FiPhone /> Hotline</span><input value={form.hotline} onChange={(event) => update('hotline', event.target.value)} /></label>
          <label className="form-field"><span><FiMail /> Email</span><input value={form.email} onChange={(event) => update('email', event.target.value)} /></label>
          <label className="form-field full"><span><FiMapPin /> Địa chỉ</span><textarea rows="3" value={form.address} onChange={(event) => update('address', event.target.value)} /></label>
          <AdminImageUpload label="Logo cửa hàng" value={form.logo} onChange={(value) => update('logo', value)} />
        </div>
      </section>
      <section className="admin-card settings-card">
        <div className="settings-heading"><FiTruck /><div><h2>Vận chuyển</h2><p>Miễn phí giao hàng cho khách ở trong bán kính quanh phường của cửa hàng (đo trên bản đồ OpenStreetMap). Đổi phường thì vùng miễn phí đổi theo.</p></div></div>
        <div className="form-grid">
          <label className="form-field"><span>Tỉnh/thành của cửa hàng</span>
            <select value={form.storeProvince} onChange={(event) => setForm((current) => ({ ...current, storeProvince: event.target.value, storeWard: '' }))}>
              <option value="">Chọn tỉnh/thành phố</option>
              {SHIPPING_PROVINCES.map((province) => <option key={province} value={province}>{province}</option>)}
            </select>
          </label>
          <label className="form-field"><span>Phường/xã của cửa hàng (tâm vùng miễn phí)</span>
            <input
              list={wards.length ? 'store-ward-options' : undefined}
              value={form.storeWard}
              disabled={!form.storeProvince}
              placeholder="Gõ để tìm, ví dụ: Sài Gòn"
              onChange={(event) => update('storeWard', event.target.value)}
              onBlur={() => { const official = matchWard(wards, form.storeWard); if (official) update('storeWard', official); }}
            />
            {wards.length > 0 && <datalist id="store-ward-options">{wards.map((ward) => <option key={ward} value={ward} />)}</datalist>}
          </label>
          <label className="form-field"><span>Bán kính miễn phí (km)</span><input type="number" min="0" step="0.5" value={form.freeShippingRadiusKm} onChange={(event) => update('freeShippingRadiusKm', event.target.value)} /></label>
          <label className="form-field"><span>Phí giao ngoài bán kính (đ)</span><input type="number" min="0" step="1000" value={form.provinceShippingFee} onChange={(event) => update('provinceShippingFee', event.target.value)} /></label>
          <label className="form-field full"><span>Miễn phí cho đơn từ (đ)</span><input type="number" min="0" step="100000" value={form.freeShippingThreshold} onChange={(event) => update('freeShippingThreshold', event.target.value)} /></label>
        </div>
      </section>
      <section className="admin-card settings-card">
        <div className="settings-heading"><FiSend /><div><h2>Đặt hàng theo yêu cầu</h2><p>Máy cửa hàng chưa bán: khách cọc theo tỉ lệ này của giá báo, hạn cọc 3 ngày.</p></div></div>
        <div className="form-grid">
          <label className="form-field full"><span>Tiền cọc (% giá máy báo cho khách)</span><input type="number" min="1" max="100" step="1" value={form.specialOrderDepositPercent} onChange={(event) => update('specialOrderDepositPercent', event.target.value)} /></label>
        </div>
      </section>
      <section className="admin-card settings-card">
        <div className="settings-heading"><FiGlobe /><div><h2>Mạng xã hội</h2><p>Các kênh chính thức của PhoneShopAI.</p></div></div>
        <div className="form-grid">
          <label className="form-field full"><span>Facebook</span><input value={form.facebook} onChange={(event) => update('facebook', event.target.value)} /></label>
          <label className="form-field full"><span>Instagram</span><input value={form.instagram} onChange={(event) => update('instagram', event.target.value)} /></label>
          <label className="form-field full"><span>YouTube</span><input value={form.youtube} onChange={(event) => update('youtube', event.target.value)} /></label>
          <label className="form-field full"><span>Zalo URL (tùy chọn)</span><input value={form.zaloUrl || ''} onChange={(event) => update('zaloUrl', event.target.value)} placeholder="https://zalo.me/..." /></label>
        </div>
      </section>
      <div className="settings-actions">
        <button className="btn btn-primary" disabled={loading || saving}>
          <FiSave /> {saving ? 'Đang lưu…' : 'Lưu cài đặt'}
        </button>
      </div>
    </form>
  );
}
