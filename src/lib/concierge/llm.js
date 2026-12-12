/**
 * LLM integration — optional Gemini or OpenAI-compatible free-tier.
 * Falls back gracefully if no API key, rate limited, or timeout.
 * NEVER sends contact details, phone numbers, or email to the model.
 */
'use strict';

const TIMEOUT_MS = 8000;

/** Strip PII from user text before sending to any model */
function stripPII(text) {
  if (!text) return '';
  return text
    .replace(/\+?\d[\d\s\-().]{5,15}\d/g, '[phone]')  // phone numbers
    .replace(/[^\s@]+@[^\s@]+\.[^\s@]+/g, '[email]')  // emails
    // Only redact names explicitly introduced by the guest. A blanket
    // "Capitalised Word Capitalised Word" rule also destroys place names
    // such as "Stone Town" and "Nungwi Beach". Keep the name part
    // case-sensitive; only the introducer is case-insensitive.
    .replace(/(\b(?:[Mm]y name is|[Ii] am|[Ii]'m|[Nn]ame\s*[:\-]))\s+[A-Z][a-z]+(?:\s+[A-Z][a-z]+){0,2}/g, '$1 [name]');
}

/** Call Gemini API */
async function callGemini(systemPrompt, userMessage, toolResults, history) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return null;

  const model = process.env.GEMINI_MODEL || 'gemini-3.6-flash';
  const url = 'https://generativelanguage.googleapis.com/v1beta/models/' + model + ':generateContent';

  const contents = [
    { role: 'user', parts: [{ text: systemPrompt }] },
    { role: 'model', parts: [{ text: 'Understood. I will follow the concierge rules.' }] },
  ];

  if (Array.isArray(history) && history.length > 0) {
    history.slice(-6).forEach(function (h) {
      if (!h || !h.content) return;
      contents.push({
        role: h.role === 'assistant' ? 'model' : 'user',
        parts: [{ text: stripPII(String(h.content).slice(0, 600)) }],
      });
    });
  }

  if (toolResults && toolResults.length > 0) {
    contents.push({ role: 'user', parts: [{ text: '[TOOL_RESULTS]\n' + JSON.stringify(toolResults) }] });
  }

  contents.push({ role: 'user', parts: [{ text: stripPII(userMessage) }] });

  const body = JSON.stringify({
    contents: contents,
    generationConfig: {
      temperature: 0.7,
      maxOutputTokens: 800,
      responseMimeType: 'application/json',
    },
  });

  const controller = new AbortController();
  const timer = setTimeout(function () { controller.abort(); }, TIMEOUT_MS);

  try {
    const resp = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
      body: body,
      signal: controller.signal,
    });
    clearTimeout(timer);

    if (!resp.ok) {
      const status = resp.status;
      if (status === 401 || status === 402 || status === 429) return null;
      return null;
    }

    const data = await resp.json();
    const text = data.candidates && data.candidates[0] && data.candidates[0].content &&
      data.candidates[0].content.parts && data.candidates[0].content.parts[0] &&
      data.candidates[0].content.parts[0].text;
    return text || null;
  } catch (e) {
    clearTimeout(timer);
    return null; // timeout or network error
  }
}

/** Call OpenAI-compatible endpoint (Groq, Cerebras, OpenRouter, custom) */
async function callOpenAICompat(systemPrompt, userMessage, toolResults, history, providerOpts) {
  const opts = providerOpts || {};
  const baseUrl = (opts.baseUrl || process.env.OPENAI_COMPAT_BASE_URL || '').replace(/\/+$/, '');
  const apiKey = opts.apiKey || process.env.OPENAI_COMPAT_API_KEY;
  const model = opts.model || process.env.OPENAI_COMPAT_MODEL || '';
  if (!baseUrl || !apiKey) return null;

  const messages = [
    { role: 'system', content: systemPrompt },
  ];

  if (Array.isArray(history) && history.length > 0) {
    history.slice(-6).forEach(function (h) {
      if (!h || !h.content) return;
      messages.push({
        role: h.role === 'assistant' ? 'assistant' : 'user',
        content: stripPII(String(h.content).slice(0, 600)),
      });
    });
  }

  if (toolResults && toolResults.length > 0) {
    messages.push({ role: 'assistant', content: JSON.stringify({ action: 'tool_results', data: toolResults }) });
  }

  messages.push({ role: 'user', content: stripPII(userMessage) });

  const headers = Object.assign({
    'Content-Type': 'application/json',
    'Authorization': 'Bearer ' + apiKey,
  }, opts.extraHeaders || {});

  async function requestCompletion(useJsonFormat) {
    const payload = {
      messages: messages,
      temperature: 0.5,
      max_tokens: 800,
    };
    if (model) payload.model = model;
    if (useJsonFormat) payload.response_format = { type: 'json_object' };

    const controller = new AbortController();
    const timer = setTimeout(function () { controller.abort(); }, TIMEOUT_MS);
    try {
      const resp = await fetch(baseUrl + '/chat/completions', {
        method: 'POST',
        headers: headers,
        body: JSON.stringify(payload),
        signal: controller.signal,
      });
      clearTimeout(timer);
      return resp;
    } catch (e) {
      clearTimeout(timer);
      return null;
    }
  }

  let resp = await requestCompletion(true);
  // Some free-tier models reject response_format=json_object with HTTP 400; retry plain text JSON prompt
  if (resp && resp.status === 400) {
    resp = await requestCompletion(false);
  }
  if (!resp || !resp.ok) return null;
  try {
    const data = await resp.json();
    return data.choices && data.choices[0] && data.choices[0].message && data.choices[0].message.content || null;
  } catch (e) {
    return null;
  }
}

function getCompatProviders() {
  const providers = [];
  if (process.env.GROQ_API_KEY) {
    providers.push({
      id: 'groq',
      baseUrl: 'https://api.groq.com/openai/v1',
      apiKey: process.env.GROQ_API_KEY,
      model: process.env.GROQ_MODEL || 'llama-3.3-70b-versatile',
    });
  }
  if (process.env.CEREBRAS_API_KEY) {
    providers.push({
      id: 'cerebras',
      baseUrl: 'https://api.cerebras.ai/v1',
      apiKey: process.env.CEREBRAS_API_KEY,
      model: process.env.CEREBRAS_MODEL || 'llama-3.3-70b',
    });
  }
  if (process.env.OPENROUTER_API_KEY) {
    providers.push({
      id: 'openrouter',
      baseUrl: 'https://openrouter.ai/api/v1',
      apiKey: process.env.OPENROUTER_API_KEY,
      model: process.env.OPENROUTER_MODEL || 'meta-llama/llama-3.3-70b-instruct:free',
      extraHeaders: {
        'HTTP-Referer': 'https://spiceandsail.com',
        'X-Title': 'Spice & Sail Concierge',
      },
    });
  }
  if (process.env.OPENAI_COMPAT_BASE_URL && process.env.OPENAI_COMPAT_API_KEY) {
    providers.push({
      id: 'openai_compat',
      baseUrl: process.env.OPENAI_COMPAT_BASE_URL,
      apiKey: process.env.OPENAI_COMPAT_API_KEY,
      model: process.env.OPENAI_COMPAT_MODEL || '',
    });
  }
  return providers;
}

function hasLLMConfigured() {
  return Boolean(process.env.GEMINI_API_KEY || getCompatProviders().length > 0);
}

/**
 * Try LLM providers in priority order. Returns parsed JSON or null.
 * On any failure or quota exhaustion, falls through cleanly to deterministic engine.
 */
async function tryLLM(systemPrompt, userMessage, toolResults, history) {
  const preferred = (process.env.LLM_PRIMARY_PROVIDER || 'gemini').trim().toLowerCase();
  const compat = getCompatProviders();

  // Order attempts: preferred provider first, then remaining providers
  const attempts = [];
  if (preferred === 'gemini') {
    attempts.push(function () { return callGemini(systemPrompt, userMessage, toolResults, history); });
    compat.forEach(function (p) {
      attempts.push(function () { return callOpenAICompat(systemPrompt, userMessage, toolResults, history, p); });
    });
  } else {
    const primaryCompat = compat.find(function (p) { return p.id === preferred; });
    if (primaryCompat) {
      attempts.push(function () { return callOpenAICompat(systemPrompt, userMessage, toolResults, history, primaryCompat); });
    }
    attempts.push(function () { return callGemini(systemPrompt, userMessage, toolResults, history); });
    compat.forEach(function (p) {
      if (!primaryCompat || p.id !== primaryCompat.id) {
        attempts.push(function () { return callOpenAICompat(systemPrompt, userMessage, toolResults, history, p); });
      }
    });
  }

  let raw = null;
  const startedAt = Date.now();
  for (let i = 0; i < attempts.length; i++) {
    // Overall budget: each provider may wait up to TIMEOUT_MS, so stop
    // starting new attempts once one full timeout has elapsed. This bounds
    // the cascade instead of stacking up to 5 provider timeouts in series.
    if (i > 0 && Date.now() - startedAt > TIMEOUT_MS) break;
    raw = await attempts[i]();
    if (raw) break;
  }
  if (!raw) return null;

  // Parse JSON response
  try {
    // Strip markdown fences
    let cleaned = raw.trim();
    cleaned = cleaned.replace(/^```(?:json)?/i, '').replace(/```$/i, '').trim();
    const start = cleaned.indexOf('{');
    if (start === -1) return null;
    let depth = 0;
    let inStr = false;
    let esc = false;
    let end = -1;
    for (let i = start; i < cleaned.length; i++) {
      const c = cleaned[i];
      if (inStr) {
        if (esc) esc = false;
        else if (c === '\\') esc = true;
        else if (c === '"') inStr = false;
        continue;
      }
      if (c === '"') inStr = true;
      else if (c === '{') depth++;
      else if (c === '}') { depth--; if (depth === 0) { end = i; break; } }
    }
    if (end <= start) return null;
    return JSON.parse(cleaned.slice(start, end + 1));
  } catch (e) {
    return null;
  }
}

module.exports = { tryLLM, stripPII, callGemini, callOpenAICompat, hasLLMConfigured, getCompatProviders };
