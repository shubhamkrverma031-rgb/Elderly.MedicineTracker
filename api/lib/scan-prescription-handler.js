const { scanPrescriptionImage } = require('./gemini');
const { parsePrescriptionImagePayload } = require('./prescription-image');

const MAX_SCAN_BODY_BYTES = 32 * 1024 * 1024;
const MAX_SCAN_IMAGE_BYTES = 20 * 1024 * 1024;

function sendJson(res, status, body) {
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store'
  });
  res.end(JSON.stringify(body));
}

function httpError(status, message) {
  const error = new Error(message);
  error.statusCode = status;
  return error;
}

function parseJson(text) {
  try {
    return JSON.parse(text);
  } catch {
    throw httpError(400, 'Request must contain valid JSON.');
  }
}

async function readJsonBody(req) {
  if (req.body !== undefined) {
    const text = typeof req.body === 'string'
      ? req.body
      : Buffer.isBuffer(req.body)
        ? req.body.toString('utf8')
        : JSON.stringify(req.body);
    if (Buffer.byteLength(text) > MAX_SCAN_BODY_BYTES) {
      throw httpError(413, 'Image request is too large. Choose a smaller photo.');
    }
    return typeof req.body === 'string' || Buffer.isBuffer(req.body)
      ? parseJson(text)
      : req.body;
  }

  const chunks = [];
  let length = 0;
  let tooLarge = false;
  for await (const chunk of req) {
    length += chunk.length;
    if (length > MAX_SCAN_BODY_BYTES) tooLarge = true;
    else if (!tooLarge) chunks.push(chunk);
  }
  if (tooLarge) throw httpError(413, 'Image request is too large. Choose a smaller photo.');
  return parseJson(Buffer.concat(chunks).toString('utf8'));
}

async function handlePrescriptionScan(req, res) {
  try {
    if (!String(req.headers['content-type'] || '').includes('application/json')) {
      throw httpError(415, 'Send the compressed image as application/json.');
    }

    const body = await readJsonBody(req);
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      throw httpError(400, 'Request body must be a JSON object.');
    }
    const { imageBase64, mimeType } = parsePrescriptionImagePayload(body, MAX_SCAN_IMAGE_BYTES);
    const medicines = await scanPrescriptionImage({ imageBase64, mimeType });
    const apiKey = process.env.GEMINI_API_KEY;
    console.info('Prescription scan extracted medicines:', {
      count: medicines.length,
      medicineNames: medicines.map((medicine) => {
        const name = String(medicine.name || '').replace(/[\r\n\t]/g, ' ').slice(0, 160);
        return apiKey ? name.replaceAll(apiKey, '[redacted]') : name;
      })
    });
    return sendJson(res, 200, { medications: medicines });
  } catch (error) {
    const apiKey = process.env.GEMINI_API_KEY;
    const redactApiKey = (value) => {
      const text = String(value);
      return apiKey
        ? text.replaceAll(apiKey, '[redacted]').replaceAll(encodeURIComponent(apiKey), '[redacted]')
        : text;
    };
    console.error('Prescription scan failed:', {
      upstreamStatus: Number.isInteger(error.status) ? error.status : null,
      model: error.model ? redactApiKey(error.model) : null,
      message: redactApiKey(error.message || 'Unknown scan error.')
    });

    if (error.code === 'SCAN_TIMEOUT' || error.code === 'GEMINI_UNAVAILABLE') {
      const status = error.code === 'SCAN_TIMEOUT' ? 504 : 503;
      const message = error.code === 'SCAN_TIMEOUT'
        ? 'The prescription scan timed out. Please try again or enter the medicine details manually.'
        : 'Prescription scanning is temporarily unavailable. Please try again or enter the medicine details manually.';
      return sendJson(res, status, { error: message });
    }

    const status = error.statusCode || (error.code === 'GEMINI_KEY_MISSING' ? 503 : 502);
    const message = error.statusCode
      ? error.message
      : error.code === 'GEMINI_KEY_MISSING'
        ? 'Set GEMINI_API_KEY in .env before scanning.'
        : 'Prescription scanning failed. Try another photo or enter the medicines manually.';
    return sendJson(res, status, { error: message });
  }
}

module.exports = { handlePrescriptionScan };
