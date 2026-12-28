# Do Your Homework: The Song

A dad-rap music toy for one very specific audience. It plays a song built from family voice memos, nags until the homework list is checked off, then unlocks a victory remix.

**Play it:** https://xelsed.github.io/homework-rap/ (iPhone: open in Safari, then Share > Add to Home Screen)

**On the laptop:** `python -m http.server 8765` in this folder, then open http://localhost:8765/

## What is in it

- **The song.** Old-school shout rap. Three 8-bar verses in Dad's cloned voice with the crew shouting each rhyme, a hook cut from his real voice like a sampler ("Home-home-home-HOMEWORK!"), four of his sung lines squeezed into double-time rap, a short bridge of his real singing, and Lisa answering back. Three styles: dad rap, trap, hyperpop. Each style changes tempo and key together, so the voices stay in tune with the band.
- **Homework tab.** A checklist and a countdown that runs to the next full hour (tap the clock to change it), a Nag me now button and a streak count. The less that is done and the closer the deadline, the more Dad interrupts. Check everything off for the victory remix.
- **Pads.** Twelve clips, seven ways to play them (plain, chop, chipmunk, monster, melody, backwards, scratch), four hold-to-use effects and a filter pad.
- **Beat lab.** A 16-step sequencer for adding clips to the beat, with Play my beat, a voices-against-band slider and a link that carries your beat to someone else.
- **On a phone.** Plays with the ringer switch off, keeps the screen awake while the song runs, and offers Tap to bring Dad back after a call. Drag the ruler to jump to a section.
- **How it works.** Before-and-after buttons for each audio trick, and the switch between the two looks.
- **The desk.** Everything below the stage is a school supply on a blue cutting mat: Play is a rubber stamp, the progress bar a ruler, the styles cassettes, the task list a yellow pad that Dad marks in red pen, the pads erasers in a pencil tray, the beat lab a multiple-choice answer sheet. Ticking a task plays a chime that climbs with each one; the last task needs a hold, with a drum roll.
- **Two looks.** Classic, and the icon look: 86 small pixel icons drawn as text grids. A shelf above the lyric stamps each picture on the word it belongs to, the band along the top is school supplies hitting on the beat, the pads and beat-lab tracks carry stickers, Dad's mood has a face, and in the victory remix the icons pile up. The icon look is what a first visit shows; switch under How it works > Look, or open with `?skin=classic`.

## How the audio was made

Everything ran on one laptop with no cloud services. Each step is checked by measurement, then by ear.

1. **Listen.** Whisper (via faster-whisper) transcribes each memo with word timings. A speaker model groups clips by voice and measures their pitch. That is how the first version's mistake was found: the clone had been built from the singing clips (about 260 Hz), not the speaking ones (about 110 Hz).
2. **Clone.** `tools/clone_voice.py` runs Chatterbox Turbo (ONNX, CPU) on nine seconds of spoken clips to say new lines. `tools/make_ai_lines.py` records several takes per line and keeps the one that a speech recogniser transcribes correctly and that a speaker model scores closest to the real voice.
3. **Snap to the beat.** `dsp.snap` finds syllables as bumps in loudness, tries many speeds and start points, keeps the one that puts loud syllables on beats and the rhyme on beat 4, then stretches the gaps (WSOLA) so every syllable sits on a 16th note.
4. **Make it rap.** `rapify` in `tools/build_audio.py` narrows the pitch into a chant that falls across the line, lifts and boosts the syllables on the beats, then doubles the rhyme word with a crew: copies shifted up and down in pitch and size, plus the same word re-voiced as Lisa.
5. **Re-voice.** The cloning model can also convert one voice into another while keeping the words and timing (`Cloner.convert`). It turns Dad's sung lines, squeezed to double time, into his speaking voice. A line is kept only if a speech recogniser still gets its words; otherwise the squeezed original is used.
6. **Find the key.** Pitch tracking (Praat) and a key profile pick the closest minor key to the singing, and the app tunes its bass and chords to that. Every line also has an autotuned twin for the trap, hyperpop and victory styles.
7. **Voice instruments.** The steadiest part of a long yell becomes a looping synth note; consonants become quiet mouth drums under real drum hits.

The approach to rhythm follows the published Songify/AutoRap method (syllable segments mapped to a rhythm grid with bounded stretching).

## Rebuild

```
python -m venv --system-site-packages .venv
.venv/Scripts/python -m pip install numpy av faster-whisper onnxruntime huggingface_hub tokenizers praat-parselmouth pillow
.venv/Scripts/python tools/make_ai_lines.py 2      # AI takes (downloads the voice model the first time, about 720 MB)
.venv/Scripts/python tools/build_audio.py          # everything in audio/
.venv/Scripts/python tools/build_photos.py         # img/photo*.png
.venv/Scripts/python tools/build_iconset.py        # icons/atlas.json and icons/contact.png from icons/icons.txt and icons/map.json
```

Source recordings live in `samples/` on the family computer and are not in this repository. Edit `tools/lyrics.json` to change the AI lines and `js/song.js` to change the arrangement. Icons are redrawn in `icons/icons.txt` (14 by 14 letters: `.` clear, `K` `R` `Y` `C` the four inks); `icons/map.json` says which word gets which icon.

## Notes

- The rap verses, nags, victory lines and Lisa's answers are AI-generated in cloned voices, with the speakers' permission. The hook, the sung parts and the pads are real recordings.
- Icons show things and roles, never likenesses of real people.
- Photos are shrunk to 48 by 48 pixels (28 for the close-up) and then dithered to four colours in the app.
- Scratch and crowd sounds: BigSoundBank (CC0). Clap: Versilian Community Sample Library (CC0). Kick, snare and hi-hat: the Sonic Pi sample set (CC0). Voice model: Chatterbox Turbo by Resemble AI (MIT). Fonts from Google Fonts.
- To publish a change: raise the number in `version.json`, the `const V` line and the `?v=` links in `index.html` and in every file in `js/` together, so open pages jump to the new version.
