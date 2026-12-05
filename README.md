# TikTok / YouTube DL + Myanmar Recap Bot

A Telegram bot that turns a link into a media file, a Myanmar recap, and a Myanmar
voice-over. It runs **inside the existing `tts` Worker** (`https://tts.burme.workers.dev`),
so no second Worker is needed:

- `POST /webhook` → the bot
- `/health`, `/api/tts`, `/api/proxy` → the original TTS service, untouched

## What a user gets

1. **📥 the file** — TikTok video without watermark, or the YouTube audio track
2. **📝 a Myanmar recap** — hook, key points, section notes, closing line
3. **🔊 an MP3 of that recap** — read by the Burmese TTS worker (`my-MM`)

## Features

- `/start`, `/account`, `/admin`, `/help` with inline keyboards
- `/model` — **admin only**; switches the global recap model (buttons or `/model <id>`)
- `/model add <id> [label]`, `/model remove <id>`, `/model reset` — **admin only**; edit the model list
- `/setresolver` — **admin only**; points the bot at a cobalt/Piped resolver at runtime
- `/settts` — **admin only**; points the bot at a Nilar TTS engine (`POST /tts`)
- Example TikTok and YouTube links are shown in `/start` and `/help`
- Scripted status animation: “I got your link” → “I'm starting to study that movie” →
  “I am writing a Recap” → “&lt;movie&gt; recap.srt” → “Text to speech conversion” →
  “&lt;movie&gt; tts.mp3” → “Finished processing.”
- Delivers the recap text, a timed `.srt` file and a `<movie> tts.mp3` audio file
- 3 runs/day/user in Asia/Yangon, refunded when a run fails
- `ADMIN_ID` users bypass the limit (♾️ in `/account`)
- Per-user lock, webhook secret check, TikTok/YouTube-only links
- Durable Object storage (`QuotaDO`) — no KV namespace required

## Architecture

```mermaid
flowchart LR
  U[Telegram user] -->|link| TG[Telegram Bot API]
  TG -->|POST /webhook| W[tts Worker]
  W -->|/health /api/tts /api/proxy| TTS[existing TTS service]
  W -->|bot routes| B[bot handlers]
  B --> D[(QuotaDO)]
  B --> R[cobalt / tikwm / piped]
  R --> S[Whisper<br/>Workers AI]
  S --> A[chatanywhere chat/completions]
  A -->|recap text| TG
  B -->|recap text| TTS
  TTS -->|MP3| TG
  B -->|sendVideo / sendAudio| TG
```

## Deploy (single Worker)

```bash
npm install

npx wrangler deploy -c wrangler.tts.toml     # uploads bot + TTS routes to `tts`

npx wrangler secret bulk secrets.json -c wrangler.tts.toml   # see below
BOT_TOKEN=... WORKER_URL=https://tts.burme.workers.dev WEBHOOK_SECRET=... npm run webhook:set
```

`secrets.json`:

```json
{
  "TELEGRAM_BOT_TOKEN": "8861339810:...",
  "TELEGRAM_WEBHOOK_SECRET": "long-random-string",
  "ADMIN_ID": "7471069920",
  "CHATANYWHERE_API_KEY": "sk-..."
}
```

### GitHub Actions

`.github/workflows/deploy.yml` runs the tests, deploys `wrangler.tts.toml` (3 retries),
uploads the runtime secrets and re-registers the webhook on every push to `main`.

| Secret | Required | Purpose |
| --- | --- | --- |
| `CLOUDFLARE_API_TOKEN` | yes | Token that can edit the `tts` Worker |
| `CLOUDFLARE_ACCOUNT_ID` | yes | Account id |
| `TELEGRAM_BOT_TOKEN` | yes | From BotFather |
| `TELEGRAM_WEBHOOK_SECRET` | yes | Also sent as `secret_token` |
| `CHATANYWHERE_API_KEY` | yes | Recap model key |
| `ADMIN_ID` | no | User id(s) that bypass the 3/day limit |
| `COBALT_API_URL`, `COBALT_API_KEY`, `PIPED_API_URL` | optional | YouTube resolution |
| `AZURE_SPEECH_KEY`, `AZURE_SPEECH_REGION`, `GOOGLE_TTS_API_KEY` | optional | Alternative voices |

## Configuration (`wrangler.tts.toml`)

| Var | Default | Meaning |
| --- | --- | --- |
| `CHATANYWHERE_BASE_URL` | `https://api.chatanywhere.tech/v1` | OpenAI-compatible base URL |
| `DEFAULT_MODEL` | `gpt-5.4-mini` | Model for new users |
| `DAILY_LIMIT` | `3` | Runs per user per Myanmar day |
| `TRANSCRIBE_PROVIDER` | `auto` | `auto`, `workers-ai`, or `chatanywhere` |
| `WHISPER_MODEL` | `@cf/openai/whisper-large-v3-turbo` | Workers AI STT |
| `MAX_AUDIO_MB` | `24` | Largest media accepted |
| `WORKERS_AI_MAX_MB` | `4` | Above this, fall back to chatanywhere Whisper |
| `MAX_TRANSCRIPT_CHARS` / `MAX_CHUNKS` | `24000` / `4` | Long transcript handling |
| `SEND_MEDIA` / `MAX_UPLOAD_MB` | `true` / `24` | Send the downloaded file back |
| `TTS_ENABLED` / `TTS_PROVIDER` | `true` / `auto` | Voice-over switch |
| `TTS_WORKER_URL` | `https://tts.burme.workers.dev` | Burmese TTS endpoint |
| `TTS_MAX_CHARS` / `TTS_AS` | `3000` / `audio` | Speech length; `audio` = MP3, `voice` = voice note |

`wrangler.toml` is kept for an optional **standalone** deployment (separate Worker + KV
namespace); the production setup above does not use it.

## Quota storage

`QuotaDO` is a SQLite-backed Durable Object declared in `wrangler.tts.toml`:

- keys `q:<userId>:<YYYY-MM-DD>`, `m:<userId>`, `lock:<userId>`
- values expire lazily using a stored `expiresAt`
- the Worker uses it when `env.QUOTA_DO` exists, and falls back to `env.QUOTA` (KV) otherwise

## Myanmar voice

The recap is spoken automatically, in this order:

| Provider | Voice | Notes |
| --- | --- | --- |
| **TTS engine** (`/settts`) | `my-MM-NilarNeural` | Your own `POST /tts {text, voice, rate}` service; free Nilar via edge-tts |
| **HF Space (`engine:"hf"`)** | MMS-TTS Myanmar | Default on the Worker: calls a Gradio Space, converts WAV→MP3 with lamejs; no 403 |
| `engine:"nilar"` on the Worker | `my-MM-NilarNeural` | Uses the vendored `@edge-tts/universal`; Microsoft answers **403 to Cloudflare IPs**, so it only works off-Cloudflare |
| TTS worker | `my-MM` | Default; free, no key |
| Azure Speech | `my-MM-NilarNeural` (နီလာ) | Best quality, free tier 0.5M chars/month |
| Google Cloud TTS | `my-MM-Standard-A` | Good |
| chatanywhere `tts-1` | `nova` | Weak Burmese |

The fastest route to a free Nilar voice is the Flask service in `tts-engine/` — deploy it
anywhere Python runs, then:

```text
/settts https://your-tts-host
/settts https://your-tts-host my-MM-NilarNeural +10%
/settts clear
```

When you run `/settts`, the Worker immediately calls the backend with a short test text
and reports the result, so a wrong URL or a closed port shows up right away.

Before speaking, emoji, section labels (`🎬 ခေါင်းစဉ်:`), bullets and markdown are removed
and the text is cut at a `။` boundary.

## Media resolvers

| Resolver | Platforms | Notes |
| --- | --- | --- |
| cobalt (`COBALT_API_URL`) | TikTok + YouTube | Self-hosted cobalt with an API key; the only reliable option |
| tikwm (built in) | TikTok | No key, but the free API is limited to 10,000 requests/day **per IP**, and Cloudflare shares its egress IPs |
| Piped (`PIPED_API_URL`) | YouTube | Audio only; most public instances are down |

Public cobalt instances now require a JWT/API key, so a resolver has to be self-hosted.
Once you have one, set it from Telegram without redeploying:

```text
/setresolver https://cobalt.example.com YOUR_API_KEY
/setresolver piped https://pipedapi.example.com
/setresolver            # show current values
/setresolver clear
```

Without a resolver, YouTube links get an explanatory notice (no quota used) and TikTok
falls back to tikwm, which may report its daily limit.

## Known limits

- **File size.** Uploads stop at `MAX_UPLOAD_MB` (24 MB) to stay inside Worker memory.
- **Transcription.** Workers AI gets a byte array and is capped at 4 MB. The current
  chatanywhere key has no `whisper-1`, so longer media cannot be transcribed.
- **Runtime.** The job runs inside `ctx.waitUntil`; very long jobs can be cut off.
- **Voice.** Nilar (Azure) is the best Burmese voice; the default worker uses Google's
  `my-MM` voice.
- **Region.** chatanywhere's terms do not list Myanmar as a supported region.

## Tests

```bash
npm test
```

40 tests cover URL parsing, chunking, Myanmar-day quota maths, admin bypass, the progress
renderer, the model catalog, Telegram splitting and the voice pipeline.
