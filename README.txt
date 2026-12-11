Medication Adherence Companion
=============================

Live deployment
  https://elderly-medicinetracker.onrender.com/

Start it (Mac)
  Requires Node.js 22 or newer.
  1. Install dependencies once: npm install
  2. Copy .env.example to .env and enter your local keys.
  3. Start the server: npm start
  4. Open http://localhost:5173

Environment configuration
  SUPABASE_URL and SUPABASE_ANON_KEY are served to the browser through
  /api/config. Use a publishable/anon key, never a secret/service-role key.
  GEMINI_API_KEY is read only by the Node server in api/lib/gemini.js.
  GEMINI_MODEL is optional. The scanner returns a clear retry/manual-entry
  error if Gemini is unavailable; it never creates sample medicines.
  Keep .env out of source control.

Authentication and live data
  Create Account, Log In, and Log Out use Supabase Auth. Profiles, active
  medications, dose_logs, and alerts are loaded from Supabase; the browser
  does not store a local copy of health records.
  Patients can share their CARE-#### code with a caregiver. Caregivers link
  through the link_with_pairing_code() RPC.
  Configure authenticated Row Level Security policies for profiles,
  medications, dose_logs, alerts, and caregiver_links. Enable Supabase
  Realtime for medications, dose_logs, alerts, and caregiver_links.

Prescription scanner and medication safety
  GET /api/health returns {"ok":true,"scanner":true}.
  Photos are resized to at most 1400px, compressed in the browser, and sent
  to the server-side Gemini API. Images are not stored by this app.
  Review and correct every extracted medicine, salt, dosage, and schedule
  before saving. Saving writes medications and today's pending dose_logs.
  POST /api/check-interactions checks common duplicate salts and medication
  combinations. The catalogue is not exhaustive or a substitute for clinical
  review.

Missed-dose processing and notifications
  The authenticated POST /api/check-missed-doses endpoint checks pending
  dose_logs after the 30-minute grace period and creates alerts. It uses the
  caller's access token and Supabase RLS; it does not use a service-role key.
  Browser settings can enable the dashboard alert banner, sound, and desktop
  notifications. Desktop notifications require browser permission.

Connection check
  npm run check:supabase
  This verifies configured Supabase REST/schema reachability, not every
  authenticated table policy. Run npm test for the project test suite.

Files
  index.html             Application UI and browser-side Supabase workflows
  server.js              Local static server and API routes
  lib/supabase.js        Server-side Supabase client factory
  lib/supabaseClient.js  Browser Supabase client configuration
  api/lib/gemini.js      Server-only Gemini OCR helper
  support.js             Page runtime

Google Fonts load from the internet. Offline, the site falls back to system
fonts.
