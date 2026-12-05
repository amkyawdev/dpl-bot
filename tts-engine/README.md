# Myanmar TTS engine (Nilar)

Minimal Flask service used by the bot's `/settts` command.

- `POST /tts` with `{"text": "...", "voice": "my-MM-NilarNeural", "rate": "+0%"}` → `audio/mpeg`
- `GET /health` → `{"status": "ok"}`

## Run locally

```bash
pip install -r requirements.txt
python app.py          # http://localhost:5000
```

## Deploy

This service is optional. The Worker already speaks Burmese through a
Hugging Face Space (`engine: "hf"`), so this Flask app is only needed if
you want a different voice (for example Azure Nilar or edge-tts) on your
own Python host.

Any Python host with Docker works:

```bash
docker build -t myanmar-tts .
docker run -p 5000:5000 myanmar-tts
```

Then point the bot at it:

```text
/settts https://your-host
```

