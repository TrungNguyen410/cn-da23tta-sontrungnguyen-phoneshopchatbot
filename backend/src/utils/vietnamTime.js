// Business dates (voucher validity, order numbers) follow the shop's calendar in Vietnam,
// whatever timezone the server runs in. Vietnam has no daylight saving time, so a fixed offset is exact.
const VIETNAM_OFFSET_MS = 7 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;

// The instant 00:00 Vietnam time on the Vietnam calendar day that contains `value`.
const vietnamDayStart = (value = new Date()) => {
  const shifted = new Date(new Date(value).getTime() + VIETNAM_OFFSET_MS);
  return new Date(Date.UTC(shifted.getUTCFullYear(), shifted.getUTCMonth(), shifted.getUTCDate()) - VIETNAM_OFFSET_MS);
};

// The last millisecond (23:59:59.999 Vietnam time) of the Vietnam calendar day that contains `value`.
const vietnamDayEnd = (value = new Date()) => new Date(vietnamDayStart(value).getTime() + DAY_MS - 1);

// yymmdd of the Vietnam calendar day, used in order numbers (TPyymmdd####).
const vietnamDatePart = (value = new Date()) => (
  new Date(new Date(value).getTime() + VIETNAM_OFFSET_MS).toISOString().slice(2, 10).replaceAll('-', '')
);

module.exports = { DAY_MS, vietnamDatePart, vietnamDayEnd, vietnamDayStart };
