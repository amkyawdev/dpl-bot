import asyncio
import io
import os

import edge_tts
from flask import Flask, request, send_file
from flask_cors import CORS

app = Flask(__name__)
CORS(app)


@app.get("/health")
def health():
    return {"status": "ok"}


@app.post("/tts")
def text_to_speech():
    data = request.get_json(silent=True) or {}
    text = (data.get("text") or "").strip()
    voice = data.get("voice") or "my-MM-NilarNeural"
    rate = data.get("rate") or "+0%"

    if not text:
        return {"error": "စာသား ထည့်သွင်းပေးပါ"}, 400

    async def generate_audio():
        communicate = edge_tts.Communicate(text, voice, rate=rate)
        audio_stream = io.BytesIO()
        async for chunk in communicate.stream():
            if chunk["type"] == "audio":
                audio_stream.write(chunk["data"])
        audio_stream.seek(0)
        return audio_stream

    audio_data = asyncio.run(generate_audio())
    return send_file(audio_data, mimetype="audio/mpeg", as_attachment=False, download_name="myanmar_tts.mp3")


if __name__ == "__main__":
    app.run(host="0.0.0.0", port=int(os.getenv("PORT", "5000")))
