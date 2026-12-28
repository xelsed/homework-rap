# Do Your Homework: The Song

A dad-rap music toy for one very specific audience. It plays a song built from family voice memos, nags until the homework list is checked off, then unlocks a victory remix.

**Play it:** https://xelsed.github.io/homework-rap/ (iPhone: open in Safari, then Share > Add to Home Screen)

**On the laptop:** `python -m http.server 8765` in this folder, then open http://localhost:8765/

## What is in it

- **The song.** Dad's real singing, AI verses in a cloned voice, and clips as ad-libs. Three styles: dad rap, trap, hyperpop. Each style changes tempo and key together, so the voices stay in tune with the band.
- **Homework tab.** A checklist and a countdown to tutoring. The less that is done and the closer the deadline, the more Dad interrupts. Check everything off for the victory remix.
- **Pads.** Twelve clips, seven ways to play them (plain, chop, chipmunk, monster, melody, backwards, scratch), four hold-to-use effects and a filter pad.
- **Beat lab.** A 16-step sequencer for adding clips to the beat.
- **How it works.** Before-and-after buttons for each audio trick.

## How the audio was made

Everything ran on one laptop with no cloud services. Nobody had to listen while it was built: each step is checked by measurement.

1. **Listen.** Whisper (via faster-whisper) transcribes each memo with word timings. A speaker model groups clips by voice.
2. **Slice and clean.** `tools/build_audio.py` cuts the clips, removes rumble and levels them.
3. **Snap to the beat.** `dsp.snap` finds syllables as bumps in loudness, tries many speeds and start points, keeps the one that puts loud syllables on beats and the rhyme on beat 4, then stretches the gaps (WSOLA) so every syllable sits on a 16th note. Typical result: 35 ms off the grid before, under 10 ms after.
4. **Find the key.** Pitch tracking (Praat) and a key profile pick the closest minor key to the singing, and the app tunes its bass and chords to that.
5. **Autotune twins.** Every sung and rapped line also gets a version with each syllable flattened to the nearest pentatonic note. Trap, hyperpop and the victory remix use those.
6. **Clone.** `tools/clone_voice.py` runs Chatterbox Turbo (ONNX, CPU) on 11 seconds of real singing to say new lines. `tools/make_ai_lines.py` records several takes per line and keeps the one Whisper transcribes most accurately.
7. **Voice instruments.** The steadiest part of a long yell becomes a looping synth note; consonants become quiet mouth drums.

The approach to rhythm follows the published Songify/AutoRap method (syllable segments mapped to a rhythm grid with bounded stretching).

## Rebuild

```
python -m venv --system-site-packages .venv
.venv/Scripts/python -m pip install numpy av faster-whisper onnxruntime huggingface_hub tokenizers praat-parselmouth pillow
.venv/Scripts/python tools/make_ai_lines.py 2      # AI takes (downloads the voice model the first time, about 720 MB)
.venv/Scripts/python tools/build_audio.py          # everything in audio/
.venv/Scripts/python tools/build_photos.py         # img/photo*.png
```

Source recordings live in `samples/` on the family computer and are not in this repository. Edit `tools/lyrics.json` to change the AI lines and `js/song.js` to change the arrangement.

## Notes

- The rap verses, nags and victory lines are AI-generated in a cloned voice, with the speaker's permission. Sung parts and pads are real recordings.
- Photos are shrunk to 48 by 48 pixels (28 for the close-up) and then dithered to four colours in the app.
- Scratch and crowd sounds: BigSoundBank (CC0). Clap: Versilian Community Sample Library (CC0). Voice model: Chatterbox Turbo by Resemble AI (MIT). Fonts from Google Fonts.
