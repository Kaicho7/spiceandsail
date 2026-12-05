/**
 * Web Crypto helpers — available in Cloudflare Workers, Node 20+, and browsers.
 * Used instead of require('node:crypto') so Cloudflare Pages Functions bundle
 * without depending on nodejs_compat resolution at bundle time.
 */
'use strict';

function toHex(bytes) {
  return Array.from(bytes, function (b) { return b.toString(16).padStart(2, '0'); }).join('');
}

function randomBytesHex(n) {
  const buf = new Uint8Array(n);
  globalThis.crypto.getRandomValues(buf);
  return toHex(buf);
}

function randomInt(min, max) {
  const range = max - min;
  if (range <= 0) return min;
  const buf = new Uint32Array(1);
  const limit = Math.floor(0x100000000 / range) * range;
  let v;
  do {
    globalThis.crypto.getRandomValues(buf);
    v = buf[0];
  } while (v >= limit);
  return min + (v % range);
}

async function sha256Hex(input) {
  const data = new TextEncoder().encode(String(input));
  const digest = await globalThis.crypto.subtle.digest('SHA-256', data);
  return toHex(new Uint8Array(digest));
}

async function hmacSha256Hex(secret, input) {
  const enc = new TextEncoder();
  const key = await globalThis.crypto.subtle.importKey(
    'raw',
    enc.encode(String(secret)),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const sig = await globalThis.crypto.subtle.sign('HMAC', key, enc.encode(String(input)));
  return toHex(new Uint8Array(sig));
}

function timingSafeEqual(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string') return false;
  if (a.length !== b.length) {
    let dummy = 0;
    for (let i = 0; i < a.length; i++) {
      dummy |= a.charCodeAt(i) ^ b.charCodeAt(i % (b.length || 1));
    }
    return false;
  }
  let result = 0;
  for (let i = 0; i < a.length; i++) {
    result |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return result === 0;
}

module.exports = { sha256Hex, hmacSha256Hex, timingSafeEqual, randomBytesHex, randomInt };
