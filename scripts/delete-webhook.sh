#!/usr/bin/env bash
set -euo pipefail

: "${BOT_TOKEN:?set BOT_TOKEN (from BotFather)}"

curl -sS -X POST "https://api.telegram.org/bot${BOT_TOKEN}/deleteWebhook" \
  -H 'content-type: application/json' \
  -d '{"drop_pending_updates":true}'
echo
