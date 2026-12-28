# Plan

- [x] Listen to every clip locally: words, timing, pitch, who sounds like whom
- [x] App shell: song player, karaoke lyrics, pads, effects, beat lab, homework tracker
- [x] Three styles, dad rap first (plus trap and hyperpop), each in tune with the voices
- [x] Look and layout researched and built (school supplies as instruments)
- [x] Animated pixel stage with a scene per song section
- [x] Home-screen icon and web app manifest
- [x] Local voice model downloaded and checked on a test line
- [x] AI verses, nags and victory lines generated in the cloned voice, each take checked by transcription
- [x] Audio pipeline: slice clips, snap singing to the beat, find the key, autotune twins, voice instruments
- [x] Research applied: Songify/AutoRap syllable mapping, rhyme on beat 4, public-domain scratch, clap and crowd
- [x] Pixelated photos (48 by 48, checked by eye)
- [x] Engine features: key matching, victory remix, air horn, scratch, phone-speaker bass
- [x] Silent smoke run at iPhone 12 size: no errors
- [x] GitHub Pages link for the phone
- [x] Pixel-art postcards drawn from the photo subjects (turtle, truck, water taxi, kiosk, trophy, robots)
- [x] Mix balanced by measurement: voices about 4 dB above the band, peaks under the limiter
- [x] Version 3 icon skin: plan only, in plans/v3-icon-skin/
- [x] First listen (27 Dec): played on the laptop and phone. Verdict: cloned voice not close enough, not enough of a rap song
- [x] Android fix: voices as MP3 (AAC did not decode there); page jumps to the newest version by itself

## Version 2: make it a rap song

- [x] Voice re-cloned from the spoken clips, not the singing (pitch about 150 Hz instead of 240; voice match 0.71-0.81, was about 0.5)
- [x] New lyrics: three 8-bar old-school shout verses (phone, USACO, Smitha and family)
- [x] Rap chain: syllables on the grid, chanted pitch, accents on the beats, rhyme on beat 4 shouted by a crew
- [x] Crew = pitch-shifted copies plus Lisa's voice (voice conversion with the model already on disk)
- [x] Real voice chopped: sampler-stutter hook, four sung lines squeezed into double-time bars
- [x] Lisa answers back between verses (cloned from "Get away from me")
- [x] Real public-domain kick, snare and hi-hat under the synth drums
- [x] Arrangement: singing cut from 32 bars to 6; 57 bars in all
- [x] Nags and victory lines in the new voice; bars with a wrong word redone
- [x] Second pass on the lyrics and jokes (debugging couplet, mic-drop ending, two new nags)
- [ ] Listen and tune: voice likeness, flow, loudness of the crew, which bars to redo (needs the owner's ears)
- [ ] Try it on the real iPhone 12

## Version 3: the icon skin (plan in plans/v3-icon-skin/PLAN.md)

- [x] Phase 0: word timing in the manifest; the lyric lights up word by word in the classic look
- [x] Phase 1: 42 icons and the stamp shelf on the 24 rap bars (open with ?skin=icons)
- [x] Phase 2: band rail, instruments as school supplies hitting on the beat (drums pencilled when the beat stops)
- [x] Phase 3: icons on the rest of the song (hook, sung bridge, chopped verse, family lines, clips); 86 icons in all
- [x] Phase 4: stickers on the pads, the beat-lab tracks and Dad's mood line; pad hits pop on the stage
- [x] Phase 5: nag slip with its own icons, shiver from nag level 3, victory pile
- [x] Phase 6: Look switch under How it works (saved on the device), reduced-motion handling
- [ ] Watch the icon look against the playing song and on the real iPhone 12: are the icons on their words, is it smooth (needs the owner's eyes and ears)
- [x] Which look Julia sees first: icons (owner said to pick one, 28 Dec); classic is under How it works > Look
- [ ] Other family choices in plans/v3-icon-skin/OPEN-QUESTIONS.md, all with working defaults

## Finishing (added 28 Dec, after the owner said: complete the plan, add anything missing)

- [x] Icon look tidy-up: victory pile capped at 12 and dimmer, pops kept clear of the band row, laptop-width layout and reduced motion looked at
- [x] Icon timing nudge under How it works (Earlier / Later in 20 ms steps, saved on the device; not yet judged by ear)
- [x] Voice push: six takes for the 23 weakest lines, exact words first, then the closest voice. Rap bars now 0.75-0.84 voice match (were 0.71-0.84), Lisa 0.62-0.64 (was 0.51-0.62); "Your dad is proud of you" replaces a line the model kept getting wrong
- [x] Audio rebuilt with the better takes and published (version 17)

## Version 4: interface and code refactor (28 Dec; owner: "rearrange the screens", keep it fun, phone niceties, both phone and laptop)

Research done: every screen audited, code reviewed, phone music-app practice looked up.

- [x] Bugs found by the review: stale deadline that stops the song at once, possible reload loop on publish, vocals stuck quiet after jumping during a nag, loading that can hang, saved data that can break the app, victory not triggering in three cases
- [x] Code split into modules (util, clock, lyrics, homework, panels, phone); dead code and the 20 unused audio files removed
- [x] Phone niceties written: sound with the ringer switch off, screen stays awake while playing, "Tap to bring Dad back", lock-screen play/pause (none of it tried on a real iPhone yet)
- [x] New functions: drag to jump with section names, Make it stop rewinds, Nag me now, voice/band mix, +10 minutes, share link and share-a-beat link, style remembered, pictures offset by the output delay, a new Dad excuse per ticked task, a streak count
- [x] Screens rearranged from the audit: tasks and all 12 pads fit the first phone screen, first tap says what it plays, beat lab is two rows of 8 on the phone with Play my beat, tap-the-clock countdown, undo on delete, Settings block, Victory style button, laptop layout with Space to play
- [x] Silent runs in both looks, published as version 19
- [ ] Owner tries it on the iPhone: ringer off, lock the screen, take a call, switch apps; in Safari's shorter window the pad effects start under the tab bar

## Version 5: design pass, "Her desk, Dad's red pen" (28 Dec; owner: the GUI was not researched and improved enough)

Research done: a design-lead critique of every screen with one concept, what makes character apps and music toys feel alive, and how to make controls feel like objects on an iPhone without hurting the audio.

- [x] Materials and shared controls: blue cutting mat, the yellow pad as a real sheet, Play as a rubber stamp, ruler, eraser, cassettes for the styles, paper index tabs; red only where Dad has been
- [x] Homework tab: desk clock, Dad's taped photo with red-pen mood, ruled add line, first run, A+ victory stamp (phone and laptop)
- [x] Pads, Beat lab (answer sheet with pencil bubbles and a highlighter playhead), How it works (index cards and tape strips)
- [x] Feel: staged tick with a climbing chime, Dad nods and blinks, hold-to-finish on the last task with a drum roll, press and release on every control, nags that do not repeat, short hints that go away, hidden beats
- [x] Before and after shown to the owner; published as version 21
- [ ] Owner's verdict, and the iPhone: in Safari's shorter window some bottom controls sit behind the tabs; VoiceOver may need a hold on the last task; none of the new sounds (chime, drum roll) has been heard
