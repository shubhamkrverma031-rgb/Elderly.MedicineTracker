// Local web server for the Medication Adherence Companion.
// Usage:  node server.js        (opens http://localhost:5173)
//         PORT=8080 node server.js
require('dotenv').config();

const http = require('http');
const fs = require('fs');
const path = require('path');
const { exec } = require('child_process');
const { scanPrescriptionImage } = require('./api/lib/gemini');
const { parsePrescriptionImagePayload } = require('./api/lib/prescription-image');
const { checkInteractions } = require('./lib/interactions');
const { getSupabaseClient } = require('./lib/supabase');

const ROOT = __dirname;
const START_PORT = Number(process.env.PORT) || 5173;
const MAX_SCAN_BODY_BYTES = 32 * 1024 * 1024;
const MAX_SCAN_IMAGE_BYTES = 20 * 1024 * 1024;
const TYPES = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg',
  '.webp': 'image/webp', '.gif': 'image/gif', '.mp4': 'video/mp4', '.webm': 'video/webm',
  '.woff2': 'font/woff2', '.woff': 'font/woff', '.ico': 'image/x-icon'
};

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

async function readJsonBody(req) {
  const chunks = [];
  let length = 0;
  let tooLarge = false;

  for await (const chunk of req) {
    length += chunk.length;
    if (length > MAX_SCAN_BODY_BYTES) tooLarge = true;
    else if (!tooLarge) chunks.push(chunk);
  }

  if (tooLarge) throw httpError(413, 'Image request is too large. Choose a smaller photo.');

  try {
    return JSON.parse(Buffer.concat(chunks).toString('utf8'));
  } catch {
    throw httpError(400, 'Request must contain valid JSON.');
  }
}

function validateInteractionMedicines(value, label) {
  if (!Array.isArray(value) || value.length > 100) {
    throw httpError(400, label + ' must be an array with no more than 100 medicines.');
  }
  return value.map((medicine) => {
    if (!medicine || typeof medicine !== 'object' || Array.isArray(medicine)) {
      throw httpError(400, label + ' contains an invalid medicine.');
    }
    return ['name', 'brand_name', 'generic_salt', 'salt'].reduce((result, field) => {
      if (medicine[field] !== undefined && typeof medicine[field] !== 'string') {
        throw httpError(400, label + ' contains an invalid medicine field.');
      }
      result[field] = String(medicine[field] || '').slice(0, 160);
      return result;
    }, {});
  });
}

async function handleInteractionCheck(req, res) {
  try {
    if (!String(req.headers['content-type'] || '').includes('application/json')) {
      throw httpError(415, 'Send medicines as application/json.');
    }
    const body = await readJsonBody(req);
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      throw httpError(400, 'Request body must be a JSON object.');
    }
    const incoming = validateInteractionMedicines(body.incomingMedicines, 'incomingMedicines');
    const active = validateInteractionMedicines(body.activeMedicines || [], 'activeMedicines');
    return sendJson(res, 200, { warnings: checkInteractions(incoming, active) });
  } catch (error) {
    return sendJson(res, error.statusCode || 500, {
      error: error.statusCode ? error.message : 'Interaction check failed.'
    });
  }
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

    const medicines = await scanPrescriptionImage({
      imageBase64,
      mimeType
    });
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

async function handleMissedDoseCheck(req, res) {
  const authorization = String(req.headers.authorization || '');
  const bearer = authorization.match(/^Bearer\s+([^\s]+)$/i);
  if (!bearer) return sendJson(res, 401, { error: 'Log in to check overdue doses.' });

  try {
    const supabase = getSupabaseClient(bearer[1]);
    const { data: authData, error: authError } = await supabase.auth.getUser(bearer[1]);
    if (authError || !authData.user) return sendJson(res, 401, { error: 'Your session expired. Log in again.' });

    const userId = authData.user.id;
    const { data: profile, error: profileError } = await supabase
      .from('profiles')
      .select('role')
      .eq('id', userId)
      .maybeSingle();
    if (profileError) throw new Error('Could not verify the account role: ' + profileError.message);
    if (!profile || !['patient', 'caregiver'].includes(profile.role)) {
      return sendJson(res, 403, { error: 'This account cannot check missed doses.' });
    }

    let patientId = userId;
    if (profile.role === 'caregiver') {
      const { data: link, error: linkError } = await supabase
        .from('caregiver_links')
        .select('patient_id')
        .eq('caregiver_id', userId)
        .maybeSingle();
      if (linkError) throw new Error('Could not load the linked patient: ' + linkError.message);
      if (!link) return sendJson(res, 200, { checked: true, markedMissed: 0 });
      patientId = link.patient_id;
    }

    const cutoff = new Date(Date.now() - 30 * 60 * 1000).toISOString();
    const { data: overdue, error: overdueError } = await supabase
      .from('dose_logs')
      .select('id,patient_id,slot,scheduled_for')
      .eq('patient_id', patientId)
      .eq('status', 'pending')
      .lte('scheduled_for', cutoff)
      .order('scheduled_for', { ascending: true })
      .limit(100);
    if (overdueError) throw new Error('Could not check overdue doses: ' + overdueError.message);

    const { data: link, error: linkError } = await supabase
      .from('caregiver_links')
      .select('caregiver_id')
      .eq('patient_id', patientId)
      .maybeSingle();
    if (linkError) throw new Error('Could not load the linked caregiver: ' + linkError.message);

    let markedMissed = 0;
    for (const dose of overdue || []) {
      const { data: missed, error: updateError } = await supabase
        .from('dose_logs')
        .update({ status: 'missed' })
        .eq('id', dose.id)
        .eq('patient_id', patientId)
        .eq('status', 'pending')
        .select('id,slot')
        .maybeSingle();
      if (updateError) throw new Error('Could not mark an overdue dose missed: ' + updateError.message);
      if (!missed) continue;

      const slot = String(missed.slot || dose.slot || 'scheduled').toLowerCase();
      const { error: alertError } = await supabase.from('alerts').insert({
        patient_id: patientId,
        caregiver_id: link ? link.caregiver_id : null,
        dose_log_id: missed.id,
        type: 'missed_dose',
        message: 'A ' + slot + ' dose was marked missed.',
        read: false
      });
      if (alertError) {
        const { error: rollbackError } = await supabase
          .from('dose_logs')
          .update({ status: 'pending' })
          .eq('id', missed.id)
          .eq('patient_id', patientId)
          .eq('status', 'missed');
        if (rollbackError) {
          throw new Error('Alert creation failed and the dose status could not be restored: ' + rollbackError.message);
        }
        throw new Error('Could not create the caregiver alert: ' + alertError.message);
      }
      markedMissed += 1;
    }

    return sendJson(res, 200, { checked: true, markedMissed });
  } catch (error) {
    console.error('Missed-dose check failed:', error.message);
    return sendJson(res, 500, { error: error.message || 'Could not check overdue doses.' });
  }
}

const server = http.createServer((req, res) => {
  let p = decodeURIComponent((req.url || '/').split('?')[0]);
  if (p === '/' || p === '') p = '/index.html';

  if (p === '/api/health') {
    if (req.method !== 'GET') return sendJson(res, 405, { error: 'Method not allowed.' });
    return sendJson(res, 200, { ok: true, scanner: Boolean(process.env.GEMINI_API_KEY) });
  }

  if (p === '/api/check-interactions') {
    if (req.method !== 'POST') return sendJson(res, 405, { error: 'Method not allowed.' });
    void handleInteractionCheck(req, res);
    return;
  }

  if (p === '/api/check-missed-doses') {
    if (req.method !== 'POST') return sendJson(res, 405, { error: 'Method not allowed.' });
    void handleMissedDoseCheck(req, res);
    return;
  }

  if (p === '/api/scan-prescription') {
    if (req.method !== 'POST') return sendJson(res, 405, { error: 'Method not allowed.' });
    void handlePrescriptionScan(req, res);
    return;
  }

  if (p === '/api/config') {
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
  }

  const file = path.normalize(path.join(ROOT, p));
  if (!file.startsWith(ROOT + path.sep) && file !== ROOT) { res.writeHead(403); return res.end('Forbidden'); }
  fs.stat(file, (err, st) => {
    if (err || !st.isFile()) { res.writeHead(404, { 'Content-Type': 'text/plain' }); return res.end('Not found'); }
    const extension = path.extname(file).toLowerCase();
    const type = TYPES[extension] || 'application/octet-stream';
    const headers = { 'Content-Type': type, 'Cache-Control': 'no-cache' };
    if (extension === '.mp4') {
      headers['Accept-Ranges'] = 'bytes';
      const requestedRange = req.headers.range;
      if (requestedRange) {
        const range = /^bytes=(\d*)-(\d*)$/i.exec(requestedRange.trim());
        if (!range || (!range[1] && !range[2]) || st.size === 0) {
          res.writeHead(416, { ...headers, 'Content-Range': `bytes */${st.size}` });
          return res.end();
        }

        let start;
        let end;
        if (!range[1]) {
          const suffixLength = Number(range[2]);
          if (!Number.isSafeInteger(suffixLength) || suffixLength <= 0) {
            res.writeHead(416, { ...headers, 'Content-Range': `bytes */${st.size}` });
            return res.end();
          }
          start = Math.max(st.size - suffixLength, 0);
          end = st.size - 1;
        } else {
          start = Number(range[1]);
          end = range[2] ? Number(range[2]) : st.size - 1;
          if (!Number.isSafeInteger(start) || !Number.isSafeInteger(end) ||
              start >= st.size || end < start) {
            res.writeHead(416, { ...headers, 'Content-Range': `bytes */${st.size}` });
            return res.end();
          }
          end = Math.min(end, st.size - 1);
        }

        headers['Content-Range'] = `bytes ${start}-${end}/${st.size}`;
        headers['Content-Length'] = end - start + 1;
        res.writeHead(206, headers);
        return fs.createReadStream(file, { start, end }).pipe(res);
      }
      headers['Content-Length'] = st.size;
    }
    res.writeHead(200, headers);
    fs.createReadStream(file).pipe(res);
  });
});

function listen(port, tries) {
  server.once('error', (e) => {
    if (e.code === 'EADDRINUSE' && tries > 0) listen(port + 1, tries - 1);
    else { console.error('Could not start the server:', e.message); process.exit(1); }
  });
  server.listen(port, '0.0.0.0', () => {
    const url = 'http://localhost:' + port + '/';
    console.log('\n  Medication Adherence Companion is running at ' + url);
    console.log('  Press Control+C to stop.\n');
    if (process.env.NODE_ENV !== 'production' && process.env.RENDER === undefined) {
      const open = process.platform === 'darwin' ? 'open' : process.platform === 'win32' ? 'start ""' : 'xdg-open';
      exec(open + ' ' + url, () => {});
    }
  });
}
listen(START_PORT, 10);
