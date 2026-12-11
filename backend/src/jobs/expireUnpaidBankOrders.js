const orderService = require('../services/orderService');

const INTERVAL_MS = 60 * 1000;

const expireUnpaidBankOrders = async (now = new Date()) => {
  try {
    const expired = await orderService.expireUnpaidBankOrders(now);
    if (expired.length) {
      console.log(`Cancelled ${expired.length} unpaid bank-transfer order(s): ${expired.join(', ')}`);
    }
    return expired;
  } catch (error) {
    // A failed sweep is retried on the next tick; it must never stop the server.
    console.error('Could not expire unpaid bank-transfer orders:', error.message);
    return [];
  }
};

// Runs once at start-up (catching up after the host was asleep), then every minute.
const startExpireUnpaidBankOrders = (intervalMs = INTERVAL_MS) => {
  expireUnpaidBankOrders();
  const timer = setInterval(() => expireUnpaidBankOrders(), intervalMs);
  timer.unref();
  return timer;
};

module.exports = { expireUnpaidBankOrders, startExpireUnpaidBankOrders };
