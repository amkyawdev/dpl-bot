#!/usr/bin/env bash
set -euo pipefail

: "${BOT_TOKEN:?set BOT_TOKEN (from BotFather)}"
: "${WORKER_URL:?set WORKER_URL, e.g. https://tg-recap-bot.you.workers.dev}"
: "${WEBHOOK_SECRET:?set WEBHOOK_SECRET (long random string)}"

BASE="https://api.telegram.org/bot${BOT_TOKEN}"

curl -sS -X POST "${BASE}/setWebhook" \
  -H 'content-type: application/json' \
  -d "{\"url\":\"${WORKER_URL%/}/webhook\",\"secret_token\":\"${WEBHOOK_SECRET}\",\"allowed_updates\":[\"message\",\"callback_query\"],\"drop_pending_updates\":true}"
echo

curl -sS -X POST "${BASE}/setMyCommands" \
  -H 'content-type: application/json' \
  -d '{"commands":[
    {"command":"start","description":"ပင်မ menu"},
    {"command":"models","description":"မော်ဒယ် ရွေးချယ်ရန်"},
    {"command":"account","description":"ယနေ့ အသုံးပြုမှု"},
    {"command":"help","description":"အကူအညီ"}
  ]}'
echo
