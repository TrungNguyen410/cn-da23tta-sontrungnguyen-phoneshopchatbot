import { Link } from 'react-router-dom';

// A dashboard list of catalog items (slow stock, newly added) with a link to the filtered product page.
export default function InventoryCard({ id, title, subtitle, list, emptyText, itemLink, footerLinks = [], describe, badge }) {
  const items = list?.items || [];
  const total = list?.total || 0;
  return (
    <div className="admin-card low-stock-card inventory-card" id={id}>
      <div className="card-heading">
        <div><h2>{title}</h2><span>{subtitle}</span></div>
        {total > 0 && <b className="low-stock-count">{total}</b>}
      </div>
      {items.length === 0 ? (
        <p className="dashboard-empty">{emptyText}</p>
      ) : (
        <ul>
          {items.map((item) => (
            <li key={`${item.type}-${item.id}`}>
              <img src={item.image} alt="" />
              <Link to={itemLink(item.type)} title={item.name}>
                <strong>{item.name}</strong><small>{describe(item)}</small>
              </Link>
              {badge(item)}
            </li>
          ))}
        </ul>
      )}
      {total > 0 && (
        <div className="inventory-more">
          {total > items.length && <small>Đang hiện {items.length}/{total} mặt hàng</small>}
          {footerLinks.map((link) => <Link key={link.to} to={link.to}>{link.label}</Link>)}
        </div>
      )}
    </div>
  );
}
