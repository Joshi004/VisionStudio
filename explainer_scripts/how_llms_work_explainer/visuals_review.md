# Visuals review: evidence, footage and graphics (project 100, AI Simplified)

Reviewed on 24 December 2026 by the vision-visuals skill. This is the second pass. The owner's brief for it: "this is explainer video so graphics would be more important than footage or proofs", and the viewer should understand the concept very easily.

These notes are for whoever does the next pass, a person or a model. Each item carries its own hint or note in the app. The first pass is kept in `visuals/visuals_review_2026-12-17.md`.

**Why a second pass was needed.** The script was edited after the first one. 11 of its 30 graphics were lost because their words changed (the graphics fell to about 25% of the time), and 2 items (c5, f14) no longer matched the story, which blocked all further research.

## The idea behind the mix

**Graphics teach, the presenter turns the page, and real things appear where the script names one.** Wherever the words describe something you could see, the picture now shows it, in step with the words. Each graphic holds 1 idea.

- **Graphics** carry every explanation, from the first y = x to the climb through the whole model.
- **The presenter** keeps the hook, the promise, the hand-offs, the jokes, the wonder and the close. The longest stretch of presenter alone is 11.7 s (it was 26.5 s).
- **Footage** stays where the real thing is the point: the 3 chat apps, a school maths page, the 8B and 70B model pages, the 1986 paper, PyTorch's ReLU page, Qwen3-8B's own pages, books and articles, "Attention Is All You Need", a chatbot really typing, the 16GB download.
- **Evidence** stays on the lines a sceptic would check. On 4 of them the proof shares the screen with a graphic that says what it means.

### Two example threads
- **"What's the capital of Japan?"**: the closed box (g4), the tokens (g31), the lists (g33), the layers (g36), then the finale (g50 to g52). The viewer follows their own question all the way through.
- **The Tokyo sentence** appears only once it is spoken: the example card (g38), the scores (g39), the sliding cover (g40), then attention (g46 to g48).

### Recurring pictures
1. **The squared-paper graph:** g2, g5, g6, g8, g10 to g12, g17 to g19, g21, g22, g24, then 3D in g26, and g55 closes on the first line.
2. **The closed box:** g3 (numbers), g4 (words, a big "?"), g49 (every piece goes in), g50 (it opens).
3. **The in → out card:** g9, g17, g38. The same card first holds numbers, then words.
4. **The small slider = a learned number:** g5 to g8, then walls of sliders in g7, g14, g15, g39, g41 and g53.
5. **The ring, always "Guess", "Check", "Nudge":** g13, g34, g45, g53.
6. **The neuron dot with a kink inside:** g23, g24, g25, g27, then rows of dots in g28, g29, g36, g50 to g52.
7. **The wall of digits:** g1 and g54, the opening and the close.

## How the app draws a graphic (read this before changing a note)
Checked in `shot_graphic_brief_writer.py` and `graphics_component_writer.py`:
- **Each graphic is made alone.** The maker never sees another graphic, so "same graph as before" means nothing to it. Every note describes its whole picture, in fixed phrases ("squared paper", "small slider", "chunky closed box").
- **Only spoken numbers may be shown:** those in the graphic's words, or in the sentence just before or after. So the notes ask for no real Qwen3 values. They are in `visuals/real_numbers.md` if the owner wants them.
- **At most 8 beats and about 12 words** on screen.
- **Colours come from the theme.** Its accent is orange, so "accent colour" gives orange learned numbers.

## Choices worth knowing
- **Footage kept under a graphic, on purpose.** f2, f4, f6, f9, f10, f11, f15, f16, f18 and f20 are never seen, because a graphic explains those words better. Most were the first pass's weak captures. They were not removed: delete the graphic and the reviewed footage is back.
- **4 splits**, proof on one side and meaning on the other: c2 with g24 (any curve), c4 with g32 (the token list), c9 with g33 (4,096 numbers), c7 with g43 (good answers, feedback).
- **g22 needs g19.** g19 teaches that adding means stacking heights. Without it, kinked lines adding up to a V is magic.
- **g16 corrects the narration quietly.** The words say "differential equations"; the picture shows a slope and a ball rolling downhill, which is the right idea.
- **g37 uses "Name a fruit."**, because the capital of Japan has 1 right answer and a random pick would look like a mistake.
- **g41's counter says "tokens"**, although the words say "36 trillion words".
- **The run g10 to g12** (3:00 to 3:58) is the core lesson. The presenter breaks it once, on "So that was the right direction. Keep going that way."

## What the reviewers changed
4 fresh reviewers read the plan. The big changes:
- **Fact-checker and final check** (which corrected 15 of the 55 finished notes):
  - attention now happens inside every layer, not once after all 36 (g51);
  - 2 kinks make a V only when they meet at 1 spot, and 10 kinks give 11 pieces only when they are all apart (g22);
  - 0.5 to 0.6 tilts the line, it doesn't lift it (g11);
  - the model never sees the words after the blank (g40, g42).
- **Beginner viewer:**
  - the notes stand alone, with no "same graph as before";
  - "adding lines" is shown before it is needed (g19);
  - 2 inputs have their own step (g25);
  - one question runs from the box to the finale.
- **Producer:**
  - the split on "any smooth curve" (c2, g24);
  - the slope picture inside the backpropagation aside (g16);
  - every piece goes into the box before the finale (g49).

**Not taken:**
- **Dropping c3 and c7** (producer). The owner had already accepted them. c3 now shows 1 page instead of 2, and c7 shares the screen with g43.
- **Dropping PyTorch's ReLU page, f8** (producer). It is a real thing between 2 graphics, and only 3 s.
- **A real Qwen3 token list with ids, and real weights on screen** (producer). The app only draws numbers that are spoken.

## Decisions on existing items
| Item | Decision | Why |
|---|---|---|
| c1, c2, c4, c6, c7, c8 | Kept, untouched | Reviewed and accepted |
| c3 | Kept, 1 page instead of 2, researched again | Its sentence changed in the story; 2 pages in 3.4 s was too fast |
| c5 | Replaced by c9 | Its words changed ("In Qwen3-8B" is now "In Qwen3") |
| f1 to f12, f15 to f23 | Kept, untouched | Reviewed; 10 of them now wait under a graphic |
| f13 | Kept, researched again | Its sentence changed in the story |
| f14 | Dropped | Its words changed, and g31 now cuts a sentence into real tokens |
| f24 | Dropped | The owner accepted c7 on the same words, so it would never be seen |
| The 19 graphics left from the first pass | Rewritten or replaced | They pointed at each other, and 11 more were missing |

What was stored before this pass is in `visuals/stored_before_2026-12-24.json`.

## Beat map (story order, real times from the recorded takes)
Footage that is never seen is left out.

| Time | Words (start) | Track | What the viewer sees |
|---|---|---|---|
| 0:00 | "What's actually inside ChatGPT? Or Claude, or…" | Footage f1 | 3 pieces in this order, one per name: ChatGPT, Claude, Gemini, each its own chat screen with the logo and an… |
| 0:04 | "If you could open one up, what would you find?" | Presenter | The presenter |
| 0:07 | "Numbers. Billions of them. No rules, no…" | Graphic g1 | Tiny digits, too small to read as values (texture, not data; no model name), spread out from the centre until they fill the frame like a wall.… |
| 0:16 | "So how does a pile of numbers write an essay,…" | Presenter | The presenter |
| 0:28 | "the simplest equation you learned at school," | Footage f3 | A real school maths page: a straight-line graph drawn on squared paper (y = mx + c, or y = 2x + 1) in a… |
| 0:31 | "and add 1 small idea at a time. None of it is…" | Presenter | The presenter |
| 0:37 | "Here it is. y equals x. You put a number in,…" | Graphic g2 | Squared paper, 'y = x' large. 3 in, 3 out; 10 in, 10 out: kept as 2 pairs. On 'Draw it' axes appear, each pair becomes a dot (3 along, 3 up) and a… |
| 1:07 | "So a number goes in, something happens to it,…" | Graphic g3 | A chunky closed box, 'in' on the left, 'out' on the right. On 'goes in' a tile marked 'number' slides in; on 'something happens' the box shivers; on… |
| 1:13 | "Believe it or not, that's ChatGPT too." | Presenter | The presenter |
| 1:17 | "Your words go in, its words come out. There's…" | Graphic g4 | A chunky closed box, 'in' on the left, 'out' on the right. 'What's the capital of Japan?' slides in; 'Tokyo is the capital of Japan.' slides out. On… |
| 1:25 | "Now let's change it a little." | Presenter | The presenter |
| 1:27 | "y equals 2x. Put in 3, and now you get 6. Look…" | Graphic g5 | Squared-paper graph that also shows below zero. 'y = 2x', the 2 in the accent colour on a slider; y = x stays as a faint line. 3 in, 6 out. The line… |
| 1:45 | "So that little number in front of x decides how…" | Graphic g6 | The formula 'y = ▢x', large. The box in front of x is the hero: accent colour, ringed, no number written in it, on a small slider. The slider moves,… |
| 1:59 | "When you hear that an AI model has 8 billion…" | Footage f5 | 3 pieces in this order, each a real page naming an 8-billion-parameter model: Meta's Llama 3 announcement… |
| 2:04 | "8 billion numbers, each one doing a little job,…" | Graphic g7 | The 2 on its small slider. Zoom out: it is one of many small sliders, every knob in a different place, more and more until they fill the screen like… |
| 2:10 | "Let's add another one." | Presenter | The presenter |
| 2:12 | "y equals 2x plus 1. The plus 1 lifts the whole…" | Graphic g8 | Squared-paper graph. 'y = 2x + 1', both numbers in the accent colour, each on a slider. The plus 1 lifts the whole line. The line then takes many… |
| 2:31 | "Okay, now a little puzzle for you. I'll give…" | Presenter | The presenter |
| 2:39 | "1 goes to 3. 2 goes to 5. 3 goes to 7. Got it?…" | Graphic g9 | A card with columns 'in' and 'out': 1 → 3, 2 → 5, 3 → 7, each row as said, then 'rule: ?'. Hold completely still on 'Got it?' so the viewer can… |
| 2:49 | "Most people spot it in a few seconds. But a…" | Presenter | The presenter |
| 2:59 | "It starts with a guess. Any guess. Say it…" | Graphic g10 | Squared paper, three dots in a steep straight row, no numbers on them. 'y = 0.5x' on a slider; its line swings in, far below the dots. On 'Put in 2'… |
| 3:16 | "Now, what if we make that 0.5 a little bigger?…" | Graphic g11 | Squared-paper graph, three dots, the line y = 0.5x too low, a red gap at 2 along the bottom. The slider goes from 0.5 to 0.6 and the line tilts up a… |
| 3:31 | "So that was the right direction. Keep going…" | Presenter | The presenter |
| 3:35 | "Do the same with the other number. Check all 3…" | Graphic g12 | Squared-paper graph, 3 dots, the line too low, two sliders: 'tilt' and 'slide'. On 'the other number' only 'slide' moves: the line lifts. On 'all 3… |
| 3:58 | "Nobody told the computer the answer. It found…" | Presenter | The presenter |
| 4:06 | "Guess, see how wrong you are, nudge, go again." | Graphic g13 | A ring with 3 stops, clockwise: 'Guess', 'Check', 'Nudge'. Each lights exactly as it is said; on 'how wrong you are' the 'Check' stop shows a small… |
| 4:11 | "That's what people mean when they say an AI…" | Presenter | The presenter |
| 4:19 | "with 2 numbers, you can fiddle with them one at…" | Graphic g14 | 2 sliders: one moves, then the other, easily. Then sliders multiply and the view pulls back to a full wall of tiny sliders, every knob in a different… |
| 4:30 | "But there's a beautiful bit of maths called…" | Footage f7 | Rumelhart, Hinton & Williams, 'Learning representations by back-propagating errors', Nature 323, 533–536 (9… |
| 4:34 | "In one go, it tells you, for every single…" | Graphic g15 | A wall of small sliders fills the frame. A red mark, 'how wrong', flashes at the right edge and one fast sweep of light crosses the wall; every… |
| 4:42 | "That one trick is behind pretty much every AI…" | Evidence c1 | ACM 2018 Turing Award release (acm.org, 27 Mar 2019), Hinton's backprop paragraph: highlight 'The… |
| 4:48 | "I know backpropagation sounds scary, and trust…" | Presenter | The presenter |
| 4:55 | "For your curiosity, I can say backpropagation…" | Graphic g16 | A ball on a smooth valley-shaped curve; its height is labelled 'how wrong'. A short straight line rests on the curve at the ball and shows the slope.… |
| 5:04 | "if you want me to simplify that in separete…" | Presenter | The presenter |
| 5:14 | "1 goes to 1. 2 goes to 4. 3 goes to 9. That's y…" | Graphic g17 | A card, 'in → out': 1 → 1, 2 → 4, 3 → 9, each as said, then y = x². The pairs become three dots on squared paper, x along the bottom, y up the side.… |
| 5:29 | "But if you look here, our formula is stuck.…" | Graphic g18 | Squared-paper graph: three dots on a faint curve, and 'y = ?x + ?' with two sliders. The straight line tilts, then slides; it can touch two dots but… |
| 5:42 | "You might think, fine, just add a few lines…" | Graphic g19 | Squared paper, two straight lines. At one spot the height of one is lifted on top of the other: 'add = stack the heights'. Done all along, it makes a… |
| 5:56 | "So we add something new, and it's almost silly…" | Presenter | The presenter |
| 6:01 | "After you multiply and add, look at the answer.…" | Graphic g20 | A level line marked 0. After a small 'multiply, add' step, bars arrive one at a time at a gate: 'below 0? make it 0'. A bar standing above the line… |
| 6:09 | "It even has a funny name: ReLU." | Footage f8 | PyTorch docs page for torch.nn.ReLU (docs.pytorch.org): the title 'ReLU' and its formula ReLU(x) = max(0, x).… |
| 6:13 | "Draw that, and you get a line that lies flat,…" | Graphic g21 | Squared paper with a bold level line across it, no label. A straight line climbs from below it to above it. The part below is pushed up until it lies… |
| 6:23 | "Now take a few of these kinked lines, give each…" | Graphic g22 | Squared paper, faint U curve. A few kinked lines appear, each kink at its own spot. '2': one falls then lies flat, one lies flat then rises, kinks… |
| 6:47 | "Now here is a funny thing:" | Presenter | The presenter |
| 6:49 | "that little combination, multiply, add, then…" | Graphic g23 | Three steps in a row, each lit as said: a × for 'multiply', a + for 'add', and a small kinked line for 'bend'. A circle closes round all three and… |
| 6:56 | "Which sounds very grand, for something you…" | Presenter | The presenter |
| 7:00 | "And mathematicians have proved that with enough…" | Evidence c2 | Leshno, Lin, Pinkus & Schocken 1993, Neural Networks 6(6), abstract: highlight 'can approximate any… |
| 7:03 | "with enough of them, you can match any smooth…" | Graphic g24 | Must read at half width first. Squared paper with a faint wavy curve; beside it neuron dots drop in one at a time, each with a small kink inside.… |
| 7:16 | "Now, so far, only 1 number goes in. Let's give…" | Graphic g25 | One neuron: a circle with ×, + and a small kinked line inside, one arrow going in, one answer coming out. On 'give it 2' a second arrow arrives. On… |
| 7:24 | "and what happens if you stack lines together in…" | Graphic g26 | 3D, camera still. Floor edges: 'first input', 'second input'; upright edge: 'the answer'. Straight lines side by side become one flat, tilted sheet;… |
| 7:41 | "With 3 inputs, we can't draw it anymore. With…" | Presenter | The presenter |
| 7:49 | "It's exactly the same. Multiply each input by…" | Graphic g27 | One neuron, but now a whole fan of arrows comes in, each with its own small slider ('weight'). As said: every arrow is multiplied (×), they all pour… |
| 7:57 | "And then you stack them. A row of neurons takes…" | Graphic g28 | Solid dots, the neurons, line up in a horizontal row. Inputs feed them from below; each dot lights and sends its answer up to every dot of the next… |
| 8:09 | "And because every layer bends what the layer…" | Graphic g29 | Left: rows of dots, the layers, light up from the bottom. Right: the shape after each row. A straight line goes in; after the first layer it has a… |
| 8:17 | "That's the "deep" in deep learning. It just…" | Presenter | The presenter |
| 8:25 | "If a layer takes 1,000 inputs and has 1,000…" | Graphic g30 | A row of inputs below, a row of neurons above. The first input draws a line to every neuron, then the second does, then all 1,000 at once until the… |
| 8:41 | "Now, all of this works on numbers. But ChatGPT…" | Presenter | The presenter |
| 8:50 | "From here on, let's use a real model, so you…" | Footage f12 | Qwen3-8B's Hugging Face page (huggingface.co/Qwen/Qwen3-8B): the header with the Qwen logo, 'Qwen3-8B', the… |
| 8:56 | "We will call it just Qwen3 hereafter" | Presenter | The presenter |
| 9:00 | "It's a free model from Alibaba that anyone can…" | Evidence c3 | qwenlm.github.io/blog/qwen3 (29 Apr 2025): highlight 'six dense models are also open-weighted … Qwen3-8B …… |
| 9:03 | "so we know exactly what's inside it." | Footage f13 | Qwen3-8B's config.json on Hugging Face (huggingface.co/Qwen/Qwen3-8B/blob/main/config.json): a quick pan that… |
| 9:06 | "First, your text is chopped into little pieces…" | Graphic g31 | One line of text, 'What's the capital of Japan?', is cut into pieces and each becomes a tile: What \| 's \| the \| capital \| of \| Japan \| ?. Label:… |
| 9:15 | "Qwen3 has a fixed list of about 152,000 of them." | Evidence c4 | Qwen3-8B's config.json on Hugging Face (huggingface.co/Qwen/Qwen3-8B/blob/main/config.json): highlight… |
| 9:15 | "Qwen3 has a fixed list of about 152,000 of them." | Graphic g32 | Must read at half width. A long list of tokens rolls past like a phone book, one short word or word piece per row: the, Japan, ing, capital, Tokyo,… |
| 9:21 | "Then each token gets swapped for a list of…" | Graphic g33 | Must read at half width. The word tile 'Japan' flips into one tall column of small shaded cells, its list of numbers, running off the screen; counter… |
| 9:25 | "In Qwen3, that's 4,096 numbers for every token." | Evidence c9 | Same file as c4, capture from the same URL (huggingface.co/Qwen/Qwen3-8B/blob/main/config.json): highlight… |
| 9:30 | "And this is the lovely bit." | Presenter | The presenter |
| 9:32 | "Nobody decides those numbers either. They start…" | Graphic g34 | A tall column of small sliders, knobs at random places. Beside it a ring with 3 stops, 'Guess', 'Check', 'Nudge', turns; with each turn the knobs… |
| 9:41 | "And over time, words that get used in similar…" | Graphic g35 | Word dots scattered at random: tea, coffee, Tokyo, Paris, dog, cat. They drift until words used alike sit close together: tea by coffee, Tokyo by… |
| 9:47 | "Nobody planned that. It just happens." | Presenter | The presenter |
| 9:50 | "So now your sentence is a stack of these lists,…" | Graphic g36 | The tiles What 's the capital of Japan ? stand in a row, each with a tall column of small shaded cells above it. All the columns rise together… |
| 9:58 | "At the very top, the model does the opposite." | Presenter | The presenter |
| 10:01 | "It gives a score to every token on its list,…" | Graphic g37 | 'Name a fruit.' and an empty slot: 'what comes next?'. One score bar per token: Apple tall, Mango and Banana shorter, a long flat tail, 152,000. The… |
| 10:22 | "So how does it learn all this? The same way as…" | Presenter | The presenter |
| 10:27 | "Remember, 1 goes to 3, 2 goes to 5? For a…" | Graphic g38 | A card with columns 'in' and 'answer': 1 → 3, 2 → 5. Then a new row in the very same layout: 'My sister lives in Tokyo, so she speaks fluent' → '?'.… |
| 10:44 | "At the start, the numbers are random, so the…" | Presenter | The presenter |
| 10:49 | ""Japanese" gets the same tiny chance as every…" | Graphic g39 | Score bars, all the same tiny height: banana, Tuesday, Japanese, the, blue: 'about 1 in 150,000'. Then a wall of small sliders behind them ticks,… |
| 11:06 | "Then it does the same with the next word. And…" | Graphic g40 | Running text, '…so she speaks fluent Japanese', then one covered word; nothing is shown to its right. On 'the next word' the cover lifts: 'and', a… |
| 11:11 | "Every word in every book, article and web page…" | Footage f17 | 3 pieces in this order, one per word said: a real printed book page (a Project Gutenberg or archive.org… |
| 11:17 | "Qwen3 learned from about 36 trillion tokens." | Evidence c6 | Qwen3 blog (qwenlm.github.io/blog/qwen3, 29 Apr 2025), Pre-training: highlight 'approximately 36 trillion… |
| 11:21 | "That's 36 trillion words it guesses, and every…" | Graphic g41 | One big counter climbs to 36 trillion, label 'tokens to guess'. Behind it lines of text stream past, and a faint wall of small sliders ticks with… |
| 11:28 | "And here's the part that still amazes me.…" | Presenter | The presenter |
| 11:40 | "But to get really good at that, across all that…" | Graphic g42 | Four cards are there from the start, each ending in a blank that fills when its name is said. Grammar: 'She is, they ___' → are. Facts: 'Tokyo is in… |
| 11:54 | "The chatbot you actually talk to then gets some…" | Evidence c7 | OpenAI 'Introducing ChatGPT' (30 Nov 2022), Methods: highlight the RLHF line and the line on trainers writing… |
| 11:59 | "with examples of good answers, and feedback on…" | Graphic g43 | Must read at half width. Two quick cards. 'Good answers': a question with a well-written reply, ticked in green. 'Feedback': one question, two… |
| 12:03 | "That's what makes it answer you, instead of…" | Graphic g44 | 'What's the capital of Japan?' goes to two cards. Right, 'with extra training', lights first and answers: 'Tokyo.' On 'carrying on' the left card,… |
| 12:08 | "But it's the same trick. Guess, check, nudge." | Graphic g45 | A ring with 3 stops, clockwise: 'Guess', 'Check', 'Nudge'. Each lights exactly as it is said, and the arrow moves on to the next. The ring is large… |
| 12:13 | "We're still missing something, though." | Presenter | The presenter |
| 12:15 | "Look at that Tokyo sentence again. To guess…" | Graphic g46 | Word tiles in a row: My sister lives in Tokyo , so she speaks fluent ___. Everything but 'fluent' goes dark; above the blank float 'French?',… |
| 12:25 | "So in every layer, before the neurons do their…" | Graphic g47 | Word tiles in a row: My sister lives in Tokyo , so she speaks fluent. First, a few tiles in turn throw arcs back to the tiles before them, never… |
| 12:41 | "And it works that out with the same multiply…" | Presenter | The presenter |
| 12:45 | "The higher the score, the more of that token's…" | Graphic g48 | Word tiles in a row: My sister lives in Tokyo , so she speaks fluent, each with a small column of cells. Arcs from the earlier tiles to 'fluent':… |
| 12:56 | "That's called attention. And how does the model…" | Footage f19 | arXiv 1706.03762, 'Attention Is All You Need' (Vaswani et al., 2017): the first page of the PDF, zoom on the… |
| 13:01 | "You can probably guess by now. More numbers.…" | Presenter | The presenter |
| 13:09 | "And that's every piece. Let's put them together." | Graphic g49 | Six small picture cards in one row, all there at once: a line with a slider; a ring arrow, 'nudge'; a kinked line, 'bend'; rows of dots, 'layers';… |
| 13:13 | "When you type a question into ChatGPT, here's…" | Graphic g50 | A big chunky closed box with a '?' on it. 'What's the capital of Japan?' is already typed in a plain chat bar and is sent into the box; on 'actually… |
| 13:17 | "Your words are chopped into tokens. Each token…" | Graphic g51 | A tower; the camera only moves up. Foot: 'What's the capital of Japan?' in tiles; each grows a column of cells. They rise through stacked rows: '36… |
| 13:47 | "And then the whole thing runs again, with that…" | Graphic g52 | A tall tower of rows of dots; at its foot the tiles What 's the capital of Japan ?. At once 'Tokyo' drops from the top onto the end of the row. On… |
| 13:55 | "So when you watch a chatbot type out its answer…" | Footage f21 | Owner upload first: screen recording of Qwen3-8B running locally (LM Studio or Ollama) typing out an answer,… |
| 14:01 | "Every little piece really is the whole model…" | Presenter | The presenter |
| 14:06 | "And every number it used along the way was…" | Graphic g53 | A wall of small sliders; the camera flies into one and beside it stands the slider of the 2 in y = 2x: the same thing. Then a ring with 3 stops,… |
| 14:17 | "Over and over again. Its that simple" | Presenter | The presenter |
| 14:21 | "Qwen3-8B has 8.2 billion of those numbers." | Evidence c8 | Qwen/Qwen3-8B model card on Hugging Face, Model Overview list: highlight 'Number of Parameters: 8.2B', with… |
| 14:25 | "Download it, and that's what you get. About…" | Footage f22 | 2 pieces. 1) Owner upload: the downloaded bf16 Qwen/Qwen3-8B folder in Finder, safetensors files, total about… |
| 14:30 | "No grammar book. No list of facts. Just numbers." | Graphic g54 | A wall of tiny digits fills the frame (texture, not data; no model name). 'grammar book' and 'list of facts' land on it, large, and are struck out… |
| 14:34 | "So next time you hear that a model has 70…" | Footage f23 | 3 pieces in this order, each a real page naming a 70-billion-parameter model: Meta's Llama 3 announcement… |
| 14:41 | "70 billion little numbers, each one just like…" | Presenter | The presenter |
| 14:52 | "And that's how a straight line learned to talk." | Graphic g55 | Opens on squared paper with the plain straight line 'y = x' already drawn. On 'learned' a speech bubble pops out of the line's top end, complete at… |

## Coverage
2,056 words, 14:56, timed from the recorded takes. On a split, both items are counted, so the shares add up to a little over 100%.

| Layer | Items | Seconds on screen | Share |
|---|---|---|---|
| Graphics | 55 | 599 | 67% |
| Presenter | - | 182 | 20% |
| Footage | 22 (10 never seen) | 55 | 6% |
| Evidence | 8 | 45 | 5% |

## Open points

### For the owner: the narration (nothing was changed)
- **"backpropagation is nothing but basic differential equations"** is wrong. It is differentiation (the chain rule). Say "basic differentiation" if the line is recorded again.
- **"That's 36 trillion words it guesses"**: they are tokens, and the proof on screen just before says "tokens". "36 trillion little guesses" was right.
- **"how we found the 2 in our equation y equals 2x"**: the 2 was found in y = 2x + 1. Minor.
- **Typos in the story text**: "separete", "lets me know", "Its that simple", "hereafter" with no full stop, "you see?.". Captions may show them.

### For the owner: footage
- **f1** shows 2 pictures for 3 names. The Claude piece was not kept in the footage review, so "Or Claude" has no picture of its own.
- **Your own recordings still beat the web** for f1 (the 3 chat screens) and f21 (a chatbot typing). See the first review for the list.

### Watch when the graphics are drawn
- **g1 and g54** need a wall of tiny digits that nobody says. If the digits don't come out, ask again, or remove the graphic to show f2.
- **g22, g26 and g51** are the hardest to draw. Check them first.

## Chart leads
None in this round.

## Research results (round r2, 24 December 2026)
| Layer | Found | Partial | Not found | Contradicted | Blocked |
|---|---|---|---|---|---|
| Evidence (2 claims) | 2 | 0 | 0 | 0 | 0 |
| Footage (1 mark) | 1 | 0 | 0 | 0 | 0 |

Every capture was opened and checked, and all 3 pass:
- **c3:** the Qwen3 launch post, 29 April 2025: "six dense models are also open-weighted, including … Qwen3-8B … under Apache 2.0 license." The highlight covers the whole sentence.
- **c9:** Qwen3-8B's config.json, `"hidden_size": 4096`, line 11. The import's note "the claim says 3" comes from the name Qwen3.
- **f13:** the same file, framed on lines 10 to 29. It took 1 redo: the first frame was too wide to read on a phone.

The first footage session stopped before doing any work, because it tried a command it is not allowed to run. It was run again with clearer instructions.

Round r1's results are in the first review.
