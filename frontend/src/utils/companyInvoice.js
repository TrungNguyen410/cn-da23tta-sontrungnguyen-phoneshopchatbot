// Company (VAT) invoice requested at checkout; same rules as backend validators/orderValidators.js.
export const TAX_CODE_PATTERN = /^\d{10}(-\d{3})?$/;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const emptyInvoice = () => ({ companyName: '', taxCode: '', address: '', email: '' });

export const normalizeInvoice = (invoice) => ({
  companyName: String(invoice?.companyName || '').trim(),
  taxCode: String(invoice?.taxCode || '').trim(),
  address: String(invoice?.address || '').trim(),
  email: String(invoice?.email || '').trim().toLowerCase(),
});

export function validateInvoice(invoice) {
  const value = normalizeInvoice(invoice);
  const errors = {};
  if (!value.companyName) errors.invoiceCompanyName = 'Vui lòng nhập tên công ty';
  if (!TAX_CODE_PATTERN.test(value.taxCode)) {
    errors.invoiceTaxCode = 'Mã số thuế gồm 10 chữ số, hoặc 10 chữ số kèm "-" và 3 chữ số với chi nhánh';
  }
  if (!value.address) errors.invoiceAddress = 'Vui lòng nhập địa chỉ công ty';
  if (!EMAIL_PATTERN.test(value.email)) errors.invoiceEmail = 'Email nhận hóa đơn không hợp lệ';
  return errors;
}
