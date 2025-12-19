#!/bin/sh
set -e

# If RUNTIME_API_BASE_URL is provided at container runtime, generate app-config.js
if [ -n "$RUNTIME_API_BASE_URL" ]; then
  echo "window.__APP_CONFIG__ = { VITE_API_BASE_URL: '$RUNTIME_API_BASE_URL' };" > /usr/share/nginx/html/app-config.js
fi

# Execute passed command (e.g., nginx -g 'daemon off;')
exec "$@"
