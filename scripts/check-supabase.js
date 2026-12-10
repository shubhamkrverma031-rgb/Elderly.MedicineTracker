require('dotenv').config();

async function main() {
  const url = process.env.SUPABASE_URL;
  const anonKey = process.env.SUPABASE_ANON_KEY;

  if (!url || url.startsWith('YOUR_')) {
    throw new Error('SUPABASE_URL is missing or still a placeholder in .env.');
  }
  if (!anonKey || anonKey.startsWith('YOUR_')) {
    throw new Error('SUPABASE_ANON_KEY is missing or still a placeholder in .env.');
  }

  const response = await fetch(
    `${url.replace(/\/$/, '')}/rest/v1/__medication_companion_connection_probe?select=*&limit=0`,
    {
    headers: {
      apikey: anonKey,
      Authorization: `Bearer ${anonKey}`
    }
    }
  );

  if (response.ok) {
    console.log('Supabase REST API and database are reachable with the configured anon/publishable key.');
    return;
  }

  const result = await response.json().catch(() => ({}));
  if (response.status === 404 && result.code === 'PGRST205') {
    console.log('Supabase REST API and database schema are reachable with the configured anon/publishable key.');
    console.log('No application table or row-level security policy was tested.');
    return;
  }

  throw new Error(`Supabase REST check failed with HTTP ${response.status}${result.code ? ` (${result.code})` : ''}.`);
}

main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
