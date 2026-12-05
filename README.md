# TikTok / YouTube DL + Myanmar Recap Bot

Telegram bot on Cloudflare Workers. A user sends a TikTok or YouTube link and gets:

1. **📥 the file back** — TikTok video without watermark, or the YouTube audio track
2. **📝 a Myanmar-language recap** — hook, key points, section notes, closing line
3. **🔊 an MP3 of that recap** read in the Myanmar "Nilar" voice (`my-MM-NilarNeural`)

Powered by [chatanywhere.tech](https://chatanywhere.tech) (OpenAI-compatible API) for the recap,
Cloudflare Workers AI / chatanywhere Whisper for speech-to-text, Azure (or Google) TTS for the
Myanmar voice, and a KV store for the **3 runs per user per day** limit (Myanmar time, resets at
midnight).

## Features

- `/start`, `/models`, `/account`, `/help` with inline keyboards
- 8 selectable models, all in chatanywhere's free-key group
- Animated progress message (spinner + progress bar + elapsed time) while working
- Automatic Myanmar voice-over: recap text is cleaned (emoji and section labels removed) and
  synthesised to MP3
- 3 runs/day/user, counted in Asia/Yangon, refunded automatically when a run fails
- Per-user lock so one user cannot start two jobs at once
- Webhook authenticated with `X-Telegram-Bot-Api-Secret-Token`
- Accepts only TikTok and YouTube hosts

## Architecture

```mermaid
flowchart LR
  U[Telegram user] -->|link| TG[Telegram Bot API]
  TG -->|webhook POST /webhook| W[Cloudflare Worker]
  W --> Q{KV quota<br/>3/day}
  Q -->|allowed| R[Media resolver]
  R -->|cobalt / tikwm / piped| M[(video or audio URL)]
  M --> D[Download bytes]
  D --> S[Whisper STT]
  S --> A[chatanywhere chat/completions]
  A -->|Myanmar recap| TG
  A --> T[Azure / Google TTS]
  T -->|MP3 voice| TG
  D -->|sendVideo / sendAudio| TG
  W -.edits every 4s.-> TG
```

## Setup

```bash
npm install

# 1. KV namespace for quotas and per-user settings
npx wrangler kv namespace create QUOTA
# paste the returned id into wrangler.toml

# 2. Secrets
npx wrangler secret put TELEGRAM_BOT_TOKEN
npx wrangler secret put TELEGRAM_WEBHOOK_SECRET
npx wrangler secret put CHATANYWHERE_API_KEY
# optional but recommended for YouTube:
npx wrangler secret put COBALT_API_URL
npx wrangler secret put COBALT_API_KEY
npx wrangler secret put PIPED_API_URL

# Myanmar voice (recommended: Azure gives the Nilar voice)
npx wrangler secret put AZURE_SPEECH_KEY
npx wrangler secret put AZURE_SPEECH_REGION   # e.g. southeastasia
# or, instead of Azure:
npx wrangler secret put GOOGLE_TTS_API_KEY

# 3. Deploy
npm run deploy

# 4. Point Telegram at the Worker
BOT_TOKEN=... WORKER_URL=https://tg-recap-bot.you.workers.dev WEBHOOK_SECRET=... \
  npm run webhook:set
```

Local development: copy `.dev.vars.example` to `.dev.vars`, run `npm run dev`, then expose the
port with a tunnel and call `setWebhook` against that public URL.

## Deploy with GitHub Actions

`.github/workflows/deploy.yml` runs the tests, deploys the Worker, uploads its runtime secrets,
and registers the Telegram webhook on every push to `main` (or from **Run workflow**).

Repository secrets:

| Secret | Required | Purpose |
| --- | --- | --- |
| `CLOUDFLARE_API_TOKEN` | yes | Token with **Workers Scripts:Edit** (and **Workers KV Storage:Edit** if you create KV in CI) |
| `CLOUDFLARE_ACCOUNT_ID` | yes | Account id |
| `KV_NAMESPACE_ID` | yes | Output of `wrangler kv namespace create QUOTA` |
| `TELEGRAM_BOT_TOKEN` | yes | From BotFather |
| `TELEGRAM_WEBHOOK_SECRET` | yes | Long random string, also sent as `secret_token` |
| `ADMIN_ID` | no | User id(s) that bypass the 3/day limit |
| `CHATANYWHERE_API_KEY` | yes | Recap model key |
| `COBALT_API_URL`, `COBALT_API_KEY`, `PIPED_API_URL` | optional | YouTube resolution |
| `AZURE_SPEECH_KEY`, `AZURE_SPEECH_REGION`, `GOOGLE_TTS_API_KEY` | optional | Alternative voices |

The KV namespace must exist before the workflow runs; the token can only bind an existing id.

## Configuration

| Var | Default | Meaning |
| --- | --- | --- |
| `CHATANYWHERE_BASE_URL` | `https://api.chatanywhere.tech/v1` | OpenAI-compatible base URL |
| `DEFAULT_MODEL` | `gpt-5.4-mini` | Model for new users |
| `DAILY_LIMIT` | `3` | Runs per user per Myanmar day |
| `ADMIN_ID` | — | Telegram user id(s) with no limit (comma separated) |
| `TRANSCRIBE_PROVIDER` | `auto` | `auto`, `workers-ai`, or `chatanywhere` |
| `WHISPER_MODEL` | `@cf/openai/whisper-large-v3-turbo` | Workers AI model |
| `CHATANYWHERE_WHISPER_MODEL` | `whisper-1` | Fallback STT model |
| `MAX_AUDIO_MB` | `24` | Largest media accepted for transcription |
| `WORKERS_AI_MAX_MB` | `4` | Above this, fall back to chatanywhere Whisper |
| `MAX_TRANSCRIPT_CHARS` | `24000` | Chunk size for long transcripts |
| `MAX_CHUNKS` | `4` | Max chunks summarised before the final recap |
| `SEND_MEDIA` | `true` | Send the downloaded file back |
| `MAX_UPLOAD_MB` | `24` | Telegram upload cap (Bot API limit is 50 MB) |
| `TTS_ENABLED` | `true` | Generate the Myanmar voice-over |
| `TTS_PROVIDER` | `auto` | `auto`, `worker`, `azure`, `google`, or `chatanywhere` |
| `TTS_WORKER_URL` | `https://tts.burme.workers.dev` | Self-hosted Burmese TTS worker |
| `TTS_WORKER_ENGINE` | `edge` | Worker engine (`edge` or `facebook`) |
| `TTS_VOICE` | `my-MM-NilarNeural` | Azure voice (Nilar) |
| `TTS_MAX_CHARS` | `3000` | Characters spoken before truncation |
| `TTS_AS` | `audio` | `audio` sends a downloadable MP3, `voice` sends a voice note |

## Myanmar voice (TTS)

The recap is spoken automatically, in this order of preference:

| Provider | Voice | Quality for Burmese |
| --- | --- | --- |
| **TTS worker** (`TTS_WORKER_URL`) | `my-MM` (Google Translate engine) | Good, free, no key — default |
| Azure Speech | `my-MM-NilarNeural` (နီလာ) | Best — native Burmese neural voice |
| Google Cloud TTS | `my-MM-Standard-A` | Good |
| chatanywhere `tts-1` | `nova` | Weak — OpenAI voices are not trained on Burmese |

The bundled default is the self-hosted worker at `https://tts.burme.workers.dev`
(`POST /api/tts` with `{text, engine:"edge"}`), so the bot speaks Burmese with no TTS key at
all. Set `TTS_WORKER_URL = ""` to fall back to Azure or Google.

Only one key is needed. With none set, the bot silently skips the audio and still sends the
recap. Before speaking, the text is cleaned: emoji, `🎬 ခေါင်းစဉ်:` style labels, bullets and
markdown are removed, and the result is cut at a `။` boundary at `TTS_MAX_CHARS`.

## How the quota works

- Key `q:<userId>:<YYYY-MM-DD>` in the `QUOTA` KV namespace, TTL until just after the next
  Myanmar midnight.
- A slot is reserved **before** work starts, and refunded if the run throws (bad link,
  oversized file, upstream error).
- KV is eventually consistent, so two simultaneous updates can race. The per-user lock makes
  that rare; move to a Durable Object if you need exact counting at high volume.

## Media resolvers

| Resolver | Platforms | Notes |
| --- | --- | --- |
| cobalt (`COBALT_API_URL`) | TikTok + YouTube | Self-host [cobalt](https://github.com/imputnet/cobalt). TikTok requests `auto` (video), YouTube requests `audio`. |
| tikwm (built in) | TikTok | No key needed. Returns the no-watermark MP4. |
| Piped (`PIPED_API_URL`) | YouTube | Audio stream only. Public instances are often rate-limited. |

YouTube has no key-free resolver: configure cobalt or Piped, otherwise only TikTok works.
Cloudflare Worker IPs are frequently blocked by YouTube itself, which is why the resolver
is external.

## Known limits

- **File size.** Bot API uploads stop at 50 MB; this bot stops at `MAX_UPLOAD_MB` (24 MB) to
  stay inside Worker memory and the transcription limit. Longer videos still get a recap,
  with a note that the file was skipped.
- **Transcription.** Workers AI gets a byte array, so it is capped at 4 MB. Larger files go to
  chatanywhere Whisper (25 MB). A free chatanywhere key does not include Whisper, so a paid
  key or Workers AI is required.
- **Runtime.** The job runs inside `ctx.waitUntil`. A Worker request can be cut off by the
  platform on very long jobs; move processing to a Queue + consumer if you expect heavy load.
- **Recap accuracy.** The model only sees the transcript. It is instructed not to invent
  facts, but always spot-check the output.
- **Voice.** Azure `my-MM-NilarNeural` is the only high-quality Burmese voice here. Google's
  `my-MM-Standard-A` is serviceable; chatanywhere's `tts-1` will mispronounce Burmese. TTS
  failures never fail the run — the text recap is still delivered.
- **Region.** chatanywhere's terms do not list Myanmar as a supported region. Check their
  terms before running a public bot on that key.

## Tests

```bash
npm test
```

36 tests cover URL parsing, chunking, the Myanmar-day quota maths, the progress renderer,
the model catalog, Telegram message splitting, and the voice pipeline (text cleaning,
provider selection, SSML escaping).
