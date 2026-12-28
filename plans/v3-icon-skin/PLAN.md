# Version 3: the icon skin

A design plan. Nothing described here is built, and no existing file was changed to write it.

Companion files: [ICON-VOCABULARY.md](ICON-VOCABULARY.md) lists every lyric line and its icons. [OPEN-QUESTIONS.md](OPEN-QUESTIONS.md) lists the decisions only the family can make.

**Words used here**

- A **bar** is four beats. A **16th** is a quarter of a beat (the code calls it a step). There are 16 in a bar, numbered 0 to 15. The beats fall on 0, 4, 8 and 12.
- At the dad-rap tempo, 92 beats a minute, a 16th lasts 0.163 s and a bar lasts 2.61 s.
- **Style** is the music style: dad rap, trap, hyperpop, victory. **Skin** is the look. `classic` is what exists today. `icons` is this plan.
- Numbers marked *prototype* come from running the project's own `dsp` functions, read-only, on the existing recordings while this plan was written. No file was written and no sound was played.

## In short

- **The idea.** Each important word gets a 16 by 16 pixel icon that is stamped on screen on the syllable it is sung. Each drum and instrument is a school supply that jumps when it sounds. Pads and beat-lab tracks carry the same icons as stickers.
- **Layout.** A "stamp shelf": the lyric stays as real text at the bottom, the current line's one to three icons sit on a shelf right above it (pencilled in before they are sung, inked when they are), and a row of instrument icons along the top hits in place. Nothing scrolls.
- **Data.** `dsp.snap` already works out which 16th every syllable lands on and throws the answer away. Export it, attach words to syllables using Whisper word timings, and add one hand-written file that says which word gets which icon.
- **Icons.** About 95, drawn as small text grids like the `ART` block in `tools/build_icons.py`, checked on a contact sheet. No likenesses of real people.
- **Rendering.** A layer inside the existing stage, drawn before the four-ink dither, so the three styles recolour it for free.
- **Effort.** About 37 hours in seven phases. Each phase can ship alone. The first two (13 hours) put icons on both rap verses.
- **Hardest parts.** Giving each syllable to the right word (the prototype gets about 95% right automatically, and the misses are a full syllable off), and drawing 95 icons that read at a glance in five palettes.

---

## 1. The experience

### The screen

On the iPhone the stage is 390 by 300 CSS pixels. The 96 by 96 canvas is scaled to cover it, so 96 by 74 art pixels are visible (rows 11 to 84), each about 4 CSS pixels wide.

```
row 11 +------------------------------------------------+  top edge on the phone
       |  [book]  [ruler]  [pencil]  [band]  [stapler]  |  BAND RAIL, rows 12-27
       |                                                |  one icon per sound
       |         today's scene (Dad, robots,            |
       |         postcards), drawn darker               |
       |                                                |
       |    [ bug ]          ( moon )                   |  SHELF, rows 42-57
row 58 +------------------------------------------------+  this line's 1-3 icons
       |  Fix your BUGS, it's                           |
       |  getting late                                  |  LYRIC, real text,
row 84 +------------------------------------------------+  two lines at most

        [ bug ]  inked: already sung        ( moon )  pencilled: coming up
```

Three things happen on it.

1. **Words go to the shelf.** The shelf has three slots, each 32 pixels wide. When a line starts, its icons appear in them as pencil outlines, left to right in the order they will be sung. On its syllable each icon pops to double size, filling its slot, for about a third of a second, then settles fully inked. The shelf is wiped at the next line.
2. **Sounds go to the band rail.** Five fixed slots: kick, snare, hi-hat, bass, and one slot for whatever else is playing (chord stab, choir, melody, air horn, scratch, crowd, riser). An icon jumps when its sound plays. An instrument that is silent in this bar is drawn as a pencil outline, so a drum drop-out is visible at a glance.
3. **The lyric is still text.** It shows at most about 40 characters at a time, so it never needs more than two lines. The word being sung is highlighted. A word that owns an icon keeps a thick underline once sung.

Behind all of it the existing scene still plays: Dad, the robot crew, the postcards. In the icon skin it is drawn two tones darker while icons are on the shelf, and comes back to full contrast when the shelf has been empty for a bar.

### One AI rap line

"Fix your bugs, it's getting late" (`l8`), dad rap, one bar. Word positions are prototype numbers.

| Time | 16th | Heard | Seen |
|---|---|---|---|
| -0.16 s | 15 of the bar before | "No, Jacob!" ad-lib, half volume | A pencilled stop-hand floats just above the right end of the shelf for one beat. Ad-libs never take a slot |
| 0.00 s | 0 | Kick, hi-hat, bass, chord stab | Shelf wipes. `bug` and `moon` appear pencilled. Lyric changes to the new line. Textbook, pencil, rubber band and stapler jump on the rail |
| 0.65 s | 4 | Snare, "Fix" | Ruler slaps. "Fix" is highlighted |
| 1.14 s | 7 | "bugs" | The bug pops to double size, its legs flip once, and it settles inked in slot 1. "bugs" keeps its underline |
| 1.96 s | 12 | Snare, "late" | The moon inks in slot 2 on the same frame the ruler slaps |
| 2.28 s | 14 | Air horn | The horn can blasts in the fifth rail slot |
| 2.61 s | 16 | Next bar | Wipe, next line |

The rhyme and the backbeat land together on purpose. `dsp.snap` pulls the last syllable of every rap line towards beat 4, and in the prototype all 18 AI lines have their last pinned syllable on 16th 12.

### One sung line

"If you don't do your work, you're going to think I'm a jerk" (`m3`), dad rap, two bars, 5.22 s. This is the line the "How it works" tab already uses to demonstrate snapping.

| Time | 16th | Heard | Seen |
|---|---|---|---|
| 0.00 s | 0 | Kick | Shelf shows three pencilled icons: worksheet with a no-sign, thought bubble, storm cloud. Lyric shows the first chunk: "If you don't do your work," |
| 0.16 to 1.14 s | 1 to 7 | "If you don't do your" | Words highlight one at a time. The rail keeps time |
| 1.30 s | 8 | "work" on beat 3 | Worksheet with no-sign pops and inks |
| 1.96 s | 12 | "you're" | Lyric swaps to the second chunk: "you're going to think I'm a jerk" |
| 2.61 s | 16 | "think" on the downbeat of bar 2, with the kick | Thought bubble pops and inks |
| 3.26 s | 20 | "jerk", with the snare | Storm cloud pops and inks as the ruler slaps |
| 3.7 to 5.22 s | 23 to 31 | Voice has finished, band plays on | All three icons stay inked. The scene behind comes forward again |

### The hook

Four bars, 10.4 s at dad-rap tempo.

| Bar | Heard | Seen |
|---|---|---|
| 1 | "So do your work for Smitha!" | Worksheet inks on "work" (16th 5, 0.82 s). The tutor icon inks on "Smitha" (16th 10, 1.63 s) |
| 2 | "Do." "Do." "Do your homework!" then, in the first and last hook, the air horn | A rubber stamp reading DO slams on 16ths 0, 2 and 4, leaving three stamps in a row. The homework book (the toothy one from the stage) pops on "homework". Horn can on 16th 14 |
| 3 | "So do your work for Smitha!" again | The same two icons ink again. Repeating the picture is what makes it a hook |
| 4 | "Get away from me!" over the Smitha-yell melody | A bedroom door slams in the middle slot on 16th 2. On the rail the recorder plays, a note popping at a different height for each pitch |

The classic skin alternates family snapshots and postcards behind the hook. Whether the icon skin keeps the snapshots is open question 7.

### The breakdown

Four bars. The drums stop, so the first four rail icons turn to pencil outlines.

| Bar | Heard | Seen |
|---|---|---|
| 1 and 2 | The long "SMEEEEETHAAAAAAA" (5.2 s), melody only | One megaphone in the left slot. Its sound arcs keep growing across the shelf for as long as the yell lasts, carrying the tutor icon. The recorder plays the melody. Space scene behind, Dad drifting |
| 3 | "She's gonna go to Paris", drums return | Rail inks back in. A plane crosses the shelf and an Eiffel tower inks on "Paris" |
| 4 | "I have faith" and the rising siren, drums off | A heart inks. In the fifth rail slot a pencil sharpener cranks, its handle flipping faster each beat |
| next | "Check your loops and check them twice" with a horn on the downbeat | Everything inks at once, and the loop arrow starts turning |

### A nag interruption

While homework is open, Dad interrupts roughly every 35 seconds when he is calm and every 12 when he is at his most annoyed. The song voices drop to 15% volume and a spoken clip of 3 to 5 seconds plays over the beat.

In the icon skin a paper slip slides down over the shelf (in reduced motion it simply appears). The lyric shows the nag text as today. The band rail keeps hitting, because the beat never stopped. Song-word icons are held back until the slip leaves. The nag's own two or three icons appear on the slip as their words are spoken. For "Julia. This is your father speaking. Is the homework done?" that is: the "you" icon at once, the Dad head about a second in, and the homework book with a question-mark badge at the end. Spoken clips are not on the beat grid, so these are timed in plain seconds and a tenth of a second either way does not matter.

The nag level itself gets a sticker next to the mood line on the Homework tab ("Dad is warming up" and so on): one of five drawings, one per mood. The stage has no room for a sixth rail icon on the phone, and does not need one. From level 3 its existing alarm palette cuts in, and the shelf icons shiver by one pixel on each beat.

### The victory remix

All tasks ticked. The spoken "Homework complete! Dad is proud of you. Victory remix unlocked." plays first (3.5 s): a ticked worksheet, a heart, an open padlock. Then the remix starts at 103 BPM (a bar is 2.32 s) in the blue, orange, gold and white palette.

The one rule that changes: **the shelf is never wiped.** Each inked icon drops onto a pile that builds across the ten bars, with the existing confetti falling over it.

- Bars 1 and 2, "...help you get things done and rise to the top": lifebuoy (1.16 s), ticked worksheet (2.76 s), summit flag (4.07 s).
- Bar 3, "Homework's done, look at you go!": ticked worksheet, the "you" icon wearing a crown, rocket. Crowd hands wave on the rail.
- Bar 4, "I have faith": heart. A party popper goes off with the air horn, here and at every horn in the remix.
- Bars 5 and 6, "...show the world at the USACO competition": globe, cow, trophy.
- Bar 7, "Bronze today, gold tomorrow!": bronze medal on the downbeat, gold medal at 1.02 s.
- Bar 8, "She's gonna go to Paris": plane and tower.
- Bars 9 and 10, "...you gotta read Quicksilver": the very thick book lands last, on top of the pile (3.78 s into the line), and squashes it by two pixels. That is the catch the arrangement already ends on.

The remix loops, so the pile is swept away when bar 1 comes round again.

### What changes per style

Everything in this table is already true of the audio. The skin only shows it.

| | Dad rap | Trap | Hyperpop | Victory |
|---|---|---|---|---|
| Tempo | 92 BPM | 77 BPM | 116 BPM | 103 BPM |
| One bar | 2.61 s | 3.10 s | 2.07 s | 2.32 s |
| One 16th | 163 ms | 194 ms | 129 ms | 145 ms |
| Four inks | navy, red, yellow, cream | near-black, green, amber, chalk white | purple, blue, pink, yellow | blue, orange, gold, white |
| Kick (textbook) on 16ths | 0, 6, 10 | 0, 7, 10 | 0, 4, 8, 12, 14 | 0, 4, 8, 12 |
| Snare (ruler) | 4, 12, 15 | 8 only | 4, 12, with erasers clapping | 4, 12, with erasers clapping |
| Hi-hat (pencil) | 9 taps | every 16th, drum rolls on 6, 12, 14 | 2, 6, 10, 14 | 9 taps |
| Bass (rubber band) | 6 short notes | 3 long notes | 11 short notes | 6 notes |
| Chords | stapler on 0 and 6 | three choir mouths, held all bar | stapler on 2, 6, 10, 14 | stapler on 0, 3, 6, 10, 14 |
| Air horn | where arranged | never | never | where arranged |
| Voices | as recorded | autotuned twins | autotuned twins | autotuned twins |

Word icons land on the same 16ths in every style, because the voices are played faster or slower along with the band. Only the clock time changes.

Optional per-style motion, added last: dad-rap icons land with a two-pixel bounce; trap icons drop four pixels and ride the existing kick shake; hyperpop icons leave a one-frame after-image; victory icons get a sparkle.

### Staying readable at 390 pixels wide

- **Two lines of lyric, never more.** Today the whole line is shown for its full two bars. The longest (`q1`, 98 characters) wraps to roughly five lines at the current 36 px size and covers most of the stage. This is an estimate from character counts, to be confirmed on the phone. With word timing the lyric can be shown in chunks of at most 40 characters, broken at punctuation where there is any, each chunk appearing when its first word is sung.
- **The lyric floor already exists.** `stage.js` darkens everything below row 58 as a calm floor for text. Rows 58 to 84 are 109 px on the phone. Two lines of lyric at 36 px plus padding is 103 px, so two lines fit under row 58 with a pixel of art to spare. The shelf sits on that line.
- **The section label moves.** `#sec` ("AI Dad raps", "Hook") takes 36 px above the lyric today. In the icon skin it is hidden on the phone, since the band rail and scene already say where the song is.
- **Budgets.** At most three word icons at once. At most five rail icons. One pop at a time. A lint in the build counts these over the whole song and fails if any bar breaks them.
- **Big pixels.** A 16-pixel icon is 65 CSS pixels on the phone, a sixth of the screen width. The pop is 130.
- **Brightness is spent on icons only.** The scene behind is darkened, so the two lightest inks belong almost entirely to icons and text.
- **Other tabs.** On Pads and Beat lab the stage shrinks to 224 px (55 art rows). There is room for the shelf or the rail, not both. Pads tab: shelf only, and it shows the pad you just hit. Beat lab tab: see "ruler view" in section 2.
- **Laptop.** The stage is the full-height left column, about 80 by 96 art pixels visible. Same layout with more air between rail and shelf.

---

## 2. Layouts considered

### A. Note highway

Lanes scroll towards a hit line, as in a rhythm game: one lane for word icons, lanes for kick, snare, hat and bass.

- For: familiar; shows what is coming; the timing explains itself.
- Against: **it does not fit.** Four pixels per 16th is the least that keeps neighbouring 16ths apart at this size. A bar is then 64 of the 96 pixels, and 16-pixel icons collide whenever two hits are fewer than four 16ths apart. Dad-rap hi-hats are two apart. Trap hi-hats are one apart.
- Against: **it judders.** Pixel art scrolls cleanly only at a whole number of pixels per frame. At 4 pixels per 16th the four tempos need 0.69, 0.82, 0.92 and 1.03 pixels per frame at 30 frames a second. None is whole.
- Against: constant sideways motion directly above text makes the text harder to read, and there is nothing left to show under reduced motion.
- Against: a highway promises a game. There is nothing for Julia to hit (see open question 6).
- Against: it pushes Dad, the robots and the postcards off the screen.

### B. Rebus line

Icons sit inside the lyric text in place of words: "Fix your [bug], it's getting [moon]".

- For: the tightest pairing of word and picture. The smallest build: it is all in the page's HTML, no canvas work.
- Against: icon size is tied to text size. In a 36 px line an icon is at most 32 px, two CSS pixels per art pixel, next to a stage drawn at four. Two pixel sizes side by side look like a mistake, and the icons are small.
- Against: replacing a word hides the word, and the words are where the jokes and the names are. Keeping the word and adding the icon makes each line about two and a half characters longer per icon, which tips two-line lyrics into three.
- Against: it does nothing for drums, pads or the existing cast. It would feel like emoji in the subtitles, not a new mode.

### C. Stamp shelf (recommended)

The layout in section 1.

- For: icons at full stage size, directly above the words they belong to, with the lyric still plain readable text.
- For: nothing scrolls. Things change in place, which reads well on a small screen, cannot judder, and degrades cleanly to reduced motion.
- For: "pencilled, then inked" gives the highway's anticipation without a lane. You can see the bug coming.
- For: it is drawn inside the existing stage, so the dither, the palettes, the shake, the alarm colours, the confetti and the whole cast come along unchanged.
- Against: icon and word are neighbours, not fused. The pairing relies on them lighting up on the same frame.
- Against: the shelf covers the lower part of the scene, which is why the scene is darkened behind it.
- Against: more canvas work than B.

### Recommendation

**Build C.** It is the only one of the three that is readable at 96 art pixels with a lyric on screen, and the only one that keeps the existing world.

Two ideas are borrowed from the others, in the places where they mean something:

- **Rain and stack** is used in the victory remix (the pile of earned icons) and nowhere else. A pile during the normal song would be clutter.
- **A highway, quantised**, is used on the Beat lab tab as an optional "ruler view": the stage shows one bar as 16 columns of 6 pixels (16 times 6 is exactly 96) with a playhead that steps once per 16th. Rows are the kit and the six beat-lab tracks, marked with small glyphs. Stepping in whole columns removes the judder, and it mirrors the grid the user is editing just below.

---

## 3. Data: what is needed and where it comes from

Three things: when each word is sung, which word gets which icon, and when each drum or instrument plays.

### 3.1 Word timing, exported into the manifest

**What exists today**

- `dsp.snap` finds each line's syllables, decides which 16th each one is pinned to (`anchors`), and builds the time map it then warps the audio along (`src`, `dst`). It returns a summary: `g`, `k0`, `syl`, `pinned`, `steps_used` and `grid` (the pinned positions, in seconds of the finished file).
- `build_audio.py` uses `grid` for two things: the autotune's syllable boundaries and the log line. It does not write it to `audio/manifest.json`.
- Every snapped line has its bar line exactly 0.14 s into the file (`LEAD` in `dsp.py`, `lead` in the manifest). The engine plays a line at `bpm / 92`. So a position measured in 16ths from that bar line is correct at every tempo. A syllable at file-16th `k`, in a voice the arrangement starts at 16th `at`, sounds on 16th `at + k` of its bar in any style.
- The autotuned twins (`m3_t` and so on) keep the same length and use the same grid as their syllable boundaries, so one set of timings serves both.
- Whisper word timings exist in `tools/analysis/words.json` for the recordings behind `m1` to `m12`, `w1` to `w3` and `v_smitha`. For those 16 lines the words on screen match the Whisper words one for one, in order. The `SUNG` table's word counts in `build_audio.py` already depend on that.
- Not covered: `Quicksilver.m4a` (line `q1`) and `Getaway.m4a` have no entry in `words.json`. The 18 AI rap lines have only a whole-sentence transcript in `tools/generated/report.json`. Several one-shot clips are mis-heard ("Spital!" for the Smitha yell, "Yusko no Competition" for USACO, "Run Max").

**Proposed shape**

Four new fields on a line's entry in `files`. Example with prototype numbers:

```json
"m3": {
 "src": "audio/m3.m4a",
 "dur": 3.9253,
 "text": "If you don't do your work, you're going to think I'm a jerk",
 "lead": 0.14,
 "steps": 32,
 "syl": [1, 2, 4, 5, 7, 8, 12, 13, 14, 15, 16, 17, 18, 20],
 "words": [["If", 1, 1], ["you", 2, 2], ["don't", 4, 1], ["do", 5, 2], ["your", 7, 1], ["work,", 8, 2.5],
           ["you're", 12, 2], ["going", 14, 1], ["to", 15, 1], ["think", 16, 1], ["I'm", 17, 1], ["a", 18, 2], ["jerk", 20, 2.5]],
 "soft": []
}
```

| Field | Meaning |
|---|---|
| `steps` | Length of the line's slot in 16ths: 16 for one bar, 32 for two. The same number `build_audio.py` passes to `snap` |
| `syl` | The 16th each pinned syllable sits on, counted from the bar line (which is `lead` seconds into the file). Whole numbers by construction |
| `words` | One entry per space-separated word of `text`, in order: the word as shown, its start in 16ths, its length in 16ths. The start is a whole number when the word begins on a pinned syllable |
| `soft` | Indexes into `words` whose start did not come from a pinned syllable. Their timing comes from Whisper alone and is good to about a tenth of a second |

Timings are stored once, on the base id. The twin `m3_t` gets none; the app looks up `m3`.

Spoken nags and one-shot clips are not on the grid. They use the same `words` shape in the same unit (a 16th at 92 BPM, 0.163 s), counted from the start of the file, plus `"free": true` in place of `steps` and `syl`:

```json
"n5": {
 "src": "audio/n5.m4a", "dur": 3.584, "text": "I'm not mad. I'm just rapping.",
 "free": true,
 "words": [["I'm", 1.5, 1.5], ["not", 3, 1.5], ["mad.", 4.5, 4], ["I'm", 12, 1.5], ["just", 13.5, 2], ["rapping.", 15.5, 5]]
}
```

(The numbers in the `n5` example are invented to show the shape.) One unit for everything keeps the app's arithmetic in one place: seconds = 16ths times 15 / 92, divided by the playback rate.

Size: about 420 words in all, roughly 9 KB added to a 16.5 KB manifest.

**How syllables become words**

For each snapped line:

1. **Get word intervals on the clip handed to `snap`.**
   - `m1` to `m12`, `w1` to `w3`, `v_smitha`: take them from `words.json` and subtract the start of the cut (and, for `v_smitha`, the amount `dsp.trim` removed from the head). Pair them with the display words by position. Whisper's spelling ("Yinsco") then does not matter.
   - `q1` and the 18 AI lines: run Whisper once with `word_timestamps=True` on the exact array passed to `snap`, after `squeeze_silence`, so no further time map is needed. Pair the heard words with the line's `say` text using `difflib` on normalised words (the same `norm` as `make_ai_lines.py`), then with the display words. Use `say`, not `text`: for `win2` the voice says "Bronze medal today" and the screen says "Bronze today". Do not pass the text to Whisper as a prompt (see the prototype notes below).
2. **Give each detected syllable to a word.** In order, never crossing, by a small dynamic programme whose cost is: how far the syllable's loudest point is from the word's interval, plus a penalty when a word's syllable count differs from what its spelling suggests (count vowel groups; keep a short exceptions list such as AI = 2, hour = 1).
3. **Start of a word = its first syllable.** If that syllable is pinned, the start is its whole-number 16th from `anchors`. If the word received no syllable (a swallowed "to" or "the"), take its Whisper start, push it through the warp map with `np.interp(t, src, dst)`, and list it in `soft`.
4. **Convert.** `at = (seconds in the finished file - LEAD) / STEP`. Length runs to the next word's start, capped at the word's own end.
5. **Check without listening.** Write `tools/analysis/timing.png`: one strip per line, a 16 or 32 column ruler, the loudness curve of the finished audio, a tick per pinned syllable, each word printed at its start. Thirty-five strips fit on one page and a wrong word is obvious by eye. Also lint: in rap lines, warn when the last word is not on 16th 12 plus or minus 1.
6. **Allow a hand fix.** The mapping file in 3.2 can override any cue's position. Only about 90 words in the whole song carry an icon, so fixing a handful by hand is cheap.

**What the prototype showed**

- Sung lines with existing Whisper timings (16 lines, 158 words): with the crudest possible rule (a syllable belongs to the word whose Whisper interval contains it), 152 words start on a pinned syllable. The other 6 are small words swallowed by a neighbour.
- AI rap lines (18 lines, 113 words, fresh Whisper pass at about 3 s per line on the laptop's CPU): 105 words start on a pinned syllable.
- Counting syllables from spelling alone matched the detected count in only 9 of 18 AI lines. It cannot replace listening with Whisper, but it is useful as the penalty in step 2.
- Three errors found by reading the numbers, each a reason for a step above:
  - `l5`, "Smitha's coming in an hour flat": "flat" was given the syllable on 16th 10. That syllable begins within 0.02 s of Whisper's boundary between "hour" and "flat", and the crude rule put it on the wrong side. The loudest syllable of the line is the last one, on 12, and that is almost certainly "flat". A third of a second out, decided by a hair. Hence step 2.
  - `l12`, "But the AI isn't you": the last detected "syllable", on 16th 12, starts after Whisper says the word has ended and has a quarter of the line's peak loudness. It is a tail, not a word. "You" is on 10. Hence the sheet and the override.
  - `win2`: with the line's text given to Whisper as a prompt, the first three words vanished from the transcript. Without the prompt all were heard. Hence no prompt.

**Changes to the tools**

| File | Change | Size |
|---|---|---|
| `tools/dsp.py`, `snap` | Return more of what it already computes: `steps` (whole 16ths of the anchors), `onsets` and `peaks` (seconds in the input clip), `src` and `dst` (the warp map), `end` (where the voice stops). Both return paths | about 4 lines |
| `tools/dsp.py`, `trim` | Optional flag to also return how many seconds were cut from the head | about 3 lines |
| `tools/timing.py` (new) | `heard(x, key)`: Whisper word times for a clip, cached in `tools/analysis/lines.json` under a hash of the audio so a new AI take is re-heard automatically. `pair()`, `assign()`, `export()`: steps 1 to 4. `sheet()`: step 5 | about 150 lines |
| `tools/build_audio.py`, `put` | Accept an optional `timing` dict and merge it into the entry (base ids only) | 3 lines |
| `tools/build_audio.py`, `sung` | Take the line's word intervals as a new argument, call `timing.export`, pass the result to `put`. The three call sites pass slices of `words.json`; `q1` passes `None`, which means "ask Whisper" | about 12 lines |
| `tools/build_audio.py`, AI loop | Same call for `kind == "rap"`. For `kind == "spoken"`, Whisper word times straight to `words` with `free` | about 8 lines |
| `tools/build_audio.py`, clips | One cue at the start of each one-shot clip by default. Finer cues come from overrides in the mapping file | 2 lines |
| `tools/build_audio.py`, manifest | Write short number lists on one line instead of one number per line, so the manifest stays readable in a diff | about 5 lines |
| `tools/build_audio.py`, new `--timing` switch | Skip deleting and re-encoding audio and only refresh the timing fields in the existing manifest. Lets timing be tuned without touching a single audio file | about 10 lines |

### 3.2 Which word gets which icon

One hand-written file, `icons/map.json`. It is keyed by audio id, so a line used twice (`m4` opens both the song and the victory remix) is mapped once.

```json
{
 "version": 1,
 "lines": {
  "l8": [{"on": "bugs", "icon": "bug"}, {"on": "late", "icon": "moon"}],
  "l6": [{"on": "snacks", "icon": "snack", "mod": "no"}, {"on": "chat", "icon": "chat", "mod": "no"}],
  "l9": [{"on": "loops", "icon": "loop"}, {"on": "twice", "icon": "check", "mod": "x2"}],
  "l5": [{"on": "Smitha's", "icon": "tutor"}, {"on": "hour", "icon": "clock", "hold": 4}],
  "m3": [{"on": "work", "icon": "work", "mod": "no"}, {"on": "think", "icon": "think"}, {"on": "jerk", "icon": "grump"}],
  "clip_do": [{"at": 0, "icon": "stamp-do"}],
  "clip_usaco": [{"at": 3, "icon": "cow"}, {"at": 6.5, "icon": "trophy"}]
 },
 "kit": {"kick": "kit-kick", "snare": "kit-snare", "hat": "pencil", "clap": "kit-clap", "bass": "kit-bass",
         "stab": "kit-stab", "choir": "kit-choir", "lead": "kit-lead", "horn": "kit-horn"},
 "fx": {"fx_scratch": "fx-scratch", "fx_crowd": "fx-crowd", "riser": "fx-riser"},
 "pads": {"clip_homework": "homework", "clip_usaco": "cow", "fx_airhorn": "kit-horn"},
 "nag": ["nag-0", "nag-1", "nag-2", "nag-3", "nag-4"],
 "skip": ["raw_m3", "ref_dad"]
}
```

| Cue field | Meaning |
|---|---|
| `on` | The word as it appears in the line's `text`. Case and punctuation are ignored. `"check#2"` means the second "check" in the line |
| `icon` | An icon id from the icon set |
| `mod` | Optional overlay drawn on top: `no` (circle and bar), `q` (question mark), `x2` |
| `at` | Optional position in 16ths. Overrides the measured timing, and is the only way to place a cue in a clip that has no word timing |
| `hold` | Optional: how many 16ths the icon stays popped. Default is the word's own length, kept between 2 and 6 |

The example is shortened, and the two `at` values for `clip_usaco` are placeholders: positions inside one-shot clips are read off the timing sheet.

Cues are tied to words, not to numbers, so re-running the audio build never breaks the mapping.

A lint (part of the icon build in section 4) checks that every `on` matches exactly one word of that line, every `icon` exists, no bar has more than three cues, and every line with on-screen text either has a cue or is listed in `skip`.

`pads` covers the twelve pads and the six beat-lab tracks. The full proposed mapping is in [ICON-VOCABULARY.md](ICON-VOCABULARY.md).

### 3.3 Drum and instrument events

**What the `step` event carries today** (`engine.js`, `playStep`):

| Field | What it is |
|---|---|
| `t` | The audio-clock time, in seconds, at which this 16th sounds. Includes the swing delay on odd 16ths |
| `step` | 0 to 15 |
| `bar` | Index into the current song (`E.song`) |
| `kick` | True when this style's kick pattern has a hit here and the bar's drums are on |
| `info` | The bar's entry from `song.js`: `sec` (section name), `ch` (chord number), `vox` (the voices that start in this bar, each with `id` and optional `at`, `max`, `gain`), and optional `drums: 0`, `cont`, `lead`, `horn` |

It is emitted from the scheduler's 25 ms timer once `t` has passed, so it arrives up to 25 ms after the sound starts, and it runs inside the scheduler.

**What is not in it**

- Snare, hi-hat (and whether it is a 3 or 4 stroke roll), clap, the quiet mouth-drum layer, bass and its pitch.
- Chord stabs and the trap choir. Their timing rules are written inline in `playStep`, a different rule per style.
- The melody note (`lead`), whether the air horn actually fired (it depends on the style), beat-lab hits, and the short heckle clip that plays at nag level 3 and above.
- Which style the 16th was scheduled in. A style change takes effect at a bar line, and `E.style` can already hold the new style when the last events of the old bar arrive.

**What is not an event at all**

- Pad hits. `app.js` calls `E.pad(id, mode)` and then `stage.flash()`. The sound itself is delayed to the next 16th when the song is playing, so the flash is early by up to 163 ms.
- Nag clips. `app.js` plays them with `E.play` and sets the lyric text itself.

**Proposed additions**

1. Add two fields to the object `playStep` already pushes:

```js
this.events.push({ t, step: i, bar: this.bar, kick: ..., info: B,      // unchanged
  style: this.style,
  hits: { kick, snare, hat,      // hat: 0, 1, or the roll length 3 or 4
          clap, mouth,
          bass,                   // semitone above the root, or null
          stab, choir,            // true on the 16th a chord starts
          lead,                   // semitone, or null
          horn,
          seq,                    // bit k set when beat-lab track k plays
          heckle } });            // clip id, or null
```

   Every value is decided a few lines further down in the same function. The edit computes them once and uses them for both the sound and the event. About 15 lines. The existing `kick` field stays, so the classic stage is untouched.

2. Make `E.pad()` announce itself: `this.emit('pad', { id, mode, t, steps })`, where `t` is the quantised time it already computes and `steps` lists the 16th offsets it plays (one for most modes, seven for chop, eight for melody). About 4 lines.

3. Add two optional methods to the object `createStage` returns: `hit(id, mode, t, steps)` and `say(id)`. `app.js` calls `stage.say(id)` where it starts a nag, next to the line that sets the lyric. The classic skin ignores both.

**Without touching the engine.** `STYLES` is already exported from `engine.js`. A first version of the band rail can read `STYLES[E.style].kick[step]` and the snare, hat, clap and bass patterns directly and derive most hits with no engine change. It cannot see stabs, choir, melody or horn without copying their rules, and copies drift. So: start that way in phase 2, then add `hits` as the tidy-up.

---

## 4. Making the icons

The set is 95 icons (72 for lyrics, 3 overlays, 11 for the kit and sound effects, 1 extra for pads, 5 nag levels, 3 for victory), plus 10 optional ones for pad modes and effects. The full list is in [ICON-VOCABULARY.md](ICON-VOCABULARY.md).

### Four ways to make them

| Method | For | Against |
|---|---|---|
| **Hand-coded sprites**, rectangles in code as in `stage.js` | Scale and squash smoothly. Can animate from any number (jaw, legs, spin). Already how the cast is drawn | Slow: each sprite is 10 to 30 rectangle calls placed by trial and error. Cannot be read or reviewed without running it. 95 of them would add a file the size of `stage.js` |
| **Text grids**, rows of characters as in `ART` in `build_icons.py` | You can see the icon in the source. Anyone can edit one, including Julia. Diffs are readable. Trivial to check by machine | Fixed size. Animation needs a second grid |
| **Generator script**, in the style of `build_icons.py` | Checks every icon, renders a contact sheet, packs the data | Adds a build step. On its own it does not draw anything |
| **AI-generated art**, shrunk to the four-ink grid offline | Fast for large pictures | At 14 by 14 pixels a shrunken picture is mush and has to be redrawn by hand anyway. No two come out in the same style. A local image model would be needed to keep the project's "one laptop, no cloud" rule. Wrong tool for anything involving a person |

### Recommendation

**Text grids as the source, plus a small generator script as the check.** The grids are what gets drawn and reviewed. The script (`tools/build_iconset.py`, new, in the style of `build_icons.py`) reads them, refuses anything that breaks the rules below, adds the outline, writes `js/icondata.js` for the app and `icons/sheet.png` for humans.

Keep hand-coded sprites for what they are already used for: the cast and the postcards, which need to squash and move their parts. Do not use AI-generated art for icons.

A source file looks like this (the bug, drawn for the dad-rap palette):

```
== bug
....K....K....
.....K..K.....
....KKKKKK....
...KRRCCRRK...
K.KRRRCCRRRK.K
.KKRRRCCRRRKK.
..KRRRCCRRRK..
KKKRRRCCRRRKKK
..KRRRCCRRRK..
.KKRRRCCRRRKK.
K.KRRRCCRRRK.K
...KRRCCRRK...
....KKKKKK....
..............

== bug/2
(same body, legs one pixel lower)
```

### Rules

**Size**

- Draw inside 14 by 14. The script then puts a darkest-ink pixel on every clear cell that touches an `R`, `Y` or `C` cell, which makes the finished icon up to 16 by 16. Lines drawn in `K` by hand are left alone, so thin legs stay thin. The outline is what keeps an icon readable over any background, and adding it by script makes it identical on all 95. (The bug above is drawn with its outline already in place, so the script adds nothing to it.)
- The app draws an icon at whole-number scales only: 1 (on the shelf and rail), 2 (the pop), 3 (laptop pop). No in-between sizes and no stretching. Bitmap icons hop and pop; they do not squash.

**Palette**

- Five characters: `.` clear, `K` darkest, `R`, `Y`, `C` lightest. The letters are the dad-rap inks (navy, red, yellow, cream), the same letters `build_icons.py` uses. Other styles recolour automatically.
- Roles, the same in every icon: `K` is outline and the darkest detail. `R` is shadow or accent. `Y` is the main body. `C` is highlight, paper and eyes.
- **Never let red-versus-yellow carry the meaning.** In trap those two inks are dark green and amber; in hyperpop, blue and pink; in the victory palette, orange and gold, which are nearly the same brightness. The only thing that survives every palette is the order from dark to light. That is why the bronze medal carries a letter B and the gold one a star: four inks cannot show metal.
- Flat inks only inside an icon. Dither patterns are reserved for the app's "pencilled" state.
- The script renders every icon in all five palettes (dad, trap, hyper, win, alarm) and twice in pure black and white: once with only `K` black, once with `K` and `R` black. An icon that cannot be recognised in both is redrawn.

**Animation**

- At most two frames per icon, named `name` and `name/2`. About 22 icons need a second frame: things with legs, hands or a hit state.
- All other motion is done by the app and costs no drawing: hop, pop, one-pixel shiver, the pencilled-then-inked change, overlays, after-images.

**Names**

- Lower case, hyphenated, a noun first: `bug`, `book-thick`, `medal-b`.
- Prefixes for the non-lyric sets: `kit-` (instruments), `fx-` (sound effects), `mod-` (overlays), `nag-0` to `nag-4`.
- People are named by role, never by name: `you`, `dad`, `tutor`, `friend-a`, `friend-b`.
- Source files by group: `icons/src/lyrics.txt`, `kit.txt`, `pads.txt`, `nag.txt`, `win.txt`.

### Keeping real people unrecognisable

- No icon is ever made from a photograph or from a likeness. Every one is drawn from scratch as a symbol.
- People appear as roles. Dad is the cap-and-glasses cartoon the stage already draws. Everyone else is a robot or an object, which is the convention the postcards already follow (the team with the trophy is five robots in hoodies).
- No face has more than two dots and a line. No hair, no skin tone, no body shape.
- The names in icon ids and file names are roles, so the public repository gains no picture-to-name link.
- The tutor, the two friends and the listener are flagged in the vocabulary for the family to choose.

### Cost

Drawing a 14 by 14 grid, looking at the contact sheet and fixing it once takes about 5 minutes with an AI assistant doing the first draft and a person judging the sheet. 95 icons and 22 second frames is about 10 hours, spread across phases 1 to 5. The source is about 25 KB of text.

### Review

1. The contact sheet: every icon at eight times size, in five palettes and in black and white, with its name.
2. A blind test, the only test of meaning that counts: show the sheet with the names hidden to one family member who is not Julia and ask what each one is. Three seconds each. Anything they get wrong is redrawn or given a better metaphor.

---

## 5. Rendering

### Where it plugs in

**Inside the existing stage, as a layer.** `createStage(canvas, engine)` keeps its contract and gains an optional third argument and three methods.

```js
createStage(canvas, engine, { skin, manifest, map })
  -> { flash(), confetti(frames), setVictory(on),     // unchanged
       setSkin(name),                                  // 'classic' or 'icons'
       hit(id, mode, t, steps), say(id) }              // new; do nothing in classic
```

The alternative is a second canvas stacked over the first with its own drawing loop. It was rejected because the icons would then miss everything the stage already does to a frame: the four-ink dither, the style palettes, the alarm palette, the kick shake, the wipe between sections, reduced motion. And the scene could not be darkened behind them.

**New files**

| File | Job |
|---|---|
| `js/icondata.js` | Generated. The icon grids as data |
| `js/icons.js` | Builds the sprite atlas at load. `blit(name, x, y, scale, state)`. `sticker(name, palette)` for the pads |
| `js/iconskin.js` | The layer: song clock, cue timeline, shelf, band rail, pop, nag slip, victory pile |
| `icons/map.json` | Hand-written word-to-icon mapping (section 3.2) |
| `icons/src/*.txt` | Hand-drawn icon grids |

**Edits to existing files**

| File | Edit | Size |
|---|---|---|
| `js/stage.js` | Accept the layer, call it between scene and dither, hand it the drawing kit, darken the scene, export `RAMP` | about 30 lines |
| `js/app.js` | Skin switch and its storage, pass the manifest and map to the stage, lyric chunks and per-word spans, the `stage.hit` and `stage.say` calls, stickers on pads, tracks and the mood line | about 50 lines |
| `js/engine.js` | `style` and `hits` on the step event, `pad` event | about 20 lines |
| `style.css` | Rules under `[data-skin=icons]`: lyric word states, hidden `#sec`, sticker sizes | about 25 lines |
| `index.html` | The switch | 1 line |
| `tools/preview.html` | Pass `skin` through, as it already passes `tab` and `style` | 1 word |

### One frame

With the icon skin on, each frame does this:

1. **Clock.** Work out the song position in 16ths from the audio clock (below).
2. **Scene.** The existing scene for the section, unchanged, into the grey 96 by 96 buffer.
3. **Darken.** One translucent dark rectangle over the buffer. Its strength eases between 0 (shelf empty for a bar) and about 45%.
4. **Icons.** Rail, shelf, pop, slip, pile: 10 to 15 small copies from the atlas into the same buffer, plus a few rectangles for tally marks and sparks. In the icon skin the flying pencils and books (`chaos()`) are skipped; the shelf shiver replaces them.
5. **Dither.** The existing loop, unchanged, turns the grey buffer into four inks.
6. **Confetti.** Existing, unchanged.

The lyric highlight is driven from the same frame, but only when the current word changes: one class toggle, at most six or seven times a second.

### The clock

The classic stage times its bounces by noting when each step event arrives. That is 0 to 25 ms late and good enough for a bounce. A word icon needs better, and the event already carries what is needed: `t`, the audio-clock time of the 16th.

```js
// in the step listener: store two numbers, nothing else
if (!(e.step & 1)) { anchorT = e.t; anchorPos = e.bar * 16 + e.step; }   // even 16ths have no swing

// once per frame
const now = audioNow() - lag;
const pos = anchorPos + (now - anchorT) / E.stepDur;                     // song position in 16ths
```

- `audioNow()` is `E.ctx.currentTime`, smoothed with `performance.now()` between updates in case Safari reports it in coarse jumps.
- `lag` is the output latency if the browser reports one, plus a user nudge, minus one frame (see section 8).
- There is no free-running visual metronome. Every 16th re-anchors to the audio clock, so the picture cannot drift over a song.
- The position comes from `bar` and `step`, never from counting events, so a hidden tab, a seek or a skipped step cannot put it out.

### The cue timeline

`song.js` is fixed data and word positions are in 16ths, so everything the voices will do is known before the song starts. At load the skin builds one sorted list per song (`SONG` and `VICTORY`):

```
position in 16ths = bar * 16 + (voice's "at" in song.js) + (word's start from the manifest)
```

Each frame it fires every cue whose position has been passed since the last frame. Pencilling ahead is a lookup in the same list. Seeking and looping are a binary search. Cues past a voice's `max` (the chopped "Do.") are dropped. Nothing is fired when the rapper is switched off in the Beat lab.

Only three things are not known in advance: pad hits, nag clips, and beat-lab edits. The first two arrive through `hit` and `say`. The third is read from `E.seq` each 16th.

### Sprite atlas

**Yes, built in the browser, not shipped as an image.** At load `icons.js` paints all the grids into one off-screen canvas, 256 by 128 pixels (128 cells of 16 by 16), in the stage's grey tones. A second copy holds the pencilled versions (outline only, in a half tone that the dither turns into dots).

- Greys, not colours, so icons go through the same dither as everything else and pick up whichever palette is live.
- No extra network request and no image decoding. About 120 grids of 256 cells is done in a few milliseconds.
- Drawing one icon is one `drawImage` of 16 by 16 pixels between two small CPU-side canvases.

### Budget on an iPhone 12

These are targets to measure against, not measurements.

| Item | Target | Why it should hold |
|---|---|---|
| Work per frame, stage plus icons | under 4 ms at 30 frames a second | The stage already reads and dithers 9,216 pixels per frame. The layer adds about 15 tiny copies and one rectangle |
| Work in the step listener | under 0.1 ms, nothing allocated | It stores two numbers |
| Frame rate | 30, as today. 60 while a song plays is an option that halves the worst-case icon delay from 33 to 17 ms | The canvas is 96 by 96 whatever the phone's pixel density |
| Atlas memory | about 260 KB for both copies | 2 times 256 by 128 by 4 bytes |
| Icon data | about 25 KB of text | 120 grids |
| Timeline | about 600 cues | Tens of KB |
| Stickers (12 pads, 6 tracks, 1 mood) | 19 canvases of 18 by 18 pixels | Scaled up by CSS, as the stage is |

For scale: the app already holds about 330 seconds of decoded audio, around 60 MB. The icon skin's memory is not something to manage.

Low Power Mode caps Safari at 30 frames a second, so 30 is the number to design for.

### Reduced motion

`stage.js` already reads `prefers-reduced-motion` once and calls it `calm`. The layer uses the same flag.

| Normally | When calm |
|---|---|
| Icon pops to double size, then settles | Icon inks in place on its syllable |
| Rail icons hop on a hit | Rail icons swap between two drawings, no movement |
| Shelf shivers at nag level 3 and above | No shiver |
| Nag slip slides in | Slip appears |
| Hyperpop after-images, victory sparkle | None |
| Victory pile lands with a squash | Pile grows without a squash |
| Pencilled-then-inked | Kept. It is a state change, not motion |

Two flash rules apply to everyone, not only when calm:

- The stage already limits full-screen flashes to three a second. An icon appearing does not count as a flash and must not trigger one.
- **The hi-hat icon nods; it does not blink.** Trap hi-hat rolls reach about 20 strokes a second. Any light-dark flip at that rate is a flicker hazard, however small the icon. Rolls are drawn as tally marks that add up, one stroke per hit.

### What must never hold up the audio

The sound itself is rendered on the browser's audio thread and drawing cannot touch it. What drawing can hurt is the **scheduler**: a 25 ms timer on the main thread that queues notes 140 ms ahead. Block the main thread for longer than that and notes are queued late.

1. **The step listener stores numbers and returns.** `emit('step')` runs inside the scheduler's `tick()`. A slow listener delays the next notes directly. No drawing, no page changes, no lookups there.
2. **No single piece of main-thread work over about 50 ms while a song plays.** Build the atlas, read `map.json` and build the timeline during the existing "Warming up Dad" load, or before the first tap.
3. **Switching skin mid-song is flipping a flag.** Everything it needs was built at load.
4. **No measuring of the page inside a frame.** The lyric box is measured when the lyric changes and on resize, never per frame.
5. **No new garbage per frame.** Cue records and scratch arrays are reused.
6. **Nothing in the skin calls the engine's play functions.** It listens.

---

## 6. Switching skins, and how the styles recolour it

### Choosing the skin

Three levels, built in this order.

1. **A constant.** `DEFAULT_SKIN` at the top of `app.js`, `'classic'` until the owner changes it. This is how the owner decides what Julia sees first.
2. **A URL switch.** `?skin=icons` or `?skin=classic`, in the same block that already handles `?tab=` and `?style=`. It also works through `tools/preview.html`. During the build this is the only way in, so the surprise stays intact.
3. **A switch in the app**, added last: a "Look" row of two buttons on the "How it works" tab, built like the style row. The choice is saved with the app's existing `store` helper, next to the task list.

All three set `document.documentElement.dataset.skin`, the same pattern as `data-style`, and call `stage.setSkin()`. CSS keys off `[data-skin=icons]`. Switching during a song is safe.

### Recolouring

Icons are stored as ink numbers 0 to 3, not colours. The stage draws them in grey, and its dither maps grey to whichever four-ink ramp is live. So a style change recolours every icon on the next frame with no icon code involved.

| Ramp in `stage.js` | Ink 0 (`K`) | Ink 1 (`R`) | Ink 2 (`Y`) | Ink 3 (`C`) | Used |
|---|---|---|---|---|---|
| `dad` | navy | red | yellow | cream | Dad rap |
| `trap` | near-black | dark green | amber | chalk white | Trap |
| `hyper` | deep purple | electric blue | pink | pale yellow | Hyperpop |
| `win` | royal blue | orange | gold | white | Victory remix |
| `alarm` | maroon | red | orange | pale cream | Swaps in every other half-bar at nag level 3 and above |

In all five the inks run from dark to light in the same order, and ink 0 is always much the darkest. Ink 1 is not always dark: the victory orange is nearly as light as the gold. That is why section 4 tests each icon in black and white two ways.

**Stickers on pads, beat-lab tracks and the mood line** are ordinary page elements, so the dither does not reach them. `icons.sticker(name, palette)` paints an icon onto a small tile of its own (lightest ink as paper, darkest as border) using the same ramp, exported from `stage.js`. The 19 stickers are repainted when the style changes. Putting each icon on its own paper tile means it reads the same on a pink eraser pad, a chalk outline pad or a jelly pad, and "a sticker on a school supply" fits the existing look.

---

## 7. Build order

Hours assume the way the project has been built so far: an AI assistant typing, the owner judging.

| Phase | What ships | Icons drawn | Hours |
|---|---|---|---|
| **0. Word timing** | `syl` and `words` in the manifest, the timing sheet, and, in the **classic** skin, a lyric that shows two lines at a time and highlights each word as it is sung. Useful with no icons at all | 0 | 5 |
| **1. Icons on the rap verses** | Icon source format, build script, contact sheet, atlas, `?skin=icons`, the song clock and cue timeline, the shelf with pencilled-then-inked and the pop, on the 16 AI rap lines. Everything else looks classic | 31 | 8 |
| **2. Band rail** | Kit icons hitting on the beat in all four styles. Starts from the exported `STYLES` patterns, then adds `hits` to the step event | 12 | 4 |
| **3. The whole song** | Sung lines, hook, ad-libs, intro and outro clips, breakdown. Timing overrides after reading the sheet. Family choices for the flagged icons | 36 | 8 |
| **4. Pads and beat lab** | Stickers on the twelve pads and six tracks, the pad-hit pop on the stage. Optional: ruler view on the Beat lab tab (2 more hours) | 1 (plus 10 optional) | 3 |
| **5. Nags and victory** | Nag slip, the five mood stickers, the "proud" line, the victory pile ending on the thick book | 15 | 5 |
| **6. Switch and polish** | In-app switch, per-style motion, reduced-motion pass, the checks in section 8 on the real phone, the sync nudge | 0 | 4 |
| | | **95** | **37** |

About 10 of the 37 hours are drawing.

Each phase leaves the app working and the classic skin untouched.

### If time is short, cut in this order

1. Ruler view on the Beat lab tab.
2. Per-style motion (bounce, after-image, sparkle). The palette recolouring is free and stays.
3. Optional pad-mode and effect icons.
4. Icons on the nag slip. Keep the slip and its text.
5. Second animation frames.
6. The victory pile. Keep the normal shelf during the remix.
7. Sung lines down to one icon each: the rhyme word.
8. Last resort, still a real feature: phases 0, 1 and 2 only. Karaoke lyric, icons on both rap verses, the band rail. 17 hours and 43 icons.

---

## 8. Risks, and how to check each one cheaply

### Icons out of time with the sound on Safari

Where the error could come from:

| Source | Size | In our control? |
|---|---|---|
| Frame rate: an icon can only appear on a frame | up to 33 ms at 30 frames a second | Yes: fire one frame early; optionally draw at 60 |
| Step events arriving late | up to 25 ms | Yes: use the event's `t`, not its arrival |
| The phone's speaker path | tens of ms | Partly: `AudioContext.outputLatency` reports it where it exists. MDN lists it as available across browsers only since March 2025, so an older iOS will not have it. Feature-detect it |
| Bluetooth headphones | 150 to 300 ms | Only by a manual nudge |
| The audio clock moving in coarse steps | unknown on this phone | Yes: smooth it with `performance.now()`, or use `getOutputTimestamp()` |
| A word given to the wrong syllable | 163 to 326 ms | Yes, at build time (section 3.1) |

Viewers forgive a picture that is slightly early much more readily than one that is late. Broadcast guidance (ITU-R BT.1359) puts the point where people notice at about 45 ms when the sound comes first and 125 ms when the picture comes first. So the rule is: **never late.** Aim each icon one frame ahead of its sound.

Checks, cheapest first:

1. **Silent, on the laptop.** The timing sheet from section 3.1. This catches the largest errors, wrong syllables, before anything runs.
2. **Silent, on the phone.** A debug switch (`?sync=1`) that sets the master volume to zero and prints, per fired cue, the gap between when it was due on the audio clock and when its frame was drawn. It also prints `outputLatency` and how often `currentTime` changes. Pass: every gap inside one frame, none positive.
3. **With sound, once.** `PLAN.md` already lists a first listen and a try on the real phone. At that session, film the phone in slow motion with a second phone. The textbook icon and the kick are a ready-made clapperboard: step through the video and compare the frame where the icon jumps with the thump in the sound track. A minute of filming measures the true end-to-end offset.
4. **The fallback.** A "sync" slider on the "How it works" tab, plus or minus 300 ms, saved on the device. It costs ten lines and covers Bluetooth and anything else that cannot be measured.

### Clutter

- Budgets enforced by the lint: three word icons, five rail icons, one pop, two lyric lines.
- A freeze-frame switch for the silent preview: `?skin=icons&at=bar.16th` draws that exact moment with no audio. Look at ten fixed frames at 390 by 844 in each style: the densest moments are `q1`, `m4`, hook bar 2 with the horn, nag level 4, and the last bar of the victory pile.
- The one-second test: show a frame to someone for a second. They should be able to say the highlighted word and name the newest icon.
- If it fails: drop each line to two icons before touching anything else.

### Performance

- A `?perf=1` overlay showing median and 95th-percentile frame time, and a count of notes the scheduler queued late (one counter in `Engine.play`, where a start time in the past is already detected).
- Five minutes on the phone in hyperpop, the fastest style, with Low Power Mode on, at nag level 4, tapping pads.
- Pass: 95th-percentile frame under 8 ms and zero late notes.
- If it fails: the first thing to switch off is the scene darkening, then the 60-frame option.

### An icon's meaning is not clear

- The blind naming test in section 4, before any icon goes into the app.
- The black-and-white rendering on the contact sheet, which catches icons that only work in one palette.
- In the app the sung word and its highlight do most of the explaining, which is why icons accompany words and do not replace them.
- Abstract words (irk, debate, faith) are the weak ones. A line needs one clear icon, not three. Cutting a doubtful icon is always allowed.

### Three smaller ones

- **Whisper mis-hears names and odd words** ("Yinsco", "Spital!"). Pairing is by position and fuzzy match, never by exact spelling, and names always get a hand-set cue.
- **The surprise.** Until the owner flips `DEFAULT_SKIN`, nothing is visible without the URL switch.
- **Likeness and names.** Covered by the rules in section 4 and by open question 2.

---

## Appendix A. Where each claim about the code comes from

| Claim | Where |
|---|---|
| The step event is `{ t, step, bar, kick, info }` | `js/engine.js`, `playStep`, the `this.events.push` line |
| Events are released by a 25 ms timer, once `t` has passed, with a 140 ms look-ahead | `js/engine.js`, `start` and `tick` |
| A hidden tab makes the scheduler skip steps and drop queued events | `js/engine.js`, `tick` |
| Voices play at `bpm / 92` with their bar line on the 16th | `js/engine.js`, `voxAt` and `play` (`lead`, `align`) |
| Stab, choir, melody and horn rules are inline, per style | `js/engine.js`, `playStep` and `lead` |
| The stage contract is `createStage(canvas, engine) -> { flash, confetti, setVictory }` | `js/stage.js`, header comment and the `return` |
| Scenes are drawn in grey, then dithered to a four-ink ramp per style | `js/stage.js`, `RAMP`, `TONE`, the loop in `frame` |
| Rows below 58 are darkened for the lyric | `js/stage.js`, `shade` |
| The stage draws at about 30 frames a second | `js/stage.js`, `frame` |
| Reduced motion is read once as `calm` | `js/stage.js`, top of `createStage` |
| The lyric is set once per bar, on 16th 0 | `js/app.js`, the last `E.on('step', ...)` |
| Pads call `stage.flash()`; nags are started by `app.js` | `js/app.js`, the pads block and the 500 ms interval |
| `snap` returns `g, k0, syl, pinned, steps_used, grid` | `tools/dsp.py`, last line of `snap` |
| `grid` is used for autotune boundaries and the log only | `tools/build_audio.py`, `sung` and the AI loop |
| Sung lines pair one for one with Whisper words | `tools/build_audio.py`, `SUNG` and the `assert` under it |
| Icons are drawn as rows of `K R Y C` characters | `tools/build_icons.py`, `ART` and `cells` |

## Appendix B. Noticed in passing

Not part of this plan, and nothing was changed. Listed because they turned up while reading.

- **Voice level changes after the first pause or nag.** `engine.js` creates the voice bus at gain 1.9. `unduck()` in `app.js` restores it to 1.15, and runs after every nag and every stop. So the voices are about 4 dB louder before the first pause or nag than after it. Worth settling at the first listen.
- **The stage's snare pulse is hard-wired to 16ths 4 and 12.** Trap's snare is on 8, and dad rap has an extra one on 15. The `hits` field proposed in section 3.3 would let the classic stage read the real pattern too.
