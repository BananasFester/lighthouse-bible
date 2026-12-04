"""Records the lines of the kids' story lessons (every level, and each story's passage) in a calm, natural voice,
with the time each word starts, so the app can light up the words as they are read.

  node build.mjs --voice-lines          writes data_raw/voice-lines.json ({key: text})
  python scripts/make_voice.py          records the lines that have no file yet into public/voice/<key>.mp3,
                                        keeps their word times in data/voice-times.json,
                                        and removes recordings no line uses any more
  python scripts/make_voice.py --all    records every line again

It uses Kokoro (Apache 2.0), an open voice model that runs on this computer and downloads itself the first
time: pip install kokoro soundfile
"""
import json, os, re, sys
import numpy as np
import soundfile as sf

VOICE, SPEED, LANG = "af_heart", 0.85, "a"
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "public", "voice")
TIMES = os.path.join(ROOT, "data", "voice-times.json")
norm = lambda w: "".join(c for c in w.lower() if c.isalnum())


def word_starts(text, tokens):
    """Line the model's words up with the words as the app shows them (split at spaces, punctuation
    attached): the time each shown word starts, then the time the last one ends. None if they don't match."""
    shown = [norm(w) for w in text.split() if norm(w)]
    toks = [(norm(t.text), t.start_ts, t.end_ts) for t in tokens if norm(t.text) and t.start_ts is not None]
    out, i = [], 0
    for w in shown:
        if i >= len(toks): return None
        out.append(toks[i][1]); got = toks[i][0]; end = toks[i][2]; i += 1
        while len(got) < len(w) and i < len(toks):
            got += toks[i][0]; end = toks[i][2]; i += 1
        if got != w: return None
    return out + [end] if i == len(toks) else None


def spoken(text):
    """The words as they should be said: LORD is read as a word, and a cut off verse just ends."""
    t = text.replace("LORD", "Lord").replace("GOD", "God")
    t = re.sub(r"\.\.\.$", ".", t)
    return t


def main():
    lines = json.load(open(os.path.join(ROOT, "data_raw", "voice-lines.json"), encoding="utf8"))
    times = json.load(open(TIMES, encoding="utf8")) if os.path.exists(TIMES) else {}
    os.makedirs(OUT, exist_ok=True)
    for f in os.listdir(OUT):
        if f.endswith(".mp3") and f[:-4] not in lines:
            os.remove(os.path.join(OUT, f))
    times = {k: v for k, v in times.items() if k in lines}
    redo = "--all" in sys.argv
    todo = [(k, t) for k, t in lines.items() if redo or k not in times or not os.path.exists(os.path.join(OUT, k + ".mp3"))]
    save = lambda: open(TIMES, "w", encoding="utf8").write(json.dumps(dict(sorted(times.items())), separators=(",", ":")) + "\n")
    if not todo:
        save(); print("voice: every line is recorded")
        return
    from kokoro import KPipeline
    pipe, sr, misses = KPipeline(lang_code=LANG, repo_id="hexgrad/Kokoro-82M"), 24000, []
    for n, (key, text) in enumerate(todo, 1):
        parts, toks, at = [], [], 0.0
        for r in pipe(spoken(text), voice=VOICE, speed=SPEED, split_pattern=None):
            a = r.audio.numpy() if hasattr(r.audio, "numpy") else np.asarray(r.audio)
            for t in r.tokens:
                if t.start_ts is not None:
                    t.start_ts += at; t.end_ts = (t.end_ts or t.start_ts) + at
            parts.append(a); toks += r.tokens; at += len(a) / sr
        a = np.concatenate(parts)
        # trim the quiet ends, then leave a short soft pause before and after (the word times move with it)
        loud = np.nonzero(np.abs(a) > 0.01)[0]
        head = max(0, loud[0] - int(sr * 0.04)) if len(loud) else 0
        if len(loud):
            a = a[head:loud[-1] + int(sr * 0.12)]
        pad = np.zeros(int(sr * 0.08), dtype=a.dtype)
        sf.write(os.path.join(OUT, key + ".mp3"), np.concatenate([pad, a, pad]), sr, format="MP3", compression_level=0.75)
        ws = word_starts(spoken(text), toks)
        if ws is None: misses.append(text)
        times[key] = [max(0, round((t - head / sr + 0.08) * 100)) for t in ws] if ws else []
        if n % 50 == 0 or n == len(todo):
            save(); print(f"voice: {n} of {len(todo)}", flush=True)
    if misses:
        print("voice: no word times for", len(misses), "lines:", misses[:8])


if __name__ == "__main__":
    sys.exit(main())
