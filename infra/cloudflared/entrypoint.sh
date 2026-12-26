#!/bin/sh
set -eu

TARGET_URL="${CLOUDFLARE_TARGET_URL:-http://n8n-main:5678}"

if [ -n "${CLOUDFLARE_TUNNEL_TOKEN:-}" ]; then
  echo "[KlerkPH Tunnel] Starting Named Production Cloudflare Tunnel..."
  exec cloudflared tunnel --no-autoupdate run --token "${CLOUDFLARE_TUNNEL_TOKEN}"
else
  echo "[KlerkPH Tunnel] CLOUDFLARE_TUNNEL_TOKEN not set; starting Quick Tunnel -> ${TARGET_URL}"
  echo "[KlerkPH Tunnel] Watch container logs for your https://*.trycloudflare.com webhook URL."
  exec cloudflared tunnel --no-autoupdate --url "${TARGET_URL}"
fi
