# Independent evaluations and leaderboard results: DeepSeek-V4.1-Flash-1214 and predecessors

Research date: 2026-12-15, one day after the 1214 release (DeepSeek switched its API to 1214 on 2026-12-14). Unless marked otherwise, every figure below was read on 2026-12-15 from the live page cited. "Vendor" means DeepSeek's own number or a number copied from another lab's report. "Independent" means a third party measured it.

Main point: **as of 2026-12-15 no major independent leaderboard lists 1214 with a score.** It is not on Artificial Analysis, LMArena or Vals AI. OpenRouter lists it with prices and live speed only. The only independent 1214 tests found are Kingy AI's small hands-on tests (2026-12-14) and OpenRouter's live throughput and latency.

## 1. Artificial Analysis (AA): scores, ranks, speed, price, cost to run

### Takeaway
AA has not listed 1214 yet. On AA's current index (read 2026-12-15), DeepSeek V4.1 Flash 1017 (Max) scores **32**. That puts it about 24th among the models on AA's main leaderboard and behind open-weights rivals Kimi K3.1 Pro (47), MiniMax-M4 (47) and GLM-5.4 (42). It is among the cheapest and fastest at that level: $0.60 per index task, about 223 tok/s. When 1017 launched in October, AA scored it 45 on Intelligence Index v4.3.2, up from 39–40 for the September V4.1 Flash, and called it the "equal #2 open-weights model". Those older numbers come from a previous index version and **should not be compared directly** with today's 32.

### Cited Findings
**Is 1214 listed?**
- The AA leaderboard (read 2026-12-15) lists only "DeepSeek V4.1 Flash 1017 Max". It does not list 1214, and it no longer lists the original V4.1 Flash. The 1017 model page does not mention 1214 — [AA leaderboard](https://artificialanalysis.ai/leaderboards/models); [AA 1017 page](https://artificialanalysis.ai/models/deepseek-v4-1-flash-1017)
- I found no AA post on X about 1214. Search for AA plus 1214 returned only the 1017 and September V4.1 posts — [search; AA X posts listed below]

**V4.1 Flash 1017, current AA page (read 2026-12-15; released 2026-10-17)**

| Metric | Max | High | Non-reasoning |
|---|---|---|---|
| Intelligence Index (current version) | 32 | 29 | 19 |
| Output speed | 223 tok/s | 230 tok/s | 214 tok/s |
| Time to first *answer* token | 36.50 s | 18.94 s | 0.86 s |
| Time per index task | 10.4 min | 8.0 min | 5.1 min |
| Output tokens per index task | 139k | 110k | 65.4k |
| Price in / out per 1M | $0.30 / $1.20 | same | same |
| Blended (7:2:1 cache-hit/input/output) | $0.18 | same | same |
| Cost per index task | $0.60 (#14 of 35) | – | – |
— [AA 1017 page](https://artificialanalysis.ai/models/deepseek-v4-1-flash-1017)
- Other figures on the same page: intelligence rank shown as "#5 of 37" (the comparison group is not stated), performance rank #15 of 34, verbosity rank #31 of 37, cache discount 98%. AA calls it "well above average" among open-weights models over 150B parameters (median 24). Selected sub-benchmarks (Max): Terminal-Bench 4.1 **32.3%**, FrontierCode-AA 2.0 28.2%, AutomationBench-AA 66.6%, HLE-Diamond 25.3%, GDP.pdf 17.2% — [AA 1017 page](https://artificialanalysis.ai/models/deepseek-v4-1-flash-1017)
- No separate Coding, Agentic or Math sub-index scores appeared on the fetched page — [AA 1017 page](https://artificialanalysis.ai/models/deepseek-v4-1-flash-1017)

**V4.1 Flash 1017 at launch (October 2026, Intelligence Index v4.3.2, Max)**
- AA post on X: "DeepSeek V4.1 Flash 1017 scores 45 on the Artificial Analysis Intelligence Index, improving on DeepSeek V4.1 Flash by 6 points, and is the equal #2 open-weights model" — [AA on X](https://x.com/ArtificialAnlys/status/2112218661432000694) (search snippet; the full post returned HTTP 402)
- A DEV Community write-up (posted 2026-10-19) summarised AA's figures. 1017 scored 45, rank #2 of 121, versus 39 for V4.1 Flash. Cost per index task was **$0.26**, versus $0.49. Output tokens to run the index were 210M, versus 250M. Output speed was 230.4 versus 231.2 tok/s. Time to first token was 1.08 s versus 0.91 s. List price stayed $0.30/$1.20 — [DEV Community](https://dev.to/gabrielanhaia/artificial-analysis-rates-deepseek-v41-flash-1017-at-45-up-from-39-at-026-a-task-ea3)

**V4.1 Flash, September 2026 (released 2026-09-10)**
- AA post on X: V4.1 Flash "overtakes DeepSeek V4 Pro 0813 as DeepSeek's new flagship model with a score of **40**… At just 552B parameters, it outperforms the Pro (1.6T) model while costing ~4x less per token" — [AA on X](https://x.com/ArtificialAnlys/status/2098148674203488422) (search snippet)
- The Batch (2026-10-02) cited AA Intelligence Index v4.3.2. V4.1 Flash (max) scored **39** at $0.27 per task and 4.9 min per task. V4 Pro 0813 cost $0.67 per task. Open-weights peers on the same index were MiMo v2.6 Pro 46 ($0.13 per task), GLM-5.3 45 ($2.01) and GLM-5.3-Flash 42 ($0.25). On AutomationBench-AA, V4.1 Flash scored 68.9%, the highest listed, versus GPT-6 Astra 68.5% — [The Batch](https://www.deeplearning.ai/the-batch/deepseeks-flash-leapfrogs-pro-again)
- Current AA page (read 2026-12-15): the model is deprecated in favour of 1017. Its Intelligence Index is shown as "Unknown". Output speed is 231 tok/s (Max) and 251 tok/s (non-reasoning). Time to first answer token is 32.91 s (Max). Price is $0.30/$1.20 and $0.18 blended. Terminal-Bench 4.1 28.3%, FrontierCode 1.1 44.0%, AutomationBench-AA 68.9%, MMMU-Pro 77% — [AA V4.1 Flash page](https://artificialanalysis.ai/models/deepseek-v4-1-flash)
- AA added V4.1 Flash to AA-AgentPerf, its hardware benchmark for agentic inference. At 100 tok/s per user, NVIDIA GB300 led with throughput up to 261M tok/s per MW — [AA on X](https://x.com/ArtificialAnlys/status/2110265347396055410) (search snippet)

**V4 Flash (0731, released 2026-07-31)**
- AA page (read 2026-12-15): deprecated, with the Intelligence Index shown as unknown. Output speed is 163 tok/s. Time to first answer token is 21.42 s. Price is $0.14/$0.28 and $0.0756 blended. The model has 284B total and 13B active parameters — [AA V4 Flash page](https://artificialanalysis.ai/models/deepseek-v4-flash)

**AA leaderboard context (read 2026-12-15; current index version not stated on the page)**
- Fable 5.2 Max 65, GPT-6.3 Astra Max 64, Gemini 4 Neon 62, Gemini 4 Carbon 60, Opus 5.5 59, GPT-6.2 Sol 57, Sonnet 5.5 55, Gemini 4 Hydrogen 54, MiniMax-M4 47, Kimi K3.1 Pro 47 (open weights), Qwen4 Max 43, GLM-5.4 42, Muse Ember 1.1 41, Haiku 5.5 37, V4.1 Flash 1017 32, GPT-6 Luna 28, Qwen3.8-Flash-Next 28, Muse Spark Open 25 — [AA leaderboard](https://artificialanalysis.ai/leaderboards/models)

### Inferences
- AA appears to have changed its index between October and December. 1017 went from 45 on v4.3.2 to 32 now, and V4 Pro 0813 now shows 23. All DeepSeek scores dropped, so this is probably rescaling, not a regression. The "equal #2 open-weights" claim from October does not hold on the current leaderboard, where Kimi K3.1 Pro (47) and MiniMax-M4 (47) are well ahead.
- AA's cost-per-task figures for the same model conflict: $0.26 (October, v4.3.2) versus $0.60 (now, current index). V4.1 Flash shows $0.27 in The Batch but $0.49 in the DEV piece. Index version and run settings differ, so state the date and version whenever you quote one.
- "Time to first token" of about 1 s (October write-up) and "time to first answer token" of about 36 s (current page) measure different things. The second includes reasoning time.
- On the current leaderboard, Muse Ember 1.1 (41 at $0.077 per task) beats 1017 on both score and cost per task. This undercuts any "cheapest smart model" framing for Flash.

### Gaps
- No AA score, speed or cost for 1214 yet. AA posted no 1214 tweet that I could find.
- I could not read AA's current index version or the date it changed. The October X post could not be fetched in full (HTTP 402).
- AA's coding, agentic and math sub-index numbers for 1017 were not visible on the fetched pages.

## 2. Other leaderboards (LMArena, OpenRouter, Vals AI, Terminal-Bench, SWE-bench, OSWorld, others)

### Takeaway
1214 is on OpenRouter, where 30+ provider listings run from $0.017/$0.10 to $0.60/$2.40 per 1M tokens, but it has no score on any leaderboard. On OpenRouter's weekly rankings, the 1017 checkpoint is by far the most-used model. LMArena and Vals AI have results only for the September V4.1 Flash (and, on Vals, for 1017).

### Cited Findings
**OpenRouter**
- OpenRouter announced 1214 on 2026-12-14 as `deepseek/deepseek-v4.1-flash-1214` with a context of 1,048,576 tokens — [OpenRouter on X](https://x.com/OpenRouter/status/2132457802182578306) (search snippet)
- 1214 provider prices per 1M input/output (read 2026-12-15), as listed: Relace $0.017/$0.50 and $0.08/$0.10; Inferact vLLM $0.018/$0.20; **StepFun $0.075/$0.30**; DeepInfra $0.098/$0.294; Morph $0.10/$0.40; Fireworks, Parasail and Cloudflare $0.15/$0.60; Baseten, Alibaba Cloud and DeepSeek $0.30/$1.20 (DeepSeek's price depends on time of day); Particle AI up to $0.60/$2.40 — [OpenRouter 1214 page](https://openrouter.ai/deepseek/deepseek-v4.1-flash-1214)
- OpenRouter compare page, measured live by OpenRouter (read 2026-12-15): 1214 at **201 tok/s p50 throughput, 0.58 s p50 latency**, with the top-listed price of $0.018/$0.20. Gemini 4 Hydrogen: 103 tok/s, 2.77 s, $1.50/$7.50. 1214's benchmark fields all read "Not available". Hydrogen shows an Intelligence Index of 54, the same as its AA score — [OpenRouter compare](https://openrouter.ai/compare/deepseek/deepseek-v4.1-flash-1214/google/gemini-4-hydrogen)
- Other OpenRouter compare pages give different speeds for 1214: a 106 tok/s median on one and about 158 tok/s on another. They also give different prices ($0.075 vs $0.15 input) — [search result summary of OpenRouter compare pages](https://openrouter.ai/compare/deepseek/deepseek-v4.1-flash-1214/meta/muse-ember)
- OpenRouter weekly token rankings (read 2026-12-15; no snapshot date shown): **#1 DeepSeek V4.1 Flash 1017 at 86.1T tokens/week**, #2 Muse Ember 1.1 (free) 18.2T, #3 GLM 5.3 Flash 14.3T, **#4 DeepSeek V4.1 Flash 12.4T**, #5 Claude Opus 5.5 11.2T, #6 GPT-6 Luna 8.6T, #7 Kimi K3.1 Pro 8.3T, #8 Hy4 flash 7.1T, #9 MiniMax M3.1 Flash 4.1T, #10 Amazon Ergo 3.7T. 1214 is not yet in the top 10 — [OpenRouter rankings](https://openrouter.ai/rankings)

**LMArena (arena.ai)**
- Only the September checkpoint ("deepseek-v4.1-flash-20260910-max") appears. Search snippets show Text Arena #41 of 422 at 1,475 (rank spread 24–60) and English #33 of 427 at 1,486. The latest ranking date found was 2026-11-22. A direct fetch of the page returned 404 — [arena.ai V4.1 Flash text](https://arena.ai/leaderboard/chat/text/models/deepseek-v4.1-flash-20260910-max-eqym) (search snippet)
- Gradually.ai, quoting LMArena as of 2026-11-30, lists Code Arena WebDev at 1,610 for both V4.1 Flash and 1017 — [gradually.ai comparison](https://www.gradually.ai/en/llm-comparison/deepseek-v4.1-flash-vs-deepseek-v4.1-flash-1017/)
- I found no LMArena listing for 1214 or 1017 on Text Arena and no vision-arena entry — [search, 2026-12-15]

**Vals AI**
- V4.1 Flash (2026-09-10): Vals Index 57.86% per the release note, #15 of 56 and the top open-weights model at the time. The page header now shows 52.35%, and comparison pages show 51.32%. Cost is about $0.30 per test versus $6.47 for Kimi K3. Latency is 27 min 12 s. Terminal-Bench 4.0 19.70% (46/75), SWE-bench Multimodal 46.46% (8/25), SkillsBench 69.80% (#1 of 37) — [Vals V4.1 Flash](https://vals.ai/models/deepseek_deepseek-v4.1-flash)
- The Batch (2026-10-02) said V4.1 Flash had dropped to fourth among open-weights models on the Vals Index, at 51.32% — [The Batch](https://www.deeplearning.ai/the-batch/deepseeks-flash-leapfrogs-pro-again)
- Vals results for 1017 vs V4.1 Flash, relayed by gradually.ai with Vals dates: Terminal-Bench 4.0 31.8% vs 19.7% (2026-12-09), Code Migration v1.1 67.5% vs 58.9%, Tax Agent Bench 44.4% vs 26.6%, Vibe Code Bench v1.1.1 74.6% vs 67.4%, Vals Finance Index 60.9% vs 57.1%, Finance Agent v2.1 62.9% vs 65.4% (1017 lower) — [gradually.ai comparison](https://www.gradually.ai/en/llm-comparison/deepseek-v4.1-flash-vs-deepseek-v4.1-flash-1017/)
- AA sub-benchmarks for 1017 vs V4.1, relayed by the same page: FrontierCode 1.1 43.7% vs 44.0% (2026-11-25), GDPval-AA 1,319.9 vs 1,351.3 Elo (2026-12-06; 1017 lower), MMMU-Pro 80.6% vs 77.0% — [gradually.ai comparison](https://www.gradually.ai/en/llm-comparison/deepseek-v4.1-flash-vs-deepseek-v4.1-flash-1017/)
- Vals ran Terminal-Bench 4.1 with Mini-SWE-agent on 2026-12-12, two days before 1214: GPT-6.3 Astra 71.72%, Claude Fable 5.2 66.16%, Gemini 4 Neon 63.64%. Flash was not tested — [Kingy AI](https://kingy.ai/blog/deepseek-v4-1-flash-1214-benchmarks/)

**Aggregators (use with caution)**
- Gradually.ai Meta-Score v7: V4.1 Flash 100.3 (rank 39), 1017 106.2 (rank 25), 1214 listed but "not ranked yet". Its own speed figures are 153 tok/s (V4.1) and 138 tok/s (1017) — [gradually.ai comparison](https://www.gradually.ai/en/llm-comparison/deepseek-v4.1-flash-vs-deepseek-v4.1-flash-1017/)
- A third-party catalog shown in search snippets gives "1214" an AA Intelligence Index of 32.0, 33rd of 96. That is the 1017 score, not a 1214 measurement. Modelgrep lists 1214 at "763.2B params", which conflicts with the 552B total that AA gives for V4.1 Flash — [modelgrep](https://modelgrep.com/models/deepseek/deepseek-v4.1-flash-1214)

### Inferences
- Any page that shows a 1214 "AA score" today is almost certainly carrying over the 1017 figure.
- On OpenRouter, the provider price spread is about 35x on input, and some cheap hosts serve quantized weights (Kingy used Relace FP4). Price-performance on OpenRouter therefore depends on the provider. The "$0.075/$0.30" figure is StepFun's listing, not DeepSeek's.
- 1017's 86.1T tokens/week is about 4.7x the #2 model. That makes the Flash line OpenRouter's most-used model family. Much of the 1017 traffic may move to the 1214 slug in the coming weeks.

### Gaps
- No 1214 data anywhere on: LMArena (text, WebDev, vision), Vals AI, the official Terminal-Bench leaderboard (tbench.ai), SWE-bench, the OSWorld leaderboard, Epoch AI, LiveBench, Aider, or SEAL/Scale. I did not fetch tbench.ai, swebench.com, os-world.github.io, Epoch, LiveBench, Aider or SEAL directly, so 1017 or V4.1 entries on those sites are unchecked.
- OpenRouter's platform-wide token share and 1214's own usage are not yet shown.
- I did not open the siliconflow and regolo aggregator pages.

## 3. Head-to-head comparison with competitors (independent numbers only)

### Takeaway
On AA's current index, the Flash line trails every competitor named in coverage except GPT-6 Luna (28), Qwen3.8-Flash-Next (28) and Muse Spark Open (25). It trails by 10–33 points behind frontier closed models and by about 15 points behind Kimi K3.1 Pro and MiniMax-M4. Its advantages are cost per task and speed. Muse Ember 1.1 scores higher (41) at a lower cost per task.

### Cited Findings
AA leaderboard, read 2026-12-15 (current index; Flash row is **1017 Max**, not 1214) — [AA leaderboard](https://artificialanalysis.ai/leaderboards/models):

| Model | AA Intel. Index | Cost/index task | Time/task | First answer token |
|---|---|---|---|---|
| Claude Fable 5.2 Max | 65 | $26.54 | 42.4 min | 265.9 s |
| GPT-6.3 Astra Max | 64 | $6.13 | 12.0 min | 138.6 s |
| Gemini 4 Neon xhigh | 62 | $6.44 | 21.5 min | 43.4 s |
| Claude Opus 5.5 Max | 59 | $10.04 | 26.0 min | 277.2 s |
| GPT-6.2 Sol Max | 57 | $1.01 | 9.8 min | 108.4 s |
| Claude Sonnet 5.5 Max | 55 | $10.02 | 31.5 min | 287.6 s |
| Gemini 4 Hydrogen xhigh | 54 | $3.16 | 12.5 min | 43.8 s |
| MiniMax-M4 Max | 47 | $1.74 | 31.6 min | 133.7 s |
| Kimi K3.1 Pro (open weights) | 47 | $3.68 | 39.6 min | 185.8 s |
| Qwen4 Max | 43 | $3.27 | 18.6 min | 81.5 s |
| GLM-5.4 Max | 42 | $5.08 | 13.2 min | 42.4 s |
| Muse Ember 1.1 Max | 41 | $0.0773 | 9.9 min | 23.5 s |
| Claude Haiku 5.5 Max | 37 | $1.87 | 14.8 min | 174.6 s |
| **DeepSeek V4.1 Flash 1017 Max** | **32** | **$0.60** | **10.4 min** | **36.5 s** |
| GPT-6 Luna Max | 28 | $0.20 | 8.2 min | 64.0 s |
| Qwen3.8-Flash-Next | 28 | $0.57 | 27.3 min | 72.9 s |
| Muse Spark Open xhigh | 25 | $1.77 | 6.0 min | 11.0 s |

- Terminal-Bench 4.1, independent runs: AA measured 1017 Max at **32.3%** and the September V4.1 Flash at 28.3% — [AA 1017](https://artificialanalysis.ai/models/deepseek-v4-1-flash-1017), [AA V4.1](https://artificialanalysis.ai/models/deepseek-v4-1-flash). Vals (2026-12-12, Mini-SWE-agent) measured Astra 71.72%, Fable 5.2 66.16%, Neon 63.64% — [Kingy AI](https://kingy.ai/blog/deepseek-v4-1-flash-1214-benchmarks/)
- OpenRouter live measurement (2026-12-15): 1214 at 201 tok/s and 0.58 s latency versus Gemini 4 Hydrogen at 103 tok/s and 2.77 s — [OpenRouter compare](https://openrouter.ai/compare/deepseek/deepseek-v4.1-flash-1214/google/gemini-4-hydrogen)
- Kingy AI's own small tests (2026-12-14; OpenRouter, Flash served by Relace FP4). On 12 new coding problems × 5 runs: Flash 1214 59/60, Astra 60/60, Opus 60/60, Neon 60/60. Median request time: Flash 16.1 s, Astra 8.9 s, Opus 14.0 s, Neon 58.5 s (hosts and queues differed). Cost per pass: Flash about $0.00258, Astra $0.03054, Opus $0.03934, Neon $0.14970. At an 8,192-token cap, Flash scored 0/12 and Neon 0/12, versus Astra 12/12 and Opus 10/12 — [Kingy AI](https://kingy.ai/blog/deepseek-v4-1-flash-1214-benchmarks/)

### Inferences
- On AA, the closest peers in cost per task are GPT-6 Luna (lower score, cheaper) and Muse Ember 1.1 (higher score, much cheaper). Kimi K3.1 Pro, MiniMax-M4 and GLM-5.4 score 10–15 points higher than 1017 but cost 3–8x more per index task.
- If 1214's agentic gains carry over to AA's Terminal-Bench run, its Intelligence Index should rise. The size of any rise is unknown until AA tests it.

### Gaps
- There are no independent head-to-head numbers for 1214 against Kimi K3.1 Pro, MiniMax M4 or GLM on any benchmark.
- AA scores for Gemini 4 Hydrogen vs Neon at matched effort, and for Muse Ember vs Spark, are shown above only as listed.

## 4. Independent replication or contradiction of DeepSeek's 1214 headline numbers

### Takeaway
No one has independently reproduced or contradicted DeepSeek's 1214 headline numbers yet. These are Terminal-Bench 4.1 61.1, OSWorld V2.1 83.3, Terminal-Bench Science 46.5, SWE-sweep 13.1 and THU-ResearchMath 65.7. Independent runs of the earlier 1017 show much lower absolute scores than DeepSeek's own 1017 figures on the same benchmark family: AA got 32.3% on Terminal-Bench 4.1 versus DeepSeek's 39.2. Agent harnesses and settings differ, so treat vendor numbers as upper bounds until third parties measure them.

### Cited Findings
- DeepSeek's own table (vendor, 1017 → 1214): Terminal-Bench 4.1 39.2 → 61.1; TB Science 0.1 11.3 → 46.5; SWE-sweep 4.9 → 13.1; OSWorld V2.1 74.9 → 83.3, on DeepSeek's set of 82 offline tasks; THU-ResearchMath 42.7 → 65.7, a private 65-problem set — [Kingy AI](https://kingy.ai/blog/deepseek-v4-1-flash-1214-benchmarks/)
- Internal inconsistency: DeepSeek's launch graphic on X shows 1017 at 38.9 on TB 4.1, while the model card says 39.2 — [Kingy AI](https://kingy.ai/blog/deepseek-v4-1-flash-1214-benchmarks/)
- DeepSeek's competitor figures are vendor-compiled, and the Kimi and MiniMax OSWorld numbers are copied from those labs' reports. DeepSeek did not match agent harness, reasoning effort or retry budget across models — [Kingy AI](https://kingy.ai/blog/deepseek-v4-1-flash-1214-benchmarks/)
- Harness sensitivity: Google's Neon model card reports SWE-sweep at 39.0% with its own harness versus 12.8% with Mini-SWE. Opus goes from 10.1% to 3.6% under the same two setups — [Kingy AI](https://kingy.ai/blog/deepseek-v4-1-flash-1214-benchmarks/)
- AA's independent Terminal-Bench 4.1 run for 1017 is 32.3%, against DeepSeek's 39.2 (or 38.9) — [AA 1017 page](https://artificialanalysis.ai/models/deepseek-v4-1-flash-1017)
- Kingy explicitly did not rerun DeepSeek's five benchmarks — [Kingy AI](https://kingy.ai/blog/deepseek-v4-1-flash-1214-benchmarks/)
- Coverage dated 2026-12-14/15 says independent leaderboards such as AA and LMArena have not yet published, and it found no independent reproduction — [explainx.ai](https://explainx.ai/blog/deepseek-v4-1-flash-1214-terminal-bench-4-1-61-open-weights-computer-use-parallel-tool-calls-december-2026); [DEV Community](https://dev.to/paullovelace/deepseek-v41-flash-1214-is-live-at-the-same-price-terminal-bench-jumps-to-611-3cb9) (both from search snippets, not fetched in full)
- Academic papers on the September V4.1 Flash report 71.7% on the 361-task OSWorld-Verified setup with a 100-step limit. That is a different benchmark version and not comparable to OSWorld V2.1 83.3 — [search snippet, NorthCUA report](https://arxiv.org/pdf/2611.02102)

### Inferences
- For 1017, DeepSeek's number was about 7 points above AA's independent run on TB 4.1. If AA's harness behaves the same way for 1214, AA would likely report a figure below 61.1. That is a guess based on 1017, not a measurement.
- THU-ResearchMath cannot be verified because its questions and grading are not public. OSWorld V2.1 83.3 uses DeepSeek's 82-task offline subset, not the public leaderboard setup.

### Gaps
- No 1214 entries on the tbench.ai official leaderboard, the OSWorld leaderboard or SWE-bench, and no third-party Terminal-Bench run.

## 5. Independent speed, real API cost, and parallel-tool-call wall-clock

### Takeaway
Early independent measurements show 1214 is fast and cheap per request on OpenRouter: about 201 tok/s p50 and 0.58 s latency on one compare page, with lower figures on others. Kingy AI's 24-task test found **no meaningful wall-clock gain from parallel tool calls for 1214 versus 1017**: median 6.67 s vs 6.97 s. On desktop tasks, 1214 was *slower* than 1017 (61.3 s vs 12.2 s median) while completing more tasks.

### Cited Findings
- OpenRouter live (2026-12-15): 1214 at 201 tok/s p50 and 0.58 s p50 latency on the top-listed provider — [OpenRouter compare](https://openrouter.ai/compare/deepseek/deepseek-v4.1-flash-1214/google/gemini-4-hydrogen). Other compare pages show medians of 106 and about 158 tok/s — [OpenRouter compare (Muse Ember)](https://openrouter.ai/compare/deepseek/deepseek-v4.1-flash-1214/meta/muse-ember) (search snippet)
- AA speed for predecessors (2026-12-15): 1017 Max 223 tok/s; V4.1 Max 231 tok/s; V4 Flash 163 tok/s — [AA 1017](https://artificialanalysis.ai/models/deepseek-v4-1-flash-1017), [AA V4.1](https://artificialanalysis.ai/models/deepseek-v4-1-flash), [AA V4 Flash](https://artificialanalysis.ai/models/deepseek-v4-flash)
- Kingy AI (2026-12-14, OpenRouter with Relace FP4): parallel tool calls 1214 21/24 vs 1017 17/24. Median time on 16 shared passes was 6.67 s vs 6.97 s. Serial mode: 23/24 vs 21/24. On desktop tasks, 1214 completed 20/24 vs 17/24, but the median on 13 shared passes was 61.3 s vs 12.2 s. A simulated independent-lookup job cut median wait from 10.50 s to 3.25 s *for both models*, so the gain comes from parallel execution in general, not from 1214 — [Kingy AI](https://kingy.ai/blog/deepseek-v4-1-flash-1214-benchmarks/)
- DeepSeek's own timing chart (vendor): about 1 hour for Terminal-Bench 4.1 at max effort on 1214, versus 1.46 hours on 1017 — [Kingy AI](https://kingy.ai/blog/deepseek-v4-1-flash-1214-benchmarks/)
- Real API cost: DeepSeek lists $0.15/$0.60 off-peak and $0.30/$1.20 peak per 1M tokens, unchanged from 1017. Cached input costs $0.003 off-peak and $0.006 peak — [Kingy AI](https://kingy.ai/blog/deepseek-v4-1-flash-1214-benchmarks/). Kingy paid $0.10/$0.40 on OpenRouter for 1214 and $0.08/$0.10 for 1017. Its measured cost was about $0.00258 per coding pass — [Kingy AI](https://kingy.ai/blog/deepseek-v4-1-flash-1214-benchmarks/)
- AA's cost to run the index for 1017 (independent): $0.60 per task on the current index ([AA 1017](https://artificialanalysis.ai/models/deepseek-v4-1-flash-1017)). It was $0.26 per task at the October launch on v4.3.2 ([DEV Community](https://dev.to/gabrielanhaia/artificial-analysis-rates-deepseek-v41-flash-1017-at-45-up-from-39-at-026-a-task-ea3))

### Inferences
- DeepSeek's wall-clock claim (1 h vs 1.46 h) has no independent check yet. Kingy's single small test does not support a large 1214-specific speedup from parallel tool calls. Its desktop result suggests 1214 can spend more time per task to complete more of them.
- Kingy used FP4 serving on a third-party host, so its accuracy and latency may differ from DeepSeek's own API.

### Gaps
- No AA output-speed, TTFT or cost-to-run figures for 1214.
- Apart from Kingy's 24-task sample, no independent test of parallel tool calls exists. No large-scale wall-clock study found.
