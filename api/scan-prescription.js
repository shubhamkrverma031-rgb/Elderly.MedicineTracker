const { handlePrescriptionScan } = require('./lib/scan-prescription-handler');

function sendJson(res, status, body) {
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store'
  });
  res.end(JSON.stringify(body));
}

module.exports = function scanPrescription(req, res) {
  if (req.method !== 'POST') {
    return sendJson(res, 405, { error: 'Method not allowed.' });
  }
  return handlePrescriptionScan(req, res);
};
