#!/bin/bash
# Double-click this file on a Mac to start the site.
cd "$(dirname "$0")"
if command -v node >/dev/null 2>&1; then
  node server.js
elif command -v python3 >/dev/null 2>&1; then
  echo "Starting on http://localhost:5173 ..."
  (sleep 1; open "http://localhost:5173/") &
  python3 -m http.server 5173 --bind 127.0.0.1
else
  echo "Please install Node.js (https://nodejs.org) or Python 3, then double-click this file again."
  read -n 1 -s -r -p "Press any key to close."
fi
