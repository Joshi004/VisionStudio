# Independent (non-Alibaba) evaluations of Qwen4-35B-A3B vs Qwen3.6-35B-A3B (and Qwen3.8-27B)

Research date: 2026-12-10. Qwen4-35B-A3B weights appeared on Hugging Face on 3 Dec 2026 and the official launch followed on 4 Dec, so every independent dataset is under a week old. Live leaderboards such as Artificial Analysis, Arena and OpenRouter change daily, and several numbers below have already shifted between snapshots (noted where seen). Unless another date is given, "fetched 2026-12-10" means I read the live page on that day.

## Artificial Analysis: Intelligence Index, speed, latency, price, verbosity

### Takeaway
Artificial Analysis (AA) lists Qwen4-35B-A3B at 25 on Intelligence Index v5.0.2. That is the top score in its size class and above Qwen3.8-27B (Xhigh) at 20. It is one of the most verbose models AA tracks: about 205k output tokens per index task, against a class median of 86k and Qwen3.8-27B's 110k. Qwen3.6-35B-A3B has no score on the current index version (shown as N/A), so AA offers no direct like-for-like comparison of overall scores between the old and new 35B-A3B.

### Cited Findings
**Qwen4-35B-A3B on AA (live page fetched 2026-12-10; speed and latency are 5-day rolling averages)** — [AA model page](https://artificialanalysis.ai/models/qwen4-35b-a3b)
- Intelligence Index v5.0.2: **25**, ranked #1 of 17 in its class (median for open-weights models of 4B–40B: 11).
- Output speed: **150 tok/s**. Time to first answer token: **25.28 s** (open-weights median 8.38 s).
- Time per Intelligence Index task: **22.8 min**, against a median of 16.1 min (performance rank #10 of 11).
- Price on Alibaba's API: **$0.06 input / $0.36 output per 1M tokens**, with a 95% cache discount and a blended price of $0.0501/1M.
- Cost per Intelligence Index task: **$0.55** (rank #6 of 11).
- Verbosity: **205k output tokens per index task** against a median of 86k. It ranks **#16 of 16**, the most verbose in its class. Input tokens per task: 27M. It is a reasoning model with default effort "high".
- Context window listed: **984k tokens**, not the full 1,048,576.
- Per-benchmark scores: AA-Briefcase v1.1 1485; AA-Omniscience accuracy 18.93% and non-hallucination rate 79.56%; AutomationBench-AA 57.9%; CritPt v2 (Hard) 13.5%; FrontierCode-AA 2.0 16.1%; GDP.pdf 15.6%; HLE-Diamond 11.1%; MLCR-AA (medical long-context reasoning) 5.6%; MMMU-Pro 76%; Terminal-Bench 4.1 21.2%; Terminal-Bench-Science 0.1 5.2%.
- No AA-LCR (AA's general long-context benchmark) score is shown for Qwen4-35B-A3B.

**AA's launch-day post (4 Dec 2026, as quoted by press)**
- "Qwen4 35B A3B is the most intelligent model under 150B parameters, 5 points ahead of Inkling 2 Mini on the Intelligence Index at similar Cost per Task". AA also called it "notably slow per task and very verbose". — [AA on X](https://x.com/ArtificialAnlys/status/2128682939198374000) (the post itself returned HTTP 402; text taken from the search snippet), [Trending Topics, 4 Dec 2026](https://www.trendingtopics.eu/qwen4-35b-alibaba-open-weight-artificial-analysis-en/)
- Launch-day figures: 25 points against a median of 9 for open models of 40B–150B; $0.55 per task; **14.3 min per task against a class median of 5.3 min**; **175 million output tokens for the full index run, "almost twice the usual amount"**. — [Trending Topics](https://www.trendingtopics.eu/qwen4-35b-alibaba-open-weight-artificial-analysis-en/). A secondary source gives the median for the full run as 95.9M tokens. — [neurohive](https://neurohive.io/en/news/qwen4-35b-a3b-open-model/), [i10x](https://i10x.ai/news/qwen4-35b-a3b-open-model-benchmarks-price-hardware)
- **Conflicts between snapshots:** On launch day AA placed the model in the 40B–150B class, with 14.3 min per task against a 5.3 min median. The 10 Dec page places it in the 4B–40B class, with 22.8 min per task against a 16.1 min median. The class change probably reflects counting about 57B total parameters (with the embedding table) versus 35B. — [Trending Topics](https://www.trendingtopics.eu/qwen4-35b-alibaba-open-weight-artificial-analysis-en/) vs [AA page](https://artificialanalysis.ai/models/qwen4-35b-a3b)
- Third-party summaries put Qwen3.8-Flash-Next at 28 (one review says 28.5) and Qwen4-35B-A3B at 24.7 unrounded. — [eesel review](https://www.eesel.ai/blog/qwen-4-35b-a3b-review). AA's page shows Flash-Next at 28. — [AA](https://artificialanalysis.ai/models/qwen4-35b-a3b)

**Qwen3.6-35B-A3B (Reasoning) on AA (fetched 2026-12-10)** — [AA model page](https://artificialanalysis.ai/models/qwen3-6-35b-a3b)
- Intelligence Index v5.0.2: **N/A**. Cost per task, time per task and output tokens per task are also **N/A**. AA marks the model as deprecated and suggests Qwen4-35B-A3B instead.
- Output speed: **104 tok/s** in reasoning mode (89 tok/s non-reasoning). Time to first answer token: **32.17 s** in reasoning mode (3.28 s non-reasoning).
- Price on Alibaba's API: **$0.38 input / $2.25 output per 1M tokens**, $0.56 blended.
- Context window: 262k. Released 16 Apr 2026.
- Per-benchmark scores: **AA-LCR v1.1 71.7%**; HLE 22.2%; HLE-Diamond 6.9%; MMMU-Pro 75%; MLCR-AA 5.0%; Terminal-Bench 2.1 44.9%; Terminal-Bench 4.1 0.0%; GPQA Diamond 84.1%; IFBench 64.4%; τ²-Bench Telecom 95.3%; τ³-Banking 9.3%; SciCode 36.6%; GDP.pdf 6.6%; AutomationBench-AA 5.2%; AA-Briefcase v1.1 717.

**Qwen3.8-27B (Xhigh) on AA (fetched 2026-12-10)** — [AA model page](https://artificialanalysis.ai/models/qwen3-8-27b)
- Intelligence Index v5.0.2: **20** at Xhigh, ranked #4 of 17. Lower effort settings score less: Medium 18, Low 16, non-reasoning 10.
- Output speed: **66 tok/s**. Time to first answer token: **118.14 s**. Time per task: **27.7 min**.
- Price: **$0.50 input / $3.00 output per 1M tokens**. Cost per index task: **$3.53**.
- Output tokens per index task: **110k** at Xhigh (Medium 88.4k, Low 80.2k, non-reasoning 44.9k).
- Per-benchmark scores: **AA-LCR v1.1 82.0%**; MLCR-AA 22.8%; AA-Omniscience accuracy 17.30% and non-hallucination rate 71.38%; AutomationBench-AA 48.2%; CritPt v2 (Hard) 4.0%; FrontierCode-AA 2.0 14.9%; GDP.pdf 16.4%; HLE-Diamond 15.3%; MMMU-Pro 76%; Terminal-Bench 4.1 5.6%; Terminal-Bench-Science 0.5%; AA-Briefcase 1391; GPQA Diamond 90.5%.

**Same-benchmark comparison on AA (all from the three pages above, fetched 2026-12-10)**

| AA benchmark | Qwen3.6-35B-A3B | Qwen3.8-27B (Xhigh) | Qwen4-35B-A3B |
|---|---|---|---|
| Intelligence Index v5.0.2 | N/A | 20 | 25 |
| Terminal-Bench 4.1 | 0.0% | 5.6% | 21.2% |
| AutomationBench-AA | 5.2% | 48.2% | 57.9% |
| AA-Briefcase v1.1 | 717 | 1391 | 1485 |
| GDP.pdf | 6.6% | 16.4% | 15.6% |
| HLE-Diamond | 6.9% | 15.3% | 11.1% |
| MMMU-Pro | 75% | 76% | 76% |
| MLCR-AA (medical long-context) | 5.0% | 22.8% | 5.6% |
| AA-LCR v1.1 (long-context) | 71.7% | 82.0% | not listed |
| Output tok per index task | N/A | 110k | 205k |
| Output speed (tok/s) | 104 | 66 | 150 |
| Time to first answer token | 32.17 s | 118.14 s | 25.28 s |
| Price in/out per 1M (Alibaba API) | $0.38 / $2.25 | $0.50 / $3.00 | $0.06 / $0.36 |
| Cost per index task | N/A | $3.53 | $0.55 |

### Inferences
- The new model's headline cost advantage, $0.55 per task against $3.53 for Qwen3.8-27B, comes from a list price about 8x lower, not from efficiency. Qwen4 uses roughly 1.9x as many output tokens per task as Qwen3.8-27B at Xhigh (205k vs 110k).
- AA's own label is "very verbose", and the model ranks last of 16 on verbosity. Agentic benchmarks drive the step up over Qwen3.6, especially Terminal-Bench 4.1 (0% → 21.2%) and AutomationBench (5.2% → 57.9%). Pure knowledge and reasoning scores barely move: MMMU-Pro 75 → 76.
- Qwen4's HLE-Diamond (11.1%) and MLCR-AA (5.6%) scores fall below Qwen3.8-27B (15.3% and 22.8%). That is a regression on hard reasoning and medical long-context relative to the smaller dense model.
- The Terminal-Bench 4.1 (21.2%) and FrontierCode-AA 2.0 (16.1%) figures in Alibaba's launch table match AA's numbers exactly ([turiloop's reproduction of Alibaba's table](https://turiloop.com/blog/qwen4-35b-a3b-local-vram-vs-api) shows 21.2 and 16.1). Alibaba appears to have reused AA-run results in its own chart, so on those rows "official" and "independent" are the same measurement.

### Gaps
- AA shows no Intelligence Index v5.0.2 score, cost per task or token count for Qwen3.6-35B-A3B, so AA cannot answer "how much did the overall score rise from 3.6 to 4". Older index versions may have scored Qwen3.6, but I did not find an archived figure.
- No AA-LCR score is shown for Qwen4-35B-A3B, possibly because it has not been run yet.
- The full text of AA's X thread was unreachable (HTTP 402).
- AA's page does not separate reasoning tokens from answer tokens.

## Arena (formerly LMArena) rankings

### Takeaway
Arena has ranked Qwen4-35B-A3B only on Agent Arena, where it is mid-table, and Code Arena WebDev (React). I found no main text or vision leaderboard rank for it, and no Arena scores for Qwen3.6-35B-A3B or Qwen3.8-27B to compare against.

### Cited Findings
- Agent Arena Index (live page fetched 2026-12-10, ranking last updated **9 Dec 2026**): **1,087 ± 21, #44 of 75** (rank spread 28–50), from 7,807 sessions, and 42 points below the Pareto frontier. Signal scores: Task Completion 1,116 (#41), Praise vs Complaint 1,053 (#47), Steerability 1,112 (#31), Bash Reliability 1,047 (#56). Per-task figures: cost $0.07 (median $0.66), time 3.9 min (median 7.4 min), **output tokens 67.2K (median 41.7K)**. — [Arena agent page](https://arena.ai/leaderboard/agent/models/qwen4-35b-a3b-i3mi)
- An earlier snapshot of the same page (search snippet, ranking dated 4 Dec 2026) showed 1,087 ± 30, 10 points below the Pareto frontier, Praise vs Complaint 1,078 (#38 of 78) and Bash Reliability 1,045 (#59 of 78). — [Arena agent page](https://arena.ai/leaderboard/agent/models/qwen4-35b-a3b-i3mi) (snapshot from a search result, not verified directly)
- Code Arena WebDev (React): **#54 of 150, score 1,579** (search snippet only; date not confirmed). — [Arena WebDev React page](https://arena.ai/leaderboard/code/webdev/react/models/qwen4-35b-a3b-i3mi)
- A secondary blog reported the model as 11th among open-weight entries and 46th overall on Agent Arena, based on about 4,500 sessions, and cautioned that the position is an estimate. — [OrcaRouter blog](https://www.orcarouter.ai/blog/qwen4-35b-a3b-agent-arena-debut)

### Inferences
- In real agent sessions Arena again sees above-median output token use (67.2K vs 41.7K), but per-task cost and time are below median because the model is cheap and fast. That fits AA's verbosity finding.
- Ranks are still settling. Between the 4 Dec and 9 Dec snapshots the confidence interval tightened and the distance from the Pareto frontier grew from 10 to 42 points.

### Gaps
- No text, vision or WebDev rank was found for Qwen3.6-35B-A3B or Qwen3.8-27B to compare against.
- No main text-arena or vision-arena rank was found for Qwen4-35B-A3B.

## Other independent leaderboards (LiveBench, Aider, SWE-bench, Epoch, Vals, SEAL, EQ-Bench)

### Takeaway
On 10 Dec I found **no results** for Qwen4-35B-A3B on Aider Polyglot, Epoch AI, Vals.ai, Scale SEAL or EQ-Bench, and no independent SWE-bench run. The only LiveBench figures come from aggregator pages, and those figures disagree with each other.

### Cited Findings
- LiveBench: one aggregator lists LiveBench 2026 Reasoning 75.8 (comparable-model median 79.8), LiveBench Browser 49.9 and Data Analysis 74.2. — [llmrun.dev](https://llmrun.dev/model/qwen-qwen4-35b-a3b/benchmarks). A review site gives a different figure, "LiveBench 2.0 61.1". — [eesel review](https://www.eesel.ai/blog/qwen-4-35b-a3b-review) (as summarised by search; not confirmed on livebench.ai). **Low reliability:** neither figure was verified on the official LiveBench leaderboard.
- Plotly DataAnalyticsBench: 34/43 (79%), reported secondhand. — [neurohive](https://neurohive.io/en/news/qwen4-35b-a3b-open-model/) (not verified against Plotly's own page)
- OpenRouter's comparison page shows Qwen4 at Intelligence Index 25.0 and FrontierCode-AA 2.0 16.1% (both AA-derived). It shows Qwen3.6 at GPQA Diamond 84.1%, with no Qwen4 GPQA figure. — [OpenRouter compare](https://openrouter.ai/compare/qwen/qwen3.6-35b-a3b/qwen/qwen4-35b-a3b)
- Respan lists GPQA Diamond at 86.9% (Qwen4) vs 86% (Qwen3.6). Those values disagree with AA's 84.1% for Qwen3.6, and the source of the Qwen4 figure is unclear, probably Alibaba. — [Respan](https://www.respan.ai/models/compare/qwen3-6-35b-a3b-vs-qwen4-35b-a3b)
- BenchLM lists Qwen3.6-35B-A3B at SWE-bench Pro 49.5%, but marks the Qwen4 numbers as "not directly comparable". — [BenchLM compare](https://benchlm.ai/compare/qwen3-6-35b-a3b-vs-qwen4-35b-a3b)
- Epoch AI has a page for Qwen3.6-35B-A3B. I found no Qwen4-35B-A3B entry. — [Epoch AI Qwen3.6 page](https://epoch.ai/models/qwen-3-6-35b-a3b)

### Inferences
- Outside AA and Arena, the independent record is mostly aggregators that copy vendor numbers or one another. They should not be cited as independent verification.

### Gaps
- No Aider Polyglot, Epoch, Vals.ai, Scale SEAL or EQ-Bench results exist for Qwen4-35B-A3B yet, and no independent SWE-bench or DeepSWE reproduction. Such evaluations usually lag a release by 1–4 weeks.
- I did not check livebench.ai itself.

## Long-context behavior: does the native 1M context hold up?

### Takeaway
There are **no formal independent long-context evaluations at 1M** (no RULER at 1M, no Fiction.LiveBench, NoLiMa or MRCR). The only evidence is a quant-quality check from Unsloth up to 128K and a few community anecdotes showing that a 1M prompt *loads and runs*, very slowly on consumer hardware. On AA, the only long-context score for Qwen4 is medical long-context reasoning, MLCR-AA 5.6%, far below Qwen3.8-27B's 22.8%.

### Cited Findings
- Unsloth ran a RULER-style test (needle retrieval and variable tracking, thinking off) on its quantized builds at 32K, 64K and 128K. UD-Q8_K_XL scored 1.000 at all three lengths, and the other quants scored 0.980–1.000 at 128K. **Nothing was tested above 128K.** — [Unsloth docs](https://unsloth.ai/docs/models/qwen4) (as summarised by search)
- AA lists the context window as **984k**, not the advertised 1,048,576. — [AA](https://artificialanalysis.ai/models/qwen4-35b-a3b)
- AA's MLCR-AA scores: Qwen4-35B-A3B 5.6%, Qwen3.6-35B-A3B 5.0%, Qwen3.8-27B 22.8%. AA-LCR is not listed for Qwen4. Qwen3.6 scores 71.7% on AA-LCR and Qwen3.8-27B 82.0%. — [AA Qwen4](https://artificialanalysis.ai/models/qwen4-35b-a3b), [AA Qwen3.6](https://artificialanalysis.ai/models/qwen3-6-35b-a3b), [AA Qwen3.8-27B](https://artificialanalysis.ai/models/qwen3-8-27b)
- Community anecdotes collected by Pasquale Pillitteri (article dated 4 Dec, with updates on 6–7 Dec; all self-reported and unreplicated) — [pasqualepillitteri.it](https://pasqualepillitteri.it/en/news/39173/qwen4-35b-a3b-local-speed-vram-pc-mac)
  - Nvidia Spark at 1M context: **22 min 49 s before the first token**, then 22 tok/s (user dickofthebuttt).
  - TheActualStudy, RTX 3090 + 128 GB RAM, ~4.5-bit, 8-bit KV cache: raised the context maximum from 192K to 1,048,576. A **983K prompt took 31.6 min to read**, then generated at 55 tok/s. Speed fell only 3–4% at 32K and 64K.
  - doug.sh, two 32 GB Radeon AI PRO R9700, 8-bit: a 950K prompt was read in about 2 min (~7,900 tok/s). Recall test: **118 of 120 codes** found, but with only 2–3 documents per length, a tiny sample. The article's "generation 11,000–13,000 t/s up to 233K" figure looks garbled, probably prefill.
  - KV memory: about 0.8 GB per 32K tokens with an 8-bit cache.
- Turiloop reports that practical interactive context on 16–24 GB cards tops out around 48K–64K. A 432K window ran on a 48 GB RTX 4090 with FP8 and capped concurrency. — [turiloop, 5 Dec 2026](https://turiloop.com/blog/qwen4-35b-a3b-local-vram-vs-api)

### Inferences
- In practice the 1M window is *loadable* but not *usable interactively* on consumer hardware: the first token takes 20–30 minutes. Whether quality holds at 1M (multi-hop reasoning, not single needle retrieval) is untested by anyone independent.
- Qwen4 is far below Qwen3.8-27B on the one AA long-context reasoning benchmark it has (MLCR-AA). That is a warning sign worth flagging, though the benchmark is domain-specific (medical).

### Gaps
- No Fiction.LiveBench, NoLiMa, MRCR, RULER at 1M, or AA-LCR results for Qwen4-35B-A3B were found.
- No same-harness long-context comparison against Qwen3.6-35B-A3B exists. Qwen3.6's native context was 262K.

## Third-party hands-on reviewers: hardware, quantization, speed, memory, conclusions

### Takeaway
Dozens of community speed reports exist, ranging from about 11–15 tok/s on CPU to 150–250 tok/s on an RTX 4090 or 5090. **I found no reviewer who ran Qwen4-35B-A3B and Qwen3.6-35B-A3B side by side on the same hardware.** On quality, community tests are tiny and mixed: Qwen4 is good and fast at routine code, but behind larger models on hard multi-step work, with language-drift problems in non-English use.

### Cited Findings
- **Turiloop (5 Dec 2026, author not named):** RTX 4070 Ti Super 16 GB + 32 GB DDR5, Unsloth UD-Q4_K_M (~21.5 GB), llama.cpp with `--n-cpu-moe 17` and MTP draft. Generation speed: **78.77 tok/s** with thinking off; 74.81 (low), 77.38 (high) and 71.51 (xhigh) tok/s with reasoning. On a 48 GB 4090 with FP8: 37.6 GB of weights + 4.5 GB overhead, leaving 5–6 GB for KV cache. Testers said it ran about 5x faster than DeepSeek V4.1-Flash on routine code but trailed on hard multi-step reasoning. **No independent reproduction of benchmark scores**; it re-prints Alibaba's table. — [turiloop](https://turiloop.com/blog/qwen4-35b-a3b-local-vram-vs-api)
- **RTX 4090, llama.cpp, Q4_K_M:** ~158 tok/s, ~178 with one MTP draft token, and ~21 tok/s with Ollama defaults. The same source measured Qwen3.8-27B at 49.8 tok/s on the same 4090 (MTP off) against 157.9 for Qwen4. — [computingforgeeks](https://computingforgeeks.com/run-qwen4-35b-a3b-locally/) (as summarised by search; not fetched directly)
- **Unsloth's own speed numbers (UD-Q4_K_XL, mainline llama.cpp, thinking off):** ~175 tok/s on an RTX 5090, 91 on an M5 Max MacBook Pro, 63 on an RTX Spark. Unsloth's MLX figure for the M5 Max is 75 tok/s at 4-bit, about 36 GB peak memory. — [Unsloth docs](https://unsloth.ai/docs/models/qwen4), [pasqualepillitteri.it](https://pasqualepillitteri.it/en/news/39173/qwen4-35b-a3b-local-speed-vram-pc-mac)
- **Unsloth quant accuracy (300 questions, reasoning on):** UD-IQ1_S 89.6%, IQ2_XS 93.8%, IQ3_XXS 94.8%, IQ4_XS 95.2%, Q4_K_XL 95.0%, Q8_K_XL 94.8%. Download sizes run from 21.3 GB (IQ1_S) to 62.3 GB (Q8_K_XL). — [pasqualepillitteri.it](https://pasqualepillitteri.it/en/news/39173/qwen4-35b-a3b-local-speed-vram-pc-mac)
- **Community PC reports (self-reported, Reddit usernames):** 780M iGPU 17 tok/s; RTX 2070S 8 GB 40 tok/s (IQ4_XS); RTX 3060 12 GB 36 tok/s; RTX 5060 Ti 16 GB 44–57 tok/s; RX 9070 XT 45–65 tok/s; RTX 3090 33–98 tok/s depending on expert caching; RTX 4090 at a 200 W cap 152–235 tok/s; RTX 5090 ~250 tok/s at 320K context. On an RTX 3090, Ollama gave 62 tok/s against 150 tok/s with an Unsloth IQ4_XS build fully on the GPU. — [pasqualepillitteri.it](https://pasqualepillitteri.it/en/news/39173/qwen4-35b-a3b-local-speed-vram-pc-mac)
- **Mac reports:** M5 Air 24 GB 3-bit 45–50 tok/s, dropping to ~35 when hot; M1 Max 64 GB ~60 (MLX); M4 Max 55–100 depending on configuration. — [pasqualepillitteri.it](https://pasqualepillitteri.it/en/news/39173/qwen4-35b-a3b-local-speed-vram-pc-mac). A separate DEV post reports 65–72 tok/s on a Mac with 24 GB in RAM. — [DEV Community](https://dev.to/aiexplore369zoho/qwen4-35b-a3b-on-a-mac-a-35-gb-local-llm-that-keeps-24-gb-in-ram-and-runs-at-65-to-72-tokens-a-40j6). A 16 GB M4 ran it at 34 tok/s with 11.5 GB of 21 GB not on the GPU. — [note.com Hack-Log](https://note.com/hacklog_stealth/n/n2a75dd40ebf2?hl=en)
- **CPU-only:** 11–15 tok/s generation, ~40 tok/s prefill. — [theforloops](https://theforloops.com/posts/qwen4-35b-a3b-local-agent-loop-test); 13–14 tok/s with a 2-bit build on an i5-13600K. — [rakibulinux](https://www.rakibulinux.com/blogs/qwen4-35b-a3b-self-host-cpu-llama-cpp) (both as summarised by search)
- **Quality anecdotes (tiny samples):**
  - On a 3090, Qwen4 at 4-bit passed 4 of 5 hidden tests in 2.3 min, while Flash-Next at 3-bit passed 1 of 7 in 7.6 min. On a 26-task suite the two tied at 22.
  - A 5070 Ti user found Flash-Next better and faster in agent tests.
  - A German-language user on an M4 Max saw English words, spelling errors and an **invented legal provision in 3 of 3 attempts**.
  - Another user saw Chinese characters in German answers until changing the sampling settings.
  - All of the above: [pasqualepillitteri.it](https://pasqualepillitteri.it/en/news/39173/qwen4-35b-a3b-local-speed-vram-pc-mac)
- **Hosted throughput, Qwen3.6 vs Qwen4 on OpenRouter (live page, no date stamp):** the 10 Dec fetch showed Qwen3.6 at 48.0 tok/s vs Qwen4 at 61.0 tok/s, with p50 latency 1.45 s vs 0.58 s. Prices: $0.05/$0.70 vs $0.024/$0.144 per 1M. An earlier search snippet of the same page said Qwen3.6 ran at **94.0** tok/s vs 61.0, so the figures are **unstable over time**. — [OpenRouter compare](https://openrouter.ai/compare/qwen/qwen3.6-35b-a3b/qwen/qwen4-35b-a3b)
- **Same-hardware Qwen3.6 vs Qwen4 estimate:** CanIRun.dev *estimates* (rather than measures) that speed is about equal, since both models use ~3B active parameters. — [canitrun.dev](https://canitrun.dev/models/compare/qwen4-35b-a3b-vs-qwen3.6-35b/) (as summarised by search)

### Inferences
- Decode speed on local hardware is broadly in line with a 3B-active MoE. Note the **57B total footprint with the embedding table**: a 4-bit file is ~21–36 GB, larger than Qwen3.6's, so "runs on everyday laptops" relies on CPU/RAM offload or very low-bit quants. The engine and settings matter more than the GPU: an Ollama default can be 3–7x slower than a tuned llama.cpp setup.

### Gaps
- No same-hardware, same-quant Qwen4 vs Qwen3.6 comparison of either speed or quality was found.
- No YouTube reviewer side-by-side was found, and no Simon Willison, Interconnects, Latent Space or Raschka write-up with measurements turned up in my searches.
- Most speed figures are single self-reports, unreplicated.

## Do independent results match Alibaba's numbers? Reproduction gaps

### Takeaway
Nobody has independently reproduced Alibaba's headline coding and agentic scores (DeepSWE v1.1 61.8, NL2Repo and others). The independent data that does exist (AA, Arena) confirms "best in class for its size" and a big agentic jump over Qwen3.6. It also shows weaknesses the launch framing leaves out: extreme verbosity, slow time per task, mid-table agent-arena placement, and regressions against Qwen3.8-27B on HLE-Diamond and medical long-context.

### Cited Findings
- Alibaba's table as reprinted by third parties shows Qwen4-35B-A3B beating Qwen3.8-27B on DeepSWE v1.1 (61.8 vs 42.2). It also shows Qwen4 trailing Qwen3.8-Flash-Next on APEX Agents (53.9 vs 61.0), Terminal-Bench 4.1 (21.2 vs 24.2) and FrontierCode-AA 2.0 (16.1 vs 27.1). — [turiloop](https://turiloop.com/blog/qwen4-35b-a3b-local-vram-vs-api). The page calls these "verified release benchmarks" but does not reproduce them.
- AA independently measured the same Terminal-Bench 4.1 (21.2%) and FrontierCode-AA 2.0 (16.1%) values. — [AA](https://artificialanalysis.ai/models/qwen4-35b-a3b)
- AA puts Qwen4-35B-A3B (25) **below** Qwen3.8-Flash-Next (28) on the overall index. — [AA](https://artificialanalysis.ai/models/qwen4-35b-a3b), [neurohive](https://neurohive.io/en/news/qwen4-35b-a3b-open-model/)
- On Agent Arena it ranks #44 of 75, just below Qwen3.8-Max (1,090, #43). — [Arena](https://arena.ai/leaderboard/agent/models/qwen4-35b-a3b-i3mi)

### Inferences
- Where AA and Alibaba report the same benchmark, the numbers match because they are the same AA runs. That is agreement by shared source, not independent reproduction.
- The "most intelligent under 150B" claim is AA's own and holds on AA's index. It does not carry over to Agent Arena, where real-user sessions place the model mid-table.

### Gaps
- No independent DeepSWE, NL2Repo, HealthBench, VideoIndex or Chartography runs exist yet.
- I could not access Alibaba's own model card here; another researcher covers launch claims.

## Are gains driven by longer thinking (more tokens) rather than better per-token quality?

### Takeaway
There is circumstantial but consistent evidence that a large part of the gain comes from thinking longer. Qwen4 uses about 1.9x the output tokens of Qwen3.8-27B (Xhigh) per AA task and about 2.4x the class median, and AA ranks it the most verbose in its class. Arena agent sessions also show above-median token use. No source has run a controlled equal-token-budget comparison, so the question cannot be settled with current data.

### Cited Findings
- AA output tokens per index task: Qwen4 205k vs class median 86k; verbosity rank #16 of 16. — [AA](https://artificialanalysis.ai/models/qwen4-35b-a3b)
- Qwen3.8-27B uses 110k at Xhigh. Its own effort ladder shows that score scales with tokens: Low 80.2k → 16, Medium 88.4k → 18, Xhigh 110k → 20. — [AA Qwen3.8-27B](https://artificialanalysis.ai/models/qwen3-8-27b)
- AA's launch post: "notably slow per task and very verbose"; 175M output tokens for the full index, "almost twice the usual amount". — [Trending Topics](https://www.trendingtopics.eu/qwen4-35b-alibaba-open-weight-artificial-analysis-en/)
- Agent Arena: 67.2K output tokens per task vs a median of 41.7K. — [Arena](https://arena.ai/leaderboard/agent/models/qwen4-35b-a3b-i3mi)
- Community: on hard programming tasks, Qwen4 reasons for about **13,000–29,000 tokens** before writing code, and a 16K token cap can silently cut off its reasoning. — [pasqualepillitteri.it](https://pasqualepillitteri.it/en/news/39173/qwen4-35b-a3b-local-speed-vram-pc-mac)
- The speed of 150 tok/s on AA does not make up for this: time per task (22.8 min) is still above the 16.1 min median, and time to first answer token is 25.28 s vs an 8.38 s median. — [AA](https://artificialanalysis.ai/models/qwen4-35b-a3b)

### Inferences
- Per token, Qwen4 scores 25 points on ~205k tokens, against Qwen3.8-27B's 20 points on ~110k tokens. Qwen4 gains 5 points (+25%) while spending ~86% more tokens. That points to "more thinking" being a major driver, though not proof of it, because the extra tokens may be used more productively.
- The low price hides the verbosity in cost-per-task charts. It does not hide it in latency: users wait longer per task.

### Gaps
- No controlled test was found that holds the reasoning budget equal (for example Qwen4 at "low" effort vs Qwen3.6 at the same token budget). AA shows only one effort setting (high) for Qwen4, so no effort ladder exists yet.
- No reasoning-token count for Qwen3.6-35B-A3B on the current AA index is available to compare against.

## Low-reliability sources (flagged)

### Takeaway
Many pages that rank for "Qwen4-35B-A3B benchmarks" are aggregators or auto-generated sites. They mix vendor numbers, AA numbers and unexplained figures, and they often contradict one another.

### Cited Findings
- Aggregators with unclear provenance: [Respan](https://www.respan.ai/models/compare/qwen3-6-35b-a3b-vs-qwen4-35b-a3b) (GPQA 86.9% vs 86%, which conflicts with AA's 84.1% for Qwen3.6), [BenchLM](https://benchlm.ai/compare/qwen3-6-35b-a3b-vs-qwen4-35b-a3b), [llmrun.dev](https://llmrun.dev/model/qwen-qwen4-35b-a3b/benchmarks), [llm-stats](https://llm-stats.com/models/qwen4-35b-a3b), [siliconreport](https://www.siliconreport.com/benchmarks/models/qwen4-35b-a3b), [agentspulse](https://agentspulse.github.io/tutorials/qwen-4-35b-a3b-benchmarks/), [GPTunneL](https://www.gptunnel.ru/en/blog/qwen4-35b-a3b) (headline "Rivals Claude Opus 4.8?").
- The Hugging Face repo appeared on 3 Dec at about 02:45 UTC with no announcement, which is why early coverage called it a "stealth" or unannounced drop. The official blog followed about a day later. — [The New Stack](https://thenewstack.io/alibaba-qwen4-open-weights/) (as summarised by search)

### Inferences
- In the video, cite only AA, Arena and clearly attributed hands-on reports. Treat LiveBench figures from aggregators (61.1 vs 75.8) as unverified.

### Gaps
- I did not find stealthmodels.com entries or "stealth-model" Hugging Face repos that published their own benchmark numbers for this model. If they exist, they were not surfaced by search.
