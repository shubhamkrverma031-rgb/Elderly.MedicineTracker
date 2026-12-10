const test = require('node:test');
const assert = require('node:assert/strict');

const health = require('../api/health');
const config = require('../api/config');
const scanPrescription = require('../api/scan-prescription');

function createResponse() {
  return {
    statusCode: 0,
    headers: {},
    body: '',
    writeHead(statusCode, headers) {
      this.statusCode = statusCode;
      this.headers = headers;
      return this;
    },
    end(body = '') {
      this.body = body;
    }
  };
}

async function invoke(handler, request) {
  const response = createResponse();
  await handler(request, response);
  return {
    statusCode: response.statusCode,
    headers: response.headers,
    body: response.body ? JSON.parse(response.body) : null
  };
}

async function withEnv(values, run) {
  const previous = new Map(Object.keys(values).map((key) => [key, process.env[key]]));
  for (const [key, value] of Object.entries(values)) {
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }
  try {
    return await run();
  } finally {
    for (const [key, value] of previous) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  }
}

test('health function returns a boolean scanner status and rejects non-GET requests', async () => {
  await withEnv({ GEMINI_API_KEY: undefined }, async () => {
    const response = await invoke(health, { method: 'GET', headers: {} });
    assert.equal(response.statusCode, 200);
    assert.deepEqual(response.body, { ok: true, scanner: false });
  });

  const response = await invoke(health, { method: 'POST', headers: {} });
  assert.equal(response.statusCode, 405);
  assert.deepEqual(response.body, { error: 'Method not allowed.' });
});

test('config function preserves the server route status and response shapes', async () => {
  await withEnv({ SUPABASE_URL: undefined, SUPABASE_ANON_KEY: undefined }, async () => {
    const missing = await invoke(config, { method: 'GET', headers: {} });
    assert.equal(missing.statusCode, 503);
    assert.deepEqual(missing.body, {
      error: 'Set SUPABASE_URL and SUPABASE_ANON_KEY in .env before connecting.'
    });
  });

  await withEnv({
    SUPABASE_URL: 'https://example.supabase.co',
    SUPABASE_ANON_KEY: 'example-anon-key'
  }, async () => {
    const configured = await invoke(config, { method: 'GET', headers: {} });
    assert.equal(configured.statusCode, 200);
    assert.deepEqual(configured.body, {
      supabaseUrl: 'https://example.supabase.co',
      supabaseAnonKey: 'example-anon-key'
    });
  });
});

test('scan function validates methods, content types, and parsed JSON bodies', async () => {
  const wrongMethod = await invoke(scanPrescription, { method: 'GET', headers: {} });
  assert.equal(wrongMethod.statusCode, 405);

  const wrongContentType = await invoke(scanPrescription, {
    method: 'POST',
    headers: { 'content-type': 'text/plain' },
    body: {}
  });
  assert.equal(wrongContentType.statusCode, 415);

  const originalError = console.error;
  console.error = () => {};
  try {
    const invalidPayload = await invoke(scanPrescription, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: { imageBase64: 'invalid', mimeType: 'image/jpeg' }
    });
    assert.equal(invalidPayload.statusCode, 400);
    assert.deepEqual(invalidPayload.body, {
      error: 'A valid base64 prescription image is required.'
    });
  } finally {
    console.error = originalError;
  }
});
