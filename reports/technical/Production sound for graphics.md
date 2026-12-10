# Make every graphic sound hand-designed

*Decision report, 9 December 2026. Reading time: about 15 to 20 minutes.*

## 1. The short answer

**Build a hybrid of three parts.**

1. **A fixed in-house sound kit.** Make it once: about 8 to 12 sound *roles* (pop, tick, swish, whoosh, hit, riser, draw texture, landing ding, and so on), with several takes of each. Fill it from free or buy-once libraries plus a batch of Stable Audio 3 sounds made on your own GPU. Run the batch through automatic checks, then pick the keepers yourself in a screen like the Music lab. A *take* is one version of a sound. A *role* is the job the sound does.
2. **Graphics that report their own timing.** Give the Remotion components a small set of shared animation building blocks (`<Appear>`, `<CountUp>`, `<DrawLine>`, `<ListBuild>`, `<Transition>`). Each block moves the element and also emits a *cue* (frame, kind, importance, position) in the same step. An LLM "sound spotter" only covers components that don't use the blocks, and the current beats are the last fallback.
3. **A rule-based cue planner and a proper mix in the backend.** Python code decides which cues get a sound and which stay silent. It then picks a take from the right role without repeating the last one, adds small pitch and level changes, and lines the sound up with the motion. FFmpeg then turns the sound effects down under the voice, cuts the frequencies where speech lives, and brings the final mix to YouTube loudness.

**Skip** generating sounds per render, "video-to-audio" AI foley, and library subscriptions. A commissioned signature set is optional, for later.

This is what pros do by hand. Consumer tools that do it automatically, such as Opus Clip's Auto SFX, work the same way: a curated library, deliberately skipped moments and editable cue blocks ([Opus Clip help](https://help.opus.pro/docs/article/auto-sfx.md)).

**Facts versus judgment.** The sync tolerances, the model limits, the licence terms and the YouTube loudness target in this report are sourced facts. Most of the numbers in the rule sheet (section 7) are practitioner rules of thumb or my own starting values, and they are labelled as such. Nobody has published a "sounds per minute" figure for pro explainer channels.

## 2. Why today's sound feels monotonous and irritating

The app plays **one AI-made "graphic" sound at the first frame of every graphic**, plus one "evidence" sound at every evidence moment. With `graphic_beat_sounds` turned on, the same file also plays 6 dB softer on every beat. That design hits almost every item on the pros' list of mistakes:

- **One file everywhere.** "Repeating one sound everywhere feels cheap" and "generic sweep applied to every cut" top the mistake lists ([Sonilo](https://sonilo.com/ai-music/whoosh-sound-effect-guide); [Videohead](https://www.videohead.io/resources/motion-sfx-for-overlays)). The ear learns the file after two or three plays.
- **The wrong kind of sound.** A whoosh suits a transition. A number counting up, an icon popping in and a line drawing each need a different sound. Pros match the sound's energy and type to the motion ([Videohead](https://www.videohead.io/resources/motion-sfx-for-overlays)).
- **Sounds tied to the wrong moment.** The loudest point already lines up with the graphic's first frame, so it is not late against the graphic's start. But the graphic's start is often not when the thing moves: a card may slide in at frame 40 or a counter may run from frame 60 to 120. Pros warn that a sound "will very easily sound out of place if [it doesn't] match the timing of exactly what you're seeing" ([School of Motion with Sono Sanctus](https://schoolofmotion.com/blog/sono-sanctus-podcast-podcast)).
- **Too many sounds of one weight.** Pros use "one dominant sound per beat, not one per element" and keep repeated elements silent ([Videohead](https://www.videohead.io/resources/motion-sfx-for-overlays)). The per-beat repeats break both rules.
- **No variation.** Pros use 3 to 5 or more takes per frequent sound and never play the same one twice in a row ([Unity Audio Random Container](https://docs.unity3d.com/Manual/AudioRandomContainer-UI.html)).
- **An uncontrolled source.** Each project rolls the dice on a fresh AI generation. The checks catch broken takes, not unsuitable ones.
- **No room made for the voice.** Effects are not turned down under the narration, and nothing cuts the 2 to 4 kHz range where speech clarity lives ([Fiveable: dialogue mixing](https://library.fiveable.me/sound-design/unit-8/dialogue-mixing-processing-clarity/study-guide/nSoJGnAWJBITslMR)). A tick can mask a consonant ([Videohead](https://www.videohead.io/resources/motion-sfx-for-overlays)).
- **The 1.5 s gap rule is a blunt tool.** It blocks the fast sequences that pros do sound, such as a list building item by item or a counter ticking. It also does nothing about the real problem, which is a constant stream of sounds of one weight.

## 3. Three separate problems: when, which, and how loud

It helps to split the job into three parts. Each part can be fixed on its own.

**WHEN and WHERE (spotting and timing).** *Spotting* is the sound designer's word for deciding which moments get a sound. You need the exact frame of each motion and its type (pop-in, slide, count, draw), plus a rule for which ones deserve a sound. Today only the beats are known. The real motion frames exist only inside each component's code.

**WHICH sound (the source).** You need a set of sounds that fit each type of motion, sound like one family, and have enough takes to avoid repetition. Today there is one AI file per project.

**HOW it is mixed.** The sound must sit under the voice, never cover a word, and land at the right loudness for YouTube. Today FFmpeg applies a fixed gain with no ducking (automatically turning sounds down while the voice speaks) and no EQ (cutting or boosting chosen frequency ranges).

The options below cover the source first, then timing, then mixing.

## 4. The options

### Sources: where the sounds come from

#### A. Improve today's approach: more AI roles per project

**What it is.** Keep generating per project with Stable Audio 3. Instead of one graphic sound, make 6 to 8 roles (pop, tick, swish, whoosh, hit, riser), each with 3 to 5 takes, from prompts based on the Story Bible tone.

- **Pros:** Uses everything already built (generation, takes, checks, owner selection). Each project gets a sound palette tuned to its tone.
- **Cons:** Every project is a fresh quality lottery, and you have to review 20 to 40 sounds per project. AI models are least reliable on exactly the short, sharp, "electronic" sounds that motion graphics need. One review found ElevenLabs "seemed to struggle more with electronic sounds" and made weak pops ([Tom's Guide](https://tomsguide.com/ai/i-just-got-early-access-to-elevenlabs-ai-sound-effect-generator-heres-what-it-can-do), 2024, older). How well Stable Audio 3 handles a sharp *transient* (the instant click or hit at the very start of a sound) is unconfirmed. And it does nothing for timing.
- **Complexity:** Low to Medium. Mostly new role prompts and checks, and a bigger selection screen.
- **Cost:** GPU time only.
- **Verdict:** A fair stepping stone, but per-project review work never ends. Fold this into option C instead.

#### B. Curated in-house kit from free or buy-once libraries

**What it is.** Collect a few hundred professionally made sounds once. Trim and level them, tag each with role, energy and length, and let code pick from them.

**Clean sources:**

- **Kenney** Interface Sounds: 100 CC0 files (public domain, no credit needed), already level-matched ([Kenney](https://kenney.nl/assets/interface-sounds)).
- **Sonniss GDC 2026** bundle: free, 347+ pro WAV files. Third-party summaries say royalty-free for life with no credit needed, but the official licence page was not read ([Bedroom Producers Blog](https://bedroomproducersblog.com/2026/03/16/sonniss-gdc-2026-bundle/)).
- **Freesound** filtered to CC0 through its API ([Freesound API](https://freesound.org/docs/api/resources_apiv2.html)).
- **Buy-once packs** such as BOOM Library THE INTERFACE, listed at $189 ([Adorama](https://www.adorama.com/bby1134188.html)), or CASUAL UI (3,745 sounds in 660 files, named to UCS) ([Adorama](https://www.adorama.com/bby1143472.html)). *UCS* (Universal Category System) is a free naming standard for sound files that code can read to find a category ([UCS](https://universalcategorysystem.com/)). BOOM's licence is a one-time, perpetual, single-person "media license" ([BOOM terms](https://www.boomlibrary.com/?p=480427)).
- **Soundsnap** downloads "remain licensed" after you stop paying ([Soundsnap licence](https://www.soundsnap.com/licence)).

**Avoid subscriptions for this.** Artlist, Epidemic, Envato and Soundly cover only videos published *while you pay*. After you cancel, new videos are not covered ([Artlist Pro licence 2026](https://help-center.artlist.io/media/w5mglb2w/current-pro-license-permitting-assets-in-ai-clean-01042026.pdf); [Epidemic Creator plan](https://www.epidemicsound.com/our-plans/creator-plan/); [Envato](https://elements.envato.com/llm-info)). Artlist also bans downloading "by any automatic means" and using assets as "tools" or "templates". Envato needs each item registered per project. Pixabay carries Content ID claim risk because it does not check uploads ([Freesound forum](https://freesound.org/forum/legal-help-and-attribution-questions/41930)).

- **Pros:** Pro quality, especially for clicks, pops and ticks with clean transients. The same input gives the same output, so renders are repeatable. Licences are clear, with no per-video cost.
- **Cons:** Real curation work. Packs hold about 5 to 6 sounds per file, so they need slicing, trimming and level-matching. Other creators use the same sounds, so the kit is less distinctive. **The kit must stay private to your channel:** almost every licence forbids redistribution, which matters if the app ever becomes a product for other creators.
- **Complexity:** Medium. A few days to collect, slice, tag and level-match, plus a manifest file that records source and licence per sound.
- **Cost:** $0 for CC0 and Sonniss. About $150 to $250 one-time if you add one buy-once pack.
- **Verdict:** Yes. This is the backbone for short UI-type sounds.

#### C. AI library made once, filtered, then curated by you

**What it is.** Run one large offline batch: hundreds of candidates across all roles, many prompts and many *seeds* (the random starting number, which makes a result repeatable). Use Stable Audio 3 on your own GPU, and optionally ElevenLabs. Filter automatically, keep the best few per role, and pick the final takes yourself in a Music-lab-style screen. After that the library works exactly like the kit in B.

**Tools:**

- **Stable Audio 3 Small-SFX** is a dedicated sound-effect model. It supports seeds and variable length, needs about 8 steps, and takes under 2 s per sound on an H200 ([Stability research](https://stability.ai/research/stable-audio-3); [fal API](https://fal.ai/models/fal-ai/stable-audio-3/small/sfx/audio-to-audio/api)).
- **Audio-to-audio** variation: take one sound you like and set `init_noise_level` low ("lower keeps more of the source") to make cousins of it ([SA3 prompt guide](https://stability.ai/guides/stable-audio-3-prompt-guide)).
- **ElevenLabs** costs about $0.002 per second, so 1,000 one-second candidates cost roughly $2. But its minimum length is 0.5 s, it has no seed, and commercial use needs a paid tier ([ElevenLabs API](https://elevenlabs.io/docs/api-reference/text-to-sound-effects/convert); [pricing](https://elevenlabs.io/pricing/api)).

**Automatic filters.** Reuse today's checks (starts at once, one loudest moment, no clipping) and add four more:

- a sharp-attack check for pops and ticks;
- a "no musical pitch, no speech" check for whooshes and hits;
- a duration fit;
- a ranking by *CLAP*, an AI score for how well a sound matches its text.

CLAP only roughly agrees with human ears ([Human-CLAP](https://arxiv.org/html/2506.23553v3)), so use it to shortlist, not to decide.

- **Pros:** The sounds are unique to your channel. Cheap, and it uses your existing GPU, generation and selection code. Easy to top up a role later. Each kit can lean toward a style (soft paper, glassy digital).
- **Cons:** It costs your listening time once. AI may still fail on very short, crisp sounds, so B covers those. Stable Audio 3 is reported as allowed for commercial use, but **the exact revenue threshold in its Community Licence was not confirmed** ([GameBusiness.jp](https://www.gamebusiness.jp/article/2026/05/21/27005.html)). Check it before relying on it.
- **Complexity:** Medium. A batch job, extra filters and a library curation screen, mostly adapted from the Music lab.
- **Cost:** GPU time. A few dollars if you use ElevenLabs.
- **Verdict:** Yes. Use it for whooshes, air, textures and impacts, and anywhere you want a distinctive sound.

#### D. AI generation per render or per event

**What it is.** Generate a fresh sound for every cue at render time.

- **Pros:** Unlimited variety in theory.
- **Cons:** No human ever hears a sound before viewers do, so the "sometimes irritating" sounds come back. Renders can't be repeated: ElevenLabs has no seed. Take-to-take quality "can vary significantly" ([Tom's Guide](https://tomsguide.com/ai/i-just-got-early-access-to-elevenlabs-ai-sound-effect-generator-heres-what-it-can-do)). It is slower and adds a failure point to every render.
- **Complexity:** Medium.
- **Cost:** GPU or API cost on every video.
- **Verdict:** No. Generate once, curate, then reuse.

#### E. Video-to-audio AI foley on the rendered graphic

**What it is.** Models such as MMAudio or HunyuanVideo-Foley watch the rendered video and invent matching sound. *Foley* is sound made to match on-screen action.

- **Pros:** Needs no timing data at all.
- **Cons:** Their sync error averages about **0.5 to 0.9 seconds** on their own benchmarks (HunyuanVideo-Foley 0.54 to 0.74, MMAudio 0.56 to 0.80) ([HunyuanVideo-Foley](https://github.com/Tencent-Hunyuan/HunyuanVideo-Foley)). A pop needs to land within about one frame (33 ms). They are trained on real-world footage, and no test on motion graphics exists. A growing bar has no "real" sound, so they tend to produce music-like or speech-like noise. MMAudio lists that as a known failure, and its weights are non-commercial ([MMAudio](https://github.com/hkchengrex/MMAudio)). HunyuanVideo-Foley needs 16 to 20 GB of VRAM.
- **Complexity:** High.
- **Cost:** Heavy GPU use.
- **Verdict:** No. Your code already knows the exact frames, which beats guessing from pixels.

#### F. Procedural synthesis in code

**What it is.** Build sounds from code (oscillators, filtered noise, envelopes) at render time, with settings taken straight from the animation. For example: whoosh length equals slide duration, tick spacing equals the counter's speed, and a riser's end pitch follows the bar's height. A good whoosh is "noise, a resonant filter and stereo delay", with the filter sweeping over time ([MusicRadar](https://musicradar.com/tuition/tech/how-to-create-custom-sweeps-and-fx-using-noise-611502)).

- **Pros:** Perfect timing, any length, fully repeatable, free and licence-clean. It is the only option where the sound truly follows the motion (a counter roll that speeds up and stops exactly on the last digit).
- **Cons:** Raw game-style generators (sfxr, ZzFX) sound "gamey". Good patches take sound-design skill. Research rates procedural sound below real samples for realistic sounds ([arXiv 2303.02396](https://arxiv.org/pdf/2303.02396)).
- **Complexity:** Medium. Each good patch is its own small design job.
- **Cost:** Free.
- **Verdict:** Later, and only as a layer. Use it for counter rolls, tick streams, risers and line-draw textures, where a clean synthetic sound is expected anyway.

#### G. Commission a custom kit from a sound designer

**What it is.** Pay a freelancer to design your channel's signature sounds.

- **Pros:** A real sonic identity, made to your spec: variations, trimmed starts, matched loudness, UCS names, full rights, and a warranty against third-party library material (which also lowers Content ID risk).
- **Cons:** Cost and turnaround. The rate is about **$20 to $100 per sound** ([ElevenLabs blog](https://elevenlabs.io/blog/how-much-do-video-game-sound-effects-cost); [Fiverr](https://www.fiverr.com/beatscribe/create-a-video-game-sound-effect-or-sfx)). A full 50 to 200 sound kit would cost about $750 to $20,000. Nobody publishes a fixed "kit" price.
- **Complexity:** Low for you (writing the brief), but slow.
- **Cost:** For a small signature set of 10 to 30 sounds with 3 to 5 variations each, about **$400 to $2,250** at mid-tier rates. That is my estimate from the per-sound rates.
- **Verdict:** Optional, once the channel earns enough. It is not needed to sound professional.

### Timing: how the app knows when things happen

#### W1. Beats only (today)

**What it is.** Use each beat's frame as the sound's frame.

- **Pros:** Already built.
- **Cons:** Beats are story moments, not motion frames. Beats don't say *what* moves, so the sound type can't match.
- **Complexity:** None.
- **Verdict:** Last fallback only.

#### W2. Components declare cue lists through shared animation building blocks

**What it is.** Add a small library of building blocks to the Remotion code: `<Appear kind="pop">`, `<Slide>`, `<CountUp>`, `<DrawLine>`, `<ListBuild>`, `<Transition>`. Each block animates and also declares its cue, using the same frame numbers that drive the motion: `{frame, kind, durationFrames, importance, x}`. Each component exports its cues as plain data (for example a `cues(beats, fps)` function), and the backend reads them without rendering. Change the motion LLM's prompt to use the blocks, and port the template and block engines first. Rive's "Audio Events", which fire a sound from a timeline keyframe or state change, are the closest published model ([Rive](https://rive.app/docs/editor/events/audio-events)).

- **Pros:** Exact to the frame by construction. Knows the motion type, so the sound type can match. Cheap and repeatable. LLM-written shots get sound "for free" whenever they use the blocks.
- **Cons:** You must write the blocks and migrate existing components. The LLM must be steered to use them, and some shots will still hand-roll animations. **Remotion has no built-in system for this.** Its own SFX page only says to place `<Audio>` at a frame ([Remotion SFX](https://www.remotion.dev/docs/audio/sfx)). Collecting cues while rendering is fragile because Remotion renders frames in parallel, so export them as data instead. The exact export mechanics (for example via `calculateMetadata` or `selectComposition`) were not verified.
- **Complexity:** Medium, a few days to a week or more, depending on how many engines you port. This is the researchers' estimate.
- **Verdict:** Yes. This is the main source of timing.

#### W3. Detection from rendered frames

**What it is.** Analyse the rendered video to find when things change.

- **Pros:** Works on any component, including old ones.
- **Cons:** Off-the-shelf detectors find hard cuts reasonably well (F1 around 73 to 76, where F1 is a 0 to 100 accuracy score) but miss fades (F1 about 24 to 41) ([PySceneDetect benchmark](https://raw.githubusercontent.com/Breakthrough/PySceneDetect/main/benchmark/README.md)). They can't tell *what* appeared. Video-LLM detection is far better but takes **120 to 270 s per clip** ([EchoFoley](https://arxiv.org/html/2512.24731)). Simple per-region frame differencing on clean graphics should be frame-exact, but that is my judgment and not tested.
- **Complexity:** Medium.
- **Verdict:** Later, as an *audit*. It can flag big visual changes that have no cue, and cues where nothing visibly changes.

#### W4. LLM sound spotter

**What it is.** An LLM reads the component code, the beats and a tagged "sound menu", then returns a JSON cue sheet: frame, kind, importance and reason. Research systems describe sound the same way, as a list of events with time, description and attributes ([EchoFoley](https://arxiv.org/html/2512.24731)).

- **Pros:** Works on any LLM-written component without changing it. It also understands the story, so it can judge which moment is the hero.
- **Cons:** It can invent frames. Accept only frames that actually appear in the code, and check them against the beats. Spotting from animation source code (rather than from video) has no published precedent, so this is new ground.
- **Complexity:** Medium.
- **Verdict:** Yes, as the fallback for components that don't use the blocks. The LLM picks the *kind* and *importance*. Code always picks the actual file.

### Mixing: where it happens

You can mix inside Remotion by placing `<Audio>` in a `<Sequence>` ([Remotion Audio](https://www.remotion.dev/docs/audio)). But Remotion offers only volume and pitch: no EQ, no ducking, no panning and no loudness control. It also scatters sound choices into LLM-written code.

**Keep the mix in the backend.** FFmpeg has every piece needed ([FFmpeg filters](https://ffmpeg.org/ffmpeg-filters.html)):

- `adelay` to place each cue;
- `asetrate`/`aresample` for small pitch changes;
- `equalizer` and `highpass` for EQ;
- `pan` for left-right position;
- `sidechaincompress` to turn effects down when the voice plays;
- `loudnorm` and `alimiter` for final loudness.

One trap: `amix` scales its inputs down by default, so set `normalize=0`. For many cues, it is simpler to build the effects track in Python (numpy) and give FFmpeg one finished track. Note that Spotify's pedalboard pitch-shift uses a GPL library ([pedalboard](https://spotify.github.io/pedalboard)).

The rules that decide what plays (priority, limits, cooldowns, no repeats) come from game audio. FMOD and Wwise use per-event limits, cooldowns and priority-based "stealing" ([Audiokinetic](https://www.audiokinetic.com/en/how-to-get-a-hold-on-your-voices-optimizing-for-cpu-part-1); [FMOD macros](https://javier-zumer.squarespace.com/blog/2022/2/26/fmod-event-macros)). These are simple to write in Python. The researchers estimate 1 to 2 days for the planner.

## 5. Side by side

| Option | What it solves | Quality | Variety | Repeatable | Complexity | Cost | Verdict |
|---|---|---|---|---|---|---|---|
| A. More AI roles per project | Source | Medium, varies | Good | Partly | Low–Medium | GPU time | Fold into C |
| B. Free/buy-once library kit | Source | High for UI sounds | Good with enough takes | Yes | Medium | $0–250 once | **Yes** |
| C. AI library made once + curated | Source | Medium–High after curation | Very good, unique | Yes | Medium | GPU time, ~$2 per 1,000 s on ElevenLabs | **Yes** |
| D. AI per render | Source | Unchecked | High | No | Medium | Every render | No |
| E. Video-to-audio foley | Source + timing | Low for graphics, 0.5–0.9 s off | n/a | Partly | High | Heavy GPU | No |
| F. Procedural synthesis | Source, follows motion | Medium–High for synthetic sounds | Infinite | Yes | Medium | Free | Later, as a layer |
| G. Commissioned kit | Source, identity | Highest | As specified | Yes | Low for you, slow | ~$400–2,250 for a signature set | Optional, later |
| W1. Beats only | Timing | Wrong moments | n/a | Yes | None | Free | Fallback |
| W2. Blocks that emit cues | Timing + type | Frame-exact | n/a | Yes | Medium | Free | **Yes, main** |
| W3. Frame detection | Timing | Cuts OK, fades poor, no type | n/a | Yes | Medium | Compute | Later, as audit |
| W4. LLM spotter | Timing + importance | Good if frames are checked | n/a | Mostly | Medium | LLM tokens | **Yes, fallback** |
| Mix in backend (Python + FFmpeg) | Mix | Pro-level control | n/a | Yes | Low–Medium | Free | **Yes** |

## 6. Recommendation, and the order to build it

**Recommended: B + C for the sounds, W2 with W4 as fallback for timing, and a rule-based planner with a backend mix.** Add F, W3 and G later if you want them.

**Why:** Each piece fixes one root cause.

- The kit (B + C) ends "one file everywhere". It gives each motion type its own role with 4 to 6 takes, and every sound has passed your ears once.
- The building blocks (W2) end "sound at the wrong moment". The sound comes from the same frame number that moves the element.
- The planner ends "sound on everything at one weight". It applies the hierarchy (a few heroes, quiet supporting sounds, lots of deliberate silence).
- The mix ends "sound covering the voice".

The options I reject fail on things you can measure: video-to-audio is about half a second off, and per-render generation can't be reviewed or repeated. Subscriptions fail on licence terms for a pipeline that keeps publishing.

**A judgment call:** using both B and C is my choice, not a proven need. If after curation the C batch gives crisp pops and ticks, you could skip the paid pack and use only Kenney and Sonniss alongside it.

**Suggested order:**

1. **Quick fixes (about a day).** Turn off same-sound-on-every-beat. Add voice ducking (3 to 6 dB) and a small 2 to 4 kHz dip on the effects track. Bring the master to about −14 LUFS. *LUFS* measures loudness the way ears hear it, and YouTube plays videos at about −14 ([Production Advice](https://productionadvice.co.uk/youtube-loudness/)). This makes today's sound less irritating at once.
2. **Kit format and a starter kit (several days).** Define a manifest with one entry per take:
   - role, energy (soft, medium or bold) and length bucket;
   - `sync_offset_ms`, the point inside the file that should land on the frame;
   - root note, for pitched sounds only;
   - loudness, source and licence.

   Fill it from Kenney and Sonniss, plus one Stable Audio 3 batch with filters. Curate in a library screen adapted from the Music lab. Level-match every take within its role.
3. **Cue planner and mixer (2 to 4 days).** Implement the rule sheet in section 7: hierarchy, limits, round-robin, jitter, sync-offset placement and voice-aware levels. Feed it beats at first, so it works before step 4.
4. **Animation building blocks (about a week).** Write the blocks and the cue export. Port the template and block engines, then update the motion LLM prompt to use the blocks.
5. **LLM spotter fallback (a few days).** For shots without declared cues, with frame checking. Beats remain the final fallback.
6. **Later:** a frame-difference audit (W3), procedural layers for counter rolls and risers (F), and an optional commissioned signature set (G).

## 7. The rule sheet a pro would follow

These rules come from practitioner guides. **The numbers are rules of thumb or my own starting values, not standards**, except where a source is given. Tune them by ear.

### Which animation gets which sound

| Animation | Sound role | Lines up with | Notes |
|---|---|---|---|
| Scene or shot transition | Whoosh or swish | Loudest point on the cut | Medium or long take. High priority. |
| Hero reveal (key number, thesis visual, chapter open) | Whoosh plus low hit, or riser into hit | Hit on the reveal frame. Riser *ends* on it. | Hero only. Keep rare. Best in a pause between sentences. |
| Pop-in with bounce or overshoot (icon, badge, card) | Pop | Sharp start on the first-arrival or biggest-scale frame | Small element: light pop, no bass. Big element: more body. |
| Smooth slide (card, panel) | Swish | Loudest point on the fastest frame | No hard click. Length follows the slide. |
| Hard stop or snap into place | Small click or impact | The stop frame | Only if it visibly stops ([Sonilo](https://sonilo.com/ai-music/whoosh-sound-effect-guide)). |
| Number counting up | Tick roll for the whole count, plus a landing "ding" or hit | Roll from first to last frame. Ding on the final number. | Ticks follow digit changes and are thinned when too fast ([Morphic](https://morphic.com/resources/sounds/counter-sound-effects)). |
| Line draw or bar growth | Soft continuous texture (marker, air, rising tone) | First to last frame of the draw | Optional small accent if it overshoots and settles. |
| List building item by item | Accent on the first item, then quiet steps | Each item's arrival | Later items quieter or rising slightly in pitch, *or* one sound for the whole group. |
| Title text appearing | Soft tick or nothing | Arrival frame | Only when it is the main event of the beat. |
| Typing text | Nothing by default | | No convention found. If used, very quiet varied ticks. |
| Evidence moment (document, quote, screenshot) | Its own role (for example paper or shutter), several takes | Arrival frame | Replaces today's single evidence sound. |

### What gets no sound

- Decorative elements, background loops, particles, idle drift and slow camera floats ([Videohead](https://www.videohead.io/resources/motion-sfx-for-overlays)).
- Labels, axis ticks, legends and other supporting elements that arrive with a bigger element.
- Anything inside a sound bite (keep today's rule).
- Exits and fade-outs, unless they are a scene transition. This one is my judgment.
- Any element starting within about 2 to 4 frames of a more important one. Merge them into one sound for the bigger element.
- When in doubt, nothing: "When in doubt, don't use sound" ([Microsoft UX guide](https://learn.microsoft.com/en-us/windows/win32/uxguide/vis-sound)).

### Importance and density

- Each cue gets a level of importance: **hero**, **primary** (the element the narration is talking about now), **secondary** or **ambient**. Heroes get a full sound. Primary gets one light sound. Secondary gets silence or a very quiet tick. Ambient is always silent.
- **One dominant sound per beat.** Never stack a pop and a whoosh on the same frame. Use at most two layers per moment (for example whoosh plus hit) ([Videohead](https://www.videohead.io/resources/motion-sfx-for-overlays)).
- At most 2 to 3 effects playing at once. A new higher-priority sound cuts an older, lower one.
- Replace the global 1.5 s gap with **per-role cooldowns**, for example the same role not repeating within 150 to 300 ms. Then add a **density budget**: roughly one audible accent per spoken sentence (every 2 to 6 s), with heroes a few times a minute. These figures are my estimate from the "one per beat, few heroes" rule. A counter roll or a list counts as one event.
- Alternate loud and quiet moments so hits stay surprising.

### Variation

- **4 to 6 takes** per frequent role (pop, tick, swish) and **2 to 3** per hero role (hit, riser). The common minimum is 3 to 5 ([itch.io devlog](https://itch.io/post/15811529)).
- Use **round-robin with no repeats**: cycle through takes so none plays again until at least two others have played ([Unity](https://docs.unity3d.com/Manual/AudioRandomContainer-UI.html)). Use one shared pool per role for the whole video.
- Choose by context first (energy and length to fit the motion), then pick at random among the takes that fit.
- Random pitch about ±50 to 150 cents (half to one and a half semitones) on noise-like sounds only. Keep pitched sounds (dings, blips) steady so they don't clash with the music. Random level ±1 to 2 dB. These ranges are my estimate; no source gives values.
- Seed the random choices per project, so a re-render sounds the same.

### Timing

- Sharp sounds (pop, click, tick, hit) start on the landing frame, or 1 frame early at most, **never late**. The broadcast standard finds audio up to about 45 ms early hard to notice, while late audio is tolerated more in lip-sync ([ITU-R BT.1359](https://www.itu.int/dms_pubrec/itu-r/rec/bt/R-REC-BT.1359-1-199811-I!!PDF-E.pdf)). At 30 fps, one frame (33 ms) early is safe.
- For whooshes, place the file so its loudest point (`sync_offset_ms`) lands on the motion's fastest frame or on the cut. The file therefore starts *before* the motion ([Sonilo](https://sonilo.com/ai-music/whoosh-sound-effect-guide)).
- Continuous sounds run from the motion's first frame to its last, then a landing accent plays.
- Pick length by motion: short (under 250 ms) for quick moves, medium (250 to 600 ms), and long (0.6 to 1.2 s) for slow, broad moves. Tails end within about 0.3 s after the motion and never run into the next line.

### Levels and mix

- **The voice is the anchor.** Effects sit about 6 to 12 dB under the voice's peaks, with secondary sounds at the quiet end and heroes near the loud end, but never above the voice. Music sits about 18 to 24 dB under the voice during speech ([OverSee](https://www.overseeros.com/blog/background-music-volume-under-voiceover)), dipped another 2 to 3 dB under hero hits. Published offsets disagree, so treat these as starting points.
- **Turn the effects track down 3 to 6 dB while the voice is speaking** (FFmpeg `sidechaincompress`). Cut 2 to 4 kHz on the effects slightly. Remove rumble below about 80 to 100 Hz, except deliberate low hits on heroes, which should fall between words ([SFX Engine](https://sfxengine.com/blog/common-sound-design-mistakes-in-video-editing)).
- If a cue falls mid-word, use a softer take. Heroes prefer pauses.
- Master to about **−14 LUFS**, with peaks no higher than −1 dBTP (the true highest point of the waveform) ([Production Advice](https://productionadvice.co.uk/youtube-loudness/)).
- Pan only elements that travel sideways, and keep it narrow (about ±30%). It must still sound right in mono ([Sonilo](https://sonilo.com/ai-music/whoosh-sound-effect-guide)).
- One shared, light reverb on all effects helps them sound like one family ([School of Motion](https://schoolofmotion.com/blog/sono-sanctus-podcast-podcast)).
- Always check on a phone speaker.

## 8. Questions for you to decide

1. **One channel sound or one per project?** A single channel kit gives a recognisable identity and one curation job. A few style "palettes" (soft paper, clean digital, cinematic) chosen per project from the Story Bible keep today's tone matching but multiply curation work.
2. **Budget:** $0 (CC0 + Sonniss + Stable Audio 3), about $200 (add one buy-once pack), or later about $400 to $2,250 (a commissioned signature set)?
3. **Will the app ever be used by other creators?** If yes, avoid paid library sounds in anything the app ships, and favour CC0, your own AI library and commissioned sounds with full rights.
4. **How much listening time can you give the first library build?** That decides how big batch C should be.
5. **Should pitched sounds (dings, blips) follow the music's key?** This needs the Music lab to store the key of each track. Without it, use unpitched sounds for those roles.
6. **Default density:** do you want a "subtle / balanced / bold" setting per project, and which should be the default?
7. **Typing text and exits:** silent by default, or a quiet sound?
8. **Which Stable Audio 3 model runs on your GPU?** If it is not Small-SFX, adding it is worth checking. Confirm the Stable Audio 3 commercial licence threshold either way.
9. **Old projects:** port existing LLM-written components to the building blocks, or let the spotter (W4) handle them until they are regenerated?

## Conclusion

The fix is less about a better AI model and more about structure. The sound that annoys you comes from one decision: **one sound, at one weight, at every graphic.** Pros get the opposite result with three cheap habits: many takes per role, sounds tied to the exact frame of real motion, and a lot of deliberate silence. All three can be written as code.

The part with no published precedent is also the part that fits your app best. Your graphics are code, so the animation can announce its own sound cue. No outside tool can do that from pixels, and no outside tool can match its frame accuracy.
