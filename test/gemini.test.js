const test = require('node:test');
const assert = require('node:assert/strict');
const {
  DEFAULT_GEMINI_MODEL,
  FALLBACK_GEMINI_MODELS,
  PRESCRIPTION_RESPONSE_SCHEMA,
  buildPrescriptionRequest,
  generateContentWithRetry,
  generatePrescriptionContent,
  parseMedicines
} = require('../api/lib/gemini');

test('parses normalized medicine details and keeps only supported schedule slots', () => {
  const medicines = parseMedicines('```json\n' + JSON.stringify({
    medications: [{
      name: 'TAB VERTIN',
      dosage: '10 mg',
      slots: ['morning', 'night', 'unspecified', 'morning'],
      meal_timing: 'After food',
      duration_days: 5,
      notes: 'After dinner'
    }]
  }) + '\n```');

  assert.deepEqual(medicines, [{
    name: 'TAB VERTIN',
    dosage: '10 mg',
    slots: ['morning', 'night'],
    meal_timing: 'After food',
    duration_days: 5,
    notes: 'After dinner'
  }]);
});

test('rejects model responses without a medicines array', () => {
  assert.throws(() => parseMedicines('{"notes":"no medication lines"}'), /medications array/);
});

test('normalizes alternate medicine keys and drops blank OCR placeholders', () => {
  const medicines = parseMedicines(JSON.stringify({
    medications: [
      { medicine_name: 'CAP D-RISE', strength: '60K', schedule_slots: ['night', 'Night', 'invalid'], food: 'After food' },
      { title: '   ', dose: '500mg', slots: ['morning'] },
      { drug_name: 'DOLO 650', dose: '650mg', slots: ['morning'], duration_days: '5 days' },
      { medication: 'TAB PANTOP', strength: '40mg', slots: ['night'] },
      { title: 'CAP VITAMIN D', dosage: '60K', slots: ['morning'] }
    ]
  }));
  assert.deepEqual(medicines, [
    {
      name: 'CAP D-RISE',
      dosage: '60K',
      slots: ['night'],
      meal_timing: 'After food',
      duration_days: null,
      notes: ''
    },
    {
      name: 'DOLO 650',
      dosage: '650mg',
      slots: ['morning'],
      meal_timing: '',
      duration_days: 5,
      notes: ''
    },
    {
      name: 'TAB PANTOP',
      dosage: '40mg',
      slots: ['night'],
      meal_timing: '',
      duration_days: null,
      notes: ''
    },
    {
      name: 'CAP VITAMIN D',
      dosage: '60K',
      slots: ['morning'],
      meal_timing: '',
      duration_days: null,
      notes: ''
    }
  ]);
});

test('requests JSON using the strict prescription schema without a low token cap', () => {
  const request = buildPrescriptionRequest('base64-image', 'image/jpeg');
  assert.equal(request.config.responseMimeType, 'application/json');
  assert.deepEqual(request.config.responseSchema, PRESCRIPTION_RESPONSE_SCHEMA);
  assert.deepEqual(PRESCRIPTION_RESPONSE_SCHEMA.properties.medications.items.required, ['name', 'dosage', 'slots']);
  assert.deepEqual(PRESCRIPTION_RESPONSE_SCHEMA.properties.medications.items.properties.slots.items.enum, [
    'morning',
    'afternoon',
    'night'
  ]);
  assert.equal(Object.hasOwn(request.config, 'maxOutputTokens'), false);
  assert.deepEqual(request.contents[0].parts[1].inlineData, {
    mimeType: 'image/jpeg',
    data: 'base64-image'
  });
});

test('retries one time after HTTP 503 and returns the retry result', async () => {
  let calls = 0;
  const gemini = {
    models: {
      async generateContent() {
        calls += 1;
        if (calls === 1) {
          const error = new Error('Service unavailable');
          error.status = 503;
          throw error;
        }
        return { text: '{"medicines":[]}' };
      }
    }
  };

  const response = await generateContentWithRetry(gemini, { model: 'test-model' });
  assert.equal(calls, 2);
  assert.equal(response.text, '{"medicines":[]}');
});

test('does not retry non-503 Gemini errors', async () => {
  let calls = 0;
  const failure = Object.assign(new Error('Model not found'), { status: 404 });
  const gemini = {
    models: {
      async generateContent() {
        calls += 1;
        throw failure;
      }
    }
  };

  await assert.rejects(generateContentWithRetry(gemini, { model: 'test-model' }), /Model not found/);
  assert.equal(calls, 1);
});

test('uses the verified Flash default and tries fallbacks on 404, 429, and 503', async () => {
  assert.equal(DEFAULT_GEMINI_MODEL, 'gemini-3.6-flash');
  assert.deepEqual(FALLBACK_GEMINI_MODELS, [
    'gemini-3.5-flash-lite',
    'gemini-flash-lite-latest',
    'gemini-3-flash-preview'
  ]);

  const calls = [];
  const gemini = {
    models: {
      async generateContent(request) {
        calls.push(request.model);
        if (request.model === 'custom-override') {
          throw Object.assign(new Error('Model not found'), { status: 404 });
        }
        if (request.model === 'gemini-3.5-flash-lite') {
          throw Object.assign(new Error('Quota exceeded'), { status: 429 });
        }
        if (request.model === 'gemini-flash-lite-latest') {
          throw Object.assign(new Error('Service unavailable'), { status: 503 });
        }
        if (request.model === 'gemini-3-flash-preview') {
          return { text: '{"medicines":[]}' };
        }
        throw new Error('Unexpected candidate model.');
      }
    }
  };

  const response = await generatePrescriptionContent(gemini, {}, 'custom-override');
  assert.deepEqual(calls, [
    'custom-override',
    'gemini-3.5-flash-lite',
    'gemini-flash-lite-latest',
    'gemini-flash-lite-latest',
    'gemini-3-flash-preview'
  ]);
  assert.equal(response.text, '{"medicines":[]}');
});

test('continues to a fallback model when a candidate times out', async () => {
  const calls = [];
  const gemini = {
    models: {
      generateContent(request) {
        calls.push(request.model);
        if (request.model === DEFAULT_GEMINI_MODEL) {
          return new Promise((resolve, reject) => {
            request.config.abortSignal.addEventListener('abort', () => {
              reject(Object.assign(new Error('aborted'), { name: 'AbortError' }));
            }, { once: true });
          });
        }
        return Promise.resolve({ text: '{"medicines":[]}' });
      }
    }
  };

  const response = await generatePrescriptionContent(gemini, {}, undefined, 1);
  assert.deepEqual(calls, [DEFAULT_GEMINI_MODEL, FALLBACK_GEMINI_MODELS[0]]);
  assert.equal(response.text, '{"medicines":[]}');
});
