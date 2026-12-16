const specialOrderService = require('../services/specialOrderService');

const INTERVAL_MS = 10 * 60 * 1000;

const expireSpecialOrderQuotes = async (now = new Date()) => {
  try {
    const expired = await specialOrderService.expireQuotes(now);
    if (expired.length) console.log(`Cancelled ${expired.length} unpaid special-order quote(s): ${expired.join(', ')}`);
    return expired;
  } catch (error) {
    // A failed sweep is retried on the next tick; it must never stop the server.
    console.error('Could not expire special-order quotes:', error.message);
    return [];
  }
};

// Runs once at start-up (catching up after the host was asleep), then every 10 minutes.
const startExpireSpecialOrderQuotes = (intervalMs = INTERVAL_MS) => {
  expireSpecialOrderQuotes();
  const timer = setInterval(() => expireSpecialOrderQuotes(), intervalMs);
  timer.unref();
  return timer;
};

module.exports = { expireSpecialOrderQuotes, startExpireSpecialOrderQuotes };
