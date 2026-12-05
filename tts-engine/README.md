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

Any Python host works (Render, Fly, Railway, a VPS, or Docker):

```bash
docker build -t myanmar-tts .
docker run -p 5000:5000 myanmar-tts
```

Render: new Web Service → this folder → build `pip install -r requirements.txt` →
start `python app.py`.

Then point the bot at it:

```text
/settts https://your-host
```
