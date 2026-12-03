"""Records the Listen level's lines (the kids' stories for children learning to read) in a calm, natural voice.

  node build.mjs --voice-lines          writes data_raw/voice-lines.json ({key: text})
  python scripts/make_voice.py          records the lines that have no file yet into public/voice/<key>.mp3
                                        and removes recordings no line uses any more

It uses Kokoro (Apache 2.0), an open voice model that runs on this computer:
  pip install kokoro-onnx soundfile
  model files from https://github.com/thewh1teagle/kokoro-onnx/releases/tag/model-files-v1.0
  (kokoro-v1.0.onnx and voices-v1.0.bin) in data_raw/kokoro/
"""
import json, os, re, sys
import numpy as np
import soundfile as sf
from kokoro_onnx import Kokoro

VOICE, SPEED, LANG = "af_heart", 0.85, "en-us"
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "public", "voice")


def spoken(text):
    """The words as they should be said: LORD is read as a word, and a cut off verse just ends."""
    t = text.replace("LORD", "Lord").replace("GOD", "God")
    t = re.sub(r"\.\.\.$", ".", t)
    return t


def main():
    lines = json.load(open(os.path.join(ROOT, "data_raw", "voice-lines.json"), encoding="utf8"))
    os.makedirs(OUT, exist_ok=True)
    for f in os.listdir(OUT):
        if f.endswith(".mp3") and f[:-4] not in lines:
            os.remove(os.path.join(OUT, f))
    todo = [(k, t) for k, t in lines.items() if not os.path.exists(os.path.join(OUT, k + ".mp3"))]
    if not todo:
        print("voice: every line is recorded")
        return
    kd = os.path.join(ROOT, "data_raw", "kokoro")
    k = Kokoro(os.path.join(kd, "kokoro-v1.0.onnx"), os.path.join(kd, "voices-v1.0.bin"))
    for n, (key, text) in enumerate(todo, 1):
        a, sr = k.create(spoken(text), voice=VOICE, speed=SPEED, lang=LANG)
        # trim the quiet ends, then leave a short soft pause before and after
        loud = np.nonzero(np.abs(a) > 0.01)[0]
        if len(loud):
            a = a[max(0, loud[0] - int(sr * 0.04)):loud[-1] + int(sr * 0.12)]
        pad = np.zeros(int(sr * 0.08), dtype=a.dtype)
        sf.write(os.path.join(OUT, key + ".mp3"), np.concatenate([pad, a, pad]), sr, format="MP3", compression_level=0.75)
        if n % 50 == 0 or n == len(todo):
            print(f"voice: {n} of {len(todo)}", flush=True)


if __name__ == "__main__":
    sys.exit(main())
