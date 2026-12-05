#!/usr/bin/env bash
set -euo pipefail

: "${BOT_TOKEN:?set BOT_TOKEN (from BotFather)}"
: "${WORKER_URL:?set WORKER_URL, e.g. https://tts.burme.workers.dev}"
: "${WEBHOOK_SECRET:?set WEBHOOK_SECRET (long random string)}"

BASE="https://api.telegram.org/bot${BOT_TOKEN}"

curl -sS -X POST "${BASE}/setWebhook" \
  -H 'content-type: application/json' \
  -d "{\"url\":\"${WORKER_URL%/}/webhook\",\"secret_token\":\"${WEBHOOK_SECRET}\",\"allowed_updates\":[\"message\",\"callback_query\"],\"drop_pending_updates\":true}"
echo

# Everyone sees these four.
curl -sS -X POST "${BASE}/setMyCommands" \
  -H 'content-type: application/json' \
  -d '{"commands":[
    {"command":"start","description":"ပင်မ menu"},
    {"command":"account","description":"ယနေ့ အသုံးပြုမှု"},
    {"command":"admin","description":"Admin ဆက်သွယ်ရန်"},
    {"command":"help","description":"အကူအညီ"}
  ]}'
echo

# Admins also see the management commands.
if [ -n "${ADMIN_ID:-}" ]; then
  curl -sS -X POST "${BASE}/setMyCommands" \
    -H 'content-type: application/json' \
    -d "{\"scope\":{\"type\":\"chat\",\"chat_id\":${ADMIN_ID}},\"commands\":[
      {\"command\":\"start\",\"description\":\"ပင်မ menu\"},
      {\"command\":\"account\",\"description\":\"ယနေ့ အသုံးပြုမှု\"},
      {\"command\":\"model\",\"description\":\"မော်ဒယ် စီမံ (Admin)\"},
      {\"command\":\"settts\",\"description\":\"TTS engine သတ်မှတ် (Admin)\"},
      {\"command\":\"setresolver\",\"description\":\"Download resolver (Admin)\"},
      {\"command\":\"admin\",\"description\":\"Admin ဆက်သွယ်ရန်\"},
      {\"command\":\"help\",\"description\":\"အကူအညီ\"}
    ]}"
  echo
fi
