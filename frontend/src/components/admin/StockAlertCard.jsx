import { useEffect, useState } from 'react';
import { FiBell } from 'react-icons/fi';
import { Link } from 'react-router-dom';
import { stockAlertApi } from '../../api/stockAlertApi';

// Sold-out items customers asked to be told about ("báo tôi khi có hàng"), most-wanted first.
export default function StockAlertCard() {
  const [items, setItems] = useState(null);

  useEffect(() => {
    let active = true;
    stockAlertApi.adminSummary()
      .then((data) => { if (active) setItems(Array.isArray(data) ? data : []); })
      .catch(() => { if (active) setItems([]); });
    return () => { active = false; };
  }, []);

  if (!items) return null;
  const total = items.reduce((sum, item) => sum + item.waiting, 0);

  return (
    <div className="admin-card stock-alert-card">
      <div className="card-heading">
        <div><h2>Khách đang chờ hàng</h2><span>Đã đăng ký "Báo tôi khi có hàng"; được báo tự động khi nhập thêm</span></div>
        {total > 0 && <b className="low-stock-count">{total}</b>}
      </div>
      {items.length === 0 ? (
        <p className="dashboard-empty">Chưa có khách nào đang chờ hàng.</p>
      ) : (
        <ul>
          {items.map((item) => (
            <li key={`${item.itemType}-${item.itemId}-${item.variantId || ''}`}>
              <Link to={item.itemType === 'accessory' ? '/admin/accessories' : '/admin/products'} title={`Nhập thêm ${item.name}`}>
                <strong>{item.name}</strong>
                <small>{item.variantLabel || (item.itemType === 'accessory' ? 'Phụ kiện' : 'Điện thoại')} · {item.stock > 0 ? `còn ${item.stock}` : 'hết hàng'}</small>
              </Link>
              <span className="stock-pill is-low"><FiBell aria-hidden="true" />{item.waiting} khách</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
