const { createClient } = require('@supabase/supabase-js');

let client;

function configuration() {
  const url = process.env.SUPABASE_URL;
  const anonKey = process.env.SUPABASE_ANON_KEY;

  if (!url || url.startsWith('YOUR_')) {
    throw new Error('SUPABASE_URL is missing or still a placeholder. Set it in .env.');
  }
  if (!anonKey || anonKey.startsWith('YOUR_')) {
    throw new Error('SUPABASE_ANON_KEY is missing or still a placeholder. Set it in .env.');
  }

  return { url, anonKey };
}

function getSupabaseClient(accessToken) {
  const { url, anonKey } = configuration();
  if (accessToken) {
    return createClient(url, anonKey, {
      global: { headers: { Authorization: 'Bearer ' + accessToken } },
      auth: { autoRefreshToken: false, persistSession: false, detectSessionInUrl: false }
    });
  }
  if (!client) client = createClient(url, anonKey);
  return client;
}

module.exports = { getSupabaseClient };
