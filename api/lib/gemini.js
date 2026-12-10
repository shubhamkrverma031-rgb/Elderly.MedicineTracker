const { GoogleGenAI, Type } = require('@google/genai');
const { SUPPORTED_PRESCRIPTION_MIME_TYPES } = require('./prescription-image');

let client;
const DEFAULT_GEMINI_MODEL = 'gemini-3.6-flash';
const FALLBACK_GEMINI_MODELS = Object.freeze([
  'gemini-3.5-flash-lite',
  'gemini-flash-lite-latest',
  'gemini-3-flash-preview'
]);
const FALLBACK_HTTP_STATUSES = new Set([404, 429, 503]);
const VALID_SLOTS = new Set(['morning', 'afternoon', 'night']);
const PRESCRIPTION_RESPONSE_SCHEMA = Object.freeze({
  type: Type.OBJECT,
  properties: {
    medications: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          name: { type: Type.STRING },
          dosage: { type: Type.STRING },
          slots: {
            type: Type.ARRAY,
            items: { type: Type.STRING, enum: ['morning', 'afternoon', 'night'] }
          },
          meal_timing: { type: Type.STRING },
          duration_days: { type: Type.INTEGER, nullable: true },
          notes: { type: Type.STRING }
        },
        required: ['name', 'dosage', 'slots']
      }
    }
  },
  required: ['medications']
});

function getGeminiClient() {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey.startsWith('YOUR_')) {
    const error = new Error('GEMINI_API_KEY is missing or still a placeholder. Set it in .env.');
    error.code = 'GEMINI_KEY_MISSING';
    throw error;
  }

  if (!client) client = new GoogleGenAI({ apiKey });
  return client;
}

async function generateGeminiText(prompt, model = process.env.GEMINI_MODEL || DEFAULT_GEMINI_MODEL) {
  if (typeof prompt !== 'string' || prompt.trim() === '') {
    throw new TypeError('Gemini prompt must be a non-empty string.');
  }

  const response = await getGeminiClient().models.generateContent({
    model,
    contents: prompt
  });

  if (!response.text) {
    throw new Error('Gemini returned an empty response.');
  }
  return response.text;
}

async function generateContentWithRetry(gemini, request) {
  try {
    return await gemini.models.generateContent(request);
  } catch (error) {
    if (error.status !== 503) throw error;
    console.warn('Gemini returned HTTP 503; retrying once.');
    return gemini.models.generateContent(request);
  }
}

async function generatePrescriptionContent(
  gemini,
  request,
  model = DEFAULT_GEMINI_MODEL,
  timeoutMs = 30000
) {
  const models = [...new Set([model, ...FALLBACK_GEMINI_MODELS])];
  let lastError;

  for (let index = 0; index < models.length; index++) {
    const candidate = models[index];
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), timeoutMs);
    try {
      return await generateContentWithRetry(gemini, {
        ...request,
        model: candidate,
        config: { ...request.config, abortSignal: controller.signal }
      });
    } catch (error) {
      const timedOut = controller.signal.aborted;
      lastError = new Error(
        timedOut ? 'Gemini model request timed out.' : error.message || 'Gemini model request failed.',
        { cause: error }
      );
      if (timedOut) lastError.code = 'SCAN_TIMEOUT';
      lastError.status = error.status;
      lastError.model = candidate;
      if ((!FALLBACK_HTTP_STATUSES.has(error.status) && !timedOut) || index === models.length - 1) {
        throw lastError;
      }
      console.warn(
        'Gemini model ' + candidate +
        (timedOut ? ' timed out' : ' returned HTTP ' + error.status) +
        '; trying ' + models[index + 1] + '.'
      );
    } finally {
      clearTimeout(timeout);
    }
  }

  throw lastError;
}

function firstNonEmptyString(...values) {
  for (const value of values) {
    if (typeof value === 'string' && value.trim()) return value.trim();
  }
  return '';
}

function normalizeDurationDays(value) {
  if (Number.isInteger(value) && value >= 0) return value;
  if (typeof value === 'string') {
    const match = value.match(/\b(\d{1,4})\b/);
    if (match) return Number(match[1]);
  }
  return null;
}

function parseMedicines(responseText) {
  const json = responseText.trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '');
  const parsed = JSON.parse(json);
  const medicines = Array.isArray(parsed)
    ? parsed
    : parsed && typeof parsed === 'object'
      ? parsed.medications || parsed.medicines
      : null;
  if (!Array.isArray(medicines)) {
    throw new Error('Gemini response did not contain a medications array.');
  }

  return medicines.slice(0, 30).filter((medicine) =>
    medicine && typeof medicine === 'object' && !Array.isArray(medicine)
  ).map((medicine) => {
    const rawSlots = Array.isArray(medicine.slots)
      ? medicine.slots
      : Array.isArray(medicine.schedule_slots)
        ? medicine.schedule_slots
        : [];
    return {
      name: firstNonEmptyString(
        medicine.name,
        medicine.medicine_name,
        medicine.drug_name,
        medicine.medication,
        medicine.title,
        medicine.brand_name
      ).slice(0, 160),
      dosage: firstNonEmptyString(medicine.dosage, medicine.strength, medicine.dose).slice(0, 120),
      slots: [...new Set(rawSlots
        .filter((slot) => typeof slot === 'string')
        .map((slot) => slot.trim().toLowerCase())
        .filter((slot) => VALID_SLOTS.has(slot)))],
      meal_timing: firstNonEmptyString(medicine.meal_timing, medicine.food, medicine.instructions).slice(0, 120),
      duration_days: normalizeDurationDays(medicine.duration_days),
      notes: firstNonEmptyString(medicine.notes).slice(0, 500)
    };
  }).filter((medicine) => medicine.name);
}

function buildPrescriptionRequest(imageBase64, mimeType) {
  return {
    contents: [{
      parts: [
        {
          text: [
            'Read the prescription image and transcribe only medicine lines.',
            'Read handwritten and printed Indian prescriptions. Preserve each medicine name exactly as written, including forms and prefixes such as TAB, CAP, and the full brand or generic name (examples: TAB VERTIN, CAP D-RISE, DOLO 650); do not abbreviate or silently correct spelling.',
            'Put the visible strength in dosage (examples: 16mg, 60K, 500mg). Map explicit schedule shorthand to slots: 1-0-1 means morning and night, 0-0-1 means night, OD means once daily, BD means morning and night, TDS means morning, afternoon, and night, and HS means night.',
            'For SOS/as-needed medicines, leave slots empty and record SOS in notes; never invent a fixed reminder time.',
            'Copy explicit meal timing such as Before food or After food into meal_timing. Set duration_days only when a number of days is explicitly written; otherwise use null. Preserve other written directions in notes.',
            'Do not infer missing names, strengths, timings, meal instructions, or duration. Omit unreadable/blank medicine lines instead of creating placeholders.',
            'This is OCR, not medical advice. Do not recommend, correct, or add medicines.'
          ].join(' ')
        },
        { inlineData: { mimeType, data: imageBase64 } }
      ]
    }],
    config: {
      responseMimeType: 'application/json',
      responseSchema: PRESCRIPTION_RESPONSE_SCHEMA,
      temperature: 0
    }
  };
}

async function scanPrescriptionImage({ imageBase64, mimeType, timeoutMs = 30000 }) {
  if (typeof imageBase64 !== 'string' || !imageBase64) {
    throw new TypeError('Prescription image data is required.');
  }
  if (typeof mimeType !== 'string' ||
      !SUPPORTED_PRESCRIPTION_MIME_TYPES.includes(mimeType.toLowerCase())) {
    throw new TypeError('Prescription must be JPEG, PNG, WebP, HEIC, HEIF, or PDF.');
  }

  try {
    const configuredModel = process.env.GEMINI_MODEL;
    const model = configuredModel || DEFAULT_GEMINI_MODEL;
    const gemini = getGeminiClient();
    const request = buildPrescriptionRequest(imageBase64, mimeType);
    const response = await generatePrescriptionContent(gemini, request, model, timeoutMs);

    if (!response.text) throw new Error('Gemini returned an empty response.');
    return parseMedicines(response.text);
  } catch (error) {
    if (error.code === 'SCAN_TIMEOUT') throw error;
    if (FALLBACK_HTTP_STATUSES.has(error.status)) {
      const unavailableError = new Error(error.message || 'All configured Gemini models are unavailable.', { cause: error });
      unavailableError.code = 'GEMINI_UNAVAILABLE';
      unavailableError.status = error.status;
      unavailableError.model = error.model;
      throw unavailableError;
    }
    throw error;
  }
}

module.exports = {
  DEFAULT_GEMINI_MODEL,
  FALLBACK_GEMINI_MODELS,
  PRESCRIPTION_RESPONSE_SCHEMA,
  buildPrescriptionRequest,
  generateContentWithRetry,
  generateGeminiText,
  generatePrescriptionContent,
  getGeminiClient,
  parseMedicines,
  scanPrescriptionImage
};
