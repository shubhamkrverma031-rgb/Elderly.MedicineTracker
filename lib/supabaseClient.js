let clientPromise;

window.getSupabaseClient = function getSupabaseClient() {
  if (!clientPromise) {
    clientPromise = (async () => {
      const response = await fetch('/api/config', { cache: 'no-store' });
      const config = await response.json();

      if (!response.ok) {
        throw new Error(config.error || 'Could not load Supabase configuration.');
      }

      const { createClient } = await import(
        'https://esm.sh/@supabase/supabase-js@2.120.0'
      );
      return createClient(config.supabaseUrl, config.supabaseAnonKey);
    })();
  }

  return clientPromise;
};
