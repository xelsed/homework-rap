"""Generate the AI lines in the cloned voice, several takes each, and keep the best take.

Nobody listens during this step. Each take is checked by a second local model (Whisper):
the take whose transcript is closest to the intended words wins; ties go to the tighter take.
usage: python tools/make_ai_lines.py [takes=2] [only-id ...]
"""
import sys, os, json, re, wave, time, difflib
import numpy as np
sys.path.insert(0, os.path.dirname(__file__))
from clone_voice import Cloner, SR
from faster_whisper import WhisperModel
from faster_whisper.audio import decode_audio

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "tools", "generated"); os.makedirs(OUT, exist_ok=True)
cfg = json.load(open(os.path.join(ROOT, "tools", "lyrics.json"), encoding="utf-8"))
takes = int(sys.argv[1]) if len(sys.argv) > 1 else 2
only = set(sys.argv[2:])
norm = lambda s: re.sub(r"[^a-z ]", "", re.sub(r"\[.*?\]", "", s.lower()).replace("a.i.", "ai").replace("smeetha", "smitha")).split()

def resample16(x):
    n = int(len(x) * 16000 / SR); return np.interp(np.arange(n) * SR / 16000, np.arange(len(x)), x).astype(np.float32)

ref = cfg["voice_ref"]
a = decode_audio(os.path.join(ROOT, ref["file"]), sampling_rate=SR)[int(ref["start"] * SR): int(ref["end"] * SR)]
cl = Cloner(); voice = cl.voice(a / (abs(a).max() + 1e-9) * 0.9)
asr = WhisperModel("small", device="cpu", compute_type="int8")
rep_path = os.path.join(OUT, "report.json")
report = json.load(open(rep_path)) if os.path.exists(rep_path) else {}
t0 = time.time()
for ln in cfg["lines"]:
    if only and ln["id"] not in only: continue
    best = None
    for k in range(takes):
        y = cl.say(ln["say"], voice, seed=1000 * (k + 1) + len(ln["say"]), temperature=0.8)
        y = y / (abs(y).max() + 1e-9) * 0.95
        segs, _ = asr.transcribe(resample16(y), language="en", condition_on_previous_text=False)
        heard = " ".join(s.text.strip() for s in segs)
        sim = difflib.SequenceMatcher(None, norm(ln["say"]), norm(heard)).ratio()
        cand = (round(sim, 3), -round(len(y) / SR, 2), k, heard, y)
        if best is None or cand[:2] > best[:2]: best = cand
        if sim >= 0.999 and ln["kind"] == "spoken": break
    sim, negdur, k, heard, y = best
    with wave.open(os.path.join(OUT, ln["id"] + ".wav"), "wb") as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes((np.clip(y, -1, 1) * 32767).astype("<i2").tobytes())
    report[ln["id"]] = dict(take=k, match=sim, dur=-negdur, heard=heard)
    json.dump(report, open(rep_path, "w"), indent=1)
    print(f"{time.time()-t0:5.0f}s {ln['id']:6s} take {k} match {sim:.2f} {-negdur:.2f}s  heard: {heard}", flush=True)
print("DONE", flush=True)
