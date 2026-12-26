// Local calendar day, `days` from today, in the YYYY-MM-DD form date inputs use.
export const inDays = (days) => {
  const date = new Date(Date.now() + days * 24 * 60 * 60 * 1000);
  const local = new Date(date.getTime() - date.getTimezoneOffset() * 60000);
  return local.toISOString().slice(0, 10);
};
