import os
import json
import base64
from dotenv import load_dotenv
from fastapi import FastAPI, UploadFile, File
from fastapi.staticfiles import StaticFiles
from fastapi.responses import FileResponse
from anthropic import Anthropic

load_dotenv()

app = FastAPI()

client = Anthropic()

MUSIC_RECOGNITION_PROMPT = """You are a music score analyzer. Analyze this sheet music image and extract the musical information.

Return a JSON object with this exact structure:
{
  "title": "song title if visible, otherwise 'Untitled'",
  "timeSignature": {"beats": 4, "beatType": 4},
  "tempo": 120,
  "key": "C",
  "notes": [
    {"pitch": "C4", "duration": "quarter", "startBeat": 0},
    {"pitch": "D4", "duration": "quarter", "startBeat": 1}
  ]
}

Rules:
- pitch format: note name + octave (e.g., C4, F#5, Bb3)
- duration: "whole", "half", "quarter", "eighth", "sixteenth"
- startBeat: cumulative beat position from the beginning (0-indexed)
- For rests, use pitch: "rest"
- For chords, include multiple notes with the same startBeat
- If tempo is not marked, estimate based on style
- Detect the key signature and time signature

Return ONLY the JSON, no other text."""

AUTO_ARRANGE_PROMPT = """You are a music arranger. Given a melody, create a full band arrangement.

Input melody (JSON):
{melody}

Create an arrangement with these parts:
1. **bass** - Bass line following the chord progression
2. **chords** - Chord voicings (piano/guitar style comping)
3. **drums** - Drum pattern appropriate for the style

Style: {style}
Key: {key}
Time Signature: {time_sig}

Return a JSON object:
{{
  "chordProgression": ["C", "Am", "F", "G"],
  "bass": [
    {{"pitch": "C2", "duration": "quarter", "startBeat": 0}}
  ],
  "chords": [
    {{"pitches": ["C4", "E4", "G4"], "duration": "half", "startBeat": 0}}
  ],
  "drums": [
    {{"type": "kick", "startBeat": 0}},
    {{"type": "snare", "startBeat": 1}},
    {{"type": "hihat", "startBeat": 0}},
    {{"type": "hihat", "startBeat": 0.5}}
  ]
}}

Rules:
- Bass should outline chord roots and fifths
- Chords should be appropriate voicings (not too dense)
- Drums: use "kick", "snare", "hihat", "crash", "ride"
- The drum pattern should repeat every {beats} beats
- Make it musical and groovy for the given style

Return ONLY the JSON, no other text."""


@app.post("/api/recognize")
async def recognize_sheet_music(file: UploadFile = File(...)):
    """Recognize notes from uploaded sheet music image."""
    try:
        contents = await file.read()
        base64_image = base64.b64encode(contents).decode("utf-8")

        media_type = file.content_type or "image/png"

        message = client.messages.create(
            model="claude-sonnet-4-6",
            max_tokens=4096,
        messages=[
            {
                "role": "user",
                "content": [
                    {
                        "type": "image",
                        "source": {
                            "type": "base64",
                            "media_type": media_type,
                            "data": base64_image,
                        },
                    },
                    {"type": "text", "text": MUSIC_RECOGNITION_PROMPT},
                ],
            }
        ],
    )

        response_text = message.content[0].text
        # Extract JSON from response
        try:
            # Try to parse directly
            music_data = json.loads(response_text)
        except json.JSONDecodeError:
            # Try to find JSON in the response
            start = response_text.find("{")
            end = response_text.rfind("}") + 1
            if start != -1 and end > start:
                music_data = json.loads(response_text[start:end])
            else:
                return {"error": "Failed to parse music data", "raw": response_text[:200]}

        return music_data
    except Exception as e:
        import traceback
        traceback.print_exc()
        return {"error": f"Server error: {str(e)}"}


@app.post("/api/arrange")
async def auto_arrange(data: dict):
    """Auto-arrange a melody into a full band arrangement."""
    melody = data.get("notes", [])
    style = data.get("style", "pop")
    key = data.get("key", "C")
    time_sig = data.get("timeSignature", {"beats": 4, "beatType": 4})

    prompt = AUTO_ARRANGE_PROMPT.format(
        melody=json.dumps(melody, indent=2),
        style=style,
        key=key,
        time_sig=f"{time_sig['beats']}/{time_sig['beatType']}",
        beats=time_sig["beats"],
    )

    message = client.messages.create(
        model="claude-sonnet-4-6",
        max_tokens=4096,
        messages=[{"role": "user", "content": prompt}],
    )

    response_text = message.content[0].text
    try:
        arrangement = json.loads(response_text)
    except json.JSONDecodeError:
        start = response_text.find("{")
        end = response_text.rfind("}") + 1
        if start != -1 and end > start:
            arrangement = json.loads(response_text[start:end])
        else:
            return {"error": "Failed to parse arrangement"}

    return arrangement


@app.get("/")
async def root():
    return FileResponse("static/index.html")


app.mount("/static", StaticFiles(directory="static"), name="static")

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000)
