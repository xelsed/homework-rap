# Icon vocabulary

Which word gets which icon, for every line in the song, and what each icon looks like. This is the content of the proposed `icons/map.json` and the drawing brief for `icons/src/*.txt`. See [PLAN.md](PLAN.md) for how they are used.

**How to read the tables**

- **Icon ids** are in `code type`. An id followed by `+ mod-no` means the icon with the "no" overlay drawn on top.
- **The number in brackets** is the 16th of the line the word lands on, counting from the line's bar line. One-bar rap lines run 0 to 15, two-bar sung lines 0 to 31. These are prototype numbers from a read-only run of the existing tools. They will be re-measured in phase 0, and a few will move by one syllable (the plan explains why). Clips and spoken lines are not on the grid and show no number.
- **Drawing notes** describe an icon the first time it appears. Colours are the dad-rap inks: dark (navy), red, yellow, cream. Other styles recolour them. Each icon fits a 14 by 14 pixel box. "Second frame" means the one extra drawing an icon may have.
- **Family** in bold marks an icon the family should choose or confirm. They are collected at the end.
- Each line gets one to three icons. Where a line has more than three picturable words, the rhyme word and the funniest word win.

Two entries in the manifest have on-screen text but are not lyrics and get no icons: `raw_m3` and `ref_dad`, the labels of two "How it works" examples.

## 1. Every lyric line, in song order

### Intro

| Id | Line | Word and icon | Drawing note |
|---|---|---|---|
| `clip_coming` | Coming at you! | Coming: `dad` | The stage's Dad as a head: yellow cap with a brim, cream face, dark glasses, open mouth. Grows from single to double size during the clip, as the curtains part behind |
| `clip_rock` | You gotta rock! | rock: `rock-hand` | Cream fist, index and little finger up, thumb across, dark cuff |
| `clip_usaco` | You've got the USACO competition! | USACO: `cow`<br>competition: `trophy` | `cow`: cow's face front-on, cream with two dark patches, red muzzle, small ears. USACO problems star a cow. **Family: confirm she will get it.**<br>`trophy`: the stage's trophy shrunk: yellow cup, two handles, cream shine, red base |
| `clip_homework` | Homework! | Homework: `homework` | The living book from the stage: red cover, two cream eyes, a row of cream teeth. Second frame: mouth open |
| `clip_do` | Do. | Do: `stamp-do` | Rubber stamp side-on: dark handle, red block. Second frame: pressed flat with "DO" printed under it. In the intro it slams three times, on 16ths 10, 12 and 14 |
| `clip_dohomework` | Do your homework! | Do: `stamp-do`<br>homework: `homework` | As above |

### Verse 1, Dad sings

| Id | Line | Word and icon | Drawing note |
|---|---|---|---|
| `m1` | I don't want to sing, but I've got to motivate you | sing: `note` + `mod-no` (10)<br>motivate: `megaphone` (23)<br>you: `you` (28) | `note`: one eighth note, dark head and stem, cream highlight.<br>`mod-no`: overlay, a red circle with a diagonal bar.<br>`megaphone`: cone pointing right, red body, cream rim, three sound arcs. Second frame: longer arcs.<br>`you`: hoodie robot head as in the postcards: dark hood, cream face plate, two yellow eyes. **Family: a hoodie robot, or a pointing hand?** |
| `m2` | I don't want to sing, but what I have to say sounds true | sing: `note` + `mod-no` (8)<br>say: `speech` (22)<br>true: `check` (28) | `speech`: cream speech bubble, tail bottom left, three dark dots.<br>`check`: thick yellow tick on a cream tile |
| `m3` | If you don't do your work, you're going to think I'm a jerk | work: `work` + `mod-no` (8)<br>think: `think` (16)<br>jerk: `grump` (20) | `work`: cream page with four ruled lines and a yellow pencil across the corner.<br>`think`: cream cloud bubble trailing three shrinking circles.<br>`grump`: small storm cloud with slanted brows, a zigzag mouth and one yellow bolt. **Family: a storm cloud, or a grumpy Dad?** |
| `m4` | But I'm just trying to help you get things done and rise to the top | help: `lifebuoy` (8)<br>done: `done` (19)<br>top: `summit` (28) | `lifebuoy`: ring in red and cream quarters.<br>`done`: the `work` page with a big yellow tick across it.<br>`summit`: mountain peak, cream snow cap, red flag on top |

### Hook

| Id | Line | Word and icon | Drawing note |
|---|---|---|---|
| `v_smitha` | So do your work for Smitha! | work: `work` (5)<br>Smitha: `tutor` (10) | `tutor`: red apple with stem and leaf, wearing a flat dark graduation cap with a yellow tassel. An object, not a person. **Family: choose the tutor's symbol.** |
| `clip_do`, `clip_dohomework` | Do. Do. Do your homework! | as in the intro | Three stamps on 16ths 0, 2 and 4, then the book |
| `clip_getaway` | Get away from me! | Get away: `door` | Bedroom door with a cream sign marked with an X. Second frame: shut, with slam lines. **Family: is a slammed door the right joke for this clip?** |

### Rap verse 1, AI Dad

| Id | Line | Word and icon | Drawing note |
|---|---|---|---|
| `l1` | Yo Julia, put the phone down | Julia: `you` (5)<br>phone: `phone` (10), tipping over on "down" (12) | `phone`: upright phone, dark body, cream screen, two yellow app dots. Second frame: lying face down |
| `l2` | Dad's on the mic and he's back in town | Dad's: `dad` (0)<br>mic: `mic` (4) | `mic`: the stage's microphone: yellow ball head, cream highlight, dark grip, red band |
| `l3` | Bronze division's coming up fast | Bronze: `medal-b` (4)<br>fast: `rocket` (12) | `medal-b`: red ribbon in a V, yellow disc, dark letter B. Four inks cannot show bronze, so the letter does.<br>`rocket`: tilted 45 degrees, cream body, red fins and nose, yellow flame. Second frame: longer flame |
| `l4` | Every test case, you gotta pass | test: `tests` (7)<br>pass: `check` (12) | `tests`: two rows of three small boxes, like the USACO results grid: four ticked, two crossed. Second frame, shown on "pass": all six ticked |
| `l5` | Smitha's coming in an hour flat | Smitha's: `tutor` (2)<br>hour: `clock` (9) | `clock`: cream face, dark rim, hands at twelve and three. Second frame: minute hand at six. Alternating the two makes it sweep |
| `l6` | No more snacks, no more group chat | snacks: `snack` + `mod-no` (6)<br>chat: `chat` + `mod-no` (12) | `snack`: crinkled chip bag, red with a yellow stripe, corner torn. **Family: her real snack would be funnier.**<br>`chat`: two overlapping bubbles, cream in front with three dots, yellow behind |
| `l7` | Max and Jacob, they can wait | Max: `friend-a` (4)<br>Jacob: `friend-b` (7)<br>wait: `hourglass` (12) | `friend-a`: small square robot head, one antenna.<br>`friend-b`: small round robot head, two antennae.<br>**Family: who are Max and Jacob? Friends, brothers, pets? That decides both.**<br>`hourglass`: dark frame, cream glass, yellow sand. Second frame: sand lower |
| `l8` | Fix your bugs, it's getting late | bugs: `bug` (7)<br>late: `moon` (12) | `bug`: beetle from above, red shell, cream centre line, six thin legs, two antennae. Second frame: legs shifted.<br>`moon`: yellow crescent with two cream stars |
| `clip_jesus` | (no text; ad-lib after `l3`) | whole clip: `bang` | Yellow starburst with a dark exclamation mark. Neutral on purpose |
| `clip_smeetha` | Smeethaaa! (ad-lib after `l5`) | whole clip: `megaphone` | As `m1` |
| `clip_no` | No, Jacob! (ad-lib after `l7`) | No: `stop` | Red octagon with a cream raised palm |

Ad-libs play at half volume on the last 16th of the bar. Their icons are drawn small and pencilled, above the shelf, and never take a slot.

### Verse 2, Dad sings

| Id | Line | Word and icon | Drawing note |
|---|---|---|---|
| `m5` | If you fall behind, I'll push you forward | behind: `turtle` (4)<br>push: `truck` (10)<br>forward: `ffwd` (13) | `turtle`: the canal-postcard turtle side-on: red domed shell with yellow plates, cream head and feet. **Family: is the turtle fair game for "fall behind"?**<br>`truck`: the lifted pickup from the postcard: dark body, two big wheels with cream hubs, yellow roof lights. It arrives behind the turtle.<br>`ffwd`: two yellow triangles pointing right |
| `m6` | But in the end, you've got to carry your own mental weight | carry: `backpack` (16)<br>mental: `brain` (24)<br>weight: `dumbbell` (28) | `backpack`: red pack, yellow pocket, cream zip, two dark straps.<br>`brain`: cream two-lobed shape with red folds.<br>`dumbbell`: dark bar, two chunky red weights |
| `m7` | There's no time to debate this silly song | time: `clock` + `mod-no` (12)<br>debate: `debate` (15)<br>song: `silly-note` (28) | `debate`: two bubbles facing each other, one cream, one yellow, a dark zigzag between.<br>`silly-note`: the `note` with two googly eyes and a red tongue |
| `m8` | Instead you've got to solve the mathematics you've got wrong | solve: `pencil` (15)<br>mathematics: `math` (18)<br>wrong: `cross` (28) | `pencil`: the stage's pencil at 45 degrees: yellow barrel, red eraser, dark tip.<br>`math`: two by two grid of calculator keys: plus, minus, times, divide.<br>`cross`: thick red X on a cream tile, the partner of `check` |

### Breakdown

| Id | Line | Word and icon | Drawing note |
|---|---|---|---|
| `clip_smeethalong` | SMEEEEETHAAAAAAA | whole clip: `megaphone`, then `tutor` | Held for two bars. The app draws the sound arcs growing across the shelf for as long as the yell lasts |
| `clip_paris` | She's gonna go to Paris | go: `plane`<br>Paris: `eiffel` | `plane`: the check-in postcard's plane climbing to the right, dark body, cream windows.<br>`eiffel`: tower outline, splayed legs, two cross bars, yellow light on top |
| `clip_faith` | I have faith | faith: `heart` | Red heart with a cream highlight top left |

### Rap verse 2, AI Dad

| Id | Line | Word and icon | Drawing note |
|---|---|---|---|
| `l9` | Check your loops and check them twice | loops: `loop` (6)<br>twice: `check` + `mod-x2` (12) | `loop`: circular arrow, yellow, arrowhead top right. Second frame: a quarter turn on.<br>`mod-x2`: overlay badge, dark "x2" on a yellow tab, bottom right |
| `l10` | Off by one? Take my advice | Off by one: `off-by-one` (3)<br>advice: `bulb` (12) | `off-by-one`: a row of four cream array boxes and a red arrow pointing at an empty fifth, drawn dashed.<br>`bulb`: yellow light bulb, dark screw base, three short rays |
| `l11` | AI solves it fast, that's true | AI: `ai` (3)<br>fast: `rocket` (8)<br>true: `check` (12) | `ai`: the stage's robot head: cream box, dark visor with two yellow eyes, antenna with a red tip |
| `l12` | But the AI isn't you | AI: `ai` (3)<br>isn't: `not-equal` (7)<br>you: `you` (10) | `not-equal`: two thick yellow bars with a dark slash through them, the "not equal" sign |
| `l13` | Stop the scrolling, hit the books | Stop: `stop` (4)<br>scrolling: `phone-scroll` (6)<br>books: `books` (12) | `phone-scroll`: the `phone` with three text lines and a cream thumb. Second frame: the lines two pixels higher.<br>`books`: stack of three, red, yellow and red spines, cream page edges, slightly askew |
| `l14` | Your dad's a rapper. How's that look? | rapper: `dad-rapper` (5)<br>look: `eyes` (12) | `dad-rapper`: `dad` with the cap turned sideways and a yellow chain, as trap-style Dad wears on stage.<br>`eyes`: two big cream eyes, dark pupils looking left, raised brows |
| `l15` | Do the work and I'll end this song | work: `work` (5)<br>song: `stop-song` (12) | `stop-song`: a beamed pair of notes beside a red stop square |
| `l16` | Or I'll keep rapping all night long | rapping: `mic` (4)<br>night: `moon` (10) | As above |
| `clip_faith` | I have faith (ad-lib after `l12`) | faith: `heart` | As above |
| `clip_quicksilver` | Read Quicksilver! (ad-lib after `l13`) | Quicksilver: `book-thick` | A book thicker than it is tall: dark cover, yellow letter Q, red ribbon bookmark. **Family: confirm the cover idea.** |
| `clip_getaway` | Get away from me! (the bar where the beat stops) | Get away: `door` | As in the hook. Here it gets the full shelf to itself |
| `clip_usaco` | You've got the USACO competition! (after a scratch) | USACO: `cow`<br>competition: `trophy` | As in the intro |

### Verse 3, Dad sings

| Id | Line | Word and icon | Drawing note |
|---|---|---|---|
| `m9` | Do your work so your daddy doesn't have to be a jerk | work: `work` (12)<br>daddy: `dad` (17)<br>jerk: `grump` + `mod-no` (28) | As above |
| `m10` | Solve those proofs faster than the AI | proofs: `proof` (13)<br>faster: `rocket` (22)<br>AI: `ai` (27) | `proof`: cream page with three dots (the "therefore" sign) and a solid square, the end-of-proof mark, bottom right |
| `m11` | It's coming for you, but you're gonna compute | coming: `ai` (12), growing<br>you: `you` (16)<br>compute: `chip` (26) | `chip`: dark square chip, cream centre, yellow pins on all four sides |
| `m12` | And you're gonna show the world at the USACO competition | world: `globe` (10)<br>USACO: `cow` (16)<br>competition: `trophy` (19) | `globe`: cream circle, red continents, dark tilted stand |
| `w1` | So do your work for Smitha, finish your problem sets | work: `work` (8)<br>Smitha: `tutor` (13)<br>problem sets: `problem-set` (23) | `problem-set`: three stacked pages, offset, the top one numbered 1, 2, 3 down the margin |
| `w2` | Get everything done or it'll be too late | done: `done` (7)<br>late: `alarm` (20) | `alarm`: the `clock` with two yellow bells and feet. Second frame: shifted one pixel, with shake lines |
| `w3` | And this isn't things we can debate | debate: `debate` + `mod-no` (16) | As above |
| `q1` | I don't mean to be a jerk, but when you're done it's gonna irk you that you gotta read Quicksilver | done: `done` (14)<br>irk: `irk` (18)<br>Quicksilver: `book-thick` (26) | `irk`: red four-pointed anger mark with a cream puff of steam |

### Outro

| Id | Line | Word and icon | Drawing note |
|---|---|---|---|
| `clip_beatit` | Beat it. Just beat it. | Beat it: `sneakers` | Pair of running shoes mid-stride, cream with a red stripe. Second frame: feet swapped, a dust puff |
| `clip_max` | Run from Max! | Run: `sneakers`<br>Max: `friend-a` | As above |

### Victory remix

The remix also replays `m4`, `clip_faith`, `m12`, `clip_paris` and `q1`, mapped as above.

| Id | Line | Word and icon | Drawing note |
|---|---|---|---|
| `proud` | Homework complete! Dad is proud of you. Victory remix unlocked. | complete: `done`<br>proud: `heart`<br>unlocked: `unlock` | `unlock`: yellow padlock, dark shackle swung open |
| `win1` | Homework's done, look at you go! | done: `done` (4)<br>you: `you` + `crown` (10)<br>go: `rocket` (12) | `crown`: see the victory table |
| `win2` | Bronze today, gold tomorrow! | Bronze: `medal-b` (0)<br>gold: `medal-g` (7) | `medal-g`: as `medal-b`, with a dark star in place of the letter and four cream sparkle rays |

### Nags, spoken

Shown on the paper slip, timed in plain seconds.

| Id | Line | Word and icon | Drawing note |
|---|---|---|---|
| `n1` | Julia. This is your father speaking. Is the homework done? | Julia: `you`<br>father: `dad`<br>homework: `homework` + `mod-q` | `mod-q`: overlay badge, dark question mark on a cream disc, top right |
| `n2` | I can do this all day. I'm a computer now. I don't get tired. | day: `sun`<br>computer: `ai`<br>tired: `battery` | `sun`: yellow disc, eight short rays.<br>`battery`: upright dark outline with three yellow bars, full |
| `n3` | Reminder: Smitha arrives soon. The problem set does not solve itself. | Reminder: `alarm`<br>Smitha: `tutor`<br>problem set: `problem-set` | As above |
| `n4` | Fun fact: this song stops when the homework is finished. | fact: `bulb`<br>stops: `stop-song`<br>finished: `done` | As above |
| `n5` | I'm not mad. I'm just rapping. | mad: `grump` + `mod-no`<br>rapping: `mic` | As above |
| `n6` | Have you tried reading the problem? Just an idea. | reading: `magnifier`<br>idea: `bulb` | `magnifier`: dark ring, cream glass over three ruled lines, handle to the bottom right |
| `n7` | Max and Jacob finished their homework. Probably. | Max: `friend-a`<br>Jacob: `friend-b`<br>Probably: `done` + `mod-q` | As above |
| `n8` | Your father loves you. Your father also has more verses. | loves: `heart`<br>verses: `scroll` | `scroll`: long cream paper strip, curled at the top, lines of writing, running off the bottom edge |

## 2. Drum and instrument icons

These sit on the band rail. The look follows the app's existing idea that school supplies are the instruments.

| Sound | Icon | Drawing note | On a hit |
|---|---|---|---|
| Kick drum | `kit-kick` | Fat closed textbook lying flat, red cover, cream page block | Second frame: dropped two pixels, a dust line under it |
| Snare (dad rap, trap) | `kit-snare` | Wooden ruler held at an angle, yellow with dark tick marks | Second frame: flat, with two cream snap lines |
| Clap (hyperpop, victory), in the snare's slot | `kit-clap` | Two felt erasers, dark with cream felt, held apart | Second frame: together, with a cream chalk puff |
| Hi-hat | `pencil` | The lyric `pencil`, reused, stood on its eraser | Nods one pixel. It never blinks. Trap drum rolls add tally marks beside it, one stroke per hit, drawn by the app |
| Bass | `kit-bass` | Red rubber band stretched between two dark pins | Second frame: bowed. The app draws it bowed up, level or down by pitch |
| Chord stab (dad rap, hyperpop, victory) | `kit-stab` | Stapler side-on, dark base, red top jaw, open | Second frame: jaw shut |
| Choir (trap). It is the long Smitha yell played as chords | `kit-choir` | Three cream mouths in a row, open | Stays up while the chord holds, nearly a whole bar |
| Melody. The same yell played as a tune, in hook bar 4, the breakdown and four bars of the victory remix | `kit-lead` | School recorder, cream with dark finger holes | The app pops a small note above it at one of five heights by pitch |
| Air horn | `kit-horn` | Horn can: red can, yellow trumpet bell | Second frame: cream blast lines |
| Record scratch | `fx-scratch` | Vinyl record, dark with a yellow label, a cream hand on its edge | Rocks one pixel left and right |
| Crowd | `fx-crowd` | Five raised hands in a row, alternating cream and yellow | Second frame: heights swapped, so they wave |
| Riser (the rising siren before rap verse 2) | `fx-riser` | Hand-crank pencil sharpener, dark body, yellow handle up | Second frame: handle down. The two alternate faster as the riser climbs |

The rail's fifth slot shows one thing at a time, in this order of priority: air horn, riser, scratch, crowd, melody, choir, chord stab.

The quiet mouth-drum layer (cut from Dad's own "D" and "S" sounds) gets no rail icon. An optional `kit-mouth`, a small pair of lips, could label the "Mouth drums" example on the "How it works" tab.

## 3. Pad icons

Stickers on the twelve pads, in grid order. Eleven reuse lyric or kit icons.

| Pad label | Sample | Icon | Note |
|---|---|---|---|
| Homework! | `clip_homework` | `homework` | |
| Do your homework | `clip_dohomework` | `do-homework` | The one pad-only icon: the homework book with DO stamped across its cover. It keeps this pad distinct from "Do." |
| Smeethaaaa | `clip_smeethalong` | `megaphone` | |
| Run from Max | `clip_max` | `sneakers` | |
| Coming at you | `clip_coming` | `dad` | |
| USACO! | `clip_usaco` | `cow` | |
| Get away from me! | `clip_getaway` | `door` | |
| Do. | `clip_do` | `stamp-do` | |
| No Jacob | `clip_no` | `stop` | |
| Read Quicksilver | `clip_quicksilver` | `book-thick` | |
| I have faith | `clip_faith` | `heart` | |
| Air horn | `fx_airhorn` | `kit-horn` | |

Hitting a pad pops its icon at double size in the middle of the stage, on the 16th the sound actually starts.

**Beat-lab tracks** use the same stickers in their headers, and a lit square shows the track's icon in place of a plain fill.

| Track | Sample | Icon |
|---|---|---|
| Homework | `clip_homework` | `homework` |
| Do | `clip_do` | `stamp-do` |
| Get away | `clip_getaway` | `door` |
| Smitha yell | `clip_smeetha` | `megaphone` |
| Smitha synth | `inst_smeetha` | `kit-lead` |
| No | `clip_no` | `stop` |

**Optional, cut first:** icons for the seven pad modes and five effect controls.

| Control | Icon | Drawing note |
|---|---|---|
| Plain | none | |
| Chop | `scissors` | Open scissors, dark blades, red handles |
| Chipmunk | `acorn` | Yellow acorn with a dark cap |
| Monster | `monster` | Round face, one eye, a row of cream teeth |
| Melody | `stairs` | Five steps climbing to the right |
| Backwards | `rewind` | `ffwd` mirrored |
| Scratch | `fx-scratch` | Reused |
| Stutter | `stutter` | Three overlapping copies of the `note` |
| Crush | `crush` | Crumpled paper ball |
| Robot | `ai` | Reused |
| Echo | `echo` | A small mouth and three fading arcs |
| Filter pad | `funnel` | Yellow funnel with a drip |

## 4. Nag-level icons

One sticker beside the mood line on the Homework tab. The five moods are the ones `app.js` already shows as text. All five share the `dad` head; only the mouth and hands change.

| Level | Mood line in the app | Icon | Drawing note |
|---|---|---|---|
| 0 | Dad is warming up | `nag-0` | Dad, eyes closed, small smile, one small note beside him |
| 1 | Dad cleared his throat | `nag-1` | Dad with a fist at his mouth and a cream cough puff |
| 2 | Dad found the chorus | `nag-2` | Dad, mouth wide open, two notes |
| 3 | Dad is doing the hand moves | `nag-3` | Dad with both hands up beside his head and a drop of sweat |
| 4 | Dad is calling your friends | `nag-4` | Dad with a phone at his ear and ringing arcs. **Family: fine to joke about?** |
| done | Dad is proud of you | `rosette` | See the victory table |

On the stage itself the nag level is shown without new art: from level 3 the existing alarm palette cuts in and the shelf icons shiver by one pixel on each beat.

## 5. Victory icons

| Icon | Drawing note | Used for |
|---|---|---|
| `rosette` | First-prize ribbon: yellow pleated disc, a dark 1, two red tails | The mood sticker when every task is ticked. The first thing to land on the victory pile |
| `party` | Party popper: red cone, yellow and cream streamers | Goes off beside every air horn in the remix |
| `crown` | Small yellow crown, three points, red jewels. Drawn six pixels above another icon | Worn by `you` on "look at you go!" |
| `trophy`, `medal-b`, `medal-g`, `done`, `heart`, `unlock`, `rocket`, `lifebuoy`, `summit`, `globe`, `cow`, `plane`, `eiffel` | Reused | The pile. In the remix inked icons are never wiped; they stack |
| `book-thick` | Reused | The last icon of the remix. It lands on top of the pile and squashes it by two pixels: there is still a book to read |

Confetti is the stage's existing confetti. Sparkles are drawn by the app. Neither needs art.

## 6. Overlays

| Icon | Drawing note | Used on |
|---|---|---|
| `mod-no` | Red circle with a diagonal bar, centre left clear so the icon shows through | sing, work, snacks, chat, time, jerk, debate, mad |
| `mod-x2` | Dark "x2" on a yellow tab, bottom right | twice |
| `mod-q` | Dark question mark on a cream disc, top right | "Is the homework done?", "Probably." |

## 7. Drawn by the app, no art needed

The pencilled state of any icon. The pop to double size. Tally marks for hi-hat rolls. The megaphone's growing arcs. The melody note and its height. The rubber band's bow by pitch. The nag slip. The one-pixel shiver. Hyperpop after-images. Victory sparkles.

## 8. Roll-call

95 icons, in the order they would be drawn.

| Phase | Count | Icons |
|---|---|---|
| 1. Rap verses | 31 | `you` `phone` `dad` `mic` `medal-b` `rocket` `tests` `check` `tutor` `clock` `snack` `chat` `mod-no` `friend-a` `friend-b` `hourglass` `bug` `moon` `loop` `mod-x2` `off-by-one` `bulb` `ai` `not-equal` `stop` `phone-scroll` `books` `dad-rapper` `eyes` `work` `stop-song` |
| 2. Band rail | 12 | `kit-kick` `kit-snare` `kit-clap` `pencil` `kit-bass` `kit-stab` `kit-choir` `kit-lead` `kit-horn` `fx-scratch` `fx-crowd` `fx-riser` |
| 3. The whole song | 36 | `rock-hand` `cow` `trophy` `homework` `stamp-do` `note` `megaphone` `speech` `think` `grump` `lifebuoy` `done` `summit` `door` `bang` `turtle` `truck` `ffwd` `backpack` `brain` `dumbbell` `debate` `silly-note` `math` `cross` `plane` `eiffel` `heart` `proof` `chip` `globe` `problem-set` `alarm` `irk` `book-thick` `sneakers` |
| 4. Pads | 1 | `do-homework` |
| 5. Nags and victory | 15 | `sun` `battery` `magnifier` `scroll` `unlock` `medal-g` `mod-q` `nag-0` `nag-1` `nag-2` `nag-3` `nag-4` `rosette` `party` `crown` |
| Optional | 10 | `kit-mouth` `scissors` `acorn` `monster` `stairs` `rewind` `stutter` `crush` `echo` `funnel` |

Twenty-two icons have a second frame: `homework` `stamp-do` `megaphone` `door` `phone` `rocket` `tests` `clock` `hourglass` `bug` `loop` `phone-scroll` `alarm` `sneakers` `kit-kick` `kit-snare` `kit-clap` `kit-bass` `kit-stab` `kit-horn` `fx-crowd` `fx-riser`.

Eight icons already exist as drawings in `stage.js` and only need shrinking: `dad`, `mic`, `ai`, `homework`, `pencil`, `note`, `trophy`, `turtle`. Three more come from the postcards: `truck`, `plane` and `you` (the hoodie robot).

## 9. Needs the family's input

| Icon | Used for | Question | Default if nobody answers |
|---|---|---|---|
| `tutor` | Smitha, 5 lines | What stands for the tutor? It must be an object or a robot, not a likeness | Apple in a graduation cap |
| `friend-a`, `friend-b` | Max and Jacob, 3 lines | Who are they: friends, brothers, pets? | Two small robots, one square, one round |
| `you` | Julia, 6 lines | A hoodie robot like the postcard team, or a pointing hand? | Hoodie robot |
| `snack` | "No more snacks" | What does she actually eat while not doing homework? | Chip bag |
| `cow` | USACO, 2 lines and a pad | Will she get the cow at once? | Yes, use it |
| `grump` | "jerk" and "mad", 3 lines | Dad calls himself a jerk. Storm cloud, or a grumpy version of the Dad head? | Storm cloud |
| `door` | "Get away from me!": the hook, the bar where the beat stops, a pad and a beat-lab track | Whose voice is this clip, and is a slammed bedroom door funny or sore? | Door |
| `turtle` | "fall behind" | Is the turtle from the canal photo fair game as the slow one? | Yes, use it |
| `book-thick` | Quicksilver: `q1`, an ad-lib, the end of the victory remix and a pad | A very thick book with a Q: right idea? | Yes |
| `nag-4` | "Dad is calling your friends" | Fine to joke about? | Yes |

The same questions, with their options, are in [OPEN-QUESTIONS.md](OPEN-QUESTIONS.md) as questions 2 and 4.
