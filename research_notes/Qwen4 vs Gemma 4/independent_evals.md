# Independent (non-vendor) evaluations: Qwen4-35B-A3B vs Google Gemma 4

Research date: **2026-12-13**. "Fetched 2026-12-13" means I read the live page that day. Arena figures come from Arena's own published dataset on Hugging Face ([lmarena-ai/leaderboard-dataset](https://huggingface.co/datasets/lmarena-ai/leaderboard-dataset), `latest` split, downloaded 2026-12-13). Each Arena board in that dataset has its own `leaderboard_publish_date`, and I give it for every number. arena.ai blocks automated page fetches (HTTP 403), so I could not read the live pages themselves.

Release dates: Gemma 4 31B and 26B A4B came out on **2 Apr 2026** ([AA Gemma 4 31B page](https://artificialanalysis.ai/models/gemma-4-31b)) and Gemma 4 12B on **3 Jun 2026** ([AA Gemma 4 12B page](https://artificialanalysis.ai/models/gemma-4-12b)). Qwen4-35B-A3B weights appeared on 3 Dec 2026 and the official launch was on **4 Dec 2026**. On 13 Dec 2026 Gemma 4 had been public for about **255 days** and Qwen4 for **9–10 days**.

Earlier Qwen4 research (10 Dec), which these notes build on: `research_notes/Qwen4 launch claims vs reality/independent_evals.md`.

---

## 1. Artificial Analysis (AA): Intelligence Index, per-benchmark scores, speed, latency, verbosity, cost

### Takeaway
On AA's current Intelligence Index (v5.0.2), Qwen4-35B-A3B (Xhigh) scores **25**. Every Gemma 4 model AA lists scores between **4 and 5**: 31B scores 4, 26B A4B scores 4, E4B scores 5, and 12B has no score. Qwen4 leads every agentic, coding and work benchmark the two share, most of them by a wide margin, and has a far lower hallucination rate. Gemma 4 26B A4B is cheaper per task ($0.16 vs $0.55), uses about 45% fewer output tokens, has a faster first token and finishes tasks sooner. **Big caveat:** Gemma 4 scored **39** on AA's index at launch in April. The v5 index is built from much harder agentic tasks, on which Gemma 4 scores roughly 0%. "25 vs 4" is a real same-harness result, but it says more about the 8-month generation gap on agentic work than about general chat quality.

### Cited Findings
**Qwen4-35B-A3B (fetched 2026-12-13)** — [AA model page](https://artificialanalysis.ai/models/qwen4-35b-a3b), [AA comparison vs Gemma 4 26B A4B](https://artificialanalysis.ai/models/comparisons/qwen4-35b-a3b-vs-gemma-4-26b-a4b), [AA comparison vs Gemma 4 31B](https://artificialanalysis.ai/models/comparisons/qwen4-35b-a3b-vs-gemma-4-31b)
- Intelligence Index v5.0.2: **25 (Xhigh)**, #1 of 20 in its class. AA now also shows other effort levels: **High 23, Low 23, Non-reasoning 14**. These were not shown on 10 Dec, when only one setting appeared.
- Output speed **115 tok/s**. Time to first token **2.56 s**. Time to first *answer* token **32.57 s**. End-to-end time per request **125.05 s**. Time per index task **29.6 min** (performance rank #14 of 14).
- Price on Alibaba's API: **$0.06 input / $0.36 output per 1M tokens**, cache hits $0.003, blended $0.0501. Cost per index task **$0.55** at Xhigh, $0.41 at High, $0.39 at Low.
- Output tokens per index task **205k**, plus 27M input tokens per task. Context window 984k.
- Sub-indices (Xhigh): Finance & Accounting 40, Strategy & Ops 44, Legal 35, Healthcare & Medical 34, Engineering 32, Economics 35.
- Per-benchmark scores (Xhigh): AA-Briefcase v1.1 1486; AutomationBench-AA 57.9%; Terminal-Bench 4.1 21.2%; FrontierCode-AA 2.0 16.1%; GDP.pdf 15.6%; HLE-Diamond 11.1%; CritPt v2 (Hard) 13.5%; Terminal-Bench-Science 0.1 5.2%; MMMU-Pro 76%; MLCR-AA 5.6%.
- AA-Omniscience v1.1: index **+2**, accuracy 18.93%, non-hallucination rate 79.56%.
- **Snapshot conflicts with 10 Dec:** On 10 Dec the page showed 150 tok/s, 25.28 s to first answer token, 22.8 min per task, #1 of 17 and Briefcase 1485. On 13 Dec it shows 115 tok/s, 32.57 s, 29.6 min, #1 of 20 and Briefcase 1486. A search snippet of the comparison page showed 117 tok/s. AA's speed figures are 5-day rolling averages, so they drift. The index score of 25 has not changed. — [AA model page](https://artificialanalysis.ai/models/qwen4-35b-a3b); 10 Dec values from `research_notes/Qwen4 launch claims vs reality/independent_evals.md`

**Gemma 4 26B A4B (MoE, 25.2B total / 3.8B active; fetched 2026-12-13)** — [AA model page](https://artificialanalysis.ai/models/gemma-4-26b-a4b), [AA comparison](https://artificialanalysis.ai/models/comparisons/qwen4-35b-a3b-vs-gemma-4-26b-a4b)
- Intelligence Index v5.0.2: **4 (Reasoning)**, #19 of 20 in its class (class median 14). The non-reasoning variant has no score.
- Output speed **111 tok/s**. Time to first token **1.19 s**. Time to first answer token **20.37 s**. End-to-end time **59.49 s**. Time per task **17.1 min** (rank #7 of 14).
- Price (median across providers): **$0.09 / $0.30** per 1M, cache hits $0.05, blended $0.083. Cost per index task **$0.16** (rank #4 of 14).
- Output tokens per index task **114k**, against a class median of 88.4k. Verbosity rank #14 of 19. Context window 256k.
- Sub-indices: Finance 7, Strategy & Ops 5, Legal 7, Engineering 11, Economics 8.
- Per-benchmark scores: AA-Briefcase 327; AutomationBench-AA 1.9%; Terminal-Bench 4.1 0.0%; FrontierCode-AA 2.0 0.0%; GDP.pdf 2.6%; HLE-Diamond 6.2%; CritPt v2 (Hard) 6.0%; Terminal-Bench-Science 0.0%; MMMU-Pro 69%; AA-LCR v1.1 65.7%; GPQA Diamond 79.2%; IFBench 72.4%; SciCode 40.0%; τ²-Bench Telecom 43.6%; τ³-Banking 12.0%; Terminal-Bench 2.1 39.0%; Terminal-Bench Hard 13.6%; ITBench-AA 23.6%; GDPval-AA v2.1 575; HLE 19.3%.
- AA-Omniscience: index **−52**, accuracy 18.40%, non-hallucination rate 13.68%.

**Gemma 4 31B (dense, 30.7B; fetched 2026-12-13)** — [AA model page](https://artificialanalysis.ai/models/gemma-4-31b), [AA comparison](https://artificialanalysis.ai/models/comparisons/qwen4-35b-a3b-vs-gemma-4-31b)
- Intelligence Index v5.0.2: **4 (Reasoning)**, #18 of 20 in its class.
- Output speed **36 tok/s** in reasoning mode, measured on Google's API, and 71 tok/s non-reasoning (median across providers). Time to first token 0.96 s. Time to first answer token **27.13 s**.
- AA lists **$0.00 / $0.00** on Google's API, which is free. Non-reasoning costs $0.17 / $0.40 (provider median). **Cost per task, time per task and output tokens per task are not shown.**
- Context window 256k. Sub-indices: Finance 8, Strategy & Ops 7, Legal 7, Engineering 12, Economics 10.
- Per-benchmark scores: AA-Briefcase 378; AutomationBench-AA 4.9%; Terminal-Bench 4.1 0.0%; FrontierCode-AA 2.0 0.0%; GDP.pdf 6.0%; HLE-Diamond 7.2%; CritPt v2 (Hard) 4.0%; Terminal-Bench-Science 0.0%; MMMU-Pro 73%; AA-LCR v1.1 69.7%; GPQA Diamond 85.7%; IFBench 75.6%; SciCode 45.5%; τ²-Bench Telecom 59.9%; τ³-Banking 14.8%; Terminal-Bench 2.1 43.4%; Terminal-Bench Hard 36.4%; ITBench-AA 37.3%; EnterpriseOps-Gym-AA 28.3%; GDPval-AA v2.1 630; HLE 23.6%.
- AA-Omniscience: index **−49** on the comparison page, accuracy 19.93%, non-hallucination rate 14.49%.

**Gemma 4 12B and E4B (fetched 2026-12-13)**
- 12B (Reasoning): Intelligence Index **N/A**, with no speed or price shown. Scores: AA-LCR 63.7%; Omniscience accuracy 15.67%, non-hallucination rate 19.45%; MMMU-Pro 70%; GPQA 75.3%; IFBench 73.5%; AutomationBench 0.7%; Terminal-Bench 4.1 0.0%; Briefcase 261. — [AA Gemma 4 12B](https://artificialanalysis.ai/models/gemma-4-12b)
- E4B (Reasoning): Intelligence Index **5**, Omniscience **−21**, HLE-Diamond 3.7%, AutomationBench 0.5%, Briefcase 0, context 128k. No speed or price shown. A search snippet showed the E4B non-reasoning page at 9 under an older version (v5.0.1). — [AA comparison vs E4B](https://artificialanalysis.ai/models/comparisons/qwen4-35b-a3b-vs-gemma-4-e4b), [AA E4B non-reasoning](https://artificialanalysis.ai/models/gemma-4-e4b-non-reasoning)
- E2B: AA has a [comparison URL](https://artificialanalysis.ai/models/comparisons/qwen4-35b-a3b-vs-gemma-4-e2b), but I did not fetch any current v5.0.2 scores for it.

**Index-version history for Gemma 4 (important for honesty)**
- AA's launch article (6 Apr 2026) gave Gemma 4 31B **39**, 26B A4B 31, E4B 19 and E2B 15. It called 31B "notably token efficient, using 39M output tokens to run the Intelligence Index vs 98M for Qwen3.5 27B." At launch, Qwen3.5 27B scored 42 and Qwen3.5 35B A3B 37, so Gemma 4 trailed the Qwen of its own era by 3–6 points, "primarily due to weaker agentic performance." — [AA Gemma 4 article](https://artificialanalysis.ai/articles/gemma-4-everything-you-need-to-know)
- A search snippet of an intermediate-version AA comparison showed Gemma 4 31B at 29 and Qwen3.6 27B at 37. — [AA comparison Qwen3.6 27B vs Gemma 4 31B](https://artificialanalysis.ai/models/comparisons/qwen3-6-27b-vs-gemma-4-31b) (snippet only)
- At launch, Omniscience was 31B −45 and 26B −48. Now it is −49 and −52.

**Same-harness table: benchmarks that AA shows for both Qwen4-35B-A3B and Gemma 4 (fetched 2026-12-13)**

| AA metric (v5.0.2 era) | Qwen4-35B-A3B (Xhigh) | Gemma 4 31B (Reasoning) | Gemma 4 26B A4B (Reasoning) | Gemma 4 E4B (Reasoning) | Better |
|---|---|---|---|---|---|
| Intelligence Index | **25** | 4 | 4 | 5 | Qwen4 |
| AA-Omniscience index | **+2** | −49 | −52 | −21 | Qwen4 |
| Omniscience accuracy | 18.93% | **19.93%** | 18.40% | n/s | ~tie |
| Omniscience non-hallucination rate | **79.56%** | 14.49% | 13.68% | n/s | Qwen4 |
| AutomationBench-AA | **57.9%** | 4.9% | 1.9% | 0.5% | Qwen4 |
| Terminal-Bench 4.1 | **21.2%** | 0.0% | 0.0% | 0.0% | Qwen4 |
| FrontierCode-AA 2.0 | **16.1%** | 0.0% | 0.0% | 0.0% | Qwen4 |
| AA-Briefcase v1.1 (Elo) | **1486** | 378 | 327 | 0 | Qwen4 |
| GDP.pdf | **15.6%** | 6.0% | 2.6% | 1.0% | Qwen4 |
| HLE-Diamond | **11.1%** | 7.2% | 6.2% | 3.7% | Qwen4 |
| CritPt v2 (Hard) | **13.5%** | 4.0% | 6.0% | 0.5% | Qwen4 |
| Terminal-Bench-Science 0.1 | **5.2%** | 0.0% | 0.0% | 0.0% | Qwen4 |
| MMMU-Pro (vision) | **76%** | 73% | 69% | n/s | Qwen4 (small) |
| Finance / Strategy / Legal / Eng / Econ sub-indices | **40 / 44 / 35 / 32 / 35** | 8 / 7 / 7 / 12 / 10 | 7 / 5 / 7 / 11 / 8 | 14 / 6 / 13 / 13 / 14 | Qwen4 |
| Output speed (tok/s) | **115** | 36 (Google API) | 111 | n/s | Qwen4 ≈ 26B |
| Time to first token | 2.56 s | **0.96 s** | 1.19 s | n/s | Gemma |
| Time to first answer token | 32.57 s | 27.13 s | **20.37 s** | n/s | Gemma |
| End-to-end time per request | 125.05 s | n/s | **59.49 s** | n/s | Gemma 26B |
| Time per index task | 29.6 min | n/s | **17.1 min** | n/s | Gemma 26B |
| Output tokens per index task | 205k | n/s | **114k** | n/s | Gemma 26B |
| Price in/out per 1M | $0.06 / $0.36 | $0 (Google free) / $0.17–0.40 non-reas. | $0.09 / $0.30 | n/s | ~similar |
| Cost per index task | $0.55 | n/s | **$0.16** | n/s | Gemma 26B |
| Context window | **984k** | 256k | 256k | 128k | Qwen4 |

n/s = not shown by AA. AA shows the following *only for Gemma* (no Qwen4 score), so they cannot be compared head-to-head: AA-LCR (long context), GPQA Diamond, IFBench, SciCode, τ²/τ³, Terminal-Bench 2.1 / Hard, GDPval-AA, ITBench. AA shows MLCR-AA only for Qwen4.

**Qwen4 at lower effort vs Gemma 4 26B A4B (same comparison page):** At Low effort Qwen4 still scores 23 on the index and 57.5% on AutomationBench, at $0.39 per task. Non-reasoning Qwen4 scores 14, takes 13.6 min per task (the fastest of all columns) and costs $0.65 per task. — [AA comparison](https://artificialanalysis.ai/models/comparisons/qwen4-35b-a3b-vs-gemma-4-26b-a4b)

### Inferences
- On AA's own same-harness numbers, Qwen4 leads every benchmark the two share except raw Omniscience accuracy, which is a tie. The lead is a step change on agentic and work tasks (Terminal-Bench 4.1, AutomationBench, FrontierCode, Briefcase), where Gemma 4 scores at or near zero. The lead is modest on vision (MMMU-Pro 76 vs 73) and hard knowledge (HLE-Diamond 11.1 vs 7.2).
- The v5.0.2 index is made mostly of harder agentic tasks that came after Gemma 4. Gemma 4's fall from 39 to 4 is index re-weighting, not the model getting worse. Any video claim like "Qwen4 is 6x smarter" would be misleading. A fair line is: "on AA's current agent-heavy test suite, Qwen4 scores 25 and Gemma 4 scores 4; Gemma 4 barely completes those agent tasks at all."
- Gemma 4 26B A4B is the closest like-for-like model (MoE, ~3.8B active against Qwen4's ~3B active). Against it, Gemma 4 wins on cost per task (about 3.4x cheaper), time to first token, end-to-end latency and output-token frugality. Qwen4 wins on capability. Qwen4 costs 3.4x as much per task and scores about 6x as much on the index.
- OpenRouter's comparison page lists Qwen4 FrontierCode-AA 2.0 at **16.9%**. That matches AA's **Low**-effort figure, not the Xhigh figure (16.1%). Downstream sites mix up effort levels.

### Gaps
- AA shows no AA-LCR, GPQA, IFBench, SciCode or τ² score for Qwen4, so there is no same-harness long-context, instruction-following or tool-use-in-conversation comparison on AA.
- AA shows no cost per task, time per task or token count for Gemma 4 31B. Its 36 tok/s is from Google's free API, while Qwen4's speed is from Alibaba's API, so the provider is not held constant.
- AA has no v5.0.2 score for Gemma 4 12B and I fetched none for E2B. Gemma 4 has no effort ladder on AA.
- I did not find an archived AA snapshot that scores both models on the same older index version.

---

## 2. Arena (arena.ai, formerly LMArena): text, vision, WebDev, Agent Arena

### Takeaway
**Only one Arena board ranks both families: Code Arena WebDev.** There Qwen4-35B-A3B scores **1,565 (#58 of 167)**, far ahead of Gemma 4 31B at **1,371 (#128)** and 26B A4B at **1,358 (#133)**. Gemma 4 has long-running Text, Vision and Document rankings, and Qwen4 appears on none of them yet: the latest published Text board (22 Nov) and Vision board (25 Nov) predate its launch. Qwen4 is on Agent Arena (#46 of 76), and Gemma 4 is not. So for chat and vision the "who is better" question **cannot be answered from Arena yet**.

### Cited Findings
All figures come from Arena's official dataset ([lmarena-ai/leaderboard-dataset](https://huggingface.co/datasets/lmarena-ai/leaderboard-dataset), `latest` split, downloaded 2026-12-13). Model pages: [Qwen4 Agent](https://arena.ai/leaderboard/agent/models/qwen4-35b-a3b-i3mi), [Qwen4 WebDev](https://arena.ai/leaderboard/code/webdev/models/qwen4-35b-a3b-i3mi), [Gemma 4 31B Text](https://arena.ai/leaderboard/chat/text/models/gemma-4-31b-we23).

**Code Arena WebDev (published 2026-12-10), the only shared board**

| WebDev board | Qwen4-35B-A3B | Gemma 4 31B | Gemma 4 26B A4B | (ref) Qwen3.8-27B |
|---|---|---|---|---|
| Overall (167 models) | **1,565.2, #58** (95% CI 1,546–1,584; 1,078 votes) | 1,370.8, #128 (16,477 votes) | 1,357.8, #133 (1,484 votes) | 1,590.3, #48 |
| React (151 models) | **1,581.3, #56** (717 votes) | 1,362.4, #123 | 1,348.2, #130 | 1,595.2, #49 |
| HTML (166 models) | **1,565.4, #53** (140 votes) | 1,380.2, #127 | 1,362.9, #133 | 1,571.2, #49 |

- Snapshot conflict: the 10 Dec notes, from a search snippet, had Qwen4 WebDev React at 1,579, #54 of 150. Another snippet showed overall 1,565, #59 of 169. The dataset value is the authoritative one here.

**Text Arena (published 2026-11-22, before Qwen4 launched; 427 models)**
- Gemma 4 31B overall: **1,442.9, #74** raw (6,118 votes), and **1,452.2, #84** with style control.
- Gemma 4 26B A4B overall: **1,434.2, #94** raw, and 1,437.6, #107 with style control.
- Selected Gemma 4 31B categories (raw): English 1,451 #70; Non-English 1,431 #72; Hard Prompts 1,448 #86; Coding 1,459 #91; Math 1,463 #58; Creative Writing 1,415 #80; Instruction Following 1,434 #75; Multi-turn 1,452 #69; Chinese 1,476 #87. 26B A4B ranks above 31B in Math (#48) and Chinese (#63).
- Qwen4-35B-A3B: **no row**. For reference, Qwen3.8-27B scores 1,437.7, #85 raw, statistically level with Gemma 4 31B.
- Conflict: a search snippet of arena.ai's English text page showed Gemma 4 31B at "#84, 1,463 ± 12", and mirror pages showed "rank ~44–45, ~1,451". These are probably different dates or style-control settings. — [arena.ai Gemma 4 31B text](https://arena.ai/leaderboard/chat/text/models/gemma-4-31b-we23) (snippet)

**Vision Arena (published 2026-11-25, before Qwen4 launched; 170 models)**
- Gemma 4 31B: **1,279.2, #37** raw (42,173 votes), and 1,264.5, #41 with style control. OCR #40, Diagram #44, Homework #31.
- Gemma 4 26B A4B: **1,259.1, #56** raw, and 1,241.0, #66 with style control.
- At launch, Arena posted that "Gemma-4-31b ranks #2 open (#20 overall), Gemma-4-26b-a4b ranks #4 open (#26 overall)" and that Google "dominates the price-performance Pareto in Vision". — [Arena on X, ~7 May 2026](https://x.com/arena/status/2052496756773093814)
- Qwen4-35B-A3B: **no row**.

**Document Arena (published 2026-11-30):** Gemma 4 31B scores 1,435.1, #35 (15,722 votes). Qwen4 has no row.

**Agent Arena (published 2026-12-12; 76 models)**
- Qwen4-35B-A3B: Agent Index **1,084.6 (CI 1,063.5–1,105.7), #46**, from 7,818 sessions. Sub-scores: Code 1,108.6 (#40), Work 1,097.1 (#42), Chat 1,029.2 (#54). Task outcome #45, steerability #33, praise/complaint #48, bash reliability #57, tool efficiency #57. Median cost per task **$0.073**, median output tokens per task **66,736**.
- Conflict with the 10 Dec notes: these had 1,087, #44 of 75 (ranking dated 9 Dec). Arena's launch post said "#11 among open (#46 overall) with 1087 pts across 4.5k … sessions". — [Arena on X](https://x.com/arena/status/2128919818762121567)
- **Gemma 4: no row on any Agent Arena board.**

### Inferences
- WebDev is the only like-for-like Arena comparison, and Qwen4 leads by about 195 Elo, which is decisive. But Qwen4 has only 1,078 votes against Gemma 4 31B's 16,477, and its 95% CI is about ±19. Even so, Qwen4 places below Qwen3.8-27B (1,590), so the WebDev win reflects Alibaba's generational lead in coding rather than anything unique to Qwen4.
- Gemma 4 is strongest on Arena in **vision** (top-40 overall, #2 open at launch) and holds up reasonably in **math and Chinese** text. Those are exactly the boards where Qwen4 is not yet ranked.
- Bridging inference (weak, not a measurement): on the text board, Gemma 4 31B and Qwen3.8-27B are statistically tied (1,443 vs 1,438). On vision, Gemma 4 31B (1,279) sits just above Qwen3.8-27B (1,274). If Qwen4 lands near Qwen3.8-27B, as it did on WebDev, chat and vision preference could be close. That is speculation until Arena publishes Qwen4 text and vision rows.

### Gaps
- Qwen4 has no Text, Vision or Document Arena rank as of the latest published boards (22 Nov / 25 Nov / 30 Nov). arena.ai blocked direct page fetches, so I could not check whether newer unpublished-to-dataset ranks exist.
- Gemma 4 has no Agent Arena entry, so the two cannot be compared on real-user agent sessions.
- Gemma 4 12B, E4B and E2B appear on no Arena board in the dataset.

---

## 3. Other independent evaluators (LiveBench, Aider, SWE-bench, Epoch, Vals, SEAL, EQ-Bench, OpenRouter, Kaggle Game Arena, BFCL, long-context)

### Takeaway
Outside AA and Arena, **I found no evaluator that has scored both models.** Gemma 4 31B has independent entries on Vals.ai, Epoch AI's ECI and (via aggregators) LiveBench, EQ-Bench and BFCL. Qwen4-35B-A3B has none of these yet. OpenRouter's pages give price, throughput and usage for both, but these are live, undated and volatile.

### Cited Findings
- **Vals.ai, Gemma 4 31B IT:** Vals Index **38.94%**, Vals Multimodal Index 45.12%, average accuracy 61.16%. Per benchmark: Terminal-Bench 2.0 39.33% (#35/67), MortgageTax 61.37% (#60/98), SAGE 82.78% (#27/32), Case Law v2 52.63%, Finance Agent v1.1 50.79%, Corp Fin v2 59.67%, SWE-bench Verified subset 53.92%. The only dated item is an update from 9 Apr 2026. The page contradicts itself on SAGE: the update says "#1 on SAGE at 55.03%" while the table shows 82.78%. — [Vals.ai Gemma 4 31B](https://www.vals.ai/models/google_gemma-4-31b-it) (fetched 2026-12-13). **Qwen4-35B-A3B was not found on Vals.** The page lists "Qwen 4 Max" (15 Nov 2026) but not the 35B. — same page; search found no Vals entry.
- **Epoch AI ECI:** Gemma 4 31B IT scores **143, #91 of 249** on Epoch's model page (search snippet). An aggregator using Epoch data gives 144.2. — [Epoch Gemma 4 31B](https://epoch.ai/models/gemma-4-31b-it), [projetcelsius](https://projetcelsius.com/en/ai/ranking/models/families/gemma/). **No Qwen4 entry found.** The 10 Dec notes found only a Qwen3.6 page.
- **BFCL v4 (tool calling):** Red Hat's quantized-model card reports the unquantized Gemma 4 31B IT at **70.77% overall** with thinking on (84.99% single-turn, 66.25% multi-turn). — [RedHatAI/gemma-4-31B-it-NVFP4](https://huggingface.co/RedHatAI/gemma-4-31B-it-NVFP4) (as summarised by search). A blogger's local run of Gemma 4 26B reports 89.13% non-live and 63.80% live, which is not comparable. — [algollabs](https://algollabs.com/blog/gemma4-bfcl). **No Qwen4 BFCL result found.**
- **LiveBench:** Aggregators list Gemma 4 31B at **61.62** in no-tool standard mode, ranked 62 of 115. — [DataLearner](https://www.datalearner.com/en/ai-models/pretrained-models/google-gemma-4-31b/analysis), [LLMLearner](https://llmlearner.com/models/google-gemma-4-31b). Qwen4 figures from aggregators conflict ("LiveBench 2.0 61.1" vs category scores 75.8 / 49.9 / 74.2; see the 10 Dec notes). **Neither was verified on livebench.ai, and the versions differ. Low reliability.**
- **EQ-Bench:** An aggregator lists Gemma 4 31B at normalized Elo 1,434.1, #27 of 80, rubric 70.8, dated 15 Jul 2026. — [BenchmarkList](https://benchmarklist.com/models/google-gemma-4-31b-it/) (low reliability). eqbench.com itself would not render ("Loading…"). — [eqbench.com](https://eqbench.com/). No Qwen4 entry found.
- **Aider Polyglot:** The only Gemma 4 figure, 74.9 for "Thinking", is on a fan site that also lists GPQA figures conflicting with AA's. — [gemma4.org](https://gemma4.org/gemma-4-benchmarks) (**low reliability**). Nothing for Qwen4.
- **OpenRouter compare page (live, undated; fetched 2026-12-13):** Gemma 4 31B costs $0.096 / $0.296 per 1M, runs at **25 tok/s** p50 with 3.71 s latency and has a 262k context. Qwen4-35B-A3B costs $0.024 / $0.144 per 1M, runs at **83 tok/s** p50 with 0.73 s latency and has a 1,048,576 context. The page also repeats AA indices: Intelligence 4.0 vs 25.0, and FrontierCode 0.0% vs 16.9%. — [OpenRouter compare](https://openrouter.ai/compare/google/gemma-4-31b-it/qwen/qwen4-35b-a3b). Conflict: on 10 Dec a different OpenRouter compare page showed Qwen4 at 61 tok/s and 0.58 s. — [OpenRouter compare Qwen3.6 vs Qwen4](https://openrouter.ai/compare/qwen/qwen3.6-35b-a3b/qwen/qwen4-35b-a3b)
- **OpenRouter usage:** Neither model is in the weekly top 10 by tokens (the top is DeepSeek V4.1 Flash 1017 at 79.3T). — [OpenRouter rankings](https://openrouter.ai/rankings) (fetched 2026-12-13, no date stamp). Search snippets say the free-tier list shows Gemma 4 26B A4B (free) at 631M and Gemma 4 31B (free) at 599M tokens over the trailing 7 days, and one ranking shows "Qwen4 35B A3B (TEE)" at #4 with 5.62B tokens, marked new, through 11 Dec. — [OpenRouter free models](https://openrouter.ai/collections/free-models), [OpenRouter rankings](https://openrouter.ai/rankings) (snippets only; which ranking the #4 belongs to is unclear).
- **Kaggle / Google Game Arena:** I found no Gemma 4 or Qwen4 results. The coverage I found is from early 2026 and Gemini-focused. — [Google blog](https://blog.google/innovation-and-ai/models-and-research/google-deepmind/kaggle-game-arena-updates/)
- **Scale SEAL, Aider and independent SWE-bench runs for Qwen4:** none found. The 10 Dec notes reached the same result, and nothing new has surfaced by 13 Dec.
- **Long context:** AA-LCR exists only for Gemma: 31B 69.7%, 26B 65.7%, 12B 63.7%. MLCR-AA exists only for Qwen4 (5.6%). — [AA pages above](https://artificialanalysis.ai/models/gemma-4-31b). I found no Fiction.LiveBench result for either model; the leaderboard summary found lists only 7 models. — [opencharts Fiction.LiveBench](https://www.opencharts.com/benchmarks/tests/fiction-livebench). I found no RULER, NoLiMa or MRCR head-to-head.

### Inferences
- The independent picture beyond AA and Arena is entirely one-sided by availability, not performance. Gemma 4 has 8 months of third-party coverage, and Qwen4 has 9 days.
- On OpenRouter the hosted Gemma 4 31B is slow (25 tok/s) because it is a 31B dense model. Qwen4, with ~3B active, runs about 3x faster there. The fairer speed comparison is Gemma 4 26B A4B, which AA measures at 111 tok/s against Qwen4's 115.

### Gaps
- No same-harness LiveBench, Aider Polyglot, SWE-bench, BFCL, EQ-Bench, Vals, Epoch or SEAL comparison exists.
- I found no independent multilingual benchmark covering both, beyond Arena's non-English and Chinese text categories, which have Gemma 4 only.
- I found no third-party vision benchmark covering both other than AA's MMMU-Pro (76 vs 73 vs 69).
- livebench.ai and eqbench.com were not machine-readable, so their figures here are aggregator-sourced.

---

## 4. Hallucination, instruction following, tool calling, safety

### Takeaway
Hallucination is the clearest qualitative difference. On AA-Omniscience both models *know* about the same amount (accuracy ~19%). But Qwen4 avoids confident wrong answers (non-hallucination rate **79.6%**), while Gemma 4 31B and 26B mostly guess (**14.5%** and **13.7%**). That puts Qwen4 at **+2** on the Omniscience index against Gemma's **−49 / −52**. There is no shared instruction-following, tool-calling or safety benchmark.

### Cited Findings
- AA-Omniscience v1.1: Qwen4 Xhigh accuracy 18.93%, non-hallucination 79.56%, index +2. Non-reasoning Qwen4 scores **−25**. — [AA Qwen4](https://artificialanalysis.ai/models/qwen4-35b-a3b), [AA comparison](https://artificialanalysis.ai/models/comparisons/qwen4-35b-a3b-vs-gemma-4-26b-a4b)
- Gemma 4 31B: 19.93% accuracy, 14.49% non-hallucination, index −49. 26B A4B: 18.40%, 13.68%, −52. 12B: 15.67%, 19.45%. E4B: index −21. — [AA 31B](https://artificialanalysis.ai/models/gemma-4-31b), [AA 26B](https://artificialanalysis.ai/models/gemma-4-26b-a4b), [AA 12B](https://artificialanalysis.ai/models/gemma-4-12b), [AA E4B comparison](https://artificialanalysis.ai/models/comparisons/qwen4-35b-a3b-vs-gemma-4-e4b)
- AA at Gemma's launch: "The smaller Gemma 4 E4B and E2B models perform better on AA-Omniscience than the larger Gemma 4 variants." — [AA Gemma 4 article](https://artificialanalysis.ai/articles/gemma-4-everything-you-need-to-know)
- Instruction following: IFBench scores Gemma 4 31B 75.6%, 26B 72.4% and 12B 73.5%, with no Qwen4 score on AA. Arena Text "instruction following" has Gemma 4 31B at #75, with no Qwen4 row. — [AA 31B](https://artificialanalysis.ai/models/gemma-4-31b), [Arena dataset](https://huggingface.co/datasets/lmarena-ai/leaderboard-dataset)
- Tool calling: Gemma 4 31B BFCL v4 70.77% (Red Hat card) and τ²-Bench Telecom 59.9% (AA). For Qwen4, AA has no τ² score. Arena Agent has it at tool efficiency #57 and bash reliability #57; the tool-hallucination board has no current Qwen4-35B row. — [RedHatAI card](https://huggingface.co/RedHatAI/gemma-4-31B-it-NVFP4), [Arena dataset](https://huggingface.co/datasets/lmarena-ai/leaderboard-dataset)
- AA-PersonalityBench: Qwen4 Organization 8, Warmth 81, Slop 36. Gemma 4 26B Organization 55, Warmth 19, Slop 91. AA does not explain the scale direction on the fetched pages. — [AA Qwen4](https://artificialanalysis.ai/models/qwen4-35b-a3b), [AA 26B](https://artificialanalysis.ai/models/gemma-4-26b-a4b)
- Safety/refusal: I found no independent safety or refusal benchmark covering either model.

### Inferences
- A fair line for the video: "Same knowledge, very different honesty. When Qwen4 doesn't know, it mostly says so. Gemma 4 mostly guesses." That is AA's measurement at Qwen4's max effort. At non-reasoning effort Qwen4's Omniscience falls to −25, so part of the advantage comes from reasoning.
- PersonalityBench numbers should not be used in the video without AA's definitions of the scales.

### Gaps
- No shared IFBench, BFCL, τ²-Bench or safety/refusal result exists.

---

## 5. Who is better at what? Is "intelligence per active parameter" or "per token" a fair framing?

### Takeaway
On independent, same-harness evidence, **Qwen4 is clearly ahead** on agentic and terminal coding, knowledge-work tasks (Briefcase, GDP.pdf, the AA domain sub-indices), WebDev (Arena), hard reasoning (HLE-Diamond, CritPt), hallucination avoidance and context length. **Gemma 4 is clearly ahead** on cost per task, latency (first token, end-to-end, time per task) and output-token economy. It also offers small edge sizes (E2B/E4B, under 3 GB at 4-bit) and a long, stable Arena track record in vision and chat that Qwen4 does not yet have. "Per active parameter" favors Qwen4 against Gemma 4 26B A4B (similar active parameters). "Per token" also favors Qwen4 on AA's index, despite its verbosity. Both framings hide the fact that the two models are from different generations (April vs December 2026).

### Cited Findings
- Active parameters: Gemma 4 26B A4B has 3.8B active out of 25.2B. — [AA 26B](https://artificialanalysis.ai/models/gemma-4-26b-a4b). Qwen4-35B-A3B has ~3B active by Alibaba's count, or ~3.8B per Hugging Face, out of ~35B (57B including embeddings; see the 10 Dec notes). — [search summary citing HF](https://thenewstack.io/alibaba-qwen4-open-weights/)
- Index per output token: Qwen4 scores 25 on 205k tokens per task. Gemma 4 26B scores 4 on 114k. — [AA comparison](https://artificialanalysis.ai/models/comparisons/qwen4-35b-a3b-vs-gemma-4-26b-a4b), [AA 26B](https://artificialanalysis.ai/models/gemma-4-26b-a4b)
- Index per dollar: Qwen4 scores 25 at $0.55 per task, or 23 at $0.39 at Low effort. Gemma 4 26B scores 4 at $0.16. — [AA comparison](https://artificialanalysis.ai/models/comparisons/qwen4-35b-a3b-vs-gemma-4-26b-a4b)
- Gemma 4 small sizes: E2B in 4-bit fits "under 3GB of RAM"; E4B and E2B have 128K context. — [AA Gemma 4 article](https://artificialanalysis.ai/articles/gemma-4-everything-you-need-to-know)
- At launch, AA singled out Gemma 4 31B for token efficiency (39M vs 98M output tokens for the then index, against Qwen3.5 27B). — same source

### Inferences
- **Per active parameter (Qwen4 vs Gemma 4 26B A4B, both ~3–4B active):** 25 vs 4 on the index. That is fair as a same-harness, same-active-size fact. But it compares a December 2026 model with an April 2026 model, on an index designed after Gemma 4 shipped. Say "8 months newer" in the same breath.
- **Per output token:** about 0.12 index points per 1k tokens for Qwen4 against about 0.035 for Gemma 4 26B. Qwen4 is about 3.5x more "intelligence per token" despite using 1.8x the tokens. The fair framing is that Qwen4 is verbose but its tokens buy far more on agent tasks. Gemma is frugal but its tokens buy almost nothing on those tasks.
- **Per dollar:** Qwen4 delivers about 45 index points per $1 of task cost, against Gemma 4 26B's 25. Qwen4 still wins, but by much less than the raw index gap. On *absolute* cost per task Gemma 4 is cheaper by about 3.4x.
- **Per second:** Qwen4 takes 1.7x longer per task (29.6 vs 17.1 min) and 2.1x longer per request end-to-end. For latency-sensitive chat, Gemma 4 26B is the better pick on AA's numbers.
- **Where I would not claim a winner:** general chat preference and vision preference. Arena has no Qwen4 rows, and the only bridge (Qwen3.8-27B) is roughly level with Gemma 4 31B. The same applies to long-context quality, since there is no shared benchmark.

### Gaps
- There is no same-generation comparison, and no "Gemma 5" or newer Gemma exists in the sources I found. The fair rematch does not exist yet.
- There is no equal-token-budget comparison. AA has effort ladders only for Qwen4.

---

## 6. Coverage asymmetry: how uneven is the evidence?

### Takeaway
Gemma 4 has about **27x more time in market** (255 vs 9–10 days) and roughly 15x more Arena WebDev votes. It also appears on at least **5 independent evaluators beyond AA/Arena-WebDev** (Arena Text, Vision and Document; Vals; Epoch). Qwen4 appears on **two** (AA and Arena's WebDev and Agent boards). Only AA and Arena WebDev measure both.

### Cited Findings
- Time public: Gemma 4 31B/26B released 2 Apr 2026, about 255 days before 13 Dec. — [AA 31B](https://artificialanalysis.ai/models/gemma-4-31b). Qwen4 launched 4 Dec, 9 days before. — 10 Dec notes
- Arena vote counts (dataset, latest): WebDev Gemma 4 31B 16,477 vs Qwen4 1,078. Vision Gemma 4 31B 42,173; Text 6,118; Document 15,722. Qwen4 Agent sessions 7,818–9,486. — [Arena dataset](https://huggingface.co/datasets/lmarena-ai/leaderboard-dataset)
- Independent evaluator presence (found by 13 Dec):

| Evaluator | Qwen4-35B-A3B | Gemma 4 (31B unless noted) |
|---|---|---|
| Artificial Analysis | Yes (full) | Yes (31B, 26B, 12B, E4B; partial metrics) |
| Arena WebDev | Yes | Yes (31B, 26B) |
| Arena Agent | Yes | No |
| Arena Text / Vision / Document | No | Yes |
| Vals.ai | No | Yes |
| Epoch AI ECI | No | Yes |
| BFCL | No | Yes (via Red Hat card) |
| LiveBench / EQ-Bench / Aider | Aggregator only, unverified | Aggregator only, unverified |
| Scale SEAL, Kaggle Game Arena, Fiction.LiveBench | No | No |

### Inferences
- Any "Gemma 4 is better at X" claim drawn from Text or Vision Arena is a claim with no Qwen4 opponent, not a head-to-head. The video should show only the AA table and the WebDev row as direct comparisons.
- Independent leaderboards usually add a new model within 1–4 weeks (see the 10 Dec notes), so the Arena text/vision gap may close soon. Re-check before publishing.

### Gaps
- I could not access live arena.ai pages, which may already hold preliminary Qwen4 text or vision ranks not yet in the dataset.

---

## 7. Low-reliability and conflicting sources (flagged)

### Takeaway
Many "Qwen4 vs Gemma 4" pages are aggregators that mix effort levels, index versions and vendor numbers.

### Cited Findings
- BenchLM's head-to-head is mostly estimated. It lists GPQA at 82.3% (Gemma 4 26B) vs 86.9% (Qwen4), and its own coding estimate is 33.0 vs 61.3. These conflict with AA's 79.2% for Gemma 26B GPQA, and AA has no Qwen4 GPQA. — [BenchLM](https://benchlm.ai/compare/gemma-4-26b-a4b-vs-qwen4-35b-a3b)
- eesel puts Qwen4 at 24.7 vs Gemma 4 26B at 4.0 on AA, consistent with AA (unrounded). — [eesel alternatives](https://www.eesel.ai/blog/qwen-4-35b-a3b-alternatives)
- gemma4.org (fan site): Aider 74.9, GPQA 65.0, LMArena 1452. The GPQA figure conflicts with AA's 85.7%. — [gemma4.org](https://gemma4.org/gemma-4-benchmarks)
- leaderboard.cn gives Gemma 4 26B Vision Arena 1,241.54, rank 40/133. That matches the dataset's *style-controlled* 1,241.0, but the rank comes from an older board size. — [leaderboard.cn](https://leaderboard.cn/en/models/gemma-4-26b-a4b-it)
- roo3.co gives Gemma 4 26B WebDev 1,361 "#37 of 46", which conflicts with the dataset's 1,357.8, #133 of 167. — [roo3.co](https://roo3.co/en/ai-benchmark/gemma-4-26b-a4b)
- OpenRouter shows Qwen4 FrontierCode 16.9%, which is AA's Low-effort value, not Xhigh. — [OpenRouter compare](https://openrouter.ai/compare/google/gemma-4-31b-it/qwen/qwen4-35b-a3b)

### Inferences
- In the video, cite AA (with the date and "v5.0.2, Xhigh vs Reasoning") and Arena's dataset (with publish dates). Treat everything else as context only.

### Gaps
- I did not check the Gemma 4 technical report ([arXiv 2607.02770](https://arxiv.org/pdf/2607.02770)) because it is a vendor source and out of scope. It contains no Qwen4 results in any case.
