# Independent benchmarks: Qwen4-35B-A3B vs Inkling 2 Mini (as of 9 December 2026)

**Read date:** every page below was read on **9 Dec 2026**, unless a line gives another date. Older figures are quoted from earlier notes and are labelled "(earlier read, date)".

**Labels:**
- **[IND]** an independent lab or leaderboard measured it.
- **[AGG]** an aggregator republishes someone else's data.
- **[LAB]** the model's maker reports it.
- **[RIVAL-LAB]** one lab reports a figure for the other lab's model.
- **[HOBBY]** an individual's own test.

**Model naming on pages:**
- AA shows Qwen as "Qwen4 35B A3B (Xhigh)". It is the only Qwen4 effort level AA has benchmarked.
- AA shows Inkling as "Inkling 2 Mini" and gives no effort label.
- AA lists Inkling at 26B total and 5.4B active. Thinking Machines (TML) says 26.4B total, 3.4B unique active, and 5.4B "effective" active parameters with three loops.
- AA lists Qwen4 at 35B total and 3B active.

---

## 0. Top findings, ranked for the video (most decisive, surprising or story-worthy first)

### Takeaway
On the neutral scoreboards Qwen4 wins overall: 25 vs 20 on AA, plus higher LiveBench and Agent Arena scores. But much of that margin comes from one test, Terminal-Bench. Inkling 2 Mini still wins on AA's hardest reasoning rows, on one independent data-analytics exam, and on Japanese output purity. Qwen4 wins clearly on hallucination. AA's cost-per-task gap is only 4 cents.

### Cited Findings (ranked)

**1. Qwen4 wins AA's headline by 5 points.** [IND]
- The page wording to highlight: "For intelligence, Qwen4 35B A3B scores highest at 25, against Inkling 2 Mini at 20."
- About 60% of the composite gap comes from one row, Terminal-Bench 4.1: **21.2% vs 5.6%**, almost 4×.
- On AA's coding row, FrontierCode-AA 2.0, the two are nearly tied: **16.1% vs 15.1%**.
- Source: [AA comparison](https://artificialanalysis.ai/models/comparisons/inkling-2-mini-vs-qwen4-35b-a3b)

**2. Inkling 2 Mini beats Qwen4 on AA's three reasoning-heavy rows.** [IND] This is the surprise.
- HLE-Diamond: 15.2% vs 11.1%
- CritPt v2 (Hard Subset): 17.0% vs 13.5%
- GDP.pdf: 16.8% vs 15.6%
- BenchLeader's verdict on the comparison page: "Choose Inkling 2 Mini for coding (59 vs 56) and reasoning (51 vs 47)."
- Sources: [AA comparison](https://artificialanalysis.ai/models/comparisons/inkling-2-mini-vs-qwen4-35b-a3b); [BenchLeader](https://www.benchleader.com/compare/inkling-2-mini-vs-qwen4-35b-a3b)

**3. The price war is a wash on AA.** [IND]
- The page wording: "For cost per task, Qwen4 35B A3B is cheapest at $0.55, against Inkling 2 Mini at $0.59."
- The page wording: "For time per task, Inkling 2 Mini is fastest at 15.0 min, against Qwen4 35B A3B at 17.0 min."
- Each model wins one of the two, by a few cents or two minutes.
- AA puts both models near the bottom of their class for verbosity: Qwen4 is **#16 of 16** (175M output tokens) and Inkling is **#15 of 16** (161M).
- Source: [AA comparison](https://artificialanalysis.ai/models/comparisons/inkling-2-mini-vs-qwen4-35b-a3b); [AA Qwen4](https://artificialanalysis.ai/models/qwen4-35b-a3b); [AA Inkling](https://artificialanalysis.ai/models/inkling-2-mini)

**4. Qwen4 makes things up much less, even though Inkling knows slightly more facts.** [IND]
- AA-Omniscience non-hallucination rate: **79.56% vs 63.38%**.
- AA-Omniscience accuracy: **18.93% (Qwen4) vs 20.53% (Inkling)**.
- AA-Omniscience index: **2 vs −9**.
- Sources: [AA Qwen4](https://artificialanalysis.ai/models/qwen4-35b-a3b); [AA Inkling](https://artificialanalysis.ai/models/inkling-2-mini)

**5. Alibaba put Inkling 2 Mini on its own launch chart and claims 11 wins and 1 tie.** [LAB/RIVAL-LAB]
- The tie is GPQA, at **86.9 vs 86.9**. Independent re-runs of Inkling disagree with Qwen's 86.9:
  - Epoch, via llmbench: **86.8%**.
  - autotrust: **80.8**.
- Thinking Machines has published nothing since Qwen4 launched. Its last news post is dated 24 Nov.
- Sources: [Qwen chart PNG](https://qianwen-res.oss-cn-beijing.aliyuncs.com/qwen4-35ba3b/score.png); [TML news](https://thinkingmachines.ai/news/)

**6. Two independent tests put Inkling ahead.**
- **Plotly DataAnalyticsBench** [IND]: Qwen4 "scores below Qwen 3.8 27B (38) and Inkling 2 Mini (36)". Qwen4 scored 34 of 43. ([Plotly](https://plotly.com/blog/qwen4-35b-a3b-plotly-data-analytics-bench/))
- **ArcoStudio's Japanese daily-use test** [HOBBY]: Qwen4 mixed in Simplified Chinese in "13 out of 143 cases (9.1%)". Inkling did so in "2 out of 716 cases (0.3%)". ([note.com](https://note.com/alert_raven1023/n/na3ca4d39121d?hl=en))

**7. Tool-call reliability has flipped since Inkling's launch week.** [IND, built on OpenRouter data]
- dottxt, 1–8 Dec:
  - Inkling's best provider, DeepInfra fp4, breaks **0.05%** of tool calls at 366 tok/s.
  - Qwen4's best provider, Alibaba, breaks **0.51%**.
- On 27 Nov, Inkling's only measured provider broke 4.18%.
- Source: [dottxt index](https://providers.dottxt.ai/)

**8. Most hands-on head-to-heads go to Qwen4 on quality and to Inkling on raw speed.**
- **Fahad Mirza** (summarised by Remy) [HOBBY]: Qwen4 won 5 of 6 tests and 1 was a draw. ([Remy](https://goremy.ai/blog/articles/qwen-4-35b-a3b-vs-inkling-2-mini))
- **AkitaOnRails** (RTX 5090) [HOBBY]:
  - Quality: Qwen4 99.9 vs Inkling 94.3.
  - Speed went the other way: Inkling took 34.1 min against 63.0 min, and decoded at 250–346 tok/s against 198–239. ([AkitaOnRails](https://akitaonrails.com/en/2026/12/04/llm-open-source-benchmark-qwen-4-35b-the-new-champion/))
- **ArcoStudio** (M5 Pro Mac mini) [HOBBY]: here Qwen4 was faster, at a median 110 vs 70 tok/s. ([note.com](https://note.com/alert_raven1023/n/na3ca4d39121d?hl=en))

### Inferences
- **Suggested on-screen framing:** "Qwen4 wins the scoreboard, but mostly on one test. Inkling wins the hardest reasoning rows. On price they are dead even."
- The most "decisive" single graphic is the AA comparison table, with the Terminal-Bench row and the HLE/CritPt rows highlighted.

### Gaps
- No statement from Thinking Machines about Qwen4 was found on its site. I did not check its X account.

---

## 1. Artificial Analysis: comparison page and both model pages

### Takeaway
AA serves the same page for both URL orders. It scores Qwen4 at 25 and Inkling at 20 on Intelligence Index v5.0.2.

| Area | Winner |
|---|---|
| Knowledge-work sub-indexes | Qwen4, all six |
| AA-Briefcase, AutomationBench, Terminal-Bench 4.1, Terminal-Bench-Science, Omniscience | Qwen4 |
| HLE-Diamond, CritPt, GDP.pdf | Inkling |
| Cost per task | Effectively a tie ($0.55 vs $0.59) |
| Time per task | Effectively a tie (17.0 vs 15.0 min) |
| Output speed | Qwen4 |
| Time to first answer token | Qwen4 |
| Time to first token, before thinking | Inkling |

Only the Qwen4 **xhigh** run exists on AA. Qwen4's default effort is "high".

### Cited Findings

**Both URLs return identical content.** [IND]
- [inkling-2-mini-vs-qwen4-35b-a3b](https://artificialanalysis.ai/models/comparisons/inkling-2-mini-vs-qwen4-35b-a3b) and [qwen4-35b-a3b-vs-inkling-2-mini](https://artificialanalysis.ai/models/comparisons/qwen4-35b-a3b-vs-inkling-2-mini) both list Qwen4 first.
- The page says "2 of 2 effort levels" but shows only one Qwen4 variant, (xhigh).
- Index version: v5.0.2, which covers 9 evaluations.
- The headline bullets, verbatim:
  - "For intelligence, Qwen4 35B A3B scores highest at 25, against Inkling 2 Mini at 20."
  - "For time per task, Inkling 2 Mini is fastest at 15.0 min, against Qwen4 35B A3B at 17.0 min."
  - "For cost per task, Qwen4 35B A3B is cheapest at $0.55, against Inkling 2 Mini at $0.59."

**Full table** (Qwen4 xhigh | Inkling 2 Mini | winner). Source for every row: [AA comparison](https://artificialanalysis.ai/models/comparisons/inkling-2-mini-vs-qwen4-35b-a3b)

| Row label | Qwen4 35B A3B (xhigh) | Inkling 2 Mini | Winner |
|---|---|---|---|
| Intelligence Index | 25 | 20 | Qwen4 |
| Finance & Accounting | 40 | 35 | Qwen4 |
| Strategy & Ops | 44 | 35 | Qwen4 |
| Legal | 35 | 31 | Qwen4 |
| Healthcare & Medical | 34 | -- | n/a |
| Engineering | 32 | 28 | Qwen4 |
| Economics | 35 | 33 | Qwen4 |
| AA-Briefcase v1.1 (Elo) | 1485 | 1263 | Qwen4 |
| AutomationBench-AA | 57.9% | 41.8% | Qwen4 |
| Terminal-Bench 4.1 | 21.2% | 5.6% | Qwen4 (about 3.8×) |
| FrontierCode-AA 2.0 | 16.1% | 15.1% | Near tie |
| AA-Omniscience v1.1 (index) | 2 | −9 | Qwen4 |
| GDP.pdf | 15.6% | 16.8% | **Inkling** |
| HLE-Diamond | 11.1% | 15.2% | **Inkling** |
| CritPt v2 (Hard Subset) | 13.5% | 17.0% | **Inkling** |
| Terminal-Bench-Science 0.1 | 5.2% | 1.4% | Qwen4 |
| Cost per Task (USD) | $0.55 | $0.59 | Qwen4 (by 4 cents) |
| Input price per 1M | $0.06 | $0.15 | Qwen4 |
| Output price per 1M | $0.36 | $0.50 | Qwen4 |
| Cache hit price per 1M | $0.003 | $0.015 | Qwen4 |
| Time per Task (min) | 17.0 | 15.0 | Inkling |
| Output Speed (tok/s) | 201 | 169 | Qwen4 |
| Time to First Answer Token (s) | 21.58 | 36.86 | Qwen4 |
| Time to First Token (s) | 2.62 | 1.85 | Inkling |
| End-to-End Time, mean of single-request workloads (s) | 61.55 | 83.90 | Qwen4 |
| Context window | 984k | 1M | Inkling (marginal) |
| Input modality | Text, image, video | Text, image | Qwen4 |
| Providers (AA-benchmarked) | Alibaba Cloud | Thinking Machines, DeepInfra | n/a |

**AA Qwen4 page.** [IND] Source: [AA Qwen4](https://artificialanalysis.ai/models/qwen4-35b-a3b)
- Summary wording: "Qwen4 35B A3B (Xhigh) is amongst the leading models in intelligence and well priced". The page also calls it "notably slow per task and very verbose".
- Class ranks (open weights, 4B–40B):
  - Intelligence **#1 / 17**
  - Performance #9 / 11
  - Cost #6 / 11
  - Verbosity **#16 / 16**
- Token use: "175M" output tokens from the Intelligence Index (class median 95.9M); 16.4B input tokens; output/input 1.062%.
- Prices: blended $0.0501 per 1M; cache discount 95%.
- Effort: default effort is "high". Only Xhigh is benchmarked; no high, low or non-reasoning scores appear.
- AA names one API provider, Alibaba Cloud.
- Release date in the FAQ: 4 Dec 2026.
- Other rows on the page:
  - MLCR-AA 5.6%
  - MMMU-Pro 76%
  - AA-Omniscience accuracy 18.93%, non-hallucination 79.56%
- Not on the page: AA-LCR, GPQA, IFBench, τ-bench, GDPval-AA, Terminal-Bench 2.1, Coding Index and Agentic Index.

**AA Inkling page.** [IND] Source: [AA Inkling](https://artificialanalysis.ai/models/inkling-2-mini)
- Summary wording: "Inkling 2 Mini is amongst the leading models in intelligence", "reasonably priced", and "quicker than average per task, however very verbose."
- Class ranks:
  - Intelligence **#3 / 17**
  - Performance #6 / 11
  - Cost #7 / 11
  - Verbosity **#15 / 16**
- Token use: "161M" output tokens (median 95.9M); 18.1B input tokens; output/input 0.886%.
- Prices: blended $0.0905 per 1M; cache discount 90%.
- AA names 2 providers, DeepInfra and Thinking Machines.
- Rows that exist only for Inkling, so there is no Qwen4 comparison:
  - AA-AnalystAgent 46.3%
  - EnterpriseOps-Gym-AA 42.0%
  - GDPval-AA v2.1 1319
  - Code2Video-AA 870
  - Terminal-Bench 4.0 5.6%
- Neither model has an AA-LCR, GPQA, IFBench or τ-bench row on AA.

**Unrounded values and tokens per task.** [AGG, data from AA, as of 8 Dec]
- Intelligence Index: Qwen4 **24.7** vs Inkling **20.1**. BenchLeader labels this "v5.0.1", while AA says v5.0.2.
- Output tokens per AA task: Qwen4 "205k (160k reasoning)" vs Inkling "152k (93k reasoning)".
- AA-Omniscience index: 2.4 vs −8.6.
- Source: [BenchLeader](https://www.benchleader.com/compare/inkling-2-mini-vs-qwen4-35b-a3b)

**Drift: how the rolling AA figures have moved.** AA says: "Speed and latency metrics average each endpoint's runs over the past 5 days … benchmark every 6 hours" ([AA](https://artificialanalysis.ai/models/qwen4-35b-a3b)).

| Metric | Qwen4 4 Dec | Qwen4 6 Dec | Qwen4 9 Dec | Inkling 27 Nov | Inkling 6 Dec | Inkling 9 Dec |
|---|---|---|---|---|---|---|
| Output speed (tok/s) | 218 | 225 | **201** | 175 | 164 | **169** |
| Time to first answer token (s) | 14.65 | 22.79 | **21.58** | 24.59 | 25.58 | **36.86** |
| Time per task (min) | 15.7 (OrcaRouter) / 14.3 | 15.2 | **17.0** | 14.5 | 15.4 | **15.0** |
| AA class rank (intelligence) | – | #1/17 | #1/17 | #2/15 | – | #3/17 |

Sources for the earlier columns:
- Qwen4 on 4 Dec: [OrcaRouter](https://www.orcarouter.ai/blog/qwen4-35b-a3b-vs-gemma-4-26b-a4b)
- Qwen4 and Inkling on 6 Dec: earlier read of AA, from the Qwen4 architecture deep-dive notes
- Inkling on 27 Nov: earlier read of [AA](https://artificialanalysis.ai/models/inkling-2-mini)
- Inkling's 164 tok/s on 6 Dec: [BenchLeader](https://www.benchleader.com/compare/inkling-2-mini-vs-qwen4-35b-a3b)

A 22 Nov third-party read had Inkling at 280 tok/s and 9.72 s ([AIToolsReview](https://aitoolsreview.co.uk/insights/thinking-machines-inkling-2-mini)).

### Inferences
- **The headline 5-point gap is concentrated in a few rows.** Terminal-Bench 4.1 (+15.6 pts), AutomationBench (+16.1) and AA-Briefcase drive it. On the three reasoning rows Inkling leads. My arithmetic: with 9 evals across four equally weighted categories, the Terminal-Bench gap alone accounts for a large share of the composite gap.
- **Cost per task is effectively equal**, even though Qwen4's list price is lower. Qwen4 writes more tokens (205k vs 152k per task), which cancels its cheaper price per token.
- **Speeds compare endpoints, not models.** AA measured Qwen4 on Alibaba's API and Inkling on TML's and DeepInfra's APIs.
- **Inkling's time to first answer token has worsened** from 24.59 s to 36.86 s in 12 days. Possible causes are load or provider mix; this is speculation.
- **AA-PersonalityBench numbers are not comparable as fetched.** Qwen4's are labelled percentiles (for example Expressiveness 95). Inkling's look like raw scores (Expressiveness 16, Slop 50). Do not put them on screen without checking the page visually.

### Gaps
- AA lists no high, low or non-reasoning runs for Qwen4. The default "high" effort is unmeasured.
- Neither model has an AA-LCR, GPQA, IFBench or τ-bench row.
- AA's total cost to run the index is shown only in a chart, with no number in the text.
- AA's Coding Index and Agentic Index were not found for either model.

---

## 2. OpenRouter prices and providers; dottxt tool-call error rates

### Takeaway
OpenRouter lists **9 provider names (11 endpoints) for Qwen4** and **6 provider names (8 endpoints) for Inkling 2 Mini**.

**Prices.** Inkling's cheapest output price is about half of Qwen4's: $0.0965 vs $0.18 per 1M.

**Throughput.** OpenRouter's live throughput, latency and weighted-average price fields were not available, so the figures come from dottxt's index, which is built on OpenRouter data.

**Tool-call reliability now favours Inkling**, at its best provider and in its spread across providers:

| Model | Best provider rate | Worst provider rate | Throughput |
|---|---|---|---|
| Inkling 2 Mini | 0.05% | 1.38% | DeepInfra 366 tok/s |
| Qwen4 | 0.51% | 2.62% | Fastest host 154 tok/s |

### Cited Findings

**OpenRouter endpoints for Qwen4.** [IND/market data] OpenRouter's public endpoints API shows "Qwen: Qwen4 35B A3B", permaslug "qwen4-35b-a3b-20261203", created 4 Dec 2026, 02:21 UTC. Source: [OpenRouter Qwen4](https://openrouter.ai/qwen/qwen4-35b-a3b); API `openrouter.ai/api/v1/models/qwen/qwen4-35b-a3b/endpoints`

| Provider / tag | Quantisation | Input $/M | Output $/M | Context |
|---|---|---|---|---|
| PrimeIntellect flex | fp8 | 0.03 | 0.18 | 1,048,576 |
| Chutes | fp4 | 0.039 | 0.29 | 1,048,576 |
| Venice | fp8 | 0.04 | 0.30 | 500,000 |
| io.net | fp8 | 0.06 | 0.36 | 262,144 |
| Makora | fp4 | 0.06 | 0.36 | 1,048,576 |
| Featherless | bf16 | 0.06 | 0.36 | 1,048,576 |
| PrimeIntellect | fp8 | 0.06 | 0.36 | 1,048,576 |
| Morph | fp8 | 0.06 | 0.36 | 1,048,576 |
| AkashML | fp8 | 0.06 | 0.36 | 1,048,576 |
| Alibaba | not stated | 0.06 | 0.36 | 1,000,000 |
| PrimeIntellect fast | fp8 | 0.12 | 0.72 | 1,048,576 |

- The `max_completion_tokens` is 65,536 on the Prime Intellect flex endpoint (the one inspected).
- All endpoints list `tools`, `response_format`, `structured_outputs` and `reasoning_effort`.

**OpenRouter endpoints for Inkling 2 Mini.** [IND/market data] Created 21 Nov 2026, 02:19 UTC. Source: [OpenRouter Inkling](https://openrouter.ai/thinkingmachines/inkling-2-mini); API `openrouter.ai/api/v1/models/thinkingmachines/inkling-2-mini/endpoints`

| Provider / tag | Quantisation | Input $/M | Output $/M | Context |
|---|---|---|---|---|
| Chutes | fp4 | 0.0241 | 0.0965 | 262,144 |
| Darkbloom | nvfp4 | 0.02475 | 0.099 | 1,048,576 |
| PrimeIntellect flex | fp4 | 0.0375 | 0.15 | 1,048,576 |
| PrimeIntellect | fp4 | 0.06 | 0.24 | 1,048,576 |
| NextBit | fp4 | 0.075 | 0.30 | 1,048,576 |
| DeepInfra | fp4 | 0.075 | 0.30 | 1,048,576 |
| io.net | nvfp4 | 0.114 | 0.4275 | 262,144 |
| PrimeIntellect fast | fp4 | 0.15 | 0.60 | 1,048,576 |

**Inkling's provider prices have drifted since launch week.** On 27 Nov (earlier read), Prime Intellect charged $0.06/$0.24, DeepInfra $0.075/$0.30, Darkbloom $0.02625/$0.105 and io.net $0.08/$0.35. Chutes and NextBit are new since then. io.net is now dearer, and Darkbloom is cheaper.

**OpenRouter fields not available on 9 Dec.**
- The weighted-average price paid, token share by provider, AutoExacto table, latency and throughput did not render in fetches.
- The API returns `throughput_last_30m: null` for every endpoint.
- Earlier read (27 Nov), Inkling only: weighted average "$0.02093/M" input and "$0.2953/M" output.
- **Not found for Qwen4.**

**dottxt Tool-call Index.** [IND, from OpenRouter's published measurements] Window 1–8 Dec 2026; "data as of 2026-12-08T00:00:00Z"; valid until 10 Dec. Sources: [dottxt index](https://providers.dottxt.ai/); per-model JSON `providers.dottxt.ai/models/qwen4-35b-a3b.json` and `providers.dottxt.ai/models/inkling-2-mini.json`

Qwen4, per provider (invalid tool-call rate | tool calls per day | median tok/s | uptime):

| Provider | Invalid tool-call rate | Tool calls/day | Median tok/s | Uptime |
|---|---|---|---|---|
| Alibaba Cloud Int. | 0.505% | 229,135 | 79 | 99.66% |
| io.net fp8 | 0.715% | 1,658 | 49 | 100% |
| Morph fp8 | 1.020% | 26,742 | 72 | 95.17% |
| AkashML fp8 | 1.283% | 76,247 | 108 | 99.76% |
| Chutes fp4 | 1.723% | 3,615 | 60 | 97.66% |
| Venice fp8 | 2.120% | 19,814 | 154 | 99.98% |
| Featherless bf16 | 2.621% | 31,141 | 60 | 98.95% |

Inkling 2 Mini, per provider:

| Provider | Invalid tool-call rate | Tool calls/day | Median tok/s | Uptime |
|---|---|---|---|---|
| DeepInfra fp4 | **0.046%** | 102,772 | **366** | 99.96% |
| Chutes fp4 | 1.257% | 9,605 | 50 | 99.55% |
| io.net nvfp4 | 1.383% | 48,862 | 103 | 99.68% |

- Median invalid rate across providers: **1.28% (Qwen4) vs 1.26% (Inkling)**, which is a tie.
- dottxt's recommendations:
  - Qwen4: `alibaba, io-net/fp8, morph/fp8`
  - Inkling: `deepinfra/fp4, chutes/fp4, io-net/nvfp4`
  - No provider is on the "ignore" list for either model (the threshold is 3% or more).
- Structured outputs:
  - Qwen4: 6 providers; best Venice fp8 0.00%, worst AkashML fp8 0.16%.
  - Inkling: 2 providers; best io.net 0.00%, worst DeepInfra 0.02%.

**Drift.** On 27 Nov, Inkling's only measured provider (io.net nvfp4) broke **4.18%** of tool calls. The same provider now breaks **1.383%** (earlier read of [dottxt](https://providers.dottxt.ai/)).

**Methodology caveat from dottxt (earlier read):** the rate "underestimates the real error rate: parsing errors … aren't counted".

### Inferences
- Volume: summing dottxt's tool calls per day, Qwen4 carries about 389k a day against Inkling's about 161k. Four days after launch, Qwen4 already handles roughly 2.4× Inkling's tool-call traffic on OpenRouter (my arithmetic).
- The fastest measured hosted endpoint for either model is Inkling on DeepInfra at 366 tok/s. AA's per-model speed figures (201 vs 169) hide this provider spread.

### Gaps
- Weighted-average prices paid and token share for Qwen4 on OpenRouter were not retrievable.
- I did not capture OpenRouter's AutoExacto GPQA or tool-schema fuzz tables on 9 Dec.

---

## 3. LMArena (text, WebDev, creative writing, agent, vision)

### Takeaway
There is only one true head-to-head on LMArena, **WebDev**, and it is a statistical tie: 1,563 vs 1,560 with overlapping confidence intervals. Qwen4 is **not yet on the Text, Creative Writing or Vision boards**. On **Agent Arena**, Qwen4 leads clearly: 1,087 vs about 1,000.

### Cited Findings

| Board | Qwen4-35B-A3B | Inkling 2 Mini | Source |
|---|---|---|---|
| WebDev | **1,563** (CI 1,544–1,583), #56 of 163, 1,017 votes, published 4 Dec | **1,560 ± 13**, #57, 2,261 votes, published 4 Dec | [ModelChoice Qwen4](https://modelchoice.dev/lmarena/models/qwen4-35b-a3b); [ModelChoice Inkling](https://modelchoice.dev/lmarena/models/inkling-2-mini) [AGG of LMArena, CC BY 4.0] |
| Text | **Not listed** | 1,367 ± 15, #210, 1,793 votes, 22 Nov. llmbench gives "1366.9 … rank 184 of 396" (27 Nov update) | same; [llmbench](https://llmbench.site/models/inkling-2-mini/) |
| Creative writing | **Absent** ("Qwen4 35B A3B: Absent") | 1207, 423 votes, ±32.6, rank 167 ("Data from December 8, 2026"). **Conflict:** BenchLeader says 1228 | [LLMBenchmark.ai](https://llmbenchmark.ai/benchmarks/lmarena-creative-writing); [BenchLeader](https://www.benchleader.com/compare/inkling-2-mini-vs-qwen4-35b-a3b) |
| Vision | Not listed | 1,172 ± 16, #112, 1,509 votes, 25 Nov | [ModelChoice Inkling](https://modelchoice.dev/lmarena/models/inkling-2-mini) |
| Agent Overall Index | **1,087** (1,057–1,118), #46 of 78, 4,502 sessions | **1002.8** (BenchLeader). The 27 Nov read had "#57 of 69 · 996" | [ModelChoice Qwen4](https://modelchoice.dev/lmarena/models/qwen4-35b-a3b); [BenchLeader](https://www.benchleader.com/compare/inkling-2-mini-vs-qwen4-35b-a3b) |
| Agent sub-indexes | Coding 1,120 (#37), Work 1,105 (#36), Chat 1,017 (#56), Steering 0.002 | Steerability −9.4, Task Completion −12.2, Bash Reliability 0.2 (vs Qwen4 −5.9), Tool Hallucination 1.2 (no Qwen4 value) | same |

- BenchLeader's chat-quality caveat: "Only Inkling 2 Mini has an Arena rating" ([BenchLeader](https://www.benchleader.com/compare/inkling-2-mini-vs-qwen4-35b-a3b)).

### Inferences
- WebDev is the one fair crowd-vote comparison, and it is a dead heat.
- Inkling's single win on Agent Arena is the "Bash Reliability" sub-metric, which is odd next to AA's Terminal-Bench result. This is a small effect.

### Gaps
- No Qwen4 Text, Creative Writing, Vision or Multi-turn arena score yet.
- I did not read lmarena.ai directly. All figures come via CC BY 4.0 aggregators.

---

## 4. Other independent evaluations

### Takeaway
Results split by evaluator:

| Evaluator | Winner | Detail |
|---|---|---|
| LiveBench 2.0 | Qwen4 | 61.1% vs 54.9% overall. Inkling wins the Reasoning category |
| Plotly DataAnalyticsBench | Inkling | 36 vs 34 of 43 |
| Vals, SWE-rebench, Aider, independent long-context suites | n/a | Have not tested Qwen4, or have tested neither model |

### Cited Findings

**LiveBench 2.0.** [IND, via aggregators]
- Qwen4 ("max effort" label): overall 61.1% (rank 30 of 44); Reasoning 75.8%; Coding 77.8%; Data Analysis 74.2%; Long Agentic 24.7%. Sources: [llmbench Qwen4](https://llmbench.site/models/qwen4-35b-a3b/) (read 6 Dec); [BenchLeader](https://www.benchleader.com/compare/inkling-2-mini-vs-qwen4-35b-a3b)
- Inkling (xhigh):
  - Overall 54.9% (36 of 44)
  - **Reasoning 78.9%** (Inkling's win)
  - Coding 59.0%
  - Data Analysis 71.6%
  - Long Agentic 18.9%
  - Browser 35.7% (Qwen4 49.9%)
  - Design 73.4% (Qwen4 71.1%)
  - Research 71.8% (Qwen4 77.5%)
  - Cost per task $0.09
  - Source: [llmbench Inkling](https://llmbench.site/models/inkling-2-mini/)
- **Oddity:** llmbench dates Inkling's LiveBench row "2026-11-06", which is before the model's 20 Nov release. It is probably the LiveBench release tag, not the run date. Flag before using it on screen.

**Plotly DataAnalyticsBench.** [IND] Posted 4 Dec; run via OpenRouter "provider defaults"; one run per model.
- Qwen4: 34 of 43 (79%, a C) for $0.15, median 15 s per question, tied for 48th of 65.
- The page wording: "it scores below Qwen 3.8 27B (38) and Inkling 2 Mini (36), but it's much faster."
- Inkling's cost and time are not shown on that page.
- Noise caveat (earlier read): "scores moved by up to three points between runs". The 2-point gap is therefore within noise.
- Source: [Plotly](https://plotly.com/blog/qwen4-35b-a3b-plotly-data-analytics-bench/)

**Vals AI.** [IND] Vals Index "Updated 12/7/2026", 46 models.
- **Qwen4-35B-A3B: not listed.**
- Inkling 2 Mini: "| 41 | … | 44.03% | $3.20 | … | 47m15s |".
- For context: Inkling 2 Small #29, 54.28%; Qwen 4 Max #15, 61.66%.
- Source: [Vals Index](https://www.vals.ai/benchmarks/vals_index)

**SWE-rebench.** [IND] The window shown is 15/05/2026–01/07/2026. **Neither model is listed**; the newest similar entry is Qwen3.6-35B-A3B at 24.7%. Source: [swe-rebench.com](https://swe-rebench.com/)

**Epoch AI.** [IND, via llmbench] Inkling only:
- Epoch Capabilities Index 151.67
- GPQA Diamond 86.8% (xhigh, 25 Nov)
- FrontierMath Tiers 1–3 41.1%; Tier 4 9.8%
- OTIS Mock AIME 92.5%
- **Qwen4 not listed.** BenchLeader (5 Dec) had: "Not yet measured by Epoch AI, Vals AI, ARC Prize, Scale AI and SWE-bench".
- Sources: [llmbench Inkling](https://llmbench.site/models/inkling-2-mini/); [BenchLeader Qwen4](https://www.benchleader.com/models/qwen4-35b-a3b)

**BenchLeader composite.** [AGG]
- "Inkling 2 Mini and Qwen4 35B A3B are neck and neck on quality."
- BenchLeader Index 53.0 vs 55.4.
- Category scores (Inkling vs Qwen4): Coding 59.3 vs 55.6; Reasoning 50.5 vs 47.3; Knowledge 51.3 vs 56.9; Multimodal 50.9 vs 61.6.
- Blended price per 1M: $0.238 vs $0.135.
- "Not drawn, measured for fewer than two of these models: Agents & tools, Maths, Instruction following, Long context, Human preference."
- Source: [BenchLeader](https://www.benchleader.com/compare/inkling-2-mini-vs-qwen4-35b-a3b)

**Other shared rows on BenchLeader** (Inkling vs Qwen4):
- LLM Chess Elo: 825 vs **905**
- Design Arena Website: **1268** vs 1226
- Design Arena Code: **1336** vs 1291
- Arena Agent Index: 1002.8 vs **1087.2**
- Source: [BenchLeader](https://www.benchleader.com/compare/inkling-2-mini-vs-qwen4-35b-a3b)

**EQ-Bench longform writing.** Inkling 31.4, rank 135 of 143. Qwen4: not found. Source: [llmbench Inkling](https://llmbench.site/models/inkling-2-mini/)

**Long context.**
- No independent MRCR, RULER, LongBench v2, AA-LCR or NIAH result covers both models.
- AA has MLCR-AA for Qwen4 only: 5.6%.
- Hobbyist needle tests (8/8 needles at 1.02M) exist for Qwen4 only. These come from the earlier deep-dive notes.
- Source: [AA Qwen4](https://artificialanalysis.ai/models/qwen4-35b-a3b)

**Multilingual.** The only both-model data is two hobbyist tests:
- **ArcoStudio**, Japanese, daily agent logs:
  - Qwen4: 9.1% Chinese contamination (13 of 143).
  - Inkling: 0.3% (2 of 716; both were proper nouns).
  - Samples: Qwen4 391 requests over 1 day vs Inkling 1,071 over 29 Nov–5 Dec.
  - Setup: M5 Pro 64 GB, Splash 1.7.6, DFlash2. Qwen4 at UD-Q4_K_M, Inkling at UD-Q4_K_XL.
  - Verdict: "as a main model for daily use in Japanese, Inkling 2 Mini is still more reliable for now."
  - Source: [note.com, 5 Dec](https://note.com/alert_raven1023/n/na3ca4d39121d?hl=en)
- **Fahad Mirza**, "multilingual product naming": a draw ([Remy](https://goremy.ai/blog/articles/qwen-4-35b-a3b-vs-inkling-2-mini)).

**Aider polyglot.** Not found for either model.

**Hands-on head-to-heads.** [HOBBY]

*Fahad Mirza, six tests* (summarised by Remy, 8 Dec):
- Hardware: not stated; the speeds are "one person's setup".
- Results:
  - Bug fix: Qwen won, 3 min 47 s at 148 tok/s vs 4 min 40 s at 59 tok/s.
  - Sketch to animation: Qwen won.
  - Math from an image: Qwen won "very narrow"ly.
  - Expense audit: Qwen won.
  - Multilingual naming: draw.
  - Satellite image: Qwen won, but took about 22 s against Inkling's about 7 s.
- Source: [Remy](https://goremy.ai/blog/articles/qwen-4-35b-a3b-vs-inkling-2-mini)

*AkitaOnRails, 4 Dec, RTX 5090, 18 adversarial coding tasks:*
- Quality:
  - Mean score: Qwen4 99.9/100 vs Inkling 94.3/100.
  - Perfect scores: 16 vs 13 of 18.
  - On `10-latent-cve-restore`: 100.0 vs 37.5.
- Speed (Inkling ahead):
  - Wall time: 63.0 vs 34.1 min.
  - Decode: 198–239 vs 250–346 tok/s.
  - Cold 32k TTFT: 5.1 vs 2.1 s.
- Output tokens: 747.1k vs 771.5k.
- Caveats: different engines (llama.cpp for Qwen4, Basalt for Inkling), and the author is invested in the Basalt and Strata engines.
- Source: [AkitaOnRails](https://akitaonrails.com/en/2026/12/04/llm-open-source-benchmark-qwen-4-35b-the-new-champion/)

*ArcoStudio, M5 Pro:* median decode 110 vs 70 tok/s; prefill about 1.7× faster for Qwen4. Source: [note.com](https://note.com/alert_raven1023/n/na3ca4d39121d?hl=en)

### Inferences
- The speed winner flips by hardware and engine:
  - Inkling wins on an RTX 5090 with Basalt.
  - Qwen4 wins on an M5 Pro Mac, and on Strix Halo, where Inkling is "3x loop bottlenecked by LPDDR5X bandwidth".
  - Source: [AkitaOnRails](https://akitaonrails.com/en/2026/12/04/llm-open-source-benchmark-qwen-4-35b-the-new-champion/)
- There is no universal "faster model" claim to make.

### Gaps
- No independent long-context head-to-head exists.
- Neither model is on Aider or SWE-rebench. Qwen4 is not on Vals, Epoch, EQ-Bench, LMArena Text or Creative Writing.

---

## 5. Scorecard: wins, ties and surprises

### Takeaway
**Qwen4 wins most independent rows. Inkling wins the hardest reasoning rows and Japanese output purity. Cost, WebDev votes and median tool-call reliability are ties.**

### Cited Findings

| Measurement | Winner | Figures | Type | Source |
|---|---|---|---|---|
| AA Intelligence Index | Qwen4 | 25 vs 20 (24.7 vs 20.1) | IND | [AA](https://artificialanalysis.ai/models/comparisons/inkling-2-mini-vs-qwen4-35b-a3b) |
| Terminal-Bench 4.1 | Qwen4 (big) | 21.2% vs 5.6% | IND | AA |
| AutomationBench / AA-Briefcase | Qwen4 | 57.9% vs 41.8%; 1485 vs 1263 | IND | AA |
| Hallucination (non-hallucination rate) | Qwen4 | 79.56% vs 63.38% | IND | AA |
| Omniscience accuracy | **Inkling** | 20.53% vs 18.93% | IND | AA |
| HLE-Diamond, CritPt, GDP.pdf | **Inkling** | 15.2 vs 11.1; 17.0 vs 13.5; 16.8 vs 15.6 | IND | AA |
| FrontierCode-AA 2.0 | Tie (Qwen4 +1) | 16.1% vs 15.1% | IND | AA |
| Cost per AA task | Tie (Qwen4 −$0.04) | $0.55 vs $0.59 | IND | AA |
| Time per AA task | Inkling (−2 min) | 17.0 vs 15.0 min | IND | AA |
| LMArena WebDev | Tie | 1,563 vs 1,560 | IND | ModelChoice |
| LMArena Agent | Qwen4 | 1,087 vs 1,002.8 | IND | ModelChoice; BenchLeader |
| LiveBench overall | Qwen4 | 61.1% vs 54.9% | IND | llmbench |
| LiveBench Reasoning | **Inkling** | 78.9% vs 75.8% | IND | llmbench; BenchLeader |
| Plotly DataAnalyticsBench | **Inkling** | 36 vs 34 of 43 | IND | Plotly |
| Best-provider tool-call errors | **Inkling** | 0.046% vs 0.505% | IND | dottxt |
| Median provider tool-call errors | Tie | 1.26% vs 1.28% | IND | dottxt |
| Cheapest OpenRouter output price | **Inkling** | $0.0965 vs $0.18 per M | market | OpenRouter |
| AA list price | Qwen4 | $0.06/$0.36 vs $0.15/$0.50 | market | AA |
| Japanese, Chinese contamination | **Inkling** | 0.3% vs 9.1% | HOBBY | note.com |
| AkitaOnRails coding quality | Qwen4 | 99.9 vs 94.3 | HOBBY | AkitaOnRails |
| Fahad Mirza 6 tests | Qwen4 | 5 wins and 1 draw | HOBBY | Remy |
| LLM Chess Elo | Qwen4 | 905 vs 825 | IND (AGG) | BenchLeader |
| Design Arena Website / Code | **Inkling** | 1268 vs 1226; 1336 vs 1291 | IND (AGG) | BenchLeader |

### Inferences
**The surprising rows for the script:**
1. **Inkling leads on AA's hardest science and reasoning tests.** This fits TML's thesis that looping helps reasoning but not stored knowledge.
2. **Inkling beats Qwen4 on Plotly's data-analytics exam.**
3. **Qwen4's "cheaper" price disappears per task**, because it writes about 35% more tokens per AA task (205k vs 152k).
4. **Inkling's best host is now the most reliable tool-caller**, a reversal from launch week.
5. **Inkling knows more facts, but Qwen4 hallucinates far less.**

### Gaps
- No like-for-like run of either model at Qwen4's default "high" effort on any independent board.

---

## 6. Launch-chart framing, Thinking Machines' response, and the bigger Inkling 2

### Takeaway
**Qwen's chart.** Alibaba's 12-panel launch chart includes "Inkling2 Mini" as the fourth bar and shows Qwen4 ahead on 11 panels with a GPQA tie. The four AA-sourced panels match AA's independent numbers.

**TML's response.** Thinking Machines has posted nothing since Qwen4's launch.

**The bigger model.** The larger sibling is **Inkling 2 Small** (594B total, 17B active, 5 Nov 2026; weights 12 Nov). There is no plain "Inkling 2". The original Inkling (Jul 2026) was a different, earlier generation.

### Cited Findings

**Qwen chart values** [LAB; read from the PNG on 9 Dec].
- Legend: "Qwen4-35B-A3B, Qwen3.8-Flash-Next, Qwen3.8-27B, Inkling2 Mini".
- The model card's text never names Inkling. The comparison exists only inside the image.
- Sources: [score.png](https://qianwen-res.oss-cn-beijing.aliyuncs.com/qwen4-35ba3b/score.png); [HF card](https://huggingface.co/Qwen/Qwen4-35B-A3B)

| Panel | Qwen4 | Inkling2 Mini |
|---|---|---|
| DeepSWE v1.1 | 61.8 | 48.2 |
| Terminal Bench 4.1 | 21.2 | 5.6 |
| FrontierCode-AA 2.0 | 16.1 | 15.1 |
| NL2Repo | 51.7 | 41.8 |
| Work360 | 42.9 | 30.4 |
| APEX Agents v1.1 | 59.0 | 50.9 |
| AA-Briefcase v1.1 (Elo) | 1486 | 1263 |
| AutomationBench-AA | 57.9 | 41.8 |
| HealthBench Professional | 47.4 | 45.7 |
| GPQA | 86.9 | 86.9 |
| Chartography | 27.8 | 22.1 |
| VideoIndex | 52.9 | 44.0 |

**Provenance of the chart rows** (from the card's footnotes):
- Terminal Bench 4.1, FrontierCode-AA 2.0, AA-Briefcase v1.1 and AutomationBench-AA: "Scores are cited from Artificial Analysis".
- APEX-Agents: cited from Mercor.
- Work360: Qwen's own benchmark.
- These AA rows match AA's live page. The one exception is Briefcase: 1486 on the chart against 1485 on AA.
- Inkling's 48.2 on DeepSWE equals TML's self-reported figure.
- Source: [HF card](https://huggingface.co/Qwen/Qwen4-35B-A3B)

**Inkling's GPQA.** Three figures disagree:
- Qwen's chart: 86.9.
- Epoch (via llmbench): 86.8%.
- autotrust re-run: 80.8 (with 42 of 396 answers truncated at 32k).
- Sources: [llmbench](https://llmbench.site/models/inkling-2-mini/); [autotrust](https://huggingface.co/autotrust/inkling-2-mini-concise); [canitrun.dev](https://canitrun.dev/models/compare/qwen4-35b-a3b-vs-inkling-2-mini/)

**Thinking Machines' response.** Its news index lists, newest first:
- "Nov 24, 2026: Training a Scalable Forecasting Agent (Guest Post with Mantic)"
- "Nov 20, 2026: Introducing Inkling 2 Mini"
- "Nov 5, 2026: Introducing Inkling 2 Small"

There is no post after 4 Dec and no mention of Qwen4. Source: [TML news](https://thinkingmachines.ai/news/)

**Inkling 2 Small.** [LAB]
- Size: "594B total parameters, 17B active".
- Released 5 Nov 2026; the weights went up on Hugging Face per a 12 Nov update.
- Claims an AA Intelligence Index of 31.
- "is part of a ladder of models; we look forward to sharing more rungs with you soon."
- Vals scores it [IND]: 54.28%, #29.
- Sources: [TML Inkling 2 Small](https://thinkingmachines.ai/news/inkling-2-small/); [Vals](https://www.vals.ai/benchmarks/vals_index)

**First-generation Inkling** (15 Jul 2026), for context only:
- Inkling: about 975B total / 41B active.
- Inkling-Small (30 Jul): 276B / 12B.
- Sources: [TML news](https://thinkingmachines.ai/news/); [Latent Space](https://latent.space/p/ainews-thinkys-inkling-975b-a41b); search summary of [DataCamp](https://www.datacamp.com/blog/thinking-machines-inkling)

### Inferences
- **"Small" is TML's larger model; Inkling 2 Mini is the smaller one.** The video should say so, because "Small" sounds like the smaller model.
- **Qwen chose to chart a rival.** It picked Inkling 2 Mini, released two weeks earlier, rather than Gemma or Nemotron, which signals who Alibaba sees as the rival at this size.
- **The chart framing is fair where AA is the source.** Qwen's 11-of-12 claim rests on 4 AA rows, 1 Mercor row, and 7 rows that are vendor-run or internal, including Work360.
- **Qwen's chart leaves out AA's rows where Inkling wins** (HLE-Diamond, CritPt, GDP.pdf). This is selective framing, not an error.

### Gaps
- I did not check TML's X account or staff posts for comments on Qwen4.
- The parameter counts for the first-generation Inkling come from secondary sources.
- I found no confirmed date for any further "rung" of the Inkling 2 ladder.
