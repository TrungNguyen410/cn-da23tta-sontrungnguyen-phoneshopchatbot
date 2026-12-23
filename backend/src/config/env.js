const path = require('path');

require('dotenv').config({ quiet: true });

const nodeEnv = process.env.NODE_ENV || 'development';
const isProduction = nodeEnv === 'production';
const port = Number(process.env.PORT || 5000);

const parseHttpUrl = (name, developmentFallback = '') => {
  const value = String(process.env[name] || (isProduction ? '' : developmentFallback)).trim();
  let parsed;

  try {
    parsed = new URL(value);
  } catch {
    throw new Error(`${name} must be an absolute HTTP(S) URL`);
  }

  if (!['http:', 'https:'].includes(parsed.protocol)) {
    throw new Error(`${name} must be an absolute HTTP(S) URL`);
  }

  return parsed;
};

const positiveNumber = (value, fallback) => {
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
};

const isLoopbackHostname = (hostname) => {
  const normalized = hostname
    .toLowerCase()
    .replace(/^\[|\]$/g, '')
    .replace(/\.+$/u, '');
  return normalized === 'localhost'
    || normalized.endsWith('.localhost')
    || normalized === '::1'
    || /^::ffff:7f[0-9a-f]{2}:/u.test(normalized)
    || /^127\./.test(normalized);
};

const requiredOrigin = (name, developmentFallback = '', { rejectLoopback = false } = {}) => {
  const parsed = parseHttpUrl(name, developmentFallback);
  if (
    parsed.username
    || parsed.password
    || !/^\/+$/u.test(parsed.pathname)
    || parsed.search
    || parsed.hash
  ) {
    throw new Error(`${name} must be an HTTP(S) origin without credentials, path, query, or fragment`);
  }
  if (rejectLoopback && isLoopbackHostname(parsed.hostname)) {
    throw new Error(`${name} must not use a loopback host on Render`);
  }

  return parsed.origin;
};

const getJwtSecret = (name, developmentFallback) => {
  const value = process.env[name] || (isProduction ? '' : developmentFallback);
  const looksLikePlaceholder = /^(change|replace|dev|docker|example|test)[\s_-]/i.test(value);
  if (isProduction && (!value || value.length < 32 || looksLikePlaceholder)) {
    throw new Error(`${name} phải là giá trị mạnh, duy nhất và có ít nhất 32 ký tự trong môi trường production`);
  }

  return value;
};

const detectedPlatformTarget = process.env.VERCEL
  ? 'vercel'
  : process.env.NETLIFY
    ? 'netlify'
    : process.env.AWS_LAMBDA_FUNCTION_NAME
      ? 'aws-lambda'
      : '';
const deploymentTarget = String(
  detectedPlatformTarget
    || process.env.DEPLOYMENT_TARGET
    || (isProduction ? 'render' : 'local'),
).trim().toLowerCase();
const deploymentTargets = new Set([
  'local',
  'docker',
  'render',
  'vercel',
  'netlify',
  'serverless',
  'aws-lambda',
]);
const serverlessTargets = new Set(['vercel', 'netlify', 'serverless', 'aws-lambda']);

if (isProduction) {
  if (!deploymentTargets.has(deploymentTarget)) {
    throw new Error(
      `DEPLOYMENT_TARGET "${deploymentTarget}" is not supported; use render or docker`,
    );
  }
  if (serverlessTargets.has(deploymentTarget)) {
    throw new Error(
      `Serverless production target "${deploymentTarget}" cannot use the local uploads routes; deploy on Render with a persistent disk`,
    );
  }
  if (deploymentTarget === 'local') {
    throw new Error('DEPLOYMENT_TARGET "local" is not supported in production; use docker for local containers');
  }
}

const configuredUploadDir = String(process.env.UPLOAD_DIR || '').trim();
if (isProduction && deploymentTarget === 'render') {
  if (!configuredUploadDir) {
    throw new Error('UPLOAD_DIR is required for Render production');
  }
  if (!path.posix.isAbsolute(configuredUploadDir)) {
    throw new Error('UPLOAD_DIR must be an absolute persistent mount on Render');
  }
  if (configuredUploadDir !== '/app/uploads') {
    throw new Error('UPLOAD_DIR must use the approved Render persistent mount /app/uploads');
  }
}

const rejectRenderLoopback = isProduction && deploymentTarget === 'render';
const trustProxy = deploymentTarget === 'render' ? 1 : false;

const env = {
  nodeEnv,
  port,
  deploymentTarget,
  trustProxy,
  mongoUri: process.env.MONGO_URI || 'mongodb://localhost:27017/techphone_store',
  jwtAccessSecret: getJwtSecret('JWT_ACCESS_SECRET', 'dev-access-secret'),
  jwtRefreshSecret: getJwtSecret('JWT_REFRESH_SECRET', 'dev-refresh-secret'),
  jwtAccessExpiresIn: process.env.JWT_ACCESS_EXPIRES_IN || '15m',
  jwtRefreshExpiresIn: process.env.JWT_REFRESH_EXPIRES_IN || '7d',
  frontendUrl: requiredOrigin(
    'FRONTEND_URL',
    'http://localhost:5173',
    { rejectLoopback: rejectRenderLoopback },
  ),
  publicSiteUrl: requiredOrigin(
    'PUBLIC_SITE_URL',
    process.env.FRONTEND_URL || 'http://localhost:5173',
    { rejectLoopback: rejectRenderLoopback },
  ),
  apiPublicUrl: requiredOrigin(
    'API_PUBLIC_URL',
    `http://localhost:${port}`,
    { rejectLoopback: rejectRenderLoopback },
  ),
  uploadDir: configuredUploadDir || 'uploads',
  bank: {
    name: process.env.BANK_NAME || '',
    bin: process.env.BANK_BIN || '',
    accountNumber: process.env.BANK_ACCOUNT_NUMBER || '',
    accountName: process.env.BANK_ACCOUNT_NAME || '',
    // An unpaid bank-transfer order is cancelled (and its stock released) after this many minutes.
    transferTimeoutMinutes: positiveNumber(process.env.BANK_TRANSFER_TIMEOUT_MINUTES, 15),
  },
  sepay: {
    webhookApiKey: String(process.env.SEPAY_WEBHOOK_API_KEY || '').trim(),
  },
  // Outgoing email for customer notifications. Without SMTP_HOST no email is sent (in-site notices still are).
  smtp: {
    host: String(process.env.SMTP_HOST || '').trim(),
    port: positiveNumber(process.env.SMTP_PORT, 587),
    secure: String(process.env.SMTP_SECURE || '').trim().toLowerCase() === 'true',
    user: String(process.env.SMTP_USER || '').trim(),
    pass: String(process.env.SMTP_PASS || ''),
    from: String(process.env.MAIL_FROM || process.env.SMTP_USER || '').trim(),
  },
  gemini: {
    apiKey: String(process.env.GEMINI_API_KEY || '').trim(),
    // 15/12/2026: gemini-3.5-flash took 16-25 s to start any answer on the shop's key, flash-lite under 1 s.
    model: String(process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite').trim(),
    fallbackModel: String(process.env.GEMINI_FALLBACK_MODEL ?? 'gemini-3-flash-preview,gemini-flash-lite-latest').trim(),
    maxOutputTokens: Number(process.env.GEMINI_MAX_OUTPUT_TOKENS || 2048),
    // minimal | low | medium | high, or empty to keep each model's default (applies to Gemini 3+ only).
    thinkingLevel: String(process.env.GEMINI_THINKING_LEVEL ?? 'low').trim().toLowerCase(),
    // Per request. 40 s made a slow model hold a reply for over a minute before the fallback ran.
    timeoutMs: Number(process.env.GEMINI_TIMEOUT_MS || 15000),
    // How long one model may take to start answering before the next model is tried. Without it one
    // slow model used up the whole turn budget and the fallback models never ran.
    attemptTimeoutMs: positiveNumber(process.env.GEMINI_ATTEMPT_TIMEOUT_MS, 4000),
    // Whole chat turn (every model and tool step). Past it the shop answers in offline mode.
    turnBudgetMs: positiveNumber(process.env.GEMINI_TURN_BUDGET_MS, 10000),
  },
  // Firebase Authentication (Google/Facebook): POST /api/auth/social accepts ID tokens issued for this project only.
  firebase: {
    projectId: String(process.env.FIREBASE_PROJECT_ID || '').trim(),
  },
  // Address -> coordinates for the free-shipping radius (OpenStreetMap Nominatim, no API key).
  // Off in tests so they never call the network; tests inject a fake geocoder instead.
  geocoding: {
    enabled: process.env.GEOCODER_ENABLED
      ? process.env.GEOCODER_ENABLED === 'true'
      : nodeEnv !== 'test',
    url: String(process.env.GEOCODER_URL || 'https://nominatim.openstreetmap.org/search').trim(),
    userAgent: String(process.env.GEOCODER_USER_AGENT || 'PhoneShopAI/1.0').trim(),
    timeoutMs: Number(process.env.GEOCODER_TIMEOUT_MS || 5000),
  },
  sms: {
    accountSid: process.env.TWILIO_ACCOUNT_SID || '',
    authToken: process.env.TWILIO_AUTH_TOKEN || '',
    from: process.env.TWILIO_FROM || '',
  },
};

module.exports = env;
