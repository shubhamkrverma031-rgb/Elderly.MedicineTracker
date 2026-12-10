const test = require('node:test');
const assert = require('node:assert/strict');
const {
  SUPPORTED_PRESCRIPTION_MIME_TYPES,
  parsePrescriptionImagePayload
} = require('../api/lib/prescription-image');

const imageBase64 = Buffer.from('prescription').toString('base64');

test('accepts supported image and PDF data URLs while preserving their MIME types', () => {
  for (const mimeType of SUPPORTED_PRESCRIPTION_MIME_TYPES) {
    assert.deepEqual(
      parsePrescriptionImagePayload({
        imageDataUrl: `data:${mimeType};base64,${imageBase64}`
      }, 100),
      { imageBase64, mimeType }
    );
  }
});

test('accepts the existing separate base64 and MIME fields', () => {
  assert.deepEqual(
    parsePrescriptionImagePayload({ imageBase64, mimeType: 'image/jpeg' }, 100),
    { imageBase64, mimeType: 'image/jpeg' }
  );
});

test('rejects unsupported MIME types, malformed data URLs, and oversized payloads', () => {
  assert.throws(
    () => parsePrescriptionImagePayload({ imageBase64, mimeType: 'image/gif' }, 100),
    { statusCode: 400 }
  );
  assert.throws(
    () => parsePrescriptionImagePayload({ imageDataUrl: 'data:application/pdf;base64,!' }, 100),
    { statusCode: 400 }
  );
  assert.throws(
    () => parsePrescriptionImagePayload({ imageBase64, mimeType: 'application/pdf' }, 4),
    { statusCode: 413 }
  );
});
