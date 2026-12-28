"""Generate the AI lines in the cloned voice, several takes each, and keep the best take.

Nobody listens during this step. Each take is checked by a second local model (Whisper):
takes with exactly the intended words come first; among those the one closest to the real voice wins.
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
norm = lambda s: re.sub(r"[^a-z ]", "", re.sub(r"\[.*?\]", "", s.lower()).replace("a.i.", "ai").replace("smeetha", "smitha").replace("you-sah-co", "usaco").replace("yousahco", "usaco")).split()

def resample16(x):
    n = int(len(x) * 16000 / SR); return np.interp(np.arange(n) * SR / 16000, np.arange(len(x)), x).astype(np.float32)

def seg(f, a, b):
    x = decode_audio(os.path.join(ROOT, f), sampling_rate=SR)[int(a * SR): int(b * SR)]
    return np.concatenate([x / (abs(x).max() + 1e-9) * 0.9, np.zeros(int(0.2 * SR), np.float32)])

cl = Cloner()
unit = lambda e: e / (np.linalg.norm(e) + 1e-9)
def emb(x):
    """Speaker fingerprint of a recording (short ones are looped: the encoder wants 5 s)."""
    return unit(cl.voice(np.tile(x, int(np.ceil(5.2 * SR / len(x))))[: SR * 10])["emb"][0])
voices = {}
for name, v in cfg["voices"].items():
    a = np.concatenate([seg(*s) for s in v["segments"]])
    voices[name] = dict(voice=cl.voice(a), emb=emb(a))
asr = WhisperModel("small", device="cpu", compute_type="int8")
rep_path = os.path.join(OUT, "report.json")
report = json.load(open(rep_path)) if os.path.exists(rep_path) else {}
t0 = time.time()
for ln in cfg["lines"]:
    if only and ln["id"] not in only: continue
    V = voices[ln.get("voice", "dad")]; best = None
    for k in range(takes):
        y = cl.say(ln["say"], V["voice"], seed=1000 * (k + 1) + len(ln["say"]), temperature=0.8)
        y = y / (abs(y).max() + 1e-9) * 0.95
        segs, _ = asr.transcribe(resample16(y), language="en", condition_on_previous_text=False)
        heard = " ".join(s.text.strip() for s in segs)
        sim = difflib.SequenceMatcher(None, norm(ln["say"]), norm(heard)).ratio()
        like = float(emb(y) @ V["emb"])                     # how much the take sounds like the real person
        cand = (round((sim > 0.99) + sim + 0.5 * like, 3), k, heard, y, sim, like)
        if best is None or cand[0] > best[0]: best = cand
    score, k, heard, y, sim, like = best
    with wave.open(os.path.join(OUT, ln["id"] + ".wav"), "wb") as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes((np.clip(y, -1, 1) * 32767).astype("<i2").tobytes())
    report[ln["id"]] = dict(take=k, match=round(sim, 3), voice_match=round(like, 2), dur=round(len(y) / SR, 2), heard=heard)
    json.dump(report, open(rep_path, "w"), indent=1)
    print(f"{time.time()-t0:5.0f}s {ln['id']:6s} take {k} words {sim:.2f} voice {like:.2f} {len(y)/SR:.2f}s  heard: {heard}", flush=True)
print("DONE", flush=True)
