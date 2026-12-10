function sendJson(res, status, body) {
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store'
  });
  res.end(JSON.stringify(body));
}

module.exports = function health(req, res) {
  if (req.method !== 'GET') {
    return sendJson(res, 405, { error: 'Method not allowed.' });
  }
  return sendJson(res, 200, {
    ok: true,
    scanner: Boolean(process.env.GEMINI_API_KEY)
  });
};
