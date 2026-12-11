const nodemailer = require('nodemailer');
const env = require('../config/env');

const escapeHtml = (value) => String(value)
  .replaceAll('&', '&amp;')
  .replaceAll('<', '&lt;')
  .replaceAll('>', '&gt;')
  .replaceAll('"', '&quot;');

const EMAIL_PATTERN = /^[^\s@<>"]+@[^\s@<>"]+\.[^\s@<>"]+$/;

// Sends plain transactional emails. Without SMTP settings it does nothing, so the shop
// keeps working (and tests stay offline); a transport can be injected for tests.
class EmailService {
  constructor() {
    this.transport = undefined;
  }

  setTransport(transport) {
    this.transport = transport;
  }

  isConfigured() {
    return Boolean(this.transport) || Boolean(env.smtp.host && env.smtp.from);
  }

  getTransport() {
    if (this.transport) return this.transport;
    if (!env.smtp.host || !env.smtp.from) return null;
    this.transport = nodemailer.createTransport({
      host: env.smtp.host,
      port: env.smtp.port,
      secure: env.smtp.secure,
      ...(env.smtp.user ? { auth: { user: env.smtp.user, pass: env.smtp.pass } } : {}),
      disableFileAccess: true,
      disableUrlAccess: true,
    });
    return this.transport;
  }

  siteLink(path = '/') {
    const base = String(env.publicSiteUrl || env.frontendUrl || '').replace(/\/+$/u, '');
    return `${base}${path.startsWith('/') ? path : `/${path}`}`;
  }

  // Returns true when the message was handed to the SMTP server, false when skipped or failed.
  async send({ to, subject, text, link }) {
    const recipient = String(to || '').trim();
    if (!EMAIL_PATTERN.test(recipient)) return false;
    const transport = this.getTransport();
    if (!transport) return false;
    const url = link ? this.siteLink(link) : '';
    const plain = url ? `${text}\n\nXem chi tiết: ${url}` : text;
    const html = [
      '<div style="font-family:Arial,sans-serif;font-size:15px;color:#100c2e;line-height:1.6">',
      `<h2 style="font-size:18px">${escapeHtml(subject)}</h2>`,
      `<p>${escapeHtml(text)}</p>`,
      url ? `<p><a href="${escapeHtml(url)}">Xem chi tiết trên PhoneShopAI</a></p>` : '',
      '<p style="color:#6a6690;font-size:13px">Email tự động từ PhoneShopAI, vui lòng không trả lời.</p>',
      '</div>',
    ].join('');
    try {
      await transport.sendMail({
        from: env.smtp.from || 'PhoneShopAI <no-reply@phoneshopai.vn>',
        to: recipient,
        subject: `[PhoneShopAI] ${subject}`,
        text: plain,
        html,
      });
      return true;
    } catch (error) {
      console.error('Could not send email:', error.message);
      return false;
    }
  }
}

module.exports = new EmailService();
