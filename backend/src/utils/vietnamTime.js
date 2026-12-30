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

// The same data with its timestamps written out in Vietnam time, for Gemini, which repeats a date as it reads it: an
// order placed at 01:00 on 29/12 is stored as 18:00 UTC on 28/12 and was told to the customer as the 28th (29/12/2026).
const ISO_DATE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?Z$/;
const ZONE = { timeZone: 'Asia/Ho_Chi_Minh', day: '2-digit', month: '2-digit', year: 'numeric' };
const withVietnamDates = (data) => JSON.parse(JSON.stringify(data), (key, value) => {
  if (typeof value !== 'string' || !ISO_DATE.test(value)) return value;
  return key === 'createdAt'
    ? new Date(value).toLocaleString('vi-VN', { ...ZONE, hour: '2-digit', minute: '2-digit' })
    : new Date(value).toLocaleDateString('vi-VN', ZONE);
});

module.exports = { DAY_MS, vietnamDatePart, vietnamDayEnd, vietnamDayStart, withVietnamDates };
