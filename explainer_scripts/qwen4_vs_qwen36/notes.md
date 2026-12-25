# Qwen4-35B-A3B vs Qwen3.6-35B-A3B: notes

`script.txt` holds only spoken words. It's about 865 words, so roughly 5 minutes 20 seconds at the pace of the earlier scripts (155 to 165 words a minute). The brief asked for about 5 minutes. Cuts that bring it to about 5:00 are listed at the end.

The research behind it is the notes folder `research_notes/Qwen4 launch claims vs reality/` (`launch_claims.md`, `model_internals.md`, `independent_evals.md`, `user_reaction_adoption.md`), done on 10 December 2026. The figures most likely to change were checked again on 11 December 2026 (see "Re-checked on 11 December" below). **No evidence has been captured yet.** Every number still has to pass an evidence round before it goes on screen.

## Title

Suggested titles, strongest first:

> **Qwen4 vs Qwen3.6: Alibaba Changed the Exam**
> **The Model Missing From Qwen4's Launch Chart**
> **Qwen4 vs Qwen3.6: What Really Changed (It's Not What the Launch Said)**

Thumbnail idea: Alibaba's 4-bar launch chart with a 5th, empty bar outlined in red and labelled "Qwen3.6?". A second option is a big "0% → 21%".

## How the story is built

### The viewer's question, and the promise

The viewer clicks for "is Qwen4 worth switching to from Qwen3.6?". Alibaba's launch never answers it, because it leaves Qwen3.6 off the chart. So the script turns that gap into a mystery: **why is the model it replaces missing?** The answer at about 3:00 is the main insight of the video: Alibaba changed the exam. On the old kind of test the 2 models are nearly the same. On the new kind, the gap is huge.

Three promises are made in the first 40 seconds and kept:
1. **What really changed.** Paid off at "Not how much the model knows. How much it can get done." (about 3:45).
2. **Which claims hold up.** Paid off claim by claim. 3 are weaker than they sound, and the 4th holds up.
3. **"The one thing that got worse. It's not on any chart."** Paid off with the language leak (about 4:00).

There is also a planted detail: **"on one test, the old model scored exactly 0"**. It's paid off at about 3:30, inside the "new exam" beat.

### Story shape

1. **Cold open (about 35 seconds):** the missing model. A visual mystery, not a claim. The contrast is that the Qwen3.6 launch charted its own predecessor, even where it lost.
2. **The promises**, plus the "exactly 0" plant.
3. **Who's talking:** 2 sentences, ending in the client's question: "Should I switch?"
4. **Open the box:** the same skeleton, with the experts identical to the last digit. Then the twist: the same name hides a model that is 58% bigger.
5. **The 4 claims, as a countdown:**
   - Claim 1, the 1M window: Qwen3.6 could already stretch to 1,010,000. What's new is the word "native", and nobody has tested it on long documents.
   - Claim 2, multimodal: true, but not new.
   - Claim 3, token efficiency: "more concise than what?". It's the most talkative model in its class. **Fairness beat:** users say the old one "chases its own tail". It's cheaper, but because of price.
   - Claim 4 is held back on purpose, so the countdown leads into the reveal.
6. **The reveal:** about 50 scores against 12, with only 2 in common. "It changed the exam." The old exam shows the same student, and the new exam shows a different one. The "exactly 0" plant pays off here.
7. **Thesis:** "Not how much the model knows. How much it can get done."
8. **The turn:** "a model trained for new jobs can lose old habits." The language leak, measured against Qwen3.6 (0 of 336). The report is still open, labelled "enhancement".
9. **Verdict, as of 11 December 2026:** by situation.
10. **Series callback:** the 9th question, "Compared with what?", which ties back to the cold open.
11. **Comment prompt:** "Are you still on Qwen3.6, or have you switched?". Every viewer who runs local models can answer it.

### Viewer psychology choices

- **Open on an absence.** A missing bar is something people can see on screen, and it makes them ask "why?" from the first line.
- **A countdown of claims.** "Claim 1… 2… 3…" tells the viewer where they are, and holding back claim 4 sets up the reveal.
- **Re-hooks every 20 to 45 seconds:**
  - "The one it replaces." (0:10)
  - "And on one test, the old model scored exactly 0." (0:35)
  - "Identical, to the last digit." (1:15)
  - "Same name. 58% bigger." (1:25)
  - "But Qwen3.6 could already stretch to 1,010,000 tokens." (1:45)
  - "More concise than what?" (2:20)
  - "each word got about 6 times cheaper." (2:45)
  - "It changed the exam." (3:10)
  - "Qwen3.6 scored 0." (3:30)
  - "But a model trained for new jobs can lose old habits." (3:55)
  - "Its label: 'enhancement.'" (4:25)
- **Plant and payoff:**
  - The vision system is planted in the files beat and paid off in claim 2.
  - "Exactly 0" is planted in the open and paid off in the new exam.
  - The missing model is planted in the open, explained by the exam, and paid off again as the 9th question.
- **Fairness beats.** Qwen4 gets real credit: a cleaner thinking style, a much lower price, and a real agent jump that "holds up". Viewers trust a narrator who isn't a fan or a hater.
- **Continuity.** It calls back to the architecture video (the 4 additions, under the same names: token picker, 4 streams, lookup table) and to the Inkling video's 8th question. If either video isn't published yet, edit those 2 lines.

## Fact sheet: every number, with its source

Use this for evidence claims. "Card" means the official Hugging Face model card.

| # | Script line | Value | Source |
|---|---|---|---|
| 1 | Launch chart: 12 tests, 4 models, no Qwen3.6 | Qwen4-35B-A3B, Qwen3.8-Flash-Next, Qwen3.8-27B, Inkling2 Mini | [score.png](https://qianwen-res.oss-cn-beijing.aliyuncs.com/qwen4-35ba3b/score.png) on the [Qwen4 card](https://huggingface.co/Qwen/Qwen4-35B-A3B) |
| 2 | Qwen3.6 launch charted its predecessor "even where the new one lost" | Qwen3.5-35B-A3B beat it on TAU3 (68.9 vs 67.2), Tool Decathlon (28.7 vs 26.9), HLE (22.4 vs 21.4) | [Qwen3.6 card](https://huggingface.co/Qwen/Qwen3.6-35B-A3B) table |
| 3 | 40 layers, 256 experts, same-size vision system | Vision encoder 446,571,248 params in both | `config.json` of both repos; `model_internals.md` §1 |
| 4 | Experts "identical, to the last digit" | 32,212,254,720 routed-expert params in both | **Our own sum** of the official safetensors headers (`model_internals.md` §1). No outside page shows this. Use a graphic labelled "our count from the official files" |
| 5 | About 36B to almost 57B parameters | 35,951,822,704 vs 56,823,261,843 | HF API: [Qwen4](https://huggingface.co/api/models/Qwen/Qwen4-35B-A3B?blobs=true), [Qwen3.6](https://huggingface.co/api/models/Qwen/Qwen3.6-35B-A3B?blobs=true) |
| 6 | 72GB to 114GB, 58% bigger | 71.93 GB vs 113.68 GB (BF16 repos) | Same HF API pages |
| 7 | The 4 additions | Token picker (Qwen Sparse Attention), 4 streams (Gated Residual), 1M window, 20B n-gram table | Qwen4 card, "Model Overview" |
| 8 | Qwen3.6 "could already stretch to 1,010,000" | "262,144 natively and extensible up to 1,010,000 tokens"; static YaRN is "potentially impacting performance on shorter texts" | Qwen3.6 card (wording re-checked 11 Dec) |
| 9 | "Alibaba's chart doesn't test long documents at all" | None of the 12 is a long-context test | score.png |
| 10 | AA main long-document test: Qwen3.6 71.7%, Qwen4 none yet | AA-LCR v1.1 | [AA Qwen3.6](https://artificialanalysis.ai/models/qwen3-6-35b-a3b), [AA Qwen4](https://artificialanalysis.ai/models/qwen4-35b-a3b) (re-checked 11 Dec) |
| 11 | Claim 2, "native multimodal" | "A native multimodal MoE model" | [@Alibaba_Qwen launch post](https://x.com/Alibaba_Qwen/status/2128672205282435077) |
| 12 | "markedly more concise" | "thinking is markedly more concise across all effort levels" | Qwen4 card, highlight 3 |
| 13 | 205,000 tokens per task, most of 19, more than twice the median | 205k vs median 88.4k, ranked #19 of 19 | AA Qwen4 page (re-checked 11 Dec. The 10 Dec notes said #16 of 16 with an 86k median.) |
| 14 | "chases its own tail" / "none of the loopy behaviour" | HN user dofm, on High reasoning | [HN 50755448](https://news.ycombinator.com/item?id=50755448) |
| 15 | $2.25 vs 36 cents per million output tokens, about 6 times | $0.38/$2.25 vs $0.06/$0.36 (6.25×) on Alibaba's API | AA pages for both models |
| 16 | About 50 scores vs 12, only 2 in common | 51 rows (29 language + 22 vision) vs 12. The 2 in common are GPQA and NL2Repo | Both cards |
| 17 | GPQA 86.0 vs 86.9 | Official cards | Both cards |
| 18 | Image reasoning 75% vs 76% | MMMU-Pro on AA | AA pages for both models |
| 19 | Terminal tasks 0 vs 21.2%; older version 44.9% | Terminal-Bench 4.1: 0.0% vs 21.2%; Terminal-Bench 2.1: 44.9% (Qwen3.6) | AA pages for both models |
| 20 | Task automation 5.2% vs 57.9% | AutomationBench-AA | AA pages for both models |
| 21 | "long-horizon agentic capabilities" | Highlight 2 wording | Qwen4 card |
| 22 | German bug report, 5 to 11%, 0 of 336 | Opened 4 Dec by pwntr; 31/609 (thinking off) and 65/609 (thinking on); "Qwen3.6-35B-A3B gives 0 of 336 on the same prompts" | [QwenLM/Qwen4 #15](https://github.com/QwenLM/Qwen4/issues/15) |
| 23 | Turkish 22.1% vs 1.8% | Commenter, 9 Dec | Same issue |
| 24 | Engine, compression and settings don't remove it | MLX and vLLM, 4-bit to FP8; template, temperature, system prompt tried; greedy decoding still produces it | Same issue |
| 25 | Still open, label "enhancement" | Labels "enhancement" and "Backlog"; open on 11 Dec; no fix in the 7 Dec model update ("main model weights remain unchanged") | Same issue; Qwen4 card changelog |

## Re-checked on 11 December

- AA verbosity is now **#19 of 19**, with an **88.4k** median. The research notes, and the Inkling video, said #16 of 16. The script uses the new figure.
- Issue #15 is still open, with no fix from a maintainer.
- Qwen4 still has no AA-LCR score.
- The Qwen org still has no Qwen4-27B or any other new Qwen4 model.
- Qwen3.6's HF downloads last month: 3,152,135. Qwen4's: 214,555.

## Where a sharp viewer could push back

- **"Almost the same student" on the old exam** rests on GPQA (+0.9) and MMMU-Pro (+1). On AA's HLE-Diamond, Qwen4 did improve, from 6.9% to 11.1%. The line is fair, but if a commenter raises HLE, they have a point.
- **Claim 3's rebuttal compares Qwen4 with its size class, not with Qwen3.6.** AA has no token count for Qwen3.6 on the current index. The script asks "more concise than what?" and never says Qwen4 is wordier than Qwen3.6. Keep it that way.
- **"About 6 times cheaper" is Alibaba's API list price.** On OpenRouter, the output price gap is about 5× ($0.70 vs $0.144). The verdict line says "through the API". Add "Alibaba's" if you want to be exact.
- **"Older, easier version"**: "easier" is inferred from the scores (Qwen3.6 got 44.9% on 2.1 and 0% on 4.1).
- **"Holds up" is limited to "against its own predecessor"** on purpose. On Arena's Agent leaderboard, Qwen4 is mid-table (#44 of 75).
- **NL2Repo (29.4 to 51.7) is left out** because neither card says how it was run, so the jump may not be like-for-like.
- **The language leak**: about 17 of 19 visible commenters confirm it. One Ollama Q8 user did not see it.
- **"Released its first open Qwen4 model"**: Qwen4-Max (16 to 17 November) is API-only, so this wording is accurate.

## Optional cuts (to about 5:00)

- "So I put them side by side myself." (8 words)
- The Turkish line (16 words). German alone carries the beat.
- "Now give them the new exam: long jobs, many steps, real tools." Shorten to "Now the new exam." (saves 9)
- The 2nd sentence of the "Stay on" verdict (13 words)
- The 1M paragraph's 1st sentence, "Does it hold up at 1 million?" (6 words)

Together these save about 50 words, bringing the script to about 815.

## Optional inserts (if you have the time)

- **Returning viewers, at the language beat:** "If you saw my last video, you know Qwen4 slips other languages into its answers. Here's what I didn't show you: the old model." (about 25 words)
- **The deprecated irony, before the verdict:** "Artificial Analysis already lists Qwen3.6 as deprecated. But last month, Alibaba's page for it got 3.1 million downloads. Qwen4's, in its first week, about 215,000." Left out on purpose: it compares a week with a month, and Hugging Face counts every file pulled, not people. If used, say "it's early".
