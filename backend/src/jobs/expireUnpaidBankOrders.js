const orderService = require('../services/orderService');

const INTERVAL_MS = 60 * 1000;

const expireUnpaidBankOrders = async (now = new Date()) => {
  let expired = [];
  try {
    expired = await orderService.expireUnpaidBankOrders(now);
    if (expired.length) {
      console.log(`Cancelled ${expired.length} unpaid bank-transfer order(s): ${expired.join(', ')}`);
    }
  } catch (error) {
    // A failed sweep is retried on the next tick; it must never stop the server.
    console.error('Could not expire unpaid bank-transfer orders:', error.message);
  }
  // The same sweep releases store-pickup orders nobody collected within the hold period.
  try {
    const uncollected = await orderService.expireUncollectedPickupOrders(now);
    if (uncollected.length) {
      console.log(`Cancelled ${uncollected.length} uncollected pickup order(s): ${uncollected.join(', ')}`);
    }
  } catch (error) {
    console.error('Could not expire uncollected pickup orders:', error.message);
  }
  return expired;
};

// Runs once at start-up (catching up after the host was asleep), then every minute.
const startExpireUnpaidBankOrders = (intervalMs = INTERVAL_MS) => {
  expireUnpaidBankOrders();
  const timer = setInterval(() => expireUnpaidBankOrders(), intervalMs);
  timer.unref();
  return timer;
};

module.exports = { expireUnpaidBankOrders, startExpireUnpaidBankOrders };
