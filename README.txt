Medication Adherence Companion: local copy
==========================================

Start it (Mac)
  1. Double-click start.command
     (first time only: if macOS blocks it, right-click the file > Open > Open)
  2. Your browser opens at http://localhost:5173

Or from Terminal
  cd <this folder>
  node server.js            (or:  python3 -m http.server 5173)
  then open http://localhost:5173

Demo accounts (Log In page > "Live Demo Access")
  Demo Patient    patient@demo.care     / demo1234
  Demo Caregiver  caregiver@demo.care   / demo1234

Tip: for the two-role demo, open a second browser tab, or use the caregiver "Show split screen" button.
Data (accounts, doses, theme) is stored in your browser's localStorage for localhost:5173.

Pages
  http://localhost:5173/             the main app (Create Account, Log In, dashboards, dark mode, feedback)
  http://localhost:5173/sunlit.html  the sunlit landing page (3D organiser, dose-code coins, week pillars, feedback board)

Files
  index.html   the main app
  sunlit.html  the sunlit landing page
  support.js   the page runtime (keep it next to index.html)
  server.js    tiny static server, no installs needed

Note: Google Fonts load from the internet. Offline, the site falls back to system fonts.
