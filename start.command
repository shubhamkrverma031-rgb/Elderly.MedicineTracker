#!/bin/bash
# Double-click this file on a Mac to start the site.
cd "$(dirname "$0")"
if command -v node >/dev/null 2>&1; then
  node server.js
else
  echo "Please install Node.js (https://nodejs.org), run npm install, then try again."
  read -n 1 -s -r -p "Press any key to close."
fi
