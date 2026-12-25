# Qwen4 architecture explainer: notes

`script.txt` holds only spoken words. It's about 2,760 words, so roughly 17 minutes at the pace of the earlier scripts. The brief put flow and value ahead of length, so nothing was cut just to save time. Optional cuts that bring it to about 14 minutes are listed at the end.

The research behind it is the report [Qwen4 architecture deep dive](../../reports/stories/ai/Qwen4%20architecture%20deep%20dive.md) and its notes folder. Research was done on 6 December 2026, 2 days after launch. **No evidence has been captured yet.** Every number below still has to pass an evidence round before it goes on screen.

## How the story is built

### The viewer's question, and the promise

The viewer clicks for "what's new in Qwen4, and how is it different?". Answered directly, that's a parts list. The script turns it into a puzzle with a concrete answer: why does one model have 3 sizes (35, 57 and 3 billion)? Each architecture change is then introduced as the explanation of one of those numbers, so the viewer always knows why they're learning a part.

Three promises are made in the first minute and kept later:
1. **Which size is real.** Paid off at "So now you can solve the puzzle", about 40% of the way through, and again in the 7th question at the end.
2. **"Almost nothing inside this model is new."** Paid off at "a name that keeps coming up", about halfway.
3. **"Its biggest problem isn't in the architecture at all."** Paid off in the token-appetite section, about 70% of the way through. This is the main open loop for the second half.

### Story shape

1. **Cold open (about 40 seconds):** the 3 sizes, then the 8GB card from 2019. A puzzle and a concrete image, not a claim.
2. **2 surprises teased:** "Hold on to both."
3. **Who's talking:** credentials, and the callback to the last Qwen video ("smaller models coming soon").
4. **The plan:** how it works in 5 changes, whether it works, then what's missing and who should use it.
5. **The problem:** layers, the look-back and the KV cache, explained once in plain words ("notes"), with stakes: about 80GB at 1 million tokens.
6. **Change 1, the fixed-size memory:** the idea, then its proven weakness straight away, in the inventor's own words ("no free lunch").
7. **Change 2, the token picker:** how it works, the 2,048 industry standard, then the impact right away (20GB instead of 80, a 5GB measurement, Alibaba's own tests). Then the wider field: no big open model uses full attention everywhere any more. **Planted:** MiniMax's warning that the usual tests can miss what these designs lose.
8. **Change 3, the experts:** short on purpose, a breather. Explains the 3 billion.
9. **Change 4, the 4 streams:** what they're for, what Qwen found 1 stream doing, and the training-stability catch.
10. **Change 5, the table ("my favourite, saved for last"):** what it is, why DeepSeek proposed it, the SSD trick and Raschka's measurement. **Payoff 1:** the puzzle is solved. Then the naming debate (both sides), the table's 2 costs (including Qwen's own most honest finding), the Inkling contrast (store more vs compute more), the industry split, and the limit both camps admit ("You just can't cheat on the knowledge").
11. **Payoff 2, "a name that keeps coming up":** where each idea came from. Then the family tree (Qwen3, Qwen3-Next, the 2026 hybrids, Flash-Next, Qwen4), what's new against April's same-size Qwen3.6, and why that isn't a criticism but does matter for the evidence.
12. **Does it work:** the referee's score and quote, speed (with an honest "why not 9 times"), cost. Then the other side: the preview beats it, the older 27B wins a data exam, and the ceiling (47 for open models, 65 for closed). Long context: the easy test passes, the hard ones haven't been run. **Payoff of the MiniMax plant.**
13. **Payoff 3, the token appetite:** fair first (Grankin's 34 minutes against 5 hours, and the default lowered to high, a callback to the last Qwen video's twist). Then the long-task numbers, **the 8GB card paid off** (at least 85 minutes a task), the power test at the default, and the thesis line: "Those are 2 separate problems, and only 1 of them is solved."
14. **Reception:** the fans, the hype check (44 against 25), Grankin's "But remember, it's not Claude.", and complaints that match the data.
15. **What Alibaba hasn't shared:** no paper for Qwen4 itself, no training data, no token count, and mostly self-reported launch scores. Then the missing 27B, framed as a natural experiment.
16. **Verdict, as of 6 December:** by situation, with 2 practical warnings (many parallel agents; don't just turn thinking down to low).
17. **Series callback:** the 6 questions from the last 2 comparison videos, plus a 7th: "Where do the parameters live?" It closes the loop on the 3 numbers.
18. **Comment prompt:** store less and think longer, or store more and look things up. A real question viewers can answer.

### Viewer psychology choices

- **One new idea at a time, with its impact straight after.** The viewer never holds more than 1 open technical idea, and every part answers "so what?" before the next one starts.
- **Every change is tied to a number from the cold open** ("Change 3 explains the 3 billion", "Change 5 explains the 57"). That turns a parts list into a puzzle being solved.
- **Plain names, reused.** "Notes" for the KV cache, then "fixed-size memory", "token picker", "4 streams" and "the table". Each technical name is said once, then dropped.
- **No forced analogies.** The only images are plain descriptions ("a running total", and "the middle of its brain" from the looped-layers video).
- **Re-hooks every 45 to 90 seconds:**
  - "Hold on to both."
  - "Here's the plan."
  - "Remember that."
  - "And I saved my favourite for last."
  - "So now you can solve the puzzle."
  - "So is the name misleading?"
  - "That's becoming the big split in AI design."
  - "Now, the first surprise I promised."
  - "So, does it work?"
  - "Remember MiniMax's warning?"
  - "Which brings me to the other surprise"
  - "Remember that 8GB card?"
  - "So what do people make of it?"
- **Plant and payoff:**
  - The 3 sizes pay off at "solve the puzzle", then again in the 7th question.
  - The 8GB card pays off at "at least 85 minutes".
  - MiniMax's warning pays off at the untested hard long-context tests.
  - "Almost nothing is new" pays off at "a name that keeps coming up". DeepSeek is named 4 times before the reveal, so attentive viewers get to feel clever.
  - "Its biggest problem isn't in the architecture" pays off at "only 1 of them is solved".
  - Series continuity: the last Qwen video's "soon" and its thinking-setting twist, Inkling from the looped-layers video, and the 6 questions.
- **Fairness beats:** every strong claim meets its limit soon after. The fixed memory gets "no free lunch" straight away. MiniMax's warning comes with "this isn't a verdict on Qwen". The naming debate gets both sides. The table gets Qwen's own disappointing result. The long-context worry gets Qwen's counter-evidence. Token efficiency is shown to hold on everyday prompts before the 205,000 number. Grankin recommends switching, but "it's not Claude".
- **Value the viewer keeps:** the 3 numbers to check on any model (stored, used per token, must sit in memory), a choice by situation, 2 practical warnings, and the 7th question.

## Things Naresh must confirm before recording

- **The callbacks only work if the earlier videos are published first:**
  - Qwen vs Inkling (`_qwen_vs_inkling`): "In my last Qwen video, I said smaller Qwen4 models were coming soon" and "the twist was that Qwen3.8-27B shipped at its highest thinking setting".
  - Looped layers (`looped_layers_explainer`): "the model from my video on looped layers".
  - Kimi vs GLM (5 questions) and Qwen vs Inkling (the 6th): "In my last 2 comparison videos, I gave you 6 questions".
- **"By my maths", 80GB against 20GB.** Raschka's card gives 20.625 KiB per token for the 10 token-picker layers (keys, values and the indexer's keys). Times 1,048,576 tokens, that's about 20.6 GiB. A cache in all 40 layers is about 4 times that, roughly 80. That figure is approximate, because a plain full-attention layer wouldn't keep indexer keys. Both are GiB, said as "GB".
- **"By my count", 19 against 5.** For Qwen4, 56.8B stored ÷ 3B active ≈ 19. For Inkling, 26.4B ÷ 5.4B ≈ 5, using the unrolled count the looped-layers video told viewers to use. With Hugging Face's 3.8B active for Qwen4, the ratio is about 15. With Inkling's 3.4B unique active, about 8. The contrast holds either way.
- **Self-reports, which the script presents as one person's result:**
  - The 8GB card (Reddit user Icy_Computer_9107). The writer who collected it says nobody has reproduced it.
  - The power test (u/trim-turner-shah, on an M5 Max). The tester calls the setups "intentionally unmatched": 8-bit Qwen4 against 4-bit Flash-Next. The tester's own summary says "about the same" energy; the script says "just as much energy, or more", because 92.9 Wh is above Flash-Next's whole 76.7–89.4 range.
  - The 10-agent limit (u/grumd, on 2 modded RTX 3080 cards).
- **"Why not 9 times? Partly because…"** is my explanation, not a quote. Gurubase only says the gain is "far from the 9x ratio of active parameters". Keep "Partly".
- **"Thinking Machines and Z.ai loop their layers."** The Z.ai part rests only on Raschka's gallery (GLM-5.4 "runs 28 of its 78 decoder layers twice"). Z.ai hasn't published its own description, and GLM-5.4's weights aren't out. If it can't be confirmed, say "Thinking Machines loops its layers".
- **"First used by DeepSeek, has become an industry standard."** Kimi K3.1 Pro, GLM-5.3-Flash, MiniMax-M4 and Tencent's Hy4 drafter all use 2,048. DeepSeek's own V4 has since moved to a smaller number, so don't change this to "DeepSeek uses".
- **"MiniMax, the last holdout… still doesn't use the fixed-size memory."** This rests on Raschka's cards for M2.x, M3 and M3.1 Flash, and MiniMax's M4 post. MiniMax hasn't said it will never use it.
- **Claude Opus 5 at "about 44".** That's Grankin's figure (06:44–06:55 in his video). AA's own Opus 5 row wasn't captured in research, so capture it in the evidence round.
- **The Qwen3.5 long-context drop, 85% to 66%.** It comes from an independent paper on the older model, between 128K and 256K tokens. It fell further, to 56% at 512K, but that's beyond its native 256K window, so the script stops at 256K.
- **"At least 85 minutes"** is my arithmetic: 205,000 tokens ÷ 40 tokens a second ≈ 85 minutes, before the model has read any of the task's input.
- **"Qwen3.6, its same-size model from this April."** Qwen's README dates it 16 April 2026; OrcaRouter says 15 April.
- **Simon Willison's line is a Hacker News comment**, not a blog post. "Wrote" is still accurate.

## Claims to mark for evidence

These are text evidence unless marked as a sound bite. The full quotes and URLs are in the report and its notes. "Highlight" is the wording to look for on the page.

| Script claim | Source | Highlight |
|---|---|---|
| 35B name, almost 57B stored, about 3B used per token | [HF Qwen4 card](https://huggingface.co/Qwen/Qwen4-35B-A3B); [frank chu, DEV](https://dev.to/frankchu/568b-stored-3b-active-qwen4-35b-a3bs-real-size-659) | "35B with 3B activated, plus 20B n-gram embedding and 2B MTP"; the 56.8B file count |
| Reddit user, 2019 card, 8GB, 32GB RAM, about 40 tokens a second | [Pasquale Pillitteri](https://pasqualepillitteri.it/en/news/39173/qwen4-35b-a3b-local-speed-vram-pc-mac) | Icy_Computer_9107, RTX 2070 Super; "nobody has reproduced them under controlled conditions" |
| Released 4 December | [HF Qwen4 card](https://huggingface.co/Qwen/Qwen4-35B-A3B) | Repo creation time (about 02:00 UTC on 4 December, still 3 December in the Americas) |
| 40 layers, 3 of every 4 use the fixed-size memory | Same | "10 × (3 × (Gated DeltaNet → MoE) → 1 × (Qwen Sparse Attention → MoE))" |
| Qwen3, 2025, full attention in every layer | [Qwen3 Technical Report](https://arxiv.org/html/2505.09388v1) | The architecture table |
| About 80GB against about 20GB at 1 million tokens (Naresh's maths) | [Raschka, Qwen4 card](https://sebastianraschka.com/llm-architecture-gallery/models/qwen4-35b-a3b/) | "20.625 KiB per token". Show the sum on screen as Naresh's calculation |
| Gated DeltaNet, Songlin Yang, MIT with NVIDIA, 2024 | [arXiv 2412.06464](https://arxiv.org/abs/2412.06464) | Title and author list |
| Proven: can't copy back more than its memory holds | [Repeat After Me, arXiv 2402.01032](https://arxiv.org/abs/2402.01032) | The copying result in the abstract |
| "Unfortunately, there is no free lunch." | [Songlin Yang's blog](https://sustcsonglin.github.io/blog/2024/deltanet-1/) | That sentence |
| Groups of 4, best 512, 2,048 tokens | [HF Qwen4 card](https://huggingface.co/Qwen/Qwen4-35B-A3B) | "Budget: 512 blocks or 2048 tokens" |
| 2,048 first used by DeepSeek, now an industry standard | [DeepSeek-V3.2, arXiv 2512.02556](https://arxiv.org/abs/2512.02556); [Raschka gallery](https://sebastianraschka.com/llm-architecture-gallery/); [MiniMax-M4 report](https://raw.githubusercontent.com/MiniMax-AI/MiniMax-M4/main/docs/MiniMax_M4_Technical_Report.pdf) | DSA's 2,048 selected tokens; Kimi K3.1 Pro "selects up to 2,048 tokens"; M4 "the 2,048-token attention budget" |
| About 5GB at 512,000 tokens, compressed | [Mykola Aleksandrov](https://www.mykolaaleksandrov.dev/posts/2026/12/running-qwen4-35b-a3b-locally/) | "KV for half a million tokens is only about 5 GiB in q8" |
| 7 of 8 tests; attention almost 5 times faster while writing at 1 million | [Qwen paper, arXiv 2608.30320](https://arxiv.org/html/2608.30320) | "matches or outperforms the full-attention baseline on seven of the eight benchmarks"; "7.6× and 4.9× attention-module speedups for prefill and decode" |
| No big open model uses full attention everywhere; MiniMax went sparse this year | [Raschka gallery](https://sebastianraschka.com/llm-architecture-gallery/); [MiniMax M4 post](https://www.minimax.io/blog/m4) | "All 68 attention layers of M4 adopt our newly proposed sparse attention mechanism" |
| MiniMax tried the hybrid in 2025 and went back; Haohai Sun, pre-training lead | [MiniMax News, 29 Oct 2025](https://www.minimax.io/news/why-did-m2-end-up-as-a-full-attention-model) | "looked just as good as pure full attention"; "The price paid became obvious at a larger scale…" |
| 256 experts, 8 picked plus 1 always on | [HF Qwen4 card](https://huggingface.co/Qwen/Qwen4-35B-A3B) | The experts line |
| 4 streams; 1 carries early information far, 3 stay local | [Qwen paper §2.2](https://arxiv.org/html/2608.30320) | "one branch preserves early attention outputs across many layers, while the other three stay local" |
| The basic version can blow up; about 3,000 times | [DeepSeek mHC, arXiv 2512.24880](https://arxiv.org/abs/2512.24880) | "peaks of 3000, a stark divergence from 1" |
| Muon; the preview trained smoothly | [Qwen paper §1](https://arxiv.org/html/2608.30320) | "proceeded smoothly without a single loss spike" |
| Table at layer 2: pairs and triples, 16 rows per token | [HF Qwen4 card](https://huggingface.co/Qwen/Qwen4-35B-A3B) | The n-gram embedding lines (8 rows for pairs, 8 for triples) |
| DeepSeek proposed it in January; layer 2 on purpose | [Engram, arXiv 2601.07372](https://arxiv.org/abs/2601.07372) | "Transformers lack a native primitive for knowledge lookup"; "early injection (Layer 2) is optimal" |
| Raschka: table on the drive saved about 11GB, cost 3.5 to 5% | [Raschka blog](https://sebastianraschka.com/blog/2026/good-morning-qwen4.html) | "This saved 10.9 GiB of peak RAM. Generation was 5% slower with a 512-token prompt and 3.5% slower with a 4,096-token prompt" |
| Frank Chu: "A3B-S57B" | [DEV](https://dev.to/frankchu/568b-stored-3b-active-qwen4-35b-a3bs-real-size-659) | "If you're planning hardware, the only honest label would be A3B-S57B." |
| Others say the table shouldn't count | [Hacker News](https://news.ycombinator.com/item?id=50755448) | irthomasthomas: "You shouldn't count the engrams with the other parameters as those are held off-accelerator." |
| Most compressed download is over 20GB | [Pasquale Pillitteri](https://pasqualepillitteri.it/en/news/39173/qwen4-35b-a3b-local-speed-vram-pc-mac) | The 1-bit file at 21.3 GB |
| Bigger table: better at predicting text, but benchmarks didn't follow, except Chinese ones | [Qwen paper, Table 9](https://arxiv.org/html/2608.30320) | "Loss decreases monotonically as the N-gram vocabulary grows, while downstream performance does not follow the same trend." and the C-Eval / CMMLU line |
| Inkling runs the middle of its brain 3 times | [Thinking Machines](https://thinkingmachines.ai/news/inkling-2-mini/) | "running the middle layers of the model three times for every token" |
| 19 against 5 (Naresh's count) | Same, and the HF Qwen4 card | "26.4B total parameters… 5.4B weight activations per token"; 56.8B and 3B |
| Loopers against lookup tables | [Raschka changelog](https://sebastianraschka.com/llm-architecture-gallery/changelog/); [DeepSeek-V4.1-Flash, arXiv 2609.19969](https://arxiv.org/abs/2609.19969); [Tencent Hy4-flash card](https://huggingface.co/tencent/Hy4-flash) | GLM-5.4 "runs 28 of its 78 decoder layers twice"; "196B Engram parameters"; "64B Engram parameters" |
| "doesn't enable its weights to store more facts." | [Thinking Machines](https://thinkingmachines.ai/news/inkling-2-mini/) | That phrase |
| Doesn't know more than Inkling, makes things up far less | [BenchLeader](https://www.benchleader.com/compare/inkling-2-mini-vs-qwen4-35b-a3b); [AA Qwen4 page](https://artificialanalysis.ai/models/qwen4-35b-a3b) | AA-Omniscience accuracy 18.9% against 20.5%; non-hallucination rate 79.6% against 63.4% |
| "You just can't cheat on the knowledge." | [Hacker News](https://news.ycombinator.com/item?id=50755448) | gmerc's comment |
| Where each idea came from | arXiv [2412.06464](https://arxiv.org/abs/2412.06464) (MIT, NVIDIA), [2502.13189](https://arxiv.org/abs/2502.13189) (Moonshot), [2512.02556](https://arxiv.org/abs/2512.02556) (DeepSeek), [2409.19606](https://arxiv.org/abs/2409.19606) (ByteDance), [2512.24880](https://arxiv.org/abs/2512.24880) and [2601.07372](https://arxiv.org/abs/2601.07372) (DeepSeek) | Author lines. DeepSeekMoE for the expert layout is in `research_origins_and_evidence.md` |
| Qwen3-Next, September 2025, 3 of every 4 layers | [Qwen3-Next card](https://huggingface.co/Qwen/Qwen3-Next-80B-A3B-Instruct) | "12 * (3 * (Gated DeltaNet -> MoE) -> 1 * (Gated Attention -> MoE))" |
| Flash-Next, August: "experimental preview…"; Qwen4 is about a third of its size | [Flash-Next card](https://huggingface.co/Qwen/Qwen3.8-Flash-Next) | That sentence; "125B with 6B activated, plus 51B n-gram embedding and 4B MTP" |
| Against Qwen3.6: same 40 layers and 256 experts; 1 million window, up from 262,000 | [OrcaRouter](https://www.orcarouter.ai/blog/qwen4-35b-a3b-vs-qwen-3-6-35b-a3b); [HF Qwen4 card](https://huggingface.co/Qwen/Qwen4-35B-A3B) | "the same 40 layers… the same 256 experts with eight routed and one shared"; "1,048,576 natively" |
| Apache 2.0, which the preview wasn't | HF Qwen4 card; Flash-Next card | The licence fields (Flash-Next: Qwen Community License) |
| AA: 25, top of 17, middle score 11, 5 ahead of both, biggest gains on terminal tasks | [AA Qwen4 page](https://artificialanalysis.ai/models/qwen4-35b-a3b); [AA post (mirror)](https://www.nitter.gq/ArtificialAnlys/status/2128682945875718468) | The class rank and median; the Terminal-Bench 4.1 gain over Qwen3.8-27B |
| "the most intelligent model with under 5B active parameters." | [AA post (mirror)](https://www.nitter.gq/ArtificialAnlys/status/2128682945875718468) | That phrase |
| About 4.8 times faster on a DGX Spark | [Raschka blog](https://sebastianraschka.com/blog/2026/good-morning-qwen4.html) | "4.8x as fast" |
| 1.6 times on a big datacenter GPU | [Gurubase](https://gurubase.io/blog/2026/qwen4-35b-a3b-vs-qwen3-8-27b-h200-vllm-sglang-benchmark/) | "The gain we measured is 1.6x, far from the 9x ratio of active parameters" |
| About 55 cents against $3.53 per task | [AA Qwen4 page](https://artificialanalysis.ai/models/qwen4-35b-a3b); [AA post (mirror)](https://www.nitter.gq/ArtificialAnlys/status/2128682945875718468) | The cost-per-task rows |
| Trails Flash-Next 25 to 28; best open 47; best closed 65 | [AA leaderboard](https://artificialanalysis.ai/leaderboards/models) | The Qwen4, Flash-Next, Kimi K3.1 Pro / MiniMax-M4 and Claude Fable 5.2 Max rows |
| Plotly: 38 against 34 | [Plotly](https://plotly.com/blog/qwen4-35b-a3b-plotly-data-analytics-bench/) | The 2 rows (out of 43 questions) |
| 8 of 8 facts at about 1 million tokens | [Xolotl](https://github.com/Indras-Mirror/Xolotl/blob/main/docs/QWEN4.md) | The v2 needle table, "8/8 each" up to 1.02M |
| Older hybrid: about 85% to 66%, 128,000 to 256,000 tokens | [arXiv 2611.04313](https://arxiv.org/html/2611.04313) | MRCR-8: 0.846 at 128K, 0.655 at 256K |
| Qwen's own tests: the token picker wins at the longest lengths | [Qwen paper, Table 3](https://arxiv.org/html/2608.30320) | "On MRCR, the score increases from 30.66 to 40.53 at 512K and from 20.71 to 26.44 at 1M" |
| "Improved token efficiency." | [HF Qwen4 card](https://huggingface.co/Qwen/Qwen4-35B-A3B) | That heading |
| Qwen3.8-27B shipped at its highest setting; Qwen4's default is high | [HF Qwen3.8-27B card](https://huggingface.co/Qwen/Qwen3.8-27B); [HF Qwen4 card](https://huggingface.co/Qwen/Qwen4-35B-A3B) | The default reasoning-effort lines |
| 37% more tokens; about 205,000 per task, mostly thinking; most in its class; nearly twice Qwen4-Max; about 5 times GPT-6.2 Astra | [AA Qwen4 page](https://artificialanalysis.ai/models/qwen4-35b-a3b); [Novel Cognition](https://qwen4.novcog.us.com/); [The New Stack](https://thenewstack.io/alibaba-qwen4-open-weights/) | 175M against 128M output tokens; "205,000 output tokens, including 160,000 reasoning tokens"; the Qwen4-Max and GPT-6.2 Astra comparison |
| At least 85 minutes a task on the 8GB card | Naresh's arithmetic | 205,000 ÷ 40 ÷ 60 ≈ 85 |
| Power test at the default | [Thomas Wilde Tech](https://thomaswildetech.com/software-development/ai-agents/hardware-comparison/qwen4-35b-a3b/) | "0.41 J/token against Flash-Next's 0.60-0.72"; "92.9 Wh vs 76.7-89.4"; the summary sentence |
| Launch post passed 4,300 upvotes | [Reddit AI Trend Report, 5 Dec](https://raw.githubusercontent.com/liyedanpdx/reddit-ai-trends/main/reports/latest_report_en.md); [the thread](https://www.reddit.com/comments/1ycc36w) | 4,369 upvotes (this will change) |
| Simon Willison: "This model feels really fast." | [Hacker News](https://news.ycombinator.com/item?id=50755448); [comment mirror](https://better-hacker-news-nine.vercel.app/item/50755448/c/50756539) | That sentence |
| "Basically Opus Locally!" | [WorldofAI](https://www.youtube.com/watch?v=wN78r3uUcBk) | The video title |
| Opus 5 about 44, Qwen4 25 | [Alex Grankin](https://www.youtube.com/watch?v=dPk6Mez9Jgo&t=404s) and the [AA leaderboard](https://artificialanalysis.ai/leaderboards/models) | 06:44–06:55: "intelligence index scores is about 44 when compared to 25 for Qwen 4" |
| Grankin still recommends switching | [Alex Grankin](https://www.youtube.com/watch?v=dPk6Mez9Jgo&t=1581s) | 26:21–26:28: "So should you switch? I would say yes." |
| "clean fixes, but overthinks" | [Reddit AI Trend Report](https://raw.githubusercontent.com/liyedanpdx/reddit-ai-trends/main/reports/latest_report_en.md) | "Qwen4-35B-A3B as a coding agent: clean fixes, but overthinks" |
| No paper for Qwen4 itself, no training data, no token count; Qwen3 said about 36 trillion | [HF Qwen4 card](https://huggingface.co/Qwen/Qwen4-35B-A3B) (nothing there); [Qwen3 report](https://arxiv.org/html/2505.09388v1) | "approximately 36 trillion tokens" |
| Only 4 of 12 launch-chart scores measured independently | [Metarix](https://metarix.io/qwen4-35b-a3b-benchmarks) | The 4-of-12 line |
| 27B code landed 3 December; the page won't open; no date; what it keeps and drops | [transformers PR #51678](https://github.com/huggingface/transformers/pull/51678); [OrcaRouter (zh-CN)](https://www.orcarouter.ai/zh-CN/blog/qwen-4-27b) | The merge date and the dense `qwen4` model it adds; the HTTP 401 test |
| Hardware advice in the verdict | [canitrun](https://canitrun.dev/models/compare/qwen4-35b-a3b-vs-qwen3.8-27b/); [Alex Grankin](https://www.youtube.com/watch?v=dPk6Mez9Jgo&t=1595s) | 26:35–26:43: "It's not going to run on a 16 or 24 gig Mac but it can run a 32 gig one" |
| Qwen3.8-27B safer for hard science, facts and short data jobs | [AA post (mirror)](https://www.nitter.gq/ArtificialAnlys/status/2128682945875718468); [Plotly](https://plotly.com/blog/qwen4-35b-a3b-plotly-data-analytics-bench/) | The GPQA and HLE-Diamond drops; 38 against 34 |
| Savings gone beyond about 10 parallel agents | [Thomas Wilde Tech](https://thomaswildetech.com/software-development/ai-agents/hardware-comparison/qwen4-35b-a3b/) | u/grumd: "Beyond ~10 parallel agents this behaves like a dense 35B — nearly every expert active" |
| Lower thinking can lead to "more failures, and repeated retries." | [HF Qwen4 card](https://huggingface.co/Qwen/Qwen4-35B-A3B) | "In multi-turn agentic tasks, lower reasoning effort does not always reduce overall task completion time" |

## Sound bites

Each lead-in names the speaker and ends with a colon, as `backend/app/services/soundbite_rules.py` asks, and neither shares 3 content words with its quote. Each quote is a whole sentence inside one pair of quotation marks. If a clip can't be cut, the narrator reads the quote and the sentence still works.

| Quote in the script | Video | Time | Captions | Note |
|---|---|---|---|---|
| "Qwen 4 got through all 12 tests in 34 minutes and Qwen 3.8 took about 5 hours." | [Alex Grankin](https://www.youtube.com/watch?v=dPk6Mez9Jgo&t=1168s) | 19:28.40–19:34.32 | Manual | Cut before "So the waiting…". The rules will show the "numbers belong to the narrator" hint; here the numbers are the proof, so keep it as a clip |
| "But remember, it's not Claude." | [Alex Grankin](https://www.youtube.com/watch?v=dPk6Mez9Jgo&t=1630s) | 27:10.32–27:12.40 | Manual | Cut before "It's not going to be as capable…" |

Optional sound bites, not in the script:

| Quote | Video | Time | Captions | Where it would go |
|---|---|---|---|---|
| "Why is it saying 57 billion parameters right here?" | [Bijan Bowen](https://www.youtube.com/watch?v=9jSWQ9V5RUU&t=152s) | about 02:33–02:37 | Auto | Cold open, after "The file you download holds almost 57 billion." Lead-in: "When YouTuber Bijan Bowen pulled up the model's page, he asked:". The caption line starts mid-sentence ("…where why is it saying 57"), so find the in-point by ear |
| "I think it's a strong coder. I think it's really fast." | [Unbiased Bob](https://www.youtube.com/watch?v=Vr4JF87sWK4&t=1484s) | 24:44–24:47 | Check | After the complaints paragraph, as a fair note from a critic. Lead-in: "Unbiased Bob, who reviews models on YouTube, still sums it up like this:" |

All timestamps can be off by about 2 seconds, and none of the speakers has been confirmed on camera. Check each line against the audio, because auto-captions garble "Qwen". Avoid Unbiased Bob around 03:56, which has profanity.

## Graphics ideas

- **The 3 numbers** as 3 boxes (35, 57, 3) in the cold open. Bring them back at "solve the puzzle", and at the end as stored, used per token, must sit in memory: 57, 3, 35.
- **The 40-layer stack:** 30 fixed-memory layers and 10 token-picker layers in a 3-to-1 pattern. Reuse it for the family tree (all full attention in Qwen3, 3-to-1 in Qwen3-Next, token picker added in Flash-Next and Qwen4).
- **The notes bar:** about 80GB against about 20GB at 1 million tokens, labelled as an estimate, with the measured 5GB at 512,000 tokens as a dot.
- **The token picker:** a long row of tokens in groups of 4, scored, with the best 512 groups lit.
- **The experts:** a 16 by 16 grid of 256 squares, 8 lit and 1 always on.
- **The 4 streams:** 4 lanes up the stack with gates. 1 lane runs far, 3 stay short.
- **The table and the memory tiers:** graphics card, computer memory (35B) and SSD (20B table), plus a small drafting-head block. The bar adds up to 57.
- **Store against use:** Qwen4 19 to 1, Inkling 5 to 1.
- **The split:** loopers (Thinking Machines, Z.ai) against lookup tables (Qwen, DeepSeek, Tencent).
- **The origins map:** each part with its lab, with DeepSeek lighting up 4 times.
- **The scoreboard:** Qwen4 25, Qwen3.8-27B 20, Inkling 20, class middle 11, Flash-Next 28, best open 47, best closed 65.
- **Speed:** 9 times expected; 4.8 and 1.6 times measured.
- **Tokens per task:** Qwen4 about 205,000, Qwen4-Max about half, GPT-6.2 Astra about a fifth. Then an 85-minute clock for the 8GB card.
- **The 7th question card.**

## Left out on purpose

- **Pasquale Pillitteri's "The surprise with Qwen4 MoE is how little is new."** It's a strong line for the first surprise, but it's about the code being nearly identical to Flash-Next's, it uses "MoE", which the script never explains, and Alibaba's own "preview" line already makes the point. If wanted, add it after "Qwen4 is that design, shrunk to about a third of the size."
- **"Even IQ1_S is ~20 GiB, because the n-gram embedding table refuses to shrink."** (Mykola Aleksandrov). A good line; the script says it in plain words instead.
- **Raschka's "the 35B may be a bit misleading".** Frank Chu's line makes the same point more sharply.
- **Muon's speed-up debate** (Moonshot's claimed 2 times against an independent 1.1 to 1.4 times). Too deep for this video. The script only needs "trained smoothly".
- **Speed numbers for the drafting head.** They depend on the engine and change weekly.
- **A self-reported single-user H200 test: 354 against 50 tokens a second, about 7 times** (u/RobertVanZandt, with speculative decoding on for Qwen4). It conflicts with Gurubase's controlled 1.6 to 1.8 times.
- **AA's medical long-context score (5.6%).** No comparable scores were collected, so viewers can't tell whether it's bad.
- **A 508,000-token needle run that found 4 of 8.** The same tester's later run found 8 of 8 at 512,000.
- **Self-reported 2-hop needle results (24 of 24, up to 128,000 tokens).** Too short to say anything about 1 million.
- **Software rough edges:** the tokenizer needs `trust_remote_code`, prefix caching is experimental, LMCache isn't supported, and there are day-one llama.cpp bugs. They'll likely be fixed within weeks.
- **The 27B's backstory:** the conference slide, a deleted Intel pull request, and a viral benchmark from an unidentified test build. It's press and attendee reports, and a detour.
- **Unbiased Bob's "both 27B and QFN beat Qwen 4 easily" at low thinking.** It's unclear which 27B he ran, and "QFN" needs explaining.
- **Grankin's "it still tells you it's done when it isn't" (26:14).** A good critic's line, but it's from one long chat test, and his "it's not Claude" already does that job.

## Facts that will go stale

Re-check these right before recording:
- The Artificial Analysis scores (25, 28, 20, 47, 65 and Opus 5's 44), the class rank and middle score, the cost per task and the tokens per task. They are rolling averages.
- Whether AA starts testing the default setting (high). If it does, the 205,000 figure may change.
- Whether harder independent long-context tests appear (MRCR, RULER, LongBench v2, AA-LCR). Either result changes the MiniMax payoff.
- Whether Qwen4-27B is released. If it is, rewrite that section and the verdict.
- Reddit upvotes, video titles and view counts.
- Software speeds in llama.cpp, vLLM and SGLang. The 10-agent limit may move with better kernels.

## Pronunciation checks for the voice

- Qwen ("chwen", as Alibaba says it; confirm)
- Qwen4-35B-A3B ("Qwen 4, 35 B, A 3 B")
- Qwen3.8-27B ("Qwen three point eight, twenty-seven B")
- Qwen3.8-Flash-Next ("Qwen three point eight Flash Next")
- Gated DeltaNet ("gated delta net")
- Songlin Yang ("song-lin yahng")
- Haohai Sun ("how-hi soon")
- Moonshot, Kimi ("KEE-mee")
- Muon ("MEW-on")
- Sebastian Raschka ("RASH-kuh")
- Frank Chu ("choo")
- A3B-S57B ("A 3 B, S 57 B")
- Z.ai ("Z dot A I")
- DGX Spark ("D G X Spark")
- Plotly ("PLOT-lee")
- r/LocalLLaMA ("r slash Local Llama")
- GPT-6.2 Astra
- Techsergy ("TEK-ser-jee"; confirm)

## Optional cuts to get to about 14 minutes

Together these save about 390 words:
- **The power test paragraph (about 65 words).** The AA numbers and the 85 minutes already carry the twist. But without it, a viewer may assume the lower default solved the problem, so cut it last.
- **"Why not 9 times…" (about 35 words).**
- **The Plotly result and the open and closed ceiling (about 35 words).** Keep "It trails its own preview, Flash-Next, 25 to 28."
- **The stability part of Change 4 (about 40 words),** from "The basic version of this idea…" to "…from start to finish." Keep what the streams are for.
- **"And that budget of 2,048, first used by DeepSeek, has become an industry standard." (about 15 words).** DeepSeek is then named 3 times before the reveal instead of 4.
- **The naming debate (about 40 words).** Start the next paragraph with "The table has 2 real costs."
- **The 5GB measurement (about 10 words).**
- **Alibaba's own tests on the token picker (about 40 words).** The long-context section still mentions Qwen's own results.
- **The complaints paragraph (about 30 words).**
- **"It matters for more than convenience…" in the 27B section (about 40 words).**
- **The parallel-agents warning (about 30 words).** Keep it if the audience is mostly companies.
