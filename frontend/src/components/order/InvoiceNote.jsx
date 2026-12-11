import { FiFileText } from 'react-icons/fi';
import { formatDate } from '../../utils/formatCurrency';

// Company invoice on an order: what was asked for and whether the shop has issued it.
export default function InvoiceNote({ order }) {
  const invoice = order?.invoice;
  if (!invoice?.requested) return null;
  return (
    <div className="order-shipping-note invoice-note">
      <strong><FiFileText aria-hidden="true" /> Hóa đơn công ty</strong>
      <span>{invoice.companyName} · MST {invoice.taxCode}</span>
      {invoice.status === 'issued'
        ? <span>Đã xuất hóa đơn số <b>{invoice.number}</b>{invoice.issuedAt ? ` ngày ${formatDate(invoice.issuedAt)}` : ''}, gửi tới {invoice.email}</span>
        : <span>Cửa hàng xuất hóa đơn điện tử sau khi đơn được thanh toán và gửi tới {invoice.email}</span>}
    </div>
  );
}
