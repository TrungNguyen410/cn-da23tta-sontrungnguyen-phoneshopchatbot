import { FiCheck } from 'react-icons/fi';
import { getOrderStatus, ORDER_TIMELINE } from '../../utils/orderStatus';

// The steps of an order that was not cancelled, those reached ticked. The style sheet lays out one column per step.
export default function OrderTimeline({ status }) {
  const currentIndex = ORDER_TIMELINE.indexOf(status);
  return (
    <div className="order-timeline" style={{ '--steps': ORDER_TIMELINE.length }}>
      {ORDER_TIMELINE.map((step, index) => (
        <div className={index <= currentIndex ? 'active' : ''} key={step}>
          <span>{index <= currentIndex ? <FiCheck /> : index + 1}</span>
          <strong>{getOrderStatus(step).label}</strong>
        </div>
      ))}
    </div>
  );
}
