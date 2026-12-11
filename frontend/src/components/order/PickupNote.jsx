import { FiHome } from 'react-icons/fi';
import { formatDate } from '../../utils/formatCurrency';

// Shown on a store-pickup order instead of the tracking number: where to collect it and until when.
export default function PickupNote({ order }) {
  if (order?.fulfillmentMethod !== 'pickup') return null;
  return (
    <div className="order-shipping-note pickup-note">
      <strong><FiHome aria-hidden="true" /> Nhận tại cửa hàng</strong>
      {order.pickupStore?.address && <span>{order.pickupStore.address}</span>}
      {order.status === 'ready_for_pickup' && order.pickupDeadline
        ? <span>Hàng đã sẵn sàng, giữ đến: <b>{formatDate(order.pickupDeadline, true)}</b></span>
        : ['pending', 'confirmed'].includes(order.status) && <span>Cửa hàng sẽ báo khi hàng sẵn sàng để bạn tới nhận.</span>}
    </div>
  );
}
