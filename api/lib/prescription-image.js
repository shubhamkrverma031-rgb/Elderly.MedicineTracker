const SUPPORTED_PRESCRIPTION_MIME_TYPES = Object.freeze([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/heic',
  'image/heif',
  'application/pdf'
]);

const BASE64_PATTERN = /^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/;

function invalidImage(message, statusCode = 400) {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
}

function parsePrescriptionImagePayload(body, maxBytes) {
  let mimeType;
  let imageBase64;

  if (typeof body.imageDataUrl === 'string') {
    const dataUrl = body.imageDataUrl.match(/^data:([^;,]+);base64,([A-Za-z0-9+/]+={0,2})$/i);
    if (!dataUrl) {
      throw invalidImage('A valid base64 prescription data URL is required.');
    }
    mimeType = dataUrl[1];
    imageBase64 = dataUrl[2];
  } else {
    mimeType = body.mimeType;
    imageBase64 = body.imageBase64;
  }

  if (typeof mimeType !== 'string' ||
      !SUPPORTED_PRESCRIPTION_MIME_TYPES.includes(mimeType.toLowerCase())) {
    throw invalidImage('Prescription must be JPEG, PNG, WebP, HEIC, HEIF, or PDF.');
  }
  if (typeof imageBase64 !== 'string' || !imageBase64 || !BASE64_PATTERN.test(imageBase64)) {
    throw invalidImage('A valid base64 prescription image is required.');
  }

  const imageBytes = Buffer.byteLength(imageBase64, 'base64');
  if (imageBytes > maxBytes) {
    throw invalidImage('Prescription file is too large. Choose a file smaller than 20 MB.', 413);
  }

  return { imageBase64, mimeType };
}

module.exports = {
  SUPPORTED_PRESCRIPTION_MIME_TYPES,
  parsePrescriptionImagePayload
};
