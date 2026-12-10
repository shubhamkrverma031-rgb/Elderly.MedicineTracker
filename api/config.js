module.exports = function config(req, res) {
  if (req.method !== 'GET') {
    res.writeHead(405, { 'Content-Type': 'application/json', Allow: 'GET' });
    return res.end(JSON.stringify({ error: 'Method not allowed.' }));
  }

  const supabaseUrl = process.env.SUPABASE_URL;
  const supabaseAnonKey = process.env.SUPABASE_ANON_KEY;
  if (!supabaseUrl || supabaseUrl.startsWith('YOUR_') ||
      !supabaseAnonKey || supabaseAnonKey.startsWith('YOUR_')) {
    res.writeHead(503, {
      'Content-Type': 'application/json',
      'Cache-Control': 'no-store'
    });
    return res.end(JSON.stringify({
      error: 'Set SUPABASE_URL and SUPABASE_ANON_KEY in .env before connecting.'
    }));
  }

  res.writeHead(200, {
    'Content-Type': 'application/json',
    'Cache-Control': 'no-store'
  });
  return res.end(JSON.stringify({ supabaseUrl, supabaseAnonKey }));
};
