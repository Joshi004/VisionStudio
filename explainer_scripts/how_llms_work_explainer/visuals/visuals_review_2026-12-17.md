# Visuals review: evidence, footage and graphics (project 100, AI Simplified)

Reviewed on 17 December 2026 by the vision-visuals skill. This is the first pass. The project had no claims, marks, proposals or graphic suggestions, and GLM suggestions were off. A fact-checker and a producer subagent each critiqued the first draft. The owner typed `--go`, so there was no checkpoint stop.

These notes are for whoever does the next pass, a person or a model. Each item carries its own hint or note in the app. The working files are:
- `visuals/draft.json`;
- `visuals/drops.json` (empty: nothing existed to drop);
- `visuals/preview.json`.

The source notes are `notes.md`, with its numbers table and "What the viewer has to see".

## The idea behind the mix

This is the channel's first concept explainer: a straight line learns to talk, 1 idea at a time, told like a story to a friend. Most of what it explains can't be filmed, so **designed graphics carry the teaching** (57% of the time). That makes it easy to look AI-made. The mix pushes back in 3 ways.

- **Real things wherever the script names one:**
  - the 3 chat apps;
  - a school maths page;
  - a pen on squared paper;
  - the 1986 backprop paper, PyTorch's ReLU page and Kaplan's scaling chart;
  - TensorFlow Playground;
  - Qwen3-8B's own Hugging Face page and config.json;
  - a tokenizer;
  - the Embedding Projector;
  - "Attention Is All You Need";
  - the real 16GB download.
- **The owner's own recordings** prove what only the owner can show:
  - real weights printed from the file;
  - our own gradient-descent run;
  - the base model rambling versus the chat model answering;
  - the same question answered twice;
  - Qwen3-8B typing locally.
- **Proof on every number a sceptic would check:**
  - all of Qwen3-8B's figures (151,936; 4,096; 36 trillion; 8.2B);
  - "backprop is behind every model";
  - the approximation theorem;
  - how a chatbot gets its extra training.

  The rest is arithmetic the graphics do on screen, or our own run, which is shown.

**The presenter** keeps the hook question, the promise ("None of it is hard, I promise."), every turn ("Believe it or not, that's ChatGPT too.", "But ChatGPT reads words."), the jokes and wonder ("almost silly how simple", "Which sounds very grand…", "still amazes me", "More numbers.") and the warm close ("70 billion little numbers…"). The presenter has 23% of the time, about 3 minutes.

### Recurring motifs (one consistent style each)
1. **The graph (squared paper):**
   - g2;
   - f4 (the real pen);
   - g3;
   - g5 and g6 (the sliders);
   - g8, then f6 (the real run);
   - g11, g12, g14;
   - g15 (it goes 3D);
   - g29 (the 2 lit again);
   - g30, the same first y = x, with a speech bubble.
2. **The box:**
   - g3 ends with a number in, a box, a number out;
   - g4: words in, words out, a huge "?";
   - g28: the box finally opens and every earlier visual runs inside it.
3. **The example card:**
   - g7 (1 → 3, 2 → 5, 3 → 7);
   - g11 (1 → 1, 2 → 4, 3 → 9);
   - g21 (it morphs into "My sister lives in Tokyo, so she speaks fluent → Japanese");
   - g22;
   - g18 (the Tokyo tokens);
   - g26 and g27 (arcs on the same card).
4. **The nudge loop (Guess → How wrong? → Nudge):**
   - g9;
   - g19 (the token strip);
   - g23 (spinning 36 trillion times);
   - g25 ("Guess, check, nudge.");
   - g29 ("A guess. A miss. A nudge.").

   This is notes.md's second thread.
5. **The wall of numbers, always the real print** (f2):
   - f2 then g1 ("rules, dictionary, facts" struck out);
   - g6 (the 2 becomes 8 billion);
   - g10 (every number gets its arrow);
   - g23 (the wall shimmers);
   - g24 (grammar, facts, code and arguments rise *out of* the numbers: the opening's struck words come back, learned);
   - f22 piece 2 (the same print once more, on "Just numbers.").

   Real **TensorFlow Playground** (f10, f11) and the real **config.json** (f13, c4, c5) each come back as well, so the viewer recognises them.

## Choices worth knowing

- **Cold open on the real products.** f1 shows ChatGPT, Claude and Gemini as they are named (3 pieces, about 1 s each). The face then asks "If you could open one up…".
- **"Numbers." is a real print, not a drawing.** f2 (1.6 s) is a terminal printing a Qwen3-8B tensor, and g1 carries on from that same print. The close returns to it (f22 piece 2). Every graphic wall of numbers uses those real values. No note allows invented numbers under the model's name.
- **The real run replaces the counter.** g8 ends at "closer to the dots". f6 is the owner's own recording of the run (notes.md, 17 December): the 2 numbers ticking to 2.00 and 1.00, with the real step count. Showing one recorded run avoids putting "138 to 696" on a counter.
- **The split on 4,096.** g18 and c5 share "In Qwen3-8B, that's 4,096 numbers for every token." (3.2 s). The config line sits beside the strip of numbers. This is the only split, and it is deliberate.
- **The whole-picture run is unbroken** (g28, 34 s), as notes.md asks. Its "36 layers" carries a source line. The proof is c8, whose capture keeps "Number of Layers: 36" in frame beside the highlighted 8.2B.
- **A chart zoom on a trend.** f9 frames Kaplan 2020's Figure 1 (loss against parameters) on "That's why bigger models can do more." It is the only real chart in the video.
- **Montages that bookend:** f5 (3 real 8B model pages) early, and f23 (3 real 70B pages) at the close. Both use Meta's Llama 3 announcement, which names both sizes. f17 (book, article, wiki page) is captioned "text like this", because Qwen hasn't published its sources.
- **Long graphics kept on purpose:**
  - g8 (36 s), g14 (36 s) and g28 (34 s) are each one continuous animation with several states;
  - g21 (38 s) is broken by the presenter on "At the start, the numbers are random, so the model has no clue.";
  - the attention run (41 s) is broken on "And it works that out with the same multiply and add.".
- **The longest stretch without the face** is 1:19 to 2:16 (57 s): the 2 slider, the 8B pages, then the 2nd slider. The real pages in the middle break it.
- **Kept warning:** `split_screen` on g18/c5. Deliberate.

## Critique: what changed
- **Fact-checker:**
  - The fallbacks were fixed. c2 falls back to another Leshno sentence: Hornik 1989 covers squashing functions, not ReLU. c1 falls back to the LeCun/Bengio/Hinton abstract. c7 falls back to an archive.org copy, then the InstructGPT abstract: Qwen's post-training text doesn't match "examples of good answers".
  - c3's second piece now names where Alibaba is credited.
  - Every Qwen hint excludes the -Base, -FP8, -AWQ and GGUF repos. c5 avoids the neighbouring 12288 and 128, and c6 avoids Qwen2.5's 18 trillion.
  - Notes were corrected: g14 says "best fit: worst gap about 0.04"; g17 says "weights" plus 1,000 biases; g22 shows "about 1 in 150,000" as said.
  - f22 asks for the bf16 files, not a 4-bit copy.
  - Captions that would overclaim were removed or guarded: f7 and f19 are not called "the invention", and f15 is labelled Word2Vec.
- **Producer, taken:**
  - real weights at the open and the close (g_just dropped);
  - f6;
  - f4;
  - TensorFlow Playground (f10, f11);
  - the real base-vs-chat comparison (f18, which replaces g25's mock panels);
  - f19 lengthened, so the title can be read;
  - c_layers dropped from inside g28;
  - c_deep dropped, so the presenter says "That's the 'deep' in deep learning…";
  - "Let's add another one." folded into g6;
  - f13 as a quick pan to the 3 key lines.
- **Producer, not taken:**
  - "Now let's change it a little." stays on the face: it is one of only 2 faces in the first 2 minutes.
  - c6 is not split inside the 36-trillion counter. At about 2.8 s, a fast take could fall under 2 s, and the graphic would then cover the proof.
  - A real attention view (bertviz) is left as an option, because it may not show "fluent" looking back at "Tokyo" cleanly.
- **Added by me:**
  - f9 (the Kaplan chart);
  - the 2 presenter beats inside the Tokyo and attention runs.

## Decisions on existing items
None. The project had no claims, marks, proposals or graphic suggestions.

Added by this pass and applied on 17 December 2026, under the app's ids, which this review uses throughout:
- evidence c1 to c8;
- footage f1 to f23;
- graphics g1 to g30.

The items dropped during the critique (c_deep, c_layers, g_just and the first draft's g_line) were never stored.

## Beat map (story order, estimated at 2.5 words a second)

| Time | Words (start) | Track | What the viewer sees |
|---|---|---|---|
| 0:00 | "What's actually inside ChatGPT? Or Claude, or…" | Footage f1 | Montage: ChatGPT, Claude, Gemini chat screens, one per name |
| 0:03 | "If you could open one up, what…" | Presenter | The hook question |
| 0:07 | "Numbers. Billions of them." | Footage f2 | A real Qwen3-8B tensor printed in a terminal (owner) |
| 0:08 | "No rules, no dictionary, no database of…" | Graphic g1 | The same wall of numbers; "rules", "dictionary", "database of facts" struck out |
| 0:12 | "So how does a pile of numbers…" | Presenter | The promise |
| 0:24 | "the simplest equation you learned at school," | Footage f3 | A real school maths page with a straight-line graph |
| 0:27 | "and add 1 small idea at a…" | Presenter | "None of it is hard, I promise." |
| 0:33 | "Here it is. y equals x. You…" | Graphic g2 | Squared paper: "y = x", 3 → 3, 10 → 10 |
| 0:45 | "Draw it, and you get a straight…" | Footage f4 | A hand draws y = x on real squared paper (owner) |
| 0:50 | "That drawing tells you everything the equation…" | Graphic g3 | Pick x, go up, read y; zoom out into the box |
| 1:06 | "Believe it or not, that's ChatGPT too." | Presenter | The turn |
| 1:09 | "Your words go in, its words come…" | Graphic g4 | The box: words in, words out, a huge "?" inside |
| 1:16 | "Now let's change it a little." | Presenter | Hand-off |
| 1:18 | "y equals 2x. Put in 3, and…" | Graphic g5 | The 2 as a slider: steeper, flatter, tips over; tagged "parameter", "weight" |
| 1:45 | "When you hear that an AI model…" | Footage f5 | Montage: 3 real pages naming 8B models |
| 1:51 | "8 billion numbers, each one doing a…" | Graphic g6 | The 2 becomes a grid to 8,000,000,000, then back; a 2nd slider: y = 2x + 1 |
| 2:16 | "Okay, now a little puzzle for you.…" | Presenter | The puzzle, to camera |
| 2:23 | "1 goes to 3. 2 goes to…" | Graphic g7 | Example card: 1 → 3, 2 → 5, 3 → 7, then "y = 2x + 1" |
| 2:31 | "Most people spot it in a few…" | Presenter | "a computer can't spot anything" |
| 2:43 | "Say it guesses y equals 0.5x. Then…" | Graphic g8 | y = 0.5x swings in, "off by 4", then 3.8; the line creeps toward the dots |
| 3:19 | "After a few hundred of these little…" | Footage f6 | The owner's real run: 2 numbers ticking to 2.00 and 1.00, the step count |
| 3:28 | "Nobody told the computer the answer. It…" | Presenter | Payoff |
| 3:35 | "Guess, see how wrong you are, nudge,…" | Graphic g9 | The nudge loop: Guess → How wrong? → Nudge |
| 3:38 | "That's what people mean when they say…" | Presenter | "Honestly, that's it." |
| 3:51 | "But there's a beautiful bit of maths…" | Footage f7 | Nature 1986, "Learning representations by back-propagating errors" |
| 3:55 | "In one go, it tells you, for…" | Graphic g10 | Every number in the wall gets its arrow at once |
| 4:02 | "That one trick is behind pretty much…" | Evidence c1 | ACM Turing Award release: "standard in most neural networks today" |
| 4:08 | "So far, so good. Now let's make…" | Presenter | Hand-off |
| 4:12 | "1 goes to 1. 2 goes to…" | Graphic g11 | Example card 1 → 1, 2 → 4, 3 → 9; the curve; the line can't bend |
| 4:34 | "You might think, fine, just add a…" | Presenter | The obvious fix |
| 4:40 | "2x plus 3x is just 5x. Another…" | Graphic g12 | 2x + 3x = 5x; 1,000 lines, still one line |
| 4:48 | "So we add something new, and it's…" | Presenter | "almost silly how simple" |
| 4:53 | "After you multiply and add, look at…" | Graphic g13 | The tiny machine: below 0 is stamped 0 |
| 5:00 | "It even has a funny name: ReLU." | Footage f8 | PyTorch docs: ReLU(x) = max(0, x) |
| 5:03 | "Draw that, and you get a line…" | Graphic g14 | Kink, V, 10 kinks on the curve, then the neuron: multiply → add → bend |
| 5:39 | "Which sounds very grand, for something you…" | Presenter | The joke |
| 5:44 | "And mathematicians have proved that with enough…" | Evidence c2 | Leshno 1993 abstract: "any continuous function to any degree of accuracy" |
| 5:52 | "That's why bigger models can do more." | Footage f9 | Chart zoom: Kaplan 2020 Figure 1, loss falling with parameters |
| 5:54 | "Every neuron you add is 1 more…" | Presenter | Bigger = more bends; 2 inputs |
| 6:04 | "Each one gets its own weight, and…" | Graphic g15 | 2 inputs: a tilted sheet, then one crease |
| 6:16 | "Add more neurons, and you can shape…" | Footage f10 | TensorFlow Playground: more neurons, hills and valleys (owner) |
| 6:21 | "With 3 inputs, we can't draw it…" | Presenter | "the maths doesn't care" |
| 6:29 | "It's exactly the same. Multiply each input…" | Graphic g16 | Many inputs into one neuron; rows stack into layers |
| 6:46 | "And because every layer bends what the…" | Footage f11 | TensorFlow Playground: 2nd and 3rd layers, the shape folds fast (owner) |
| 6:54 | "That's the "deep" in deep learning. It…" | Presenter | The "deep" aside |
| 7:02 | "If a layer takes 1,000 inputs and…" | Graphic g17 | 1,000 × 1,000 mesh, "1,000,000 weights + 1,000 biases" |
| 7:14 | "Now, all of this works on numbers.…" | Presenter | The turn to words |
| 7:23 | "From here on, let's use a real…" | Footage f12 | Qwen3-8B on Hugging Face: header, apache-2.0 tag |
| 7:29 | "It's a free model from Alibaba that…" | Evidence c3 | Qwen3 blog: dense models incl. Qwen3-8B under Apache 2.0; Alibaba named |
| 7:33 | "so we know exactly what's inside it." | Footage f13 | Qwen3-8B config.json, pan to the 3 key lines |
| 7:36 | "First, your text gets chopped into little…" | Footage f14 | Tokenizer playground: the Tokyo sentence in coloured tokens (owner first) |
| 7:43 | "Qwen3 has a fixed list of about…" | Evidence c4 | config.json: "vocab_size": 151936 |
| 7:47 | "Then each token gets swapped for a…" | Graphic g18 (split) | "Tokyo" becomes a strip of 4,096 numbers |
| 7:51 | "In Qwen3-8B, that's 4,096 numbers for every…" | Evidence c5 (split) | config.json: "hidden_size": 4096 |
| 7:54 | "And this is the lovely bit." | Presenter | "the lovely bit" |
| 7:56 | "Nobody decides those numbers either. They start…" | Graphic g19 | The strip starts as noise; the nudge loop shapes it |
| 8:04 | "And over time, words that get used…" | Footage f15 | Embedding Projector (Word2Vec): neighbours of "tokyo" (owner first) |
| 8:10 | "Nobody planned that. It just happens." | Presenter | Wonder |
| 8:12 | "So now your sentence is a stack…" | Graphic g20 | Strips rise through the layers; 152,000 score bars; one picked |
| 8:38 | "That's why you can ask the same…" | Footage f16 | Same question twice, 2 different answers (owner) |
| 8:44 | "So how does it learn all this?…" | Presenter | The promise |
| 8:50 | "Remember, 1 goes to 3, 2 goes…" | Graphic g21 | Example card: 1 → 3 morphs into the Tokyo sentence, "Japanese" in the blank |
| 9:04 | "At the start, the numbers are random,…" | Presenter | Beat inside the Tokyo run |
| 9:09 | ""Japanese" gets the same tiny chance as…" | Graphic g22 | Flat score bars, "about 1 in 150,000"; a nudge; the card slides on |
| 9:28 | "Every word in every book, article and…" | Footage f17 | Montage: a book page, a news article, a Wikipedia page ("text like this") |
| 9:34 | "Qwen3 learned from about 36 trillion tokens." | Evidence c6 | Qwen3 blog: "approximately 36 trillion tokens" |
| 9:37 | "That's 36 trillion little guesses, and every…" | Graphic g23 | The loop spins; counter to 36 trillion guesses |
| 9:43 | "And here's the part that still amazes…" | Presenter | "still amazes me" |
| 9:55 | "But to get really good at that,…" | Graphic g24 | Grammar, facts, code, arguments rise out of the numbers |
| 10:10 | "The chatbot you actually talk to then…" | Evidence c7 | OpenAI "Introducing ChatGPT": RLHF and trainer conversations |
| 10:20 | "That's what makes it answer you, instead…" | Footage f18 | Base model carries on vs chat model answers (owner first) |
| 10:25 | "But it's the same trick. Guess, check,…" | Graphic g25 | The loop stamps "Guess, check, nudge." |
| 10:28 | "We're still missing something, though." | Presenter | Hand-off |
| 10:30 | "Look at that Tokyo sentence again. To…" | Graphic g26 | Tokyo card: "fluent" alone, arcs back with scores |
| 10:55 | "And it works that out with the…" | Presenter | Callback: same multiply and add |
| 11:00 | "The higher the score, the more of…" | Graphic g27 | Arcs thicken, Tokyo's colour flows into "fluent" |
| 11:11 | "That's called attention. And how does the…" | Footage f19 | "Attention Is All You Need", title zoom |
| 11:16 | "You can probably guess by now. More…" | Presenter | "More numbers." |
| 11:26 | "When you type a question into ChatGPT,…" | Footage f20 | A question typed into ChatGPT (owner first) |
| 11:30 | "Your words are chopped into tokens. Each…" | Graphic g28 | The box opens: every earlier visual in one unbroken run, "36 layers" |
| 12:04 | "So when you watch a chatbot type…" | Footage f21 | Qwen3-8B typing locally, slowed (owner first) |
| 12:12 | "Every little piece really is the whole…" | Presenter | The typing reveal |
| 12:16 | "And every number it used along the…" | Graphic g29 | The loop beside y = 2x: "A guess. A miss. A nudge." |
| 12:28 | "Qwen3-8B has 8.2 billion of those numbers." | Evidence c8 | Qwen3-8B model card: "Number of Parameters: 8.2B" |
| 12:31 | "Download it, and that's what you get.…" | Footage f22 | The real 16GB folder, then the real number print again |
| 12:39 | "So next time you hear that a…" | Footage f23 | Montage: 3 real pages naming 70B models |
| 12:46 | "70 billion little numbers, each one just…" | Presenter | The warm close |
| 12:57 | "And that's how a straight line learned…" | Graphic g30 | Back to the first y = x line; a speech bubble grows |

## Coverage
1,952 words, about 13:01 (estimated at 2.5 words a second, with no takes yet):

| Layer | Words | Seconds | Share |
|---|---|---|---|
| Graphics | 1,112 | 444.8 | 57% |
| Presenter | 451 | 180.4 | 23% |
| Footage | 299 | 119.6 | 15% |
| Evidence | 98 | 39.2 | 5% |
| Sound bites | 0 | 0 | 0 |

The layers hold 8 evidence claims, 23 footage marks and 30 graphic suggestions. There are no sound bites: the script quotes no one.

## Open points

### For the owner (the script; I changed nothing)
The fact-checker flagged these lines. None of them is wrong for a friendly explanation, but a sceptical viewer could pick on each:
- **"No rules, no dictionary"**: the script later says Qwen3 has "a fixed list of about 152,000" tokens, and the download includes that list. "No grammar rules, no definitions" would be exact.
- **"That's why bigger models can do more."**: the theorem proves such a network exists. It says nothing about bigger trained models doing more. f9 (Kaplan's chart) shows that bigger does better. "That's one reason bigger models can do more" would be exact.
- **"so we know exactly what's inside it"**: true for the numbers and the design, not the training data, which Qwen hasn't published. "so we know exactly how it's built" would be exact.
- **152,000 twice, but "About 1 in 150,000" once**: that's 3 numbers for one thing (151,936). "About 1 in 152,000" would match. g22 shows what is said.
- **"any smooth curve as closely as you like"**: the theorem holds over a bounded range (notes.md). Fine to leave.
- **"it lands right on all 3 of them"**: gradient descent gets as close as you like, never exactly. f6's numbers will read 2.00 and 1.00 when rounded.
- **Length**: the app says the story is 781 s, over its 600 s limit. If you make notes.md's cuts, these items sit on the cut words and must move or go:
  - the backprop paragraph: f7, g10 and c1;
  - "Mathematicians have proved…": c2, and f9 just after it;
  - the 3-inputs and 1,000-inputs paragraph: the start of g16;
  - the chatbot's extra training: c7, f18 and g25;
  - "That's why you can ask the same question twice…": f16.

  Re-run the visuals pass after cutting.

### Owner uploads (one recording session covers most)
With Qwen3-8B (bf16, Qwen/Qwen3-8B) downloaded on the Mac:
- **f2**: a terminal printing a real tensor, a wall of numbers. Save the values: every graphic wall (g1, g6, g10, g23, g24) is built from them.
- **f22**: the downloaded folder in Finder, about 16GB (piece 1), then the same print as f2 (piece 2).
- **f6**: our y = 2x + 1 gradient-descent run, one step size, with the numbers ticking and the step count.
- **g20**: Qwen3-8B's real top 5 next tokens for "My sister lives in Tokyo, so she speaks fluent", for the bars.
- **f18**: Qwen3-8B-Base and Qwen3-8B on the same question. Fallback: OpenAI's InstructGPT example.
- **f21**: Qwen3-8B typing an answer locally, slowed.
- **f16**: the same question twice, 2 different answers.
- **f14**: the Tokyo sentence in a tokenizer playground with the Qwen3 tokenizer.

In the browser:
- **f1**: ChatGPT, Claude and Gemini chat screens;
- **f20**: a question typed into ChatGPT;
- **f10 and f11**: TensorFlow Playground, 2 inputs, ReLU, then more neurons, then more layers;
- **f15**: the Embedding Projector, "tokyo".

On paper:
- **f4**: a pen drawing y = x on squared paper;
- **f3**: a school maths page, if you have one.

Each has a web fallback in its note, except f2, f6 and f16, which only you can record.

### Re-check on capture day
- The Hugging Face download counts change; the config values don't.
- The Qwen3 blog URL may have moved (qwenlm.github.io → qwen.ai).

### Unproven on purpose
- **Arithmetic shown in the graphics:** off by 4 and 3.8, 1,000 × 1,000, 1 in 150,000.
- **"Most people spot it in a few seconds."**
- **"deep" means lots of layers:** said by the presenter. c_deep was dropped as a line nobody doubts.
- **"36 layers" in g28:** a source line, with c8 keeping it in frame.
- **8 and 70 billion:** round examples, shown on real model pages.
- **"a few hundred nudges" and "about 16GB":** proven by the owner's own recordings.

## Chart leads
The evidence research handed up 1 lead. `leads.py` added it as footage mark **f24**, applied on 17 December.

| Mark | Claim | Chart | Captured | To show the chart |
|---|---|---|---|---|
| f24 | c7 "The chatbot you actually talk to then gets some extra training…" | OpenAI's three-step training diagram under "Methods" on openai.com/index/chatgpt: demonstration data, comparison data and a reward model, then PPO. A real figure, not a data chart; the checker confirmed it sits right under c7's two quoted paragraphs | **Not yet researched** (see below) | c7's text passed and reads well. **My recommendation: keep c7.** The diagram is worth considering only if the line feels too wordy on screen. To show it, reject c7's pieces or set "no proof on screen", and re-plan |

**Why f24 is not researched yet:** a new round carries every mark not covered by a *reviewed* round (`footage_rounds.py`). Round r1 is not reviewed yet, so a brief now would be r2 with all 24 marks. That would run the research on all 23 again, and r2 would replace r1, the round with the 2 checked redo rounds. After you press Review done on r1, run these and the round will hold only f24:
- `python3 ~/.claude/skills/vision-visuals/api.py brief 100 footage`;
- `bash ~/.claude/skills/vision-visuals/run_research.sh footage ~/VisionAIStdData/footage/100/r2`.

Or choose "no footage here" for f24 if you will keep c7.

## Research results

### Evidence: round r1, import 1 (no redo needed)
| Layer | Found | Partial | Not found | Contradicted | Blocked |
|---|---|---|---|---|---|
| Evidence (8 claims, 11 pieces) | 7 | 1 | 0 | 0 | 0 |

A checker subagent opened every capture, and all 8 claims passed.

- **c1** (partial): ACM's Turing Award release (27 Mar 2019), "The backpropagation algorithm is standard in most neural networks today." The researcher marked it "partly supports" because ACM says "most neural networks", not "every AI model you've heard of". That's cautious: the famous models are all neural networks. The ACM name and headline are not in frame.
- **c2**:
  - e1 is the NYU working paper (IS-92-13, March 1992): "can approximate any continuous function to any degree of accuracy".
  - e2 is the 1993 journal article in Neural Networks, vol. 6, pp. 861–867, from co-author Pinkus's site.
  - **Fix the date in the review:** e1 is stored as 1992-03-01, but the page says only "Mar-1992". e2 has no date; 1993 fits.
- **c3**:
  - e1 is the Qwen3 blog: "six dense models are also open-weighted, including … Qwen3-8B … under Apache 2.0 license."
  - e2 is Alibaba Cloud's own 29 Apr 2025 release, "Alibaba has launched Qwen3…". In the same frame, not highlighted, is a stronger line: "All Qwen3 models … are now open sourced".
- **c4 and c5:** Qwen/Qwen3-8B config.json, with `"vocab_size": 151936` (line 29) and `"hidden_size": 4096` (line 11). The highlights are on the right lines. The repo name is clear only in the wider view.
- **c6:** the Qwen3 blog, "approximately 36 trillion tokens covering 119 languages and dialects". Qwen2.5's 18 trillion is on the same line, not highlighted.
- **c7:** openai.com "Introducing ChatGPT".
  - e1 is the trainer-conversations line, and e2 is "comparison data … ranked by quality". e2 fits "feedback on its replies".
  - The RLHF sentence is in frame but not highlighted.
  - The researcher noted that the page describes ChatGPT in 2022, while the script speaks of chatbots in general.
- **c8:** the Qwen3-8B model card, "Number of Parameters: 8.2B", with "Number of Layers: 36" in frame.
- **Import warnings:** "the claim says 3 / 8000000000 / 152000" comes from the number check reading "Qwen3" and "8B", and 151,936 vs "about 152,000". None points to a wrong quote.

### Footage: round r1, import 1 and then 2 redo rounds
| Layer | Found | Partial | Not found | Contradicted | Blocked |
|---|---|---|---|---|---|
| Footage, round r1 import 3 (23 marks, 33 pieces) | 22 | 0 | 1 (f20) | 0 | 0 |

By the checkers' verdicts: 15 pass, 7 weak (usable, but your own recording beats them), and 1 not found.

Checkers opened every piece after the first run, and again after each redo.

**Pass:**
- **f3:** a 1917 textbook graph, y = 3x + 5 on squared paper (archive.org).
- **f4:** Mills 1924, Fig. 3, a bold line labelled "y = x". Reject p2 (Hall 1907): it has a second parallel line and no "y = x" label.
- **f5:**
  - p1: Meta's Llama 3 post.
  - p2: Qwen3-8B, "8.2B".
  - p3: NVIDIA's "Mistral-NeMo-Minitron 8B" headline.
- **f7:** the Nature 1986 page, with title, authors and date.
- **f8:** PyTorch's ReLU docs, "= max(0, x)".
- **f9:** Kaplan 2020 Figure 1, the Parameters panel framed whole. Its axis title "Test Loss" sits on the far-left panel, so add a label in the edit.
- **f10:** TensorFlow Playground, 1 ReLU layer of 8 neurons, untrained. The ReLU menu is outside the zoom.
- **f12:** the Qwen/Qwen3-8B header, license apache-2.0.
- **f13:** config.json with the 3 lines in one outline, readable. A sliver of the sticky bar may show at the bottom.
- **f14:** the Xenova tokenizer playground, your exact sentence in 10 coloured tokens. Its tokenizer field reads "Qwen/Qwen3-0.6B": the same tokenizer as 8B, but a viewer may notice. Token ids are not shown, and no word is split into parts.
- **f17:**
  - p1: a book page (A Tale of Two Cities, 1908 scan).
  - p2: an NPR article.
  - p3: Wikipedia's "Teapot".
- **f18:** OpenAI's InstructGPT page, the moon-landing example. GPT-3 carries on with more prompts, and InstructGPT answers.
- **f19:** the v1 PDF of "Attention Is All You Need", with a clean title.
- **f22:** Qwen3-8B's Files page, 5 shards: 4 + 3.99 + 3.96 + 3.19 + 1.24 = 16.38 GB. The 16.4 GB total is outside the box, so caption it. Piece 2 (the number print) is yours.
- **f23:**
  - p1: Meta's Llama 3 post (70B).
  - p2: "70B Instruct: December 6, 2024" on Hugging Face.
  - p3: SiliconANGLE's Llama 3 article, "8 billion and 70 billion parameters". Ads sit outside the zoom.

**Still weak, so your own recording comes first (the web fallbacks give only the idea):**
- **f2:** Qwen3-8B's `model.safetensors.index.json`, with `"total_size": 16381470720` highlighted. It shows tensor names, not numbers. Only your print shows real weights.
- **f6:** Stanford CS229's gradient-descent demo. The line climbs onto the dots, but the projection is washed out, a blank frame sits near 41:07, and there is a cut-off STANFORD mark. Your own run is the real proof.
- **f11:** Playground with 3 ReLU layers, untrained. The tiles are pale and small on a phone. Record it trained.
- **f15:** Google's 2016 Embedding Projector blog image, "important" with neighbours lit (crucial, vital, essential…). It's a 640 px image, so it will look soft. Caption it Word2Vec.
- **f16:** OpenAI's "Why Language Models Hallucinate" paper: a birthday question, then 3 different wrong dates. The idea gets across, but it is a paper, not a chat screen.
- **f21:** p1 is Anthropic's Claude demo, with real streaming, large and readable. Use only about 36.5–40.2 s; a code panel follows. p2 is ChatGPT's Search demo, too small to read. The script says "a chatbot", so p1 qualifies.
- **f1:**
  - **p1, ChatGPT:** after 2 redos, it is OpenAI's Microsoft Store screenshot of the "ChatGPT Work" home. The knot logo is small and pale. The sidebar and a demo account name ("Ed Bayes") are in frame, and no crop is stored. If you use it, crop to about left 0.33, top 0.44, width 0.50, height 0.50 (800×450, soft).
  - **p2, Claude:** Anthropic's tutorial, 98.5–100.5 s. Right.
  - **p3, Gemini:** "Hi, I'm Gemini". Right.

  Record your own 3 screens.
- **f20 (not found)** after 19 sources. The checker spotted one the session missed: OpenAI Academy's "Meet ChatGPT: Ask Your First Question", youtube.com/watch?v=4UTn7oWvSJc, with a question typed on a phone from about 0:26.5. Your own recording is the plan anyway.

**Piece order:** in some result files, the pieces array is not in id order (f1 at first, f16). The ids are right. Check in the footage review that montages play in the order of the words.

**Redos:** 2 rounds, the limit.
- Round 1 covered 13 marks: f1, f4, f5, f6, f11, f13, f15, f16, f17, f19, f20, f21 and f23.
- Round 2 covered f1 and f20.
- f4, f5, f13, f17, f19 and f23 went from weak or not found to pass. f20's first, weak clip was replaced by an honest not-found.

Review **round r1** in the app.
