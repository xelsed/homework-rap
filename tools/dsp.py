"""Small audio toolbox for the homework rap. numpy + PyAV, and Praat (parselmouth) for pitch."""
import numpy as np
import av

SR = 24000
HOP = 120  # 5 ms analysis hop


def load(path, sr=SR):
    from faster_whisper.audio import decode_audio
    return np.asarray(decode_audio(str(path), sampling_rate=sr), np.float32)


def save_flac(path, x, sr=SR):
    pcm = (np.clip(np.asarray(x, np.float32), -1, 1) * 32767).astype(np.int16)
    with av.open(str(path), "w", format="flac") as c:
        st = c.add_stream("flac", rate=sr)
        st.codec_context.layout = "mono"
        st.codec_context.format = "s16"
        fr = av.AudioFrame.from_ndarray(pcm[None, :], format="s16", layout="mono")
        fr.sample_rate = sr
        for p in st.encode(fr):
            c.mux(p)
        for p in st.encode(None):
            c.mux(p)


def fade(x, a=0.004, b=0.02, sr=SR):
    x = np.array(x, np.float32)
    na, nb = min(int(a * sr), len(x) // 2), min(int(b * sr), len(x) // 2)
    if na: x[:na] *= np.linspace(0, 1, na)
    if nb: x[-nb:] *= np.linspace(1, 0, nb)
    return x


def fft_filter(x, lo=0, hi=None, sr=SR):
    """Zero-phase band filter with soft edges."""
    hi = hi or sr / 2
    X = np.fft.rfft(x); f = np.fft.rfftfreq(len(x), 1 / sr)
    g = np.clip((f - 0.7 * lo) / (0.3 * lo + 1e-9), 0, 1) if lo else np.ones_like(f)
    g = g * np.clip((1.25 * hi - f) / (0.25 * hi), 0, 1)
    return np.fft.irfft(X * g, len(x)).astype(np.float32)


def band_env(x, lo=250, hi=3600, sr=SR, win=480):
    """Loudness curve of the speech band; frame i is centred on sample i*HOP."""
    xp = np.concatenate([np.zeros(win // 2, np.float32), x, np.zeros(win, np.float32)])
    n = len(x) // HOP + 1
    idx = np.arange(win)[None, :] + HOP * np.arange(n)[:, None]
    F = np.fft.rfft(xp[idx] * np.hanning(win).astype(np.float32), axis=1)
    f = np.fft.rfftfreq(win, 1 / sr)
    e = np.sqrt((np.abs(F[:, (f >= lo) & (f <= hi)]) ** 2).sum(1))
    k = np.hanning(9); k /= k.sum()
    return np.convolve(e, k, "same")


def active_span(x, rel=0.07, sr=SR):
    e = band_env(x, 120, 8000); thr = rel * np.percentile(e, 98)
    a = np.nonzero(e > thr)[0]
    return (0.0, len(x) / sr) if not len(a) else (a[0] * HOP / sr, (a[-1] + 1) * HOP / sr)


def trim(x, head=0.03, tail=0.12, sr=SR):
    a, b = active_span(x)
    return fade(x[max(0, int((a - head) * sr)): int((b + tail) * sr)], 0.004, min(tail, 0.08))


def squeeze_silence(x, max_gap=0.09, sr=SR):
    """Shorten pauses inside a line (rap has no dead air)."""
    e = band_env(x, 120, 8000); quiet = e < 0.06 * np.percentile(e, 98)
    out, i, n, xf = [], 0, len(quiet), int(0.005 * sr)
    pos = 0
    while i < n:
        if quiet[i]:
            j = i
            while j < n and quiet[j]: j += 1
            if i > 0 and j < n and (j - i) * HOP / sr > max_gap:
                keep = int(max_gap * sr / 2)
                a, b = i * HOP + keep, j * HOP - keep
                seg = x[pos:a].copy()
                if len(seg) > xf: seg[-xf:] *= np.linspace(1, 0, xf)
                out.append(seg); pos = b
            i = j
        else:
            i += 1
    out.append(x[pos:])
    for k in range(1, len(out)):
        if len(out[k]) > xf: out[k] = out[k].copy(); out[k][:xf] *= np.linspace(0, 1, xf)
    return np.concatenate(out).astype(np.float32)


def polish(x, target=0.14, hp=75, sr=SR):
    """Remove rumble, level to a common loudness, soft-limit peaks."""
    x = fft_filter(x, hp, None, sr)
    fr = np.sqrt(np.convolve(x.astype(np.float64) ** 2, np.ones(480) / 480, "same"))[::240]
    act = fr[fr > 0.25 * fr.max()] if fr.max() > 0 else fr
    x = x * (target / (np.sqrt((act ** 2).mean()) + 1e-9))
    a = np.abs(x)
    x = np.where(a < 0.6, x, np.sign(x) * (0.6 + 0.37 * np.tanh((a - 0.6) / 0.37)))
    return x.astype(np.float32)


def syllables(x, sr=SR, min_gap=0.11):
    """Find syllables as bumps in the speech-band loudness; onset = steepest rise into each bump."""
    e = band_env(x); mx = np.percentile(e, 98) + 1e-9
    pk = [i for i in range(1, len(e) - 1) if e[i] > e[i - 1] and e[i] >= e[i + 1] and e[i] > 0.10 * mx]
    changed = True
    while changed:
        changed = False
        for a, b in zip(pk, pk[1:]):
            if (b - a) * HOP / sr < min_gap or e[a:b + 1].min() > 0.72 * min(e[a], e[b]):
                pk.remove(a if e[a] < e[b] else b); changed = True; break
    out = []
    for j, p in enumerate(pk):
        lo = pk[j - 1] + int(np.argmin(e[pk[j - 1]:p + 1])) if j else max(0, p - int(0.30 * sr / HOP))
        d = np.diff(e[lo:p + 1])
        on = lo + int(np.argmax(d)) + 1 if len(d) else p
        out.append(dict(onset=on * HOP / sr, peak=p * HOP / sr, level=float(e[p] / mx)))
    return out, e


def warp(x, src, dst, sr=SR, N=720, H=360, tol=264):
    """Time-stretch along a piecewise-linear map (dst seconds -> src seconds) without changing pitch (WSOLA)."""
    src, dst = np.asarray(src, float), np.asarray(dst, float)
    n_out = int(round((dst[-1] - dst[0]) * sr)); pad = tol + N
    xp = np.concatenate([np.zeros(pad, np.float32), np.asarray(x, np.float32), np.zeros(pad + 2 * N, np.float32)])
    cs = np.concatenate([[0.0], np.cumsum(xp.astype(np.float64) ** 2)])
    w = np.hanning(N + 1)[:N].astype(np.float32)
    out = np.zeros(n_out + 3 * N, np.float32); ws = np.zeros(n_out + 3 * N, np.float32)
    prev, k = None, 0
    while k * H < n_out + N:
        ti = np.interp(dst[0] + k * H / sr, dst, src)
        pi = int(round(ti * sr)) - N // 2 + pad
        pi = min(max(pi, tol), len(xp) - N - tol - 1)
        if prev is None:
            b = pi
        else:
            nat = prev + H
            if abs(nat - pi) <= tol and nat + N < len(xp):
                b = nat
            else:
                nat = min(nat, len(xp) - N)
                c = np.correlate(xp[pi - tol: pi + tol + N], xp[nat:nat + N], "valid")
                en = np.sqrt(np.maximum(cs[pi - tol + N: pi + tol + N + 1] - cs[pi - tol: pi + tol + 1], 0)) + 1e-6
                b = pi - tol + int(np.argmax(c / en))
        out[k * H: k * H + N] += xp[b:b + N] * w; ws[k * H: k * H + N] += w
        prev = b; k += 1
    return (out[N // 2: N // 2 + n_out] / np.maximum(ws[N // 2: N // 2 + n_out], 1e-3)).astype(np.float32)


LEAD = 0.14  # every snapped vocal has this much audio before its bar line (room for a first consonant)


def grid_strength(q):
    return np.where(q % 4 == 0, 1.0, np.where(q % 2 == 0, 0.6, 0.3))


def snap(x, step, total_steps, sr=SR, g_lo=0.8, g_hi=1.25, max_k0=4, tail=0.30, slow_pen=0.8, fast_pen=0.8, rhyme=0.25):
    """Slide each syllable onto a 16th-note grid.

    1. find syllable onsets and how strong each is
    2. try many overall speeds and start offsets; keep the one that lands loud syllables on beats
       (g > 1 is slower; slowing down and speeding up are each discouraged, and the last syllable,
       the rhyme, is pulled towards beat 4 of the final bar, as in old-school flow)
    3. pin each onset to its nearest grid line (if that needs less than 2x local stretch) and warp
    Returns audio whose bar line sits LEAD seconds in, plus what was done.
    """
    syl, e = syllables(x)
    if len(syl) < 2:
        return np.concatenate([np.zeros(int(LEAD * sr), np.float32), x]), dict(g=1, k0=0, syl=len(syl), pinned=0)
    o = np.array([s["onset"] for s in syl]); lv = np.array([s["level"] for s in syl])
    w = lv * np.sqrt(np.clip(np.diff(np.append(o, o[-1] + 0.3)), 0.08, 0.6)); w /= w.max()
    act = np.nonzero(e > 0.08 * np.percentile(e, 98))[0]
    E = max((act[-1] + 1) * HOP / sr, o[-1] + 0.08); span = E - o[0]
    best = (-1e9, 1.0, 0)
    for k0 in range(max_k0 + 1):
        hi = min(g_hi, (total_steps - k0 + 0.5) * step / span)
        for g in ([hi] if hi < g_lo else np.linspace(g_lo, hi, 48)):
            p = k0 + g * (o - o[0]) / step; q = np.round(p)
            sc = float((w * grid_strength(q) * np.exp(-((p - q) ** 2) / (2 * 0.28 ** 2))).sum() / w.sum())
            sc -= (slow_pen if g > 1 else fast_pen) * abs(np.log(g)) + 0.01 * k0
            sc += rhyme * np.exp(-((p[-1] - (total_steps - 4)) ** 2) / (2 * 0.6 ** 2))
            if sc > best[0]: best = (sc, float(g), k0)
    _, g, k0 = best
    p = k0 + g * (o - o[0]) / step
    anchors = [(o[0], float(k0))]
    for i in range(1, len(o)):
        po, pq = anchors[-1]
        for cand in (np.round(p[i]), np.round(p[i]) + 1, np.round(p[i]) - 1):
            if cand > pq and 0.5 <= (cand - pq) * step / (o[i] - po) <= 2.0:
                anchors.append((o[i], float(cand))); break
    la = min(LEAD, o[0])
    src = [o[0] - la] + [a for a, _ in anchors]
    dst = [LEAD + k0 * step - la] + [LEAD + q * step for _, q in anchors]
    lo_, lq = anchors[-1]
    dE = LEAD + lq * step + (E - lo_) * float(np.clip(g, 0.8, 1.3))
    end = min(E + tail, len(x) / sr)
    src += [E, end]; dst += [dE, dE + (end - E)]
    y = warp(x, src, dst, sr)
    y = np.concatenate([np.zeros(int(round(dst[0] * sr)), np.float32), y])
    grid = [LEAD + q * step for _, q in anchors]
    return fade(y, 0.003, 0.05), dict(g=round(g, 3), k0=k0, syl=len(o), pinned=len(anchors), steps_used=round((dE - LEAD) / step, 1), grid=grid)


def grid_error_ms(y, step, sr=SR):
    """How far the syllable onsets of a finished line sit from the grid (median, in ms)."""
    syl, _ = syllables(y)
    if not syl: return None
    d = [(s["onset"] - LEAD) / step for s in syl]
    return round(float(np.median([abs(v - round(v)) for v in d]) * step * 1000), 1)


# ---------- pitch (Praat) ----------
def f0_track(x, lo=75, hi=520, sr=SR, step=0.01):
    import parselmouth
    p = parselmouth.Sound(np.asarray(x, np.float64), sr).to_pitch_ac(time_step=step, pitch_floor=lo, pitch_ceiling=hi)
    return p.xs(), p.selected_array["frequency"]


MAJOR = np.array([6.35, 2.23, 3.48, 2.33, 4.38, 4.09, 2.52, 5.19, 2.39, 3.66, 2.29, 2.88])
MINOR = np.array([6.33, 2.68, 3.52, 5.38, 2.60, 3.53, 2.54, 4.75, 3.98, 2.69, 3.34, 3.17])
NOTES = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"]


def detect_key(f0):
    """Which key is this singing closest to? Returns the natural-minor tonic the band should use."""
    f = f0[f0 > 0]; m = 69 + 12 * np.log2(f / 440)
    ang = 2 * np.pi * (m % 1); off = float(np.angle(np.exp(1j * ang).mean()) / (2 * np.pi))  # how sharp/flat of concert pitch, semitones
    hist = np.bincount(np.round(m - off).astype(int) % 12, minlength=12).astype(float)
    cands = []
    for t in range(12):
        cands.append((np.corrcoef(hist, np.roll(MAJOR, t))[0, 1], t, "major"))
        cands.append((np.corrcoef(hist, np.roll(MINOR, t))[0, 1], t, "minor"))
    cands.sort(reverse=True)
    r, t, mode = cands[0]
    tonic = t if mode == "minor" else (t + 9) % 12
    hz = 440 * 2 ** ((tonic - 9 + off) / 12)
    while hz >= 175: hz /= 2
    while hz < 87.5: hz *= 2
    return dict(root_hz=round(hz, 2), minor_tonic=NOTES[tonic], sung_key=f"{NOTES[t]} {mode}", confidence=round(float(r), 2),
                runner_up=f"{NOTES[cands[1][1]]} {cands[1][2]} ({cands[1][0]:.2f})", cents_off=round(off * 100), hist=hist.astype(int).tolist())


def hard_tune(x, root_hz, bounds=None, scale=(0, 3, 5, 7, 10), lo=75, hi=520, sr=SR):
    """Autotune: every syllable is flattened to the nearest note of the minor pentatonic scale."""
    import parselmouth
    from parselmouth.praat import call
    snd = parselmouth.Sound(np.asarray(x, np.float64), sr)
    man = call(snd, "To Manipulation", 0.01, lo, hi)
    tier = call(man, "Extract pitch tier")
    n = int(call(tier, "Get number of points"))
    if n < 3: return np.asarray(x, np.float32)
    t = np.array([call(tier, "Get time from index", i + 1) for i in range(n)])
    f = np.array([call(tier, "Get value at index", i + 1) for i in range(n)])
    semi = 12 * np.log2(f / root_hz)
    if bounds is None:
        syl, _ = syllables(np.asarray(x, np.float32)); bounds = [s["onset"] - 0.03 for s in syl]
    seg = np.searchsorted(np.asarray(bounds), t)
    notes = np.array([12 * o + d for o in range(-2, 5) for d in scale], float)
    mid = float(np.median(semi))
    new = f.copy(); used = []
    for s in np.unique(seg):
        m = seg == s; tq = notes[np.argmin(np.abs(notes - np.clip(np.median(semi[m]), mid - 7, mid + 7)))]
        new[m] = root_hz * 2 ** (tq / 12); used.append(int(tq))
    call(tier, "Remove points between", 0.0, float(snd.duration))
    for ti, fi in zip(t, new):
        call(tier, "Add point", float(ti), float(fi))
    call([tier, man], "Replace pitch tier")
    y = call(man, "Get resynthesis (overlap-add)").values[0].astype(np.float32)
    y = y[:len(x)] if len(y) >= len(x) else np.concatenate([y, np.zeros(len(x) - len(y), np.float32)])
    return y, used


def resample(x, ratio):
    """Play faster (ratio > 1, higher) or slower by plain interpolation: pitch and speed change together."""
    n = int(len(x) / ratio)
    return np.interp(np.arange(n) * ratio, np.arange(len(x)), x).astype(np.float32)


def shift(x, semis, sr=SR):
    """Pitch and formants moved together (like tape speed) with the length kept: sounds like a bigger or smaller person."""
    y = resample(x, 2 ** (semis / 12))
    return warp(y, [0, len(y) / sr], [0, len(x) / sr], sr)[:len(x)]


def chant(x, bounds, accents=(), median_hz=None, squeeze=0.5, fall=2.5, lift=1.5, lo=70, hi=420, sr=SR):
    """Speech to rap chant: narrow the pitch range, let the line fall, lift the accented syllables,
    and optionally move the whole line to a target pitch (formants are kept, so it is still the same voice)."""
    import parselmouth
    from parselmouth.praat import call
    snd = parselmouth.Sound(np.asarray(x, np.float64), sr)
    man = call(snd, "To Manipulation", 0.01, lo, hi)
    tier = call(man, "Extract pitch tier")
    n = int(call(tier, "Get number of points"))
    if n < 3: return np.asarray(x, np.float32)
    t = np.array([call(tier, "Get time from index", i + 1) for i in range(n)])
    f = np.array([call(tier, "Get value at index", i + 1) for i in range(n)])
    med = float(np.median(f)); semi = 12 * np.log2(f / med)
    seg = np.searchsorted(np.asarray(bounds), t) - 1
    span = max(t[-1] - t[0], 1e-3)
    new = squeeze * np.clip(semi, -9, 9) - fall * ((t - t[0]) / span - 0.5) + lift * np.isin(seg, list(accents))
    base = min(med, median_hz) if median_hz else med
    call(tier, "Remove points between", 0.0, float(snd.duration))
    for ti, v in zip(t, base * 2 ** (new / 12)):
        call(tier, "Add point", float(ti), float(v))
    call([tier, man], "Replace pitch tier")
    y = call(man, "Get resynthesis (overlap-add)").values[0].astype(np.float32)
    return y[:len(x)] if len(y) >= len(x) else np.concatenate([y, np.zeros(len(x) - len(y), np.float32)])


def accent(x, onsets, gains_db, sr=SR):
    """Per-syllable loudness: each syllable (from its onset to the next) gets its own gain."""
    g = np.ones(len(x), np.float32)
    edges = [max(0, int((o - 0.03) * sr)) for o in onsets] + [len(x)]
    for i, db in enumerate(gains_db):
        g[edges[i]:edges[i + 1]] = 10 ** (db / 20)
    k = int(0.012 * sr); g = np.convolve(g, np.ones(k) / k, "same")
    return (x * g).astype(np.float32)


def crew(seg, voices=((3, 0.018, 0.5), (-4, 0.030, 0.5), (7, 0.045, 0.25)), sr=SR):
    """The gang shout: the same word again as bigger and smaller people, each a little late."""
    out = np.zeros(len(seg), np.float32)
    for semis, delay, gain in voices:
        y = shift(seg, semis, sr); d = int(delay * sr)
        out[d:] += gain * y[:len(seg) - d]
    return out


def compress(x, thr=0.1, ratio=4.0, rel=0.08, sr=SR):
    """Even out the loudness (fast attack, slow release), so every word punches through the beat."""
    n = len(x) // HOP + 1
    pk = np.abs(np.concatenate([x, np.zeros(n * HOP - len(x), np.float32)])).reshape(n, HOP).max(1)
    env = np.zeros(n); c = np.exp(-HOP / (rel * sr)); e = 0.0
    for i, v in enumerate(pk):
        e = v if v > e else e * c + v * (1 - c); env[i] = e
    g = np.where(env > thr, (np.maximum(env, 1e-6) / thr) ** (1 / ratio - 1), 1.0)
    return (x * np.interp(np.arange(len(x)) / HOP, np.arange(n) + 0.5, g)).astype(np.float32)


def drive(x, amt=1.8):
    """A little tape-style grit."""
    return (np.tanh(np.asarray(x, np.float32) * amt) / np.tanh(amt)).astype(np.float32)


def slapback(x, delay=0.105, gain=0.18, sr=SR):
    """One quick echo, the old-school vocal room."""
    d = int(delay * sr); y = np.concatenate([x, np.zeros(d, np.float32)])
    y[d:] += gain * fft_filter(x, 300, 4000, sr)
    return y.astype(np.float32)


def save_mp3(path, x, sr=SR, kbps=64):
    """MP3: the one compressed format every phone browser decodes in Web Audio (AAC failed on Android)."""
    x = np.clip(np.asarray(x, np.float32), -1, 1)
    with av.open(str(path), "w", format="mp3") as c:
        st = c.add_stream("libmp3lame", rate=sr)
        st.codec_context.layout = "mono"
        st.codec_context.bit_rate = kbps * 1000
        fr = av.AudioFrame.from_ndarray(x[None, :], format="fltp", layout="mono")
        fr.sample_rate = sr
        for p in st.encode(fr):
            c.mux(p)
        for p in st.encode(None):
            c.mux(p)


def save_m4a(path, x, sr=SR, kbps=64):
    """AAC in an .m4a (small, plays everywhere). Length is padded to whole 1024-sample frames so the app
    can tell whether a browser left the encoder's 1024-sample lead-in in place and skip it."""
    x = np.clip(np.asarray(x, np.float32), -1, 1)
    with av.open(str(path), "w", format="ipod") as c:
        st = c.add_stream("aac", rate=sr)
        st.codec_context.layout = "mono"
        st.codec_context.bit_rate = kbps * 1000
        fr = av.AudioFrame.from_ndarray(x[None, :], format="fltp", layout="mono")
        fr.sample_rate = sr
        for p in st.encode(fr):
            c.mux(p)
        for p in st.encode(None):
            c.mux(p)
