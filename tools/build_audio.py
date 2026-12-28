"""Turn the raw voice memos (and the AI takes) into everything the app plays.

  python tools/build_audio.py

Reads samples/raw/*.m4a, samples/private/*.mp4 (audio only) and tools/generated/*.wav.
Writes audio/*.m4a|flac and audio/manifest.json. Nothing here plays sound.
"""
import hashlib, os, sys, json, glob, wave
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import dsp
from dsp import SR, LEAD

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
RAW, PRIV, OUT, GEN = (os.path.join(ROOT, *p) for p in (("samples", "raw"), ("samples", "private"), ("audio",), ("tools", "generated")))
BPM = 92; STEP = 60 / BPM / 4; BAR = 16 * STEP
words = json.load(open(os.path.join(ROOT, "tools", "analysis", "words.json")))
lyrics = json.load(open(os.path.join(ROOT, "tools", "lyrics.json"), encoding="utf-8"))
files, log = {}, []

for f in glob.glob(os.path.join(OUT, "*.m4a")) + glob.glob(os.path.join(OUT, "*.mp3")) + glob.glob(os.path.join(OUT, "*.flac")):
    os.remove(f)
raw = lambda name: dsp.load(os.path.join(RAW, name + ".m4a"))
cut = lambda x, a, b: x[max(0, int(a * SR)): int(b * SR)]


def put(id, x, text=None, lead=None, lossless=False, lazy=False, extra=None):
    x = np.asarray(x, np.float32)
    if not lossless:
        x = np.concatenate([x, np.zeros((-len(x)) % 1024, np.float32)])
    ext = "flac" if lossless else "mp3"
    (dsp.save_flac if lossless else dsp.save_mp3)(os.path.join(OUT, f"{id}.{ext}"), x)
    e = dict(src=f"audio/{id}.{ext}", dur=round(len(x) / SR, 4))
    if text: e["text"] = text
    if lead: e["lead"] = lead
    if lazy: e["lazy"] = True
    if extra: e.update(extra)
    files[id] = e


def voice_ref(name):
    """The real recordings a cloned voice is built from, joined with short gaps."""
    parts = []
    for f, a, b in lyrics["voices"][name]["segments"]:
        x = dsp.load(os.path.join(ROOT, f))[int(a * SR): int(b * SR)]
        parts += [x / (np.abs(x).max() + 1e-9) * 0.9, np.zeros(int(0.2 * SR), np.float32)]
    return np.concatenate(parts)


_cl, _voices, _asr = None, {}, None
def vc(x, name):
    """Re-voice a recording as another person (cached on disk: it takes a few seconds per line)."""
    global _cl
    os.makedirs(os.path.join(GEN, "vc"), exist_ok=True)
    key = hashlib.sha1(np.asarray(x, np.float32).tobytes() + name.encode() + json.dumps(lyrics["voices"][name]).encode()).hexdigest()[:16]
    path = os.path.join(GEN, "vc", key + ".npy")
    if os.path.exists(path): return np.load(path)
    if _cl is None:
        from clone_voice import Cloner
        _cl = Cloner()
    if name not in _voices: _voices[name] = _cl.voice(voice_ref(name))
    y = _cl.convert(x, _voices[name]); np.save(path, y); return y


def heard(x, text):
    """What a speech recogniser makes of it, and how close that is to the intended words (0-1)."""
    global _asr
    import difflib, re
    if _asr is None:
        from faster_whisper import WhisperModel
        _asr = WhisperModel("small", device="cpu", compute_type="int8")
    x16 = np.interp(np.arange(int(len(x) * 16000 / SR)) * SR / 16000, np.arange(len(x)), x).astype(np.float32)
    segs, _ = _asr.transcribe(x16, language="en", condition_on_previous_text=False)
    h = " ".join(g.text.strip() for g in segs); n = lambda t: re.sub(r"[^a-z ]", "", t.lower()).split()
    return h, difflib.SequenceMatcher(None, n(text), n(h)).ratio()


def nsyl(word):
    import re
    w = re.sub(r"[^a-z]", "", word.lower()); n = len(re.findall(r"[aeiouy]+", w))
    return max(1, n - (1 if w.endswith("e") and n > 1 else 0))


def word_times(text, q, steps):
    """Which 16th each word of a line starts on, for the karaoke highlight and the icon skin.
    The syllables' grid positions are known (q); words get syllables in proportion to their own syllable counts."""
    ws = text.split(); c = [nsyl(w) for w in ws]; T = sum(c); n = len(q)
    if not ws or not n: return {}
    idx, acc = [], 0
    for k in c:
        idx.append(min(n - 1, int(acc / T * n + 1e-6))); acc += k
    st = [float(q[i]) for i in idx]
    last = float(q[max(0, n - c[-1])])                    # the rhyme word starts exactly where its syllables do
    if len(st) < 2 or last > st[-2]: st[-1] = last
    i = 0
    while i < len(st):                                   # words sharing one detected syllable are spread to the next one
        j = i
        while j + 1 < len(st) and st[j + 1] == st[i]: j += 1
        if j > i:
            nxt = st[j + 1] if j + 1 < len(st) else st[i] + 2
            for m in range(i, j + 1): st[m] = round(st[i] + (nxt - st[i]) * (m - i) / (j - i + 1), 2)
        i = j + 1
    out = [[w, a, round(max(0.5, min(6, (st[k + 1] if k + 1 < len(st) else a + 3) - a)), 2)] for k, (w, a) in enumerate(zip(ws, st))]
    return dict(steps=steps, syl=[int(v) for v in q], words=out)


def free_words(text, x):
    """Word timing for speech that is not on the grid: spread over the sounding part, in 16ths from the file start."""
    ws = text.split(); c = [nsyl(w) for w in ws]; T = sum(c) or 1
    a, b = dsp.active_span(x); acc = 0; out = []
    for w, k in zip(ws, c):
        out.append([w, round((a + (b - a) * acc / T) / STEP, 2), round(max(0.5, (b - a) * k / T / STEP), 2)]); acc += k
    return dict(free=True, words=out)


def rapify(x, shout, steps=16, crew_voice="lisa", **snap):
    """Spoken line -> old-school rap bar: on the grid, chanted pitch, accents on the beats,
    and the rhyme word shouted by the crew (pitch-shifted copies plus a family voice)."""
    kw = dict(g_lo=0.7, g_hi=1.2, max_k0=4, slow_pen=1.2, fast_pen=0.4, rhyme=0.6); kw.update(snap)
    y, info = dsp.snap(x, STEP, steps, **kw)
    grid = info.get("grid") or [LEAD]
    q = [int(round((g - LEAD) / STEP)) for g in grid]
    n = min(len(grid), nsyl(shout)); first = len(grid) - n
    acc = [i for i, k in enumerate(q) if k % 4 == 0 or i >= first]
    y = dsp.chant(y, [g - 0.03 for g in grid], acc, median_hz=125)
    y = dsp.accent(y, grid, [4.5 if i >= first else 3.0 if i in acc else 0.0 for i in range(len(grid))])
    s0 = max(0, int((grid[first] - 0.035) * SR)); seg = y[s0:].copy()
    y[s0:] += dsp.crew(seg)
    if crew_voice:
        fam = vc(y[: s0 + len(seg)], crew_voice)[s0:]; d = int(0.02 * SR); m = min(len(fam), len(seg) - d)
        if m > 0: y[s0 + d: s0 + d + m] += 0.6 * dsp.polish(fam[:m], 0.14)
    y = dsp.slapback(dsp.compress(dsp.drive(dsp.polish(y), 1.5)))
    info["shout_at"] = q[first]; info["q"] = q
    return dsp.fade(dsp.polish(y, 0.15), 0.003, 0.05), info


# ---------- 1. what key is Dad singing in? ----------
mini, more, sm1 = raw("Minisong"), raw("More"), raw("Voice_261227_185803")
f0 = np.concatenate([dsp.f0_track(a, 120, 520)[1] for a in (mini, more, sm1)])
key = dsp.detect_key(f0)
ROOT_HZ = key["root_hz"]
print("KEY", {k: v for k, v in key.items() if k != "hist"}, "hist", key["hist"])

# ---------- 2. one-shot clips ----------
video = dsp.load(glob.glob(os.path.join(PRIV, "*.mp4"))[0]) if glob.glob(os.path.join(PRIV, "*.mp4")) else None
CLIPS = [  # id, source, start, end, on-screen text
    ("clip_homework", "Homework", 0, 1.40, "Homework!"),
    ("clip_dohomework", "Do_your_homework", 0, 2.05, "Do your homework!"),
    ("clip_do", "Do", 0, 0.80, "Do."),
    ("clip_no", "No_jacob", 0, 1.39, "No, Jacob!"),
    ("clip_beatit", "Beat_it_mom", 1.02, 2.90, "Beat it. Just beat it."),
    ("clip_jesus", "Jesus", 0, 1.10, None),
    ("clip_usaco", "You_got_thenunschoncopention", 0, 1.80, "You've got the USACO competition!"),
    ("clip_smeetha", "Smeetha", 1.55, 3.60, "Smeethaaa!"),
    ("clip_smeethalong", "Smethaaaaa", 0, 6.15, "SMEEEEETHAAAAAAA"),
    ("clip_coming", "Coming_at_you_you_data_roock", 0.05, 1.60, "Coming at you!"),
    ("clip_rock", "Coming_at_you_you_data_roock", 1.62, 2.75, "You gotta rock!"),
    ("clip_max", "Run_from_max", 0, 1.22, "Run from Max!"),
    ("clip_getaway", "Getaway", 0, 2.10, "Get away from me!"),
    ("clip_quicksilver", "Quicksilver", 4.30, 5.70, "Read Quicksilver!"),
]
FX = [  # public-domain (CC0) extras, see README for sources
    ("fx_scratch", "scratch.flac", 0.95), ("fx_crowd", "crowd.aiff", 0.8), ("kit_clap", "clap.wav", 0.8),
]
for id, src, a, b, text in CLIPS:
    x = dsp.polish(dsp.trim(cut(raw(src), a, b)))
    put(id, x, text); log.append(f"{id:18s} {len(x)/SR:5.2f}s")
for id, src, peak in FX:
    p = os.path.join(ROOT, "tools", "downloaded", src)
    if os.path.exists(p):
        x = dsp.trim(dsp.load(p), 0.01, 0.15); x = dsp.fade(x / (np.abs(x).max() + 1e-9) * peak, 0.002, 0.08)
        put(id, x, lossless=len(x) < SR); log.append(f"{id:18s} {len(x)/SR:5.2f}s (downloaded, CC0)")
if video is not None:
    for id, a, b, text in (("clip_paris", 2.85, 4.10, "She's gonna go to Paris"), ("clip_faith", 4.45, 6.10, "I have faith")):
        x = dsp.polish(dsp.fft_filter(dsp.trim(cut(video, a, b)), 120, 6000)); put(id, x, text); log.append(f"{id:18s} {len(x)/SR:5.2f}s")

# ---------- 3. Dad's sung lines, snapped to the beat (and an autotuned twin of each) ----------
SUNG = [("m1", 11, "I don't want to sing, but I've got to motivate you"),
        ("m2", 13, "I don't want to sing, but what I have to say sounds true"),
        ("m3", 13, "If you don't do your work, you're going to think I'm a jerk"),
        ("m4", 15, "But I'm just trying to help you get things done and rise to the top"),
        ("m5", 8, "If you fall behind, I'll push you forward"),
        ("m6", 12, "But in the end, you've got to carry your own mental weight"),
        ("m7", 8, "There's no time to debate this silly song"),
        ("m8", 10, "Instead you've got to solve the mathematics you've got wrong"),
        ("m9", 12, "Do your work so your daddy doesn't have to be a jerk"),
        ("m10", 7, "Solve those proofs faster than the AI"),
        ("m11", 8, "It's coming for you, but you're gonna compute"),
        ("m12", 10, "And you're gonna show the world at the USACO competition")]
W = words["Minisong.m4a"]["words"]
assert sum(n for _, n, _ in SUNG) == len(W), (sum(n for _, n, _ in SUNG), len(W))


IN_APP = {"m1", "m2", "m3", "m4", "m12", "q1", "v_smitha"}   # sung lines the song, the remix or a demo plays
def sung(id, x, text, steps):
    x = dsp.polish(dsp.fade(x, 0.01, 0.03))
    y, info = dsp.snap(x, STEP, steps)
    if id in IN_APP:                                   # the other sung lines only feed the chopped verse
        put(id, y, text, lead=LEAD, extra=word_times(text, [int(round((g - LEAD) / STEP)) for g in info["grid"]], steps))
    t, used = dsp.hard_tune(y, ROOT_HZ, bounds=[g - 0.03 for g in info["grid"]], lo=120, hi=520)
    if id in IN_APP: put(id + "_t", t, text, lead=LEAD, lazy=True)
    log.append(f"{id:6s} in {len(x)/SR:4.2f}s speed x{1/info['g']:.2f} start step {info['k0']} syllables {info['syl']} pinned {info['pinned']} uses {info['steps_used']:4.1f}/{steps} steps  off-grid before {dsp.grid_error_ms(np.concatenate([np.zeros(int(LEAD*SR),np.float32),x]), STEP)}ms after {dsp.grid_error_ms(y, STEP)}ms  notes {used}")
    return x, y


i = 0; raw_m3 = None; RAWS = {}
for k, (id, n, text) in enumerate(SUNG):
    a = W[i]["s"] - 0.10; last = W[i + n - 1]["e"]
    b = min(last + 0.30, W[i + n]["s"] + 0.02) if i + n < len(W) else last + 0.7
    x, y = sung(id, cut(mini, a, b), text, 32)
    RAWS[id] = x
    if id == "m3": raw_m3 = x
    i += n
MW = words["More.m4a"]["words"]            # "So do your work for Smitha, finish your problem sets," / "get everything done, or it'll be too late..."
split = next(w["s"] for w in MW if w["w"].lower().startswith("get"))
split2 = next(w["s"] for w in MW if w["w"].lower().startswith("and"))
sung("w1", cut(more, 0, split - 0.05), "So do your work for Smitha, finish your problem sets", 32)
sung("w2", cut(more, split - 0.12, split2 - 0.05), "Get everything done or it'll be too late", 32)
sung("w3", cut(more, split2 - 0.12, len(more) / SR), "And this isn't things we can debate", 32)
qs = raw("Quicksilver")                    # "I don't mean to be a jerk, but when you're done it's gonna irk you that you gotta read Quicksilver"
sung("q1", dsp.trim(qs), "I don't mean to be a jerk, but when you're done it's gonna irk you that you gotta read Quicksilver", 32)
sung("v_smitha", dsp.trim(cut(sm1, 0, 2.9)), "So do your work for Smitha!", 16)
put("raw_m3", dsp.trim(raw_m3), "As sung, before snapping")
put("ref_dad", dsp.polish(voice_ref("dad")[: int(7.6 * SR)]), "The real clips the voice model listened to")

# ---------- 3b. Dad's real singing, chopped into double-time rap ----------
# Each two-bar sung line is squeezed into one bar, re-voiced from his singing voice into his speaking voice
# (voice conversion keeps his words and timing), then chanted and shouted like the AI bars.
for did, mid in (("d1", "m3"), ("d2", "m9"), ("d3", "m7"), ("d4", "m8")):
    text = dict((a, c) for a, _, c in SUNG)[mid]; x = RAWS[mid]
    fast, _ = dsp.snap(x, STEP, 16, g_lo=0.45, g_hi=0.95, max_k0=1, slow_pen=1.2, fast_pen=0.1, rhyme=0.6)
    conv = dsp.polish(vc(fast, "dad"))
    h0, m0 = heard(fast, text); h1, m1 = heard(conv, text)
    use = conv if m1 >= 0.6 else fast
    y, info = rapify(dsp.trim(use), text.split()[-1], g_lo=0.85, g_hi=1.15)
    put(did, y, text, lead=LEAD, extra=word_times(text, info["q"], 16))
    t, _ = dsp.hard_tune(y, ROOT_HZ, bounds=[g - 0.03 for g in info["grid"]], lo=80, hi=480); put(did + "_t", t, text, lead=LEAD, lazy=True)
    f = dsp.f0_track(y, 70, 420)[1]; f = f[f > 0]
    log.append(f"{did:6s} from {mid}: {len(x)/SR:.2f}s -> one bar; words kept: squeezed {m0:.2f}, re-voiced {m1:.2f} ({'re-voiced' if use is conv else 'squeezed only'}) pitch {np.median(f) if len(f) else 0:.0f} Hz; syllables at steps {info['q']}  heard: {h1}")

# real-voice stutters, the sampler trick: "Home-home-home-homework!"
def stutter(x, piece, at=(0, 2, 4), full=6):
    n = int(LEAD * SR + (full * STEP) * SR) + len(x); y = np.zeros(n, np.float32)
    p = dsp.fade(x[: int(piece * SR)].copy(), 0.002, 0.02)
    for k in at:
        i = int((LEAD + k * STEP) * SR) - int(0.02 * SR); y[i:i + len(p)] += p
    i = int((LEAD + full * STEP) * SR) - int(0.02 * SR); y[i:i + len(x)] += x
    return y
hw = dsp.polish(dsp.trim(cut(raw("Homework"), 0, 1.40), 0.02)); put("chop_homework", stutter(hw, 0.16), "Home-home-home-HOMEWORK!", lead=LEAD)
us = dsp.polish(dsp.trim(cut(raw("You_got_thenunschoncopention"), 0, 1.80), 0.02)); put("chop_usaco", stutter(us, 0.17, at=(0, 2, 3), full=4), "You-you-you've got the USACO competition!", lead=LEAD)
sm = dsp.polish(dsp.trim(cut(raw("Smeetha"), 1.55, 3.60), 0.02)); put("chop_smeetha", stutter(sm, 0.15, at=(0, 1, 2, 4), full=6), "S-s-s-SMEETHA!", lead=LEAD)

# real drum hits (public domain, from the Sonic Pi sample set) under the synth drums
for id, name, n in (("drum_kick", "drum_heavy_kick", 0.35), ("drum_snare", "drum_snare_hard", 0.35), ("drum_hat", "drum_cymbal_closed", 0.12)):
    p = os.path.join(ROOT, "tools", "downloaded", "drums", name + ".flac")
    if os.path.exists(p):
        x = dsp.load(p); a = int(np.argmax(np.abs(x) > 0.02 * np.abs(x).max())); x = x[max(0, a - 24): a + int(n * SR)]
        put(id, dsp.fade(x / (np.abs(x).max() + 1e-9) * 0.9, 0.0005, 0.03), lossless=True)

# ---------- 4. AI lines (generated by make_ai_lines.py) ----------
missing = []
for ln in lyrics["lines"]:
    p = os.path.join(GEN, ln["id"] + ".wav")
    if not os.path.exists(p): missing.append(ln["id"]); continue
    with wave.open(p) as w:
        x = np.frombuffer(w.readframes(w.getnframes()), "<i2").astype(np.float32) / 32768
    x = dsp.trim(x)
    if ln["kind"] == "rap":
        x = dsp.polish(dsp.squeeze_silence(x, 0.06))
        y, info = rapify(x, ln.get("shout") or ln["text"].split()[-1])
        put(ln["id"], y, ln["text"], lead=LEAD, extra=word_times(ln["text"], info["q"], 16))
        t, used = dsp.hard_tune(y, ROOT_HZ, bounds=[g - 0.03 for g in info["grid"]], lo=80, hi=480)
        put(ln["id"] + "_t", t, ln["text"], lead=LEAD, lazy=True)
        log.append(f"{ln['id']:6s} in {len(x)/SR:4.2f}s speed x{1/info['g']:.2f} syllables at steps {info['q']} shout on step {info['shout_at']}  off-grid {dsp.grid_error_ms(y, STEP)}ms")
    else:
        x = dsp.polish(x); put(ln["id"], x, ln["text"], extra=free_words(ln["text"], x)); log.append(f"{ln['id']:6s} spoken {len(x)/SR:4.2f}s ({ln.get('voice', 'dad')})")

# ---------- 5. instruments made from the voice ----------
yell = raw("Smethaaaaa")
t, f = dsp.f0_track(yell, 150, 650)
best = None
for s in range(0, len(f) - 90, 5):                      # steadiest 0.9 s of the yell
    seg = f[s:s + 90]
    if (seg > 0).all():
        sd = float(np.std(12 * np.log2(seg / np.median(seg))))
        if best is None or sd < best[0]: best = (sd, t[s], float(np.median(seg)))
sd, t0, hz = best
target = 2 * ROOT_HZ
v = dsp.resample(cut(yell, t0 - 0.15, t0 + 1.2), target / hz)      # re-pitch by changing speed
period = SR / target; L = int(round(round(0.75 * SR / period) * period)); X = int(0.09 * SR)
reg = v[int(0.1 * SR): int(0.1 * SR) + L + X]
loop = reg[X:X + L].copy(); ramp = np.linspace(0, 1, X, dtype=np.float32)
loop[L - X:] = reg[L:L + X] * (1 - ramp) + reg[:X] * ramp          # end melts back into the start: seamless loop
loop = loop / (np.abs(loop).max() + 1e-9) * 0.8
put("inst_smeetha", loop, lossless=True)
log.append(f"inst_smeetha  steady part at {t0:.2f}s was {hz:.0f} Hz (wobble {sd:.2f} semitones) -> {target:.1f} Hz, loop {L/SR:.3f}s")

n = int(BAR * SR); r = 0.7 * (2.4 / 0.7) ** (np.arange(n) / n)       # siren: the yell played faster and faster for one bar
pos = 0.6 * SR + np.cumsum(r); pos = pos[pos < len(yell) - 2]
ris = np.interp(pos, np.arange(len(yell)), yell).astype(np.float32)
ris = np.concatenate([np.zeros(n - len(ris), np.float32), ris]) * np.linspace(0.15, 1, n) ** 1.5
put("riser", dsp.fade(dsp.polish(ris, 0.12), 0.02, 0.03), lossless=True)

do = dsp.trim(cut(raw("Do"), 0, 0.8))                                # mouth drums
kick = dsp.fft_filter(dsp.resample(do[: int(0.14 * SR)], 0.42), 30, 260)
kick = kick * np.exp(-np.arange(len(kick)) / (0.07 * SR)); put("kit_kick", dsp.fade(kick / (np.abs(kick).max() + 1e-9) * 0.9, 0.001, 0.02), lossless=True)
hf = dsp.band_env(mini, 5000, 11000); c = int(np.argmax(hf)) * dsp.HOP                 # the hissiest "s" in the song
s = dsp.fft_filter(mini[max(0, c - int(0.03 * SR)): c + int(0.16 * SR)], 1800, None)
sn = s[: int(0.15 * SR)] * np.exp(-np.arange(int(0.15 * SR))[: len(s)] / (0.05 * SR)); put("kit_snare", dsp.fade(sn / (np.abs(sn).max() + 1e-9) * 0.8, 0.001, 0.01), lossless=True)
h = dsp.fft_filter(s[: int(0.06 * SR)], 5000, None); h = h * np.exp(-np.arange(len(h)) / (0.018 * SR)); put("kit_hat", dsp.fade(h / (np.abs(h).max() + 1e-9) * 0.7, 0.001, 0.005), lossless=True)
log.append(f"mouth kit: kick from 'Do', snare/hat from the 's' at {c/SR:.2f}s of the song")

# ---------- 6. manifest ----------
demos = [
    dict(title="Snap to the beat", text="Dad sang with no music. The program finds every syllable, then stretches and squeezes the gaps so each one lands on a drum hit. Pitch is untouched.",
         steps=[dict(id="raw_m3", label="As sung"), dict(id="m3", label="Snapped", beat=True, bars=2)]),
    dict(title="Tune the band to Dad", text=f"It measured every note Dad sang. They wander, so it picked the closest fit, {key['minor_tonic']} minor and {abs(key['cents_off'])} cents {'sharp' if key['cents_off'] > 0 else 'flat'}, and tuned the bass and keys to him. The second button is the robot option: each syllable pulled flat onto the nearest note of that scale.",
         steps=[dict(id="m2", label="Real Dad", beat=True, bars=2), dict(id="m2_t", label="Autotuned", beat=True, bars=2)]),
    dict(title="New words in an old voice", text="A voice model on this laptop listened to a few seconds of Dad and now says sentences he never recorded. A second model wrote down what each take said; takes with wrong words were thrown away. These are AI vocals.",
         steps=[dict(id="ref_dad", label="Real Dad"), dict(id="r1", label="AI Dad", beat=True, bars=1)]),
    dict(title="Singing turned into rap", text="Dad's real two-bar sung line is squeezed into one bar, then a model re-voices it: his words and timing, moved from his singing voice to his speaking voice. Last, the pitch is flattened into a chant and the rhyme word is doubled by a crew made from copies of him and a family voice.",
         steps=[dict(id="raw_m3", label="As sung"), dict(id="d1", label="As rap", beat=True, bars=1)]),
    dict(title="One yell becomes a keyboard", text="The steadiest three quarters of a second of the long yell is looped and played faster or slower to make notes.",
         steps=[dict(id="clip_smeethalong", label="The yell"), dict(id="inst_smeetha", label="As a tune", notes=[0, 3, 7, 12, 10, 7, 3, 0])]),
    dict(title="Mouth drums", text="The quiet layer under the drums is cut from the recordings: a 'D' slowed down for the kick, an 'S' for the snare and hi-hat.",
         steps=[dict(id="kit_kick", label="Kick"), dict(id="kit_snare", label="Snare"), dict(id="kit_hat", label="Hi-hat")]),
]
demos = [dict(d, steps=[s for s in d["steps"] if s["id"] in files]) for d in demos]
json.dump(dict(bpm=BPM, rootHz=ROOT_HZ, key=f"{key['minor_tonic']} minor", files=files, demos=[d for d in demos if d["steps"]]),
          open(os.path.join(OUT, "manifest.json"), "w", encoding="utf-8"), indent=1)
print("\n".join(log))
size = sum(os.path.getsize(os.path.join(ROOT, f["src"])) for f in files.values())
first = sum(os.path.getsize(os.path.join(ROOT, f["src"])) for f in files.values() if not f.get("lazy"))
print(f"\n{len(files)} files, {sum(f['dur'] for f in files.values()):.0f}s of audio, {size/1e6:.2f} MB total, {first/1e6:.2f} MB needed up front. AI lines not generated yet: {missing or 'none'}")
