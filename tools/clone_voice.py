"""Local zero-shot voice cloning with Chatterbox Turbo (ONNX, CPU only).

A few seconds of a real voice go in, new sentences in that voice come out.
Everything runs on this machine; the model is downloaded once from Hugging Face.
Only clone voices of people who have said yes.
"""
import time
import numpy as np
import onnxruntime as ort
from huggingface_hub import hf_hub_download
from tokenizers import Tokenizer

MODEL = "ResembleAI/chatterbox-turbo-ONNX"
SR = 24000
START, STOP, SILENCE = 6561, 6562, 4299


class Cloner:
    def __init__(self, dtype="q4", threads=6):
        suffix = "" if dtype == "fp32" else "_quantized" if dtype == "q8" else f"_{dtype}"
        so = ort.SessionOptions()
        so.intra_op_num_threads = threads
        so.log_severity_level = 3

        def session(name, d=None):
            sfx = suffix if d is None else ("" if d == "fp32" else f"_{d}")
            graph = hf_hub_download(MODEL, subfolder="onnx", filename=f"{name}{sfx}.onnx", token=False)
            hf_hub_download(MODEL, subfolder="onnx", filename=f"{name}{sfx}.onnx_data", token=False)
            return ort.InferenceSession(graph, so, providers=["CPUExecutionProvider"])

        self.encoder = session("speech_encoder")
        self.embed = session("embed_tokens")
        self.lm = session("language_model")
        self.decoder = session("conditional_decoder")
        self.tok = Tokenizer.from_file(hf_hub_download(MODEL, "tokenizer.json", token=False))
        self.kv = [(i.name, np.float16 if i.type == "tensor(float16)" else np.float32)
                   for i in self.lm.get_inputs() if "past_key_values" in i.name]

    def voice(self, audio):
        """Turn a reference recording (mono float32 at 24 kHz, 5-15 s) into a reusable voice."""
        a = np.asarray(audio, np.float32)[None, :]
        cond, prompt, spk_emb, spk_feat = self.encoder.run(None, {"audio_values": a})
        return dict(cond=cond, prompt=prompt, emb=spk_emb, feat=spk_feat)

    def say(self, text, voice, temperature=0.8, top_p=0.95, top_k=400, penalty=1.2, seed=0, max_new=500):
        rng = np.random.default_rng(seed)
        ids = np.array([self.tok.encode(text).ids], np.int64)
        x = np.concatenate([voice["cond"], self.embed.run(None, {"input_ids": ids})[0]], axis=1)
        past = {n: np.zeros([1, 16, 0, 64], t) for n, t in self.kv}
        mask = np.ones((1, x.shape[1]), np.int64)
        pos = np.arange(x.shape[1], dtype=np.int64)[None, :]
        out = [START]
        for _ in range(max_new):
            logits, *present = self.lm.run(None, dict(inputs_embeds=x, attention_mask=mask, position_ids=pos, **past))
            l = logits[0, -1].astype(np.float64)
            seen = np.array(out)
            l[seen] = np.where(l[seen] < 0, l[seen] * penalty, l[seen] / penalty)
            if temperature <= 0:
                nxt = int(l.argmax())
            else:
                l /= temperature
                keep = np.argsort(l)[::-1][:top_k]
                p = np.exp(l[keep] - l[keep].max()); p /= p.sum()
                cut = int(np.searchsorted(np.cumsum(p), top_p)) + 1
                keep, p = keep[:cut], p[:cut] / p[:cut].sum()
                nxt = int(rng.choice(keep, p=p))
            out.append(nxt)
            if nxt == STOP:
                break
            x = self.embed.run(None, {"input_ids": np.array([[nxt]], np.int64)})[0]
            mask = np.concatenate([mask, np.ones((1, 1), np.int64)], axis=1)
            pos = pos[:, -1:] + 1
            past = {n: v for (n, _), v in zip(self.kv, present)}
        speech = np.array([out[1:-1] if out[-1] == STOP else out[1:]], np.int64)
        speech = np.concatenate([voice["prompt"], speech, np.full((1, 3), SILENCE, np.int64)], axis=1)
        wav = self.decoder.run(None, dict(speech_tokens=speech, speaker_embeddings=voice["emb"], speaker_features=voice["feat"]))[0]
        return np.asarray(wav, np.float32).reshape(-1)


def _convert(self, audio, voice):
    """Voice conversion: keep the words and timing of `audio`, change who is saying them.
    The recording is turned into speech tokens (25 a second) and decoded again as the target voice."""
    a = np.asarray(audio, np.float32)[None, :]
    _, src, _, _ = self.encoder.run(None, {"audio_values": a})
    speech = np.concatenate([voice["prompt"], src, np.full((1, 3), SILENCE, np.int64)], axis=1)
    wav = self.decoder.run(None, dict(speech_tokens=speech, speaker_embeddings=voice["emb"], speaker_features=voice["feat"]))[0]
    return np.asarray(wav, np.float32).reshape(-1)


Cloner.convert = _convert


if __name__ == "__main__":
    import sys, wave
    from faster_whisper.audio import decode_audio
    ref, text, out = sys.argv[1], sys.argv[2], sys.argv[3]
    t = time.time(); c = Cloner(); print(f"load {time.time()-t:.1f}s")
    a = decode_audio(ref, sampling_rate=SR)[: SR * 12]
    t = time.time(); v = c.voice(a); print(f"voice {time.time()-t:.1f}s", {k: x.shape for k, x in v.items()})
    t = time.time(); y = c.say(text, v); print(f"say {time.time()-t:.1f}s -> {len(y)/SR:.2f}s audio, peak {abs(y).max():.2f}")
    with wave.open(out, "wb") as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes((np.clip(y, -1, 1) * 32767).astype("<i2").tobytes())
