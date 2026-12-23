const env = require('../../config/env');
const AppError = require('../../utils/AppError');

const API_BASE = 'https://generativelanguage.googleapis.com/v1beta';
// Overloaded models (500/503) are retried once, then the fallback models are tried in order.
const OVERLOADED_STATUSES = new Set([500, 503]);
const RETRY_DELAY_MS = 1200;
// A 429 means a quota is used up, so the model is skipped for a while and the next one is tried at once.
// Only a daily quota keeps a model out for long. The per-minute limit clears within a minute: on
// 23/12/2026 a 10-minute pause after one busy minute left the chatbot offline long after Gemini was back.
const QUOTA_DAY_COOLDOWN_MS = 10 * 60 * 1000;
const QUOTA_MINUTE_COOLDOWN_MS = 60 * 1000;
const cooldownUntil = new Map();

// Reads Google's error body: a quotaId with "PerDay" means the daily quota; otherwise RetryInfo's
// retryDelay ("38s"), kept between 5 s and 2 minutes, or one minute when the body gives none.
const quotaCooldownMs = (detail) => {
  let details = [];
  try {
    details = JSON.parse(detail)?.error?.details || [];
  } catch {
    return QUOTA_MINUTE_COOLDOWN_MS;
  }
  const quotaIds = details.flatMap((item) => (item.violations || []).map((violation) => String(violation.quotaId || '')));
  if (quotaIds.some((id) => /PerDay/i.test(id))) return QUOTA_DAY_COOLDOWN_MS;
  const seconds = Number.parseFloat(details.map((item) => item.retryDelay).find(Boolean));
  return Number.isFinite(seconds) ? Math.min(120000, Math.max(5000, Math.ceil(seconds * 1000))) : QUOTA_MINUTE_COOLDOWN_MS;
};
// A model that did not start answering within GEMINI_ATTEMPT_TIMEOUT_MS is skipped for a while, so the
// next customers do not wait for it again (15/12/2026: gemini-3.5-flash took 16-25 s per request).
const SLOW_COOLDOWN_MS = 5 * 60 * 1000;
const slowUntil = new Map();

const isConfigured = () => Boolean(env.gemini.apiKey);

const isCoolingDown = (model) => (cooldownUntil.get(model) || 0) > Date.now();
const isSlow = (model) => (slowUntil.get(model) || 0) > Date.now();

// GEMINI_FALLBACK_MODEL may list several models separated by commas; each one has its own
// free-tier quota, so the chatbot keeps answering with AI after the primary model runs out.
const fallbackModels = () => String(env.gemini.fallbackModel || '')
  .split(',')
  .map((model) => model.trim())
  .filter((model) => model && model !== env.gemini.model);

const status = () => ({
  configured: isConfigured(),
  model: env.gemini.model,
  fallbackModel: fallbackModels().join(', '),
  quotaExhausted: [env.gemini.model, ...fallbackModels()].filter((model) => model && isCoolingDown(model)),
  slow: [env.gemini.model, ...fallbackModels()].filter((model) => model && isSlow(model)),
});

const resetCooldowns = () => {
  cooldownUntil.clear();
  slowUntil.clear();
};

// Gemini 3 and later think before answering (Flash defaults to MEDIUM), which adds seconds to every
// reply. A shop assistant needs little reasoning, so GEMINI_THINKING_LEVEL (default "low") lowers it.
// Older models and "-latest" aliases do not take thinkingLevel, so they keep their own default.
const supportsThinkingLevel = (model) => {
  const match = /^gemini-(\d+)/.exec(String(model || ''));
  return Boolean(match) && Number(match[1]) >= 3;
};

const thinkingConfig = (model) => {
  const level = String(env.gemini.thinkingLevel || '').trim().toLowerCase();
  return level && supportsThinkingLevel(model) ? { thinkingConfig: { thinkingLevel: level } } : {};
};

// toolMode 'NONE' keeps the tool declarations (the history has function calls) but forces a text answer.
const buildBody = ({ systemInstruction, contents, tools = [], toolMode }, model) => ({
  systemInstruction: { parts: [{ text: systemInstruction }] },
  contents,
  generationConfig: {
    temperature: 0.2,
    maxOutputTokens: env.gemini.maxOutputTokens,
    ...thinkingConfig(model),
  },
  ...(tools.length ? { tools: [{ functionDeclarations: tools }] } : {}),
  ...(tools.length && toolMode ? { toolConfig: { functionCallingConfig: { mode: toolMode } } } : {}),
});

const modelAttempts = () => [env.gemini.model, env.gemini.model, ...fallbackModels()];

const wait = (ms) => new Promise((resolve) => { setTimeout(resolve, ms); });

// POSTs to models/<model>:<method>, retrying overloaded models. Returns the ok Response.
// payload.deadline (epoch ms, optional) caps the time of every attempt so a whole chat turn stays
// within its budget; once it has passed, the caller answers offline.
const remainingTime = (deadline) => (deadline ? deadline - Date.now() : env.gemini.timeoutMs);

const post = async (method, payload) => {
  if (!isConfigured()) throw new AppError('Chatbot AI chưa được cấu hình GEMINI_API_KEY', 503);

  const attempts = modelAttempts();
  let lastError = new AppError('Gemini API đã hết hạn mức, tạm dùng chế độ offline', 429);
  // Models that timed out or could not be reached are not retried within this call.
  const unreachable = new Set();
  // Slow models are skipped while a faster one is available; when every model is slow they are tried anyway.
  const skipSlow = attempts.some((model) => !isCoolingDown(model) && !isSlow(model));
  let retryOverload = false;
  for (const model of attempts) {
    if (isCoolingDown(model) || unreachable.has(model) || (skipSlow && isSlow(model))) continue;
    if (remainingTime(payload.deadline) <= 0) break;
    // Only overloads need backoff. A timeout has already cost the customer a full attempt.
    if (retryOverload) {
      await wait(env.nodeEnv === 'test' ? 0 : Math.min(RETRY_DELAY_MS, Math.max(0, remainingTime(payload.deadline))));
    }
    if (remainingTime(payload.deadline) <= 0) break;
    retryOverload = false;
    // The whole request stays within the turn; the answer must also start (response headers, which
    // Gemini sends with the first streamed chunk) within the attempt timeout, or the next model is tried.
    const totalMs = Math.max(1, Math.min(env.gemini.timeoutMs, remainingTime(payload.deadline)));
    const startMs = Math.min(env.gemini.attemptTimeoutMs || totalMs, totalMs);
    const start = new AbortController();
    const startTimer = setTimeout(() => start.abort(), startMs);
    let response;
    try {
      response = await fetch(`${API_BASE}/models/${encodeURIComponent(model)}:${method}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-goog-api-key': env.gemini.apiKey,
        },
        body: JSON.stringify(buildBody(payload, model)),
        signal: AbortSignal.any([AbortSignal.timeout(totalMs), start.signal]),
      });
    } catch (error) {
      const tooSlow = start.signal.aborted;
      // Only a model that had its full attempt time is marked slow, not one cut short by the turn deadline.
      if (tooSlow && startMs >= env.gemini.attemptTimeoutMs) slowUntil.set(model, Date.now() + SLOW_COOLDOWN_MS);
      lastError = new AppError(tooSlow
        ? `Gemini ${model} chưa trả lời sau ${startMs} ms`
        : `Không kết nối được Gemini API: ${error.message}`, 502);
      unreachable.add(model);
      continue;
    } finally {
      clearTimeout(startTimer);
    }
    if (response.ok) return response;

    const detail = await response.text().catch(() => '');
    lastError = new AppError(`Gemini API trả lỗi ${response.status}: ${detail.slice(0, 300)}`, 502);
    if (response.status === 429) {
      cooldownUntil.set(model, Date.now() + quotaCooldownMs(detail));
    } else if (OVERLOADED_STATUSES.has(response.status)) {
      retryOverload = true;
    } else {
      throw lastError;
    }
  }
  if (remainingTime(payload.deadline) <= 0) {
    throw new AppError('Gemini trả lời quá lâu, chuyển sang chế độ dự phòng', 504);
  }
  throw lastError;
};

// Calls generateContent. The returned `content` is the model turn exactly as received
// (including thought signatures) so it can be echoed back during function calling.
const generate = async (payload) => {
  const response = await post('generateContent', payload);
  const data = await response.json();
  const candidate = data.candidates?.[0];
  const content = candidate?.content || { role: 'model', parts: [] };
  return {
    content: { role: 'model', parts: content.parts || [] },
    finishReason: candidate?.finishReason || '',
    usage: data.usageMetadata || {},
  };
};

// Streams generateContent over SSE. Text is forwarded to onText as it arrives;
// the merged model turn (text + function calls) is returned like generate().
const stream = async (payload, onText = () => {}) => {
  const response = await post('streamGenerateContent?alt=sse', payload);
  if (!response.body) throw new AppError('Gemini API không trả về dữ liệu stream', 502);

  const parts = [];
  let text = '';
  let finishReason = '';
  const handleEvent = (raw) => {
    const data = raw.split('\n')
      .filter((line) => line.startsWith('data:'))
      .map((line) => line.slice(5).trim())
      .join('');
    if (!data) return;
    const chunk = JSON.parse(data);
    const candidate = chunk.candidates?.[0];
    finishReason = candidate?.finishReason || finishReason;
    for (const part of candidate?.content?.parts || []) {
      if (typeof part.text === 'string' && !part.thought && !part.functionCall) {
        text += part.text;
        onText(part.text);
      } else {
        parts.push(part);
      }
    }
  };

  const decoder = new TextDecoder();
  let buffer = '';
  for await (const chunk of response.body) {
    buffer += decoder.decode(chunk, { stream: true }).replace(/\r\n/g, '\n');
    let boundary = buffer.indexOf('\n\n');
    while (boundary !== -1) {
      handleEvent(buffer.slice(0, boundary));
      buffer = buffer.slice(boundary + 2);
      boundary = buffer.indexOf('\n\n');
    }
  }
  if (buffer.trim()) handleEvent(buffer);

  return {
    content: { role: 'model', parts: text ? [{ text }, ...parts] : parts },
    finishReason,
  };
};

module.exports = {
  quotaCooldownMs,
  buildBody,
  generate,
  isConfigured,
  resetCooldowns,
  status,
  stream,
};
