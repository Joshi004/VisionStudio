# How a straight line learned to talk: notes

`script.txt` holds only spoken words: 1,952 words, about 12:10 at 160 words a minute.

Rewritten on 17 December 2026 after the owner's review of the first draft. This is the channel's first concept explainer, so it doesn't follow the review scripts' format. There's no intro about who's talking, no step labels, no verdict and no comment prompt. It's told the way you'd explain it to a friend. Add an outro if you want one.

No evidence has been captured yet. The numbers are arithmetic, or come from Qwen3-8B's config file, model card and launch blog, all checked on 17 December.

## The story

A straight line picks up 1 new ability at a time until it can write. Each new idea answers the question a listener would ask next:
- How does the line change? A number inside it.
- Who picks that number? Examples and nudging.
- How do you get a curve? A bend.
- What about more inputs? A sheet, then layers.
- How do words get in? Tokens and lists of numbers.
- Where do the examples come from? The next word in real text.
- How does it remember Tokyo? Looking back.

Near the end, one paragraph walks through what happens when you type a question into ChatGPT. It uses only pieces the viewer has already seen. That's where it should feel like magic: every sentence is something they now understand.

2 threads tie it together:
- **The 2 in y = 2x.** It's the first parameter, it gets found by nudging, and in the end every one of the 8.2 billion numbers turns out to be one just like it.
- **The nudge.** Guess, see how wrong you are, nudge. It comes back for the word lists, for the Tokyo sentence, for the chatbot's extra training, and for attention.

The opening ("If you could open one up… Numbers.") comes back at the end ("No grammar book. No list of facts. Just numbers.").

## Title and thumbnail

> **How a Straight Line Learned to Talk**
> **What's Actually Inside ChatGPT? It Starts With y = x**

Thumbnail: a straight line on graph paper, with a speech bubble coming off its end.

## Beats and pace

Timestamps at 160 words a minute.

| Time | Beat | What clicks |
|---|---|---|
| 0:00 | Opening | Inside a chatbot: just numbers |
| 0:31 | The line | Number in, number out. "That's ChatGPT too." |
| 1:11 | The 2 | A parameter is a number that changes the line |
| 2:07 | The puzzle | The computer finds the numbers by guessing and nudging |
| 3:30 | Backpropagation | The trick that makes nudging billions of numbers possible |
| 3:52 | The curve | A line can't bend. "Below 0, make it 0" fixes that. Neurons. |
| 5:37 | More inputs, then layers | A sheet, then 1,000 inputs, then stacked layers. A million in a single layer. |
| 6:47 | Words | Tokens, 4,096 numbers per token, scores for all 152,000 |
| 8:11 | Learning from text | Tokyo → Japanese. 36 trillion guesses. Nobody teaches it grammar. |
| 9:48 | Looking back | Attention, built from the same multiply and add |
| 10:40 | The whole picture | Everything, in one go. The typing isn't an effect. |
| 11:51 | Ending | 70 billion numbers like the 2. "A straight line learned to talk." |

The pace rises on its own:
- **The first 4 minutes are slow and hands-on.** Every number can be checked in your head.
- **The middle moves quicker**, because each new idea reuses the old ones ("the same multiply and add", "just like our 2").
- **The whole-picture paragraph is the fastest part of the video**, and it can be, because nothing in it is new.

## What the viewer has to see

- **One graph that keeps changing** (0:31 to 6:47):
  - the line
  - the 2 as a slider, tilting it
  - the +1 lifting it
  - the 3 puzzle dots, with the guessed line swinging in and the gap shown at x = 2
  - the x² dots
  - 1 kink, then a V, then 10 kinks following the curve
  - the tilted sheet folding along a crease
  - rows of neurons stacking into layers
- **The Tokyo sentence** (6:47 to 10:40):
  - cut into tokens
  - one token turning into a long strip of 4,096 numbers
  - score bars at the top, with "Japanese" growing from almost 0 as it gets nudged
  - then arcs from "fluent" back to the earlier words, thickest to "Tokyo"

  If you want real bars, run Qwen3-8B on the sentence and show its actual top 5. The narration doesn't quote any values.
- **The whole picture** (10:40) works best as one continuous animation that reuses every earlier visual: tokens, lists, layers with arcs and kinks, the score bars, then the new token sliding onto the end and the loop starting again.
- **At "Download it"**, show Qwen3-8B's real Files page (about 16GB) and its config.json (`"num_hidden_layers": 36`, `"hidden_size": 4096`). It's real proof that a model is a file of numbers.
- **The last line**: cut back to the y = x line from the start.

## Numbers and sources

| Script says | Source or check |
|---|---|
| Off by 4, then 3.8 | Arithmetic: 0.5 × 2 = 1, 0.6 × 2 = 1.2 |
| "A few hundred little nudges" | Our own run on 17 December: plain gradient descent from y = 0.5x reaches y = 2x + 1 in 138 to 696 steps, depending on step size |
| Backpropagation does every number "in one go" | 1 backward pass gives the direction for every parameter at once, at about twice the cost of running the model forward (Kaplan et al. 2020) |
| 10 kinks, 11 pieces, "really closely" | From x = −3 to 3, the worst gap is about 0.04, on a curve that runs from 0 to 9 |
| "Proved… any smooth curve" | Cybenko 1989; Hornik, Stinchcombe & White 1989; Leshno et al. 1993, which covers ReLU. It holds over a bounded range |
| Bends on bends get complicated fast | Montúfar et al. 2014: the number of straight pieces can grow exponentially with depth |
| A million in a single layer | 1,000 × 1,000 weights, plus 1,000 biases |
| About 152,000 tokens | Qwen3-8B config.json `vocab_size`: 151,936 |
| 4,096 numbers per token | config.json `hidden_size`: 4096 |
| About 1 in 150,000 | 1 in 151,936 if every token starts equally likely, which random numbers come close to |
| About 36 trillion tokens | Qwen3 blog, 29 April 2025: "approximately 36 trillion tokens covering 119 languages and dialects" |
| 36 layers | config.json `num_hidden_layers`; model card "Number of Layers: 36" |
| 8.2 billion | Model card "Number of Parameters: 8.2B". Our own count from config.json gives 8,190,735,360 |
| About 16GB | 8.19 billion numbers × 2 bytes (`torch_dtype: bfloat16`) = 16.4GB. Check the Files page before showing an exact figure |
| 8 billion, 70 billion | Round examples. 8B and 70B are common model sizes |

## Simplified on purpose

1. **The bend.** Qwen3 uses a smoother bend (SiLU) inside a gated block, not ReLU. The idea is the same, and the script never claims Qwen3 uses ReLU.
2. **"Every word… is another example."** Strictly, every token is.
3. **Nudging.** Real nudges are averaged over big batches, using a smarter nudging method (AdamW). It's still guess, check, nudge.
4. **Attention.** The script describes the score ("how useful is that one?") and the mixing. It skips heads, query/key/value and softmax.
5. **Also skipped:** word order (RoPE), residual connections and normalisation.
6. **"Extra training on top"** covers fine-tuning, preference training and reinforcement learning in one sentence.
7. **"About 16GB of numbers."** The download also has a few small files: the token list and the settings.
8. **"The whole model running once."** Mixture-of-experts models use only part of their numbers for each token.

## Spoken form

- **Formulas are written the way they're said**, so Parakeet can match them: "y equals 2x plus 1", "x squared", "minus 1". On screen, show the symbols: y = 2x + 1, y = x².
- **"A million" is written as said.**
- **Pronunciation:**
  - Qwen: "chwen"
  - ReLU: "RAY-loo"

## Where to cut (to about 11 minutes)

- **The backpropagation paragraph, about 60 words.** The story works without the name.
- **"Mathematicians have proved…", about 20 words.**
- **The 3 inputs and 1,000 inputs paragraph, about 40 words.** Keep the 2-input sheet.
- **The chatbot's extra training, about 45 words.** Keep it if you can: without it, the video implies chatbots come from raw text alone.
- **"That's why you can ask the same question twice…", about 15 words.**

## Later concept videos

These would continue the same story:
- **How a text predictor becomes a chatbot:** fine-tuning, feedback, and where "thinking" comes from.
- **Mixture of experts:** why a big model can use only a small part of itself for each token.
- **Why models make things up:** what the next-word goal does when the model doesn't know.
