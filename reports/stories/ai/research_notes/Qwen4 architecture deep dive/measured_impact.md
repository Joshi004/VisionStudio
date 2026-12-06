# Qwen4-35B-A3B: what independent measurements show it delivers, and what it costs

Compiled 6 Dec 2026. The weights went public on the evening of 3 Dec 2026 US time, which was 4 Dec in Beijing ([Novel Cognition](https://qwen4.novcog.us.com/); [Vercel changelog dated 3 Dec](https://vercel.com/changelog/qwen4-35b-a3b-now-available-on-ai-gateway); [Artificial Analysis says 4 Dec](https://artificialanalysis.ai/models/qwen4-35b-a3b)). Every Qwen4 measurement below is at most about 72 hours old. Labels used in each finding:
- **Independent, controlled** means a third-party lab ran a fixed, published harness.
- **Aggregator** means a site that re-publishes another lab's results.
- **Partner** means Hugging Face or Unsloth, which had day-zero access.
- **Self-reported** means one person on one machine, usually with engine builds a few days old.
- **Vendor** means Qwen or Alibaba.

## 1. Artificial Analysis: score, rank, token use, speed, latency, cost, effort levels, sub-scores and peers

### Takeaway
Artificial Analysis (AA) scores it 25 (24.7 unrounded). That is first of 17 open-weight models in the 4B–40B class, against a class median of 11. It is also the most verbose model in that class: 175M output tokens, about 205k per task, 78% of it reasoning. The $0.55 cost per task is low only because the price is low. AA measured only the **xhigh** effort setting, not the default **high**, and published no results for high, low or off. AA's speed and latency figures are 5-day rolling averages and have already moved between 4 and 6 Dec: time to first answer token went from 14.65 s to 22.79 s, and output speed from 218 to 225 tok/s.

### Cited Findings

#### Spec check (vendor facts the measurements rest on)
- **Vendor, model card (read 6 Dec):**
  - "Number of Parameters: 35B with 3B activated, plus 20B n-gram embedding and 2B MTP".
  - "Hidden Layout: 10 × (3 × (Gated DeltaNet → MoE) → 1 × (Qwen Sparse Attention → MoE))". That confirms the 3:1 ratio, with 40 layers of which 10 use sparse attention.
  - "Number of Experts: 256; Number of Activated Experts: 8 Routed + 1 Shared".
  - "N-gram Embedding: 10,000,000 (bigrams/trigrams at layer 2)".
  - "Context Length: 1,048,576 natively".
  - The sparse-attention layers have "16 for Q and 2 for KV" heads with "Head Dimension: 256", and a "Budget: 512 blocks or 2048 tokens".
  - Default `reasoning_effort="high"`; levels are xhigh, high, low and off.
  - [Qwen model card](https://huggingface.co/Qwen/Qwen4-35B-A3B)
- **Partner, Hugging Face blog (4 Dec):** "~35B main parameters and ~3.8B active parameters per token and ~20.5B Per-Layer N-gram Embedding (PLE) parameters (~56B total)". The 3.8B active figure conflicts with Alibaba's "3B activated", and neither source explains the difference. — [HF blog](https://huggingface.co/blog/qwen4)
- **Aggregator, OrcaRouter (5 Dec):** "56,823,261,843 parameters in the published configuration, or 113.7 GB in bfloat16". — [OrcaRouter](https://www.orcarouter.ai/blog/qwen4-35b-a3b-agent-arena-debut)
- **Context window as different sources state it:**
  - AA lists 984k ([AA](https://artificialanalysis.ai/models/qwen4-35b-a3b)).
  - Qwen Cloud's API caps input at 983K tokens in thinking mode and 991K in non-thinking mode, inside a "1,000,000" window ([Qwen Cloud docs](https://docs.qwencloud.com/models/qwen4-35b-a3b)).

#### AA headline numbers
Shared setting: AA model page, read 6 Dec 2026. Independent and controlled. Index v5.0.2 (9 evaluations), xhigh effort, Alibaba's API (the only provider).
- "Qwen4 35B A3B (Xhigh) scores 25 on the Artificial Analysis Intelligence Index, placing it well above average among other open weights models with 4B–40B parameters (median: 11). When evaluating the Intelligence Index, it generated 175M tokens, which is very verbose in comparison to the median of 95.9M." — [AA](https://artificialanalysis.ai/models/qwen4-35b-a3b)
- Ranks shown on the page:
  - Intelligence "#1 / 17"
  - Verbosity "#16 / 16"
  - Performance "#6 / 11"
  - Cost "#6 / 11"
  - [AA](https://artificialanalysis.ai/models/qwen4-35b-a3b)
- Token totals: "Input tokens 16.4B Output/input 1.062%" and "175M Output tokens from Intelligence Index". — [AA](https://artificialanalysis.ai/models/qwen4-35b-a3b)
- Price: "In $0.06 Out $0.36 Cache discount 95%" and "$0.55 Cost per Intelligence Index task". The class medians are $0.13 for input and $0.31 for output. — [AA](https://artificialanalysis.ai/models/qwen4-35b-a3b)
- Speed as of 6 Dec: "Time to first answer token 22.79s Output speed 225 tok/s" and "15.2 Time per Intelligence Index task (minutes)". The time-to-first-answer median for similar models is 7.84 s. Time to first token, which excludes thinking, is 2.77 s ([AA comparison page](https://artificialanalysis.ai/models/comparisons/qwen4-35b-a3b-vs-qwen3-6-35b-a3b)). — [AA](https://artificialanalysis.ai/models/qwen4-35b-a3b)
- How AA's speed numbers move: "Speed and latency metrics average each endpoint's runs over the past 5 days … We run the benchmark every 6 hours". — [AA](https://artificialanalysis.ai/models/qwen4-35b-a3b)
- Unrounded index 24.7: SiliconReport, read 6 Dec ("Intelligence 24.7", "Speed (tokens/s) 224.7", "Smarts per dollar 183.0 #2 of 54") ([SiliconReport](https://www.siliconreport.com/benchmarks/models/qwen4-35b-a3b)). BenchLeader, as of 5 Dec, lists "AA Intelligence Index v5.0.1 24.7"; that version label differs from AA's own v5.0.2 ([BenchLeader](https://www.benchleader.com/models/qwen4-35b-a3b)).
- **Press, The New Stack (4 Dec, Paul Sawers), reporting AA data:**
  - "a score of 25 on its Intelligence Index when configured to use its highest reasoning setting … first among 17 evaluated open-weight models".
  - "around 82% more than the median of 95.9 million and more than any of the 15 other models ranked for verbosity in its class".
  - "On a per-task basis, it generated a weighted average of 205,000 output tokens, including 160,000 reasoning tokens. That's nearly twice as many output tokens as Alibaba's flagship Qwen4-Max and five times as many as OpenAI's GPT-6.2 Astra at its highest reasoning setting."
  - "$0.55 per task … compares with $3.27 for Alibaba's flagship Qwen4-Max".
  - "There are models that score higher on the Intelligence Index while costing less per task, however, including OpenAI's GPT-6 Luna and Xiaomi's MiMo-V2.6-Pro".
  - [The New Stack](https://thenewstack.io/alibaba-qwen4-open-weights/)
- **Aggregator, BenchLeader (AA data as of 5 Dec):** Qwen4 35B A3B xhigh at "205k" tokens per task, "78%" reasoning share, "15 min" and "$0.552" per task. — [BenchLeader tokens-per-task](https://www.benchleader.com/leaderboards/tokens-per-task)

#### Drift between 4 and 6 Dec (why the brief's 14.65 s is now stale)
- **Aggregator, ModelsRank (checked 4 Dec):** recorded the AA page as "Xhigh: score 25, evaluation cost $0.55, 15.7 min / 218 tok/s / 14.65 s". — [ModelsRank](https://modelsrank.org/en/m/qwen435ba3b/)
- **Aggregator, OrcaRouter (5 Dec):** "15.6 minutes per task and 219 output tokens per second. Those figures moved between 4 and 5 December". — [OrcaRouter](https://www.orcarouter.ai/blog/qwen4-35b-a3b-agent-arena-debut)
- **Aggregator, OrcaRouter (4 Dec):** recorded 14.3 minutes per task. — [OrcaRouter vs Nemotron](https://www.orcarouter.ai/blog/qwen-4-35b-a3b-vs-nemotron-3-5-lightning-30b-a3b)
- **Read on 6 Dec:** 22.79 s to first answer token, 225 tok/s, 15.2 min per task. — [AA](https://artificialanalysis.ai/models/qwen4-35b-a3b)

#### Effort levels
- AA labels the run "(Xhigh)" while listing "Default effort | high". — [AA](https://artificialanalysis.ai/models/qwen4-35b-a3b)
- ModelsRank: "The model's default reasoning effort is high, but scores and timings for high / low / off are not invented in this update." — [ModelsRank](https://modelsrank.org/en/m/qwen435ba3b/)
- **Conflict:** one OrcaRouter post says "Artificial Analysis runs each model at its default setting. For Qwen4-35B-A3B that means reasoning on at high effort" ([OrcaRouter vs Gemma](https://www.orcarouter.ai/blog/qwen4-35b-a3b-vs-gemma-4-26b-a4b)). OrcaRouter's own earlier post, AA's "(Xhigh)" label and The New Stack all contradict that: "the measured 175 million tokens reflect the most expensive reasoning mode the model exposes" ([OrcaRouter vs Nemotron](https://www.orcarouter.ai/blog/qwen-4-35b-a3b-vs-nemotron-3-5-lightning-30b-a3b)).

#### AA sub-scores (all at xhigh, read 6 Dec)
- AA-Briefcase v1.1: 1485
- AA-Omniscience v1.1 Accuracy: 18.93%
- AA-Omniscience v1.1 Non-Hallucination Rate: 79.56%
- AutomationBench-AA: 57.9%
- CritPt v2 (Hard Subset): 13.5%
- FrontierCode-AA 2.0: 16.1%
- GDP.pdf: 15.6%
- HLE-Diamond: 11.1%
- MLCR-AA: 5.6%
- MMMU-Pro: 76%
- Terminal-Bench 4.1: 21.2%
- Terminal-Bench-Science 0.1: 5.2%
- Source for all of the above: [AA](https://artificialanalysis.ai/models/qwen4-35b-a3b)
- SiliconReport labels MLCR "Medical Long Context Reasoning 6%" ([SiliconReport](https://www.siliconreport.com/benchmarks/models/qwen4-35b-a3b)). BenchLeader files it under "Long context", "not in index", and ranks it #176 ([BenchLeader](https://www.benchleader.com/models/qwen4-35b-a3b)). BenchLeader also lists "AA-Omniscience v1.1 2.4", apparently AA's Omniscience index value; the unit is not explained on the page.
- AA capability sub-indexes: Finance & Accounting 40, Strategy & Ops 44, Legal 35, Healthcare & Medical 34, Engineering 32, Economics 35. AA-Briefcase is 1485 against 717 for the previous same-size Qwen3.6 35B A3B, and output speed is 225 against 96 tok/s. — [AA comparison](https://artificialanalysis.ai/models/comparisons/qwen4-35b-a3b-vs-qwen3-6-35b-a3b)

#### Peers on AA (Intelligence Index v5.0.2; token, time and cost per task from AA runs)
The index is 0–100 on AA's scale. Read the tokens, time and cost columns with the caveat in the last bullet below the table.

| Model | AA index | Tokens per task | Time per task | Cost per task | Sources |
|---|---|---|---|---|---|
| Qwen4-35B-A3B (xhigh) | 25 | 205k (78% reasoning) | 15 min | $0.55 | [AA](https://artificialanalysis.ai/models/qwen4-35b-a3b), [BenchLeader](https://www.benchleader.com/leaderboards/tokens-per-task) |
| Qwen3.8-Flash-Next | 28 | 148k (66% reasoning) | 28 min | $0.572 | [Metarix](https://metarix.io/qwen4-35b-a3b-benchmarks), [BenchLeader](https://www.benchleader.com/leaderboards/tokens-per-task) |
| Qwen3.8-27B (xhigh) | 20 | 128M total index output tokens (per-task figure not found) | – | – | [Novel Cognition](https://qwen4.novcog.us.com/), [Metarix](https://metarix.io/qwen4-35b-a3b-benchmarks) |
| Qwen4-Max | 42.8 (43 rounded) | 105k (66% reasoning) | 19 min | $3.27 | [SiliconReport](https://www.siliconreport.com/benchmarks/models/qwen4-35b-a3b), [BenchLeader](https://www.benchleader.com/leaderboards/tokens-per-task) |
| Inkling 2 Mini | 20 | 152k (61% reasoning) | 15 min | $0.587 | [Metarix](https://metarix.io/qwen4-35b-a3b-benchmarks), [BenchLeader](https://www.benchleader.com/leaderboards/tokens-per-task) |
| Gemma 4 26B A4B (Reasoning) | 4 (#16 of 17) | 114M total index output tokens; 114k per task | 16.3 min | $0.158 | [AA Gemma page](https://artificialanalysis.ai/models/gemma-4-26b-a4b), [BenchLeader](https://www.benchleader.com/leaderboards/tokens-per-task) |

- AA's Gemma 4 26B A4B row: "25.2B 3.8B active at inference time", 117 tok/s. — [AA Gemma page](https://artificialanalysis.ai/models/gemma-4-26b-a4b)
- Metarix, reading AA on 4 Dec: "Its Intelligence Index v5.0.2 puts Qwen4-35B-A3B at 25, Flash-Next at 28, and both Qwen3.8-27B and Inkling 2 Mini at 20". — [Metarix](https://metarix.io/qwen4-35b-a3b-benchmarks)
- **Caveat on the table:** the BenchLeader index column (for example 55.5 for Qwen4-35B) is BenchLeader's own index, not AA's. The tokens, time and cost columns are AA data that BenchLeader re-publishes. BenchLeader shows each model "at its best reasoning-effort setting", and does not state which effort Flash-Next ran at.

### Inferences
- **Intelligence per active parameter** (my arithmetic from the sourced figures above):
  - Qwen4-35B-A3B scores about 8.3 index points per billion active parameters using Alibaba's 3B, or about 6.6 using HF's 3.8B.
  - Gemma 4 26B A4B, with 3.8B active, scores about 1.05.
  - Dense Qwen3.8-27B scores about 0.74.
  - With the same ~3.8B active budget as Gemma, Qwen4 scores roughly six times higher. The n-gram table, the larger expert pool and xhigh reasoning tokens are the likely contributors, but no ablation separates them.
- **Cost per index point, per task** (my arithmetic: AA cost per task ÷ AA index): Qwen4-35B about $0.022, Flash-Next about $0.020, Inkling 2 Mini about $0.029, Qwen4-Max about $0.076. On AA's own numbers, the previous Flash-Next is marginally cheaper per point and scores higher. The new model's case rests on size and local deployability, not on beating Flash-Next.
- Qwen4-35B finishes AA tasks faster than Flash-Next (15 vs 28 min) despite writing about 39% more tokens per task, because AA measures it at 225 tok/s. Verbose but fast is the accurate one-line description.
- Anyone using the default "high" effort will see different, probably smaller, token counts and scores than the xhigh figures above. No published measurement quantifies the difference.
- Reproducibility: AA's intelligence scores are stable once published. Its speed, latency and time-per-task figures are rolling averages and should be quoted with the date they were read.

### Gaps
- No AA results at high, low or off. AA publishes only xhigh as of 6 Dec.
- I did not see the 14.65 s figure on AA directly; it comes from 4 Dec third-party captures (ModelsRank, OrcaRouter, PJFP).
- Not found: Qwen3.8-27B's per-task tokens and cost on AA; Flash-Next's active-parameter count; Flash-Next's effort setting on AA.
- I could not verify GPT-6.2 Astra's per-task token count on AA directly; the "five times" comes from The New Stack.
- AA shows no AA-LCR score for this model; its long-context entry is MLCR-AA. Peer values on MLCR-AA and AA-Omniscience were not collected.
- No "GDPval" result as such. AA's knowledge-work evaluations here are named GDP.pdf and AA-Briefcase.

## 2. Token efficiency: does "more concise than earlier Qwen models" hold up?

### Takeaway
It depends on task length. On short single-question jobs, one controlled spot check on a Mac Studio found 28–38% fewer tokens than Qwen3.8-27B at matched effort levels. On AA's long, multi-step agentic index at xhigh it wrote 37% more output than Qwen3.8-27B and about 39% more per task than Flash-Next. On Plotly's agentic exam it used more total tokens than both Qwen3.8-27B and Qwen4-Max. The vendor claim names no baseline. The small-sample evidence supports it within a single round, and the agentic evidence does not support it across whole tasks.

### Cited Findings
- **Vendor claim (model card):** "Improved token efficiency: Qwen4 substantially lowers the overall cost of task completion. Tasks require fewer interaction rounds, and within each round, thinking is markedly more concise across all effort levels, with the levels now clearly better separated." The card also warns: "In multi-turn agentic tasks, lower reasoning effort does not always reduce overall task completion time … it can also lead to insufficient analysis, more failures, and repeated retries, which may increase total latency and token consumption." — [Qwen model card](https://huggingface.co/Qwen/Qwen4-35B-A3B)
- **Vendor-adjacent, Vercel changelog (3 Dec):** "Thinking is more concise than in earlier Qwen models, so tasks finish in fewer tokens." — [Vercel](https://vercel.com/changelog/qwen4-35b-a3b-now-available-on-ai-gateway)
- **Independent, controlled, AA at xhigh:**
  - Total index output: 175M for Qwen4-35B against 128M for Qwen3.8-27B ([Novel Cognition, citing AA](https://qwen4.novcog.us.com/)).
  - Per task: 205k for Qwen4-35B against 148k for Flash-Next, 171k for Qwen3.8 Max 0902 and 105k for Qwen4-Max ([BenchLeader, AA data as of 5 Dec](https://www.benchleader.com/leaderboards/tokens-per-task)).
  - The New Stack's reading: "whatever gains Alibaba has made over previous generations, the new model remains particularly verbose relative to its peers when operating at its highest reasoning setting." ([The New Stack](https://thenewstack.io/alibaba-qwen4-open-weights/))
- **Self-reported but controlled spot check, Novel Cognition (Guerin Green, 4 Dec):**
  - Setting: one Mac Studio M3 Ultra, oMLX 0.8.5, the same twelve machine-scored jobs, two to four runs each. The site says it ran a 6-bit MLX build (48.7 GB) for Qwen4, and 4-bit builds for the comparison with Inkling 2 Mini.
  - "Qwen 4 wrote more than a third fewer tokens than Qwen3.8 27B at 'low' (7,724 against 12,394 per set of twelve jobs, thinking included) and about a quarter fewer at 'xhigh' (10,753 against 14,906…)".
  - "At xhigh it finished the set about 8 times as fast: 61 seconds against 510".
  - On effort separation: "Low and high, yes: 351 against 480 thinking tokens per answer. High and xhigh barely (538)."
  - Accuracy: Qwen3.8-27B got 48/48 at xhigh and 24/24 at low. Qwen4 got 47/48 at low, 47/48 at xhigh and 42/48 at its default "high", with "6 in 192 runs" real coding bugs against none in 120 for the rivals.
  - Against Inkling 2 Mini, both 4-bit at default settings: 10,530 vs 16,166 tokens (35% fewer) and 55 s vs 143 s; 46/48 vs 48/48 correct.
  - The author's caveat: "a quick spot check, not a benchmark". The site also found a bug in its own server that deleted text from the model's code output.
  - [Novel Cognition](https://qwen4.novcog.us.com/)
- **Independent, controlled, Plotly DataAnalyticsBench (4 Dec; via OpenRouter, "using the provider defaults"; one run):** whole-exam token totals were 14.2M for Qwen4-35B, 12.7M for Qwen 3.8 27B, 9.0M for Qwen4 Max and 15.2M for Hy4 flash. The column is "Tokens (whole exam)" and does not separate input from output. — [Plotly leaderboard](https://plotly.com/blog/introducing-dataanalyticsbench/)
- **Independent, LMArena Agent Arena (published 4 Dec):** the median output tokens per task for Qwen4-35B-A3B is 83,177.5. Comparable Qwen3.8 values were not captured. — [LMArena dataset](https://huggingface.co/datasets/lmarena-ai/leaderboard-dataset/viewer/agent/latest)
- **Self-reported, r/LocalLLaMA user BOOTY_POPPN_THIZZLES:**
  - Setting: RTX 3090 with 64 GB RAM, a 24-turn agentic bug-fix task in the same repo with the same prompt.
  - Qwen4 at UD-Q4_K_XL passed "4 of 5 hidden tests in 2.3 minutes, 11.9k output tokens", holding 103.8 tok/s at 38K context.
  - Flash-Next at IQ3_XXS passed 1 test in 7.6 minutes with 22.5k output tokens at 75.4 tok/s.
  - Sources: the thread as mirrored in Korean ([AIwitness mirror](https://aiwitness.kr/community/1ycdxl0)) and summarised by Pillitteri ([Pillitteri, 4 Dec](https://pasqualepillitteri.it/en/news/39173/qwen4-35b-a3b-local-speed-vram-pc-mac)).
  - The same user reports that "On hard programming tasks Qwen4 thinks for 13,000-29,000 tokens before writing any code", so a 16,000-token cap cuts it off ([Pillitteri](https://pasqualepillitteri.it/en/news/39173/qwen4-35b-a3b-local-speed-vram-pc-mac)).
- **Self-reported, energy (u/trim-turner-shah via Thomas Wilde Tech):**
  - Setting: one MacBook Pro M5 Max with 128 GB, oMLX with MTP, 8-bit Qwen4 against 4-bit Flash-Next. The author calls the pair intentionally unmatched.
  - "Qwen4 (8-bit pack) costs 0.41 J/token against Flash-Next's 0.60-0.72 … at its default High thinking it generated roughly twice as many tokens, so the full 30-cell run cost about the same as Flash-Next (92.9 Wh vs 76.7-89.4). Faster per token does not mean cheaper per task; the thinking level is the power switch."
  - [Thomas Wilde Tech](https://thomaswildetech.com/software-development/ai-agents/hardware-comparison/qwen4-35b-a3b/)

### Inferences
- Vercel and the model card plausibly describe per-round thinking length. The Novel Cognition result agrees with that on short jobs. AA, Plotly and Agent Arena measure whole multi-turn tasks, where total output can still grow. Both statements can be true at once, and the video should state which one it is quoting.
- The "clearly better separated" claim only partly holds: low and high differ, while high and xhigh barely do (480 vs 538 thinking tokens per answer, single source).
- For local users the sharper result is the energy one. A per-token efficiency gain can be cancelled out by thinking roughly twice as long. Measure per task, not per token.

### Gaps
- No controlled, multi-task comparison against Flash-Next at matched effort. The 11.9k vs 22.5k result is a single task on one machine, at different quantizations.
- No AA measurement at high or low effort, which is where Qwen says the separation shows.
- Plotly's token column does not separate input from output.

## 3. Long context: does recall hold at 128K, 256K, 512K and 1M?

### Takeaway
Simple needle-retrieval tests pass at 1M on consumer hardware: 8/8 needles at 1.02M on one RTX 4090, and 6/6 single passkeys on a DGX Spark. One run at 508K recalled only 4/8 and 7/8 needles. No one has yet published harder independent long-context tests for Qwen4 (MRCR, RULER's multi-key tasks, Fiction.LiveBench, LongBench v2, NoLiMa, AA-LCR). AA's medical long-context reasoning test scored 5.6%. The earlier Qwen3.5-35B-A3B hybrid shows what harder tests can reveal: it held simple recall but degraded on multi-needle tests beyond 256K.

### Cited Findings
- **Self-reported, engine developer test, Xolotl (Indras-Mirror):**
  - Setting, measured 5 Dec: RTX 4090 alone, own "XQ" quantization with the n-gram table at IQ4_NL streamed from disk, int8 KV cache, 32K cache cells resident in VRAM, "8 needles placed from 2 % to 98 % deep, thinking off", greedy decoding.
  - Needles recalled: 8/8 at 7K, 30K, 127K and 254K; "4/8, 7/8 (two runs)" at 508K; 8/8 at 1.02M.
  - Speed at 1.02M: prefill 4,456 tok/s, taking 229 s; decode 124 tok/s.
  - "The K/V costs ~11 GB of RAM at 1M (int8; only the 10 sparse-attention layers keep one). At 508K the needle 2 % deep was sometimes left out of the answer."
  - The v2 file on 6 Dec reports "8/8 each" at 128K, 256K, 512K and 1.02M, decoding at 181, 159, 147 and 126 tok/s respectively.
  - [Xolotl QWEN4.md](https://github.com/Indras-Mirror/Xolotl/blob/main/docs/QWEN4.md)
- **Self-reported, EXL3 quant uploader murphy01242 (undated card, read 6 Dec):**
  - Setting: NVIDIA GB10 (DGX Spark), 8-bit keys and 4-bit values in the KV cache.
  - "35%-depth passkey across 16K / 64K / 128K / 256K / 512K / 1M: 6/6 PASS".
  - At 1M: prefill 2,223 tok/s (449.9 s), decode 45.46 tok/s, about 29.49 GiB of memory in total.
  - This is one needle at one depth, a weak test.
  - [HF card](https://huggingface.co/murphy01242/Qwen4-35B-A3B-EXL3-4.08bpw-hq-ng4)
- **Self-reported benchmark suite, SparkQwen (measured 4 Dec):** setting was one DGX Spark at low reasoning effort and temperature 0. "2-hop Needles (16K–128K, 24 queries)" scored 24/24 on all five engine and quantization configurations tested. — [Enntity/sparkqwen](http://github.com/Enntity/sparkqwen)
- **Partner, Unsloth quantization test (4 Dec):**
  - Setting: a RULER-style set of needle retrieval and variable tracking, thinking off, greedy, run at 32K, 64K and 128K only.
  - "`UD-Q8_K_XL` scores 1.000 at all three lengths". Every other quant tested at 128K scores 0.980 to 1.000. Only UD-IQ1_S is clearly lower when pooled (0.983).
  - [Unsloth](https://unsloth.ai/docs/models/qwen4)
- **Independent, controlled, AA (read 6 Dec, xhigh):** MLCR-AA (Medical Long Context Reasoning) scored 5.6%, which BenchLeader ranks #176 ([AA](https://artificialanalysis.ai/models/qwen4-35b-a3b); [BenchLeader](https://www.benchleader.com/models/qwen4-35b-a3b)). LiveBench 2.0 "Long Agentic" scored 24.7% (rank 30 of 44, labelled "max effort") ([llmbench](https://llmbench.site/models/qwen4-35b-a3b/)).
- **Self-reported, r/LocalLLaMA user dickofthebuttt (via Pillitteri):** "With the full one million token context, dickofthebuttt waits 22 minutes and 49 seconds on an Nvidia Spark before the first word, then generates at 22 tokens per second." — [Pillitteri](https://pasqualepillitteri.it/en/news/39173/qwen4-35b-a3b-local-speed-vram-pc-mac)
- **Earlier-hybrid baseline, not Qwen4. Independent, controlled, arXiv 2611.04313 (Nov 2026):**
  - Setting: Qwen3.5-35B-A3B, which has the same 10-of-40 full-attention layout but a native 256K window and YaRN factor 4 beyond that; dense attention; one H200.
  - RULER-5 (five harder RULER tasks): 85.7 at 256K, 84.4 at 512K, 73.2 at 1M.
  - MRCR-8 (eight-needle multi-round recall): 0.846 at 128K, 0.655 at 256K, 0.564 at 512K.
  - LongBench-v2 overall: 64.7.
  - [arXiv](https://arxiv.org/html/2611.04313)

### Inferences
- The architecture claim of cheap KV memory at 1M is well supported. The recall claim is supported only for easy retrieval. The 508K miss in one run, and the earlier hybrid's MRCR drop from 0.846 to 0.564 between 128K and 512K, are reasons to say "recall on simple needle tests holds to 1M; harder long-context reasoning is untested."
- Prefill time is the practical limit at 1M on consumer hardware. Self-reported times range from 229 s on a 4090 with a custom engine to about 23 minutes on a DGX Spark.

### Gaps
- No Qwen4 results on Fiction.LiveBench, MRCR, full RULER, NoLiMa, LongBench v2 or AA-LCR as of 6 Dec.
- No head-to-head comparison at matched lengths against a full-attention model or against Flash-Next.

## 4. Memory and speed when running it locally

### Takeaway
Two things are confirmed. The KV cache is small, about 5 GiB at 8 bits for 512K tokens, which matches the model card's 10-layer KV design. The file size has a floor near 20 GiB because the 11.5 GB n-gram table is not quantized below IQ4_NL. Decode speed depends more on the engine and on where the experts sit than on the GPU. On one RTX 3090, user reports range from about 33 to 150 tok/s depending on settings. MTP speculative decoding adds about 1.2–1.3× on code and much less on prose.

### Cited Findings
- **Self-reported, Mykola Aleksandrov (5 Dec):**
  - Setting: RTX 5090 32 GB, 128 GB DDR5, Windows 11, llama.cpp b12977, UD-Q4_K_XL (33.8 GiB).
  - At 32K context with MTP (n-max 3): "conversation 140 / structured 182 / prose 133 tok/s decode, ~6,400 tok/s prefill".
  - At 512K: "KV for half a million tokens is only about 5 GiB in q8 and ~10 GiB in f16"; "at 512K the all-GPU configs are not slow - they are dead".
  - The best 512K configuration (`--n-cpu-moe 20 --load-mode none`) decodes at 72.5 / 80.0 / 65.6 tok/s with 3,212 tok/s prefill, and loads in about 10 s.
  - On the load-mode flag: "Same weights, same split, one flag: +21% average decode and nearly double the prefill."
  - On variance: "read every table in this article as ±10% box state".
  - Quant sizes in GiB: UD-IQ1_S 19.8, UD-Q2_K_XL 25.8, UD-Q3_K_XL 28.8, UD-IQ4_XS 29.8, UD-Q4_K_XL 33.8, UD-Q6_K_XL 48.6, Q8_0 55.9, BF16 105.1.
  - "Even IQ1_S is ~20 GiB, because the n-gram embedding table refuses to shrink."
  - Same box with Flash-Next on the Basalt engine: about 170 tok/s sustained in 170K-token agent sessions and 9,000–10,000 tok/s prefill.
  - [Aleksandrov](https://www.mykolaaleksandrov.dev/posts/2026/12/running-qwen4-35b-a3b-locally/)
- **Partner, Unsloth (updated 4 Dec): why the floor is high.**
  - The n-gram table ("engram") is IQ4_NL at 11.52 GB for every quant from UD-IQ1_S up to UD-Q4_K_XL; Q5_1 at 15.36 GB for the Q5 quants; Q8_0 at 21.76 GB for Q6 and Q8; BF16 at 40.96 GB.
  - UD-IQ1_S: 7.6 GB of MoE weights, 21.3 GB download, 9.8 GB resident with the table on disk.
  - UD-Q4_K_M: 35.2 GB download, 23.7 GB resident with the table on disk, plus the 11.5 GB table. This matches the brief's "23.66 GB + 11.52 GB" split, though I did not see the exact 23.66 figure.
  - "Unsloth auto moves the engram to SSD, reducing 30% of VRAM usage".
  - [Unsloth](https://unsloth.ai/docs/models/qwen4)
- **Partner, Unsloth quantization quality.** Setting: 300 questions from GSM8K, MATH-500, CRUXEval-O and MMLU-Pro, four samples each, thinking on; speed from llama-bench on one B200 with the table on CPU.
  - BF16 scores 95.3%, UD-IQ4_XS 95.2%, UD-Q4_K_XL 95.0%, UD-IQ1_S 89.6%.
  - Decode (tg128) ranges from 152.5 to 172.3 tok/s across quants.
  - Small quants "sometimes loop"; Unsloth recommends `min_p=0.01` and `presence_penalty=1.5` for them.
  - [Unsloth](https://unsloth.ai/docs/models/qwen4)
- **Partner, Unsloth MTP table.** Setting: UD-Q4_K_XL, greedy, thinking off, mainline llama.cpp.
  - RTX 5090: 174.9 code / 168.6 prose with no draft; 224.0 (1.28×) and 205.3 (1.22×) at n-max 1; 221.2 (1.27×) and 174.9 (1.04×) at n-max 3.
  - M5 Max 128 GB: 91.2 with no draft; 118.5 (1.30×) and 111.1 (1.22×) at n-max 1.
  - RTX Spark: 62.8 with no draft; up to 84.9 (1.35×) on code at n-max 3.
  - Draft acceptance: "about 0.89 at `--spec-draft-n-max 1`, 0.68 at 2 and 0.48-0.51 at 3"; "Depth 3 and 4 were slower than depth 2".
  - With expert caching: on 24 GB, "131-138 (2x faster)" vs 69–72 without; on 8 GB, 95 vs 53. Per lifeidle, the 8 GB figure used 128 GB of system RAM.
  - MLX 4-bit (34.0 GB, text only, no MTP) on M5 Max, mlx 0.32.5: 75 tok/s decode, 2,711 tok/s prefill and 35.0 GB peak memory at a 512-token prompt.
  - [Unsloth](https://unsloth.ai/docs/models/qwen4)
- **Partner, Hugging Face blog (4 Dec).** Setting: BF16 weights on one H200 141 GB, NVFP4 KV cache, MTP with 2 draft tokens.
  - vLLM: "a single request generates ~330 tokens per second (~90 ms to first token), and the server sustains ~2,660 output tokens per second across 64 concurrent requests".
  - SGLang: about 260 tok/s (about 80 ms to first token) and about 2,180 tok/s at 64 concurrent.
  - llama.cpp MTP: "generation speed increased 22% on an Apple Silicon M5 with the Q4 quant" with 3 draft tokens.
  - The H100 appears only as an FP8 SageMaker recipe on one H100 80 GB, with no throughput numbers.
  - [HF blog](https://huggingface.co/blog/qwen4)
- **Self-reported, r/LocalLLaMA testing thread** (Pillitteri, 4 Dec: "The speeds are self-reported by individual Reddit users, and nobody has reproduced them under controlled conditions.")
  - RTX 2070 Super 8 GB with 32 GB RAM, IQ4_XS, 32K context: 40 tok/s (user Icy_Computer_9107). The mirrored post gives stock llama.cpp master, CUDA 13.2, UD-IQ4_XS ("20.5 GB weights + 11.5 GB engram"), 408 tok/s prompt processing and 7.4 GB of 8 GB VRAM used, with `-ncmoe 40 --moe-cache-mib 2560` and MTP n-max 1 ([AIwitness mirror](https://aiwitness.kr/community/1ycdxl0)).
  - 24 GB MacBook Air M5, 3-bit in oMLX with the table on SSD, 24K context: 45–50 tok/s, "dropping to about 35 after 20-30 minutes because of heat" (user pikadhu).
  - RTX 3090 (user Cpt_Jacket_Hardness): 32.7 tok/s without expert caching, 54 with automatic settings, 98.5 with a 14 GB cache.
  - Same 3090 class (user zeden1337): 62 tok/s under Ollama (Q4_K_M, 56% of the model on GPU) vs 150 under Unsloth (IQ4_XS, all on GPU). Different files.
  - RTX 4090 (user oneness-harmonics): MTP takes it from 123 to 158 tok/s.
  - M5 Max 128 GB: over 100 tok/s. M5 Ultra 96 GB: about 170 (user brool).
  - [Pillitteri](https://pasqualepillitteri.it/en/news/39173/qwen4-35b-a3b-local-speed-vram-pc-mac)
- **Self-reported, KV-cache scaling (conflicting):** user enricof64, on two 16 GB RTX 5060 Ti cards, "measures about 0.8 GB for every 32,000 tokens with the cache compressed to 8 bits" ([Pillitteri](https://pasqualepillitteri.it/en/news/39173/qwen4-35b-a3b-local-speed-vram-pc-mac)). That implies roughly 13 GB at 512K, against about 5 GiB from Aleksandrov and about 11 GB at 1M from Xolotl ([Xolotl](https://github.com/Indras-Mirror/Xolotl/blob/main/docs/QWEN4.md)).
- **Partner/engine documentation, vLLM recipe (read 6 Dec):**
  - "Native NVFP4 K/V cache, about 3.6x smaller than BF16 K/V"; the model is "trained with quantization-aware training" for it.
  - "GPU-resident weights take 39.7 GB (FP8) or 72.7 GB (BF16)".
  - "Host memory: 20.5 GB (FP8) or 41 GB (BF16) for the N-gram table, which is offloaded to host RAM by default".
  - [vLLM recipe](https://recipes.vllm.ai/Qwen/Qwen4-35B-A3B)
- **Self-reported, other notable rows:**
  - lifeidle's own test: RTX 5090 Laptop 24 GB, llama.cpp b12973, UD-IQ4_XS, MTP depth 1, Q8 KV, 32K context. Decode up to 157.3 tok/s; "MTP off -> on (code low)" goes from 121.3 to 148.6 (+22.5%); 20,960 of 24,463 MiB VRAM used ([lifeidle BENCHMARKS](https://github.com/lifeidle/Qwen4-35B-A3B-Benchmarks/blob/main/BENCHMARKS.en.md)).
  - lifeidle's engine table: llama.cpp 109.6 vs FreeToken 198.0 tok/s on a 3090; Basalt NVFP4 351 conversation / 439 structured on an RTX 5090 (unmerged PR); TokenSpeed 673 tok/s per user on MI355X ([lifeidle README](https://raw.githubusercontent.com/lifeidle/Qwen4-35B-A3B-Benchmarks/main/README.md)).
  - RTX 4090 on Strata with all 10,240 experts VRAM-resident (13.2 GiB): 257.5 tok/s with MTP. H200 under vLLM, FP8 with MTP-3: 354 tok/s single-stream and 1,642 aggregate at 8 concurrent, against 50 / 329 for Qwen3.8-27B on the same card and harness (u/RobertVanZandt) ([Thomas Wilde Tech](https://thomaswildetech.com/software-development/ai-agents/hardware-comparison/qwen4-35b-a3b/)).

### Inferences
- **KV-cache arithmetic** (my calculation from the model card's 10 sparse-attention layers × 2 KV heads × 256 dimensions × 2 for K and V = 10,240 values per token): about 10 KB per token at 8 bits. That gives about 5.0 GiB at 512K and about 10.7 GB at 1M, doubling at f16. This agrees with Aleksandrov and Xolotl. The enricof64 figure probably includes compute buffers or other allocations, which is unverified.
- The "1-bit file is 20 GiB" story is simple arithmetic. The 11.5 GB table is more than half of the 21.3 GB UD-IQ1_S download, and it stays at IQ4_NL whatever the quant level.
- The MTP speed-up is workload-dependent: about 1.2–1.4× on code, and close to 1.0× on prose at deeper draft depths. Quote "about 1.3× on code" rather than a flat 1.3×.

### Gaps
- No controlled cross-hardware benchmark (same engine, quant, prompt and context) beyond Unsloth's three-device MTP table and its single-B200 quant table.
- No measured Ollama speed table, per lifeidle.
- The enricof64 KV figure is unexplained.

## 5. Serving caveats that come from the architecture

### Takeaway
The hybrid linear-attention design makes prefix caching harder. vLLM needs a special "align" mode for the Gated DeltaNet state, and its general hybrid-model prefix-caching bugs (open since mid-2026) can silently drop cache hits to zero. LMCache does not support the hybrid layers, according to Hugging Face. Engine support is real but days old: llama.cpp mainline, dedicated vLLM and SGLang Docker images, oMLX, and MLX through a patch. MTP-related llama.cpp bugs were both fixed and still open during launch week. The reference tokenizer needs `trust_remote_code=True`, and token IDs differ from the Jinja-template fallback.

### Cited Findings
- **Prefix caching, vLLM documentation:**
  - The vLLM recipe enables `--enable-prefix-caching` ([vLLM recipe](https://recipes.vllm.ai/Qwen/Qwen4-35B-A3B)).
  - The vLLM-Ascend Qwen4 tutorial: "Automatic prefix caching is experimental. For the A2 series colocated deployment, enable it with `--enable-prefix-caching --mamba-cache-mode align`" ([vLLM-Ascend tutorial](https://github.com/vllm-project/vllm-ascend/blob/main/docs/source/tutorials/models/Qwen4-35B-A3B.md)).
- **Prefix caching, general hybrid-model issues (open; measured on other hybrids, not Qwen4):**
  - vLLM #45238 (Qwen3.5 GDN family): "`mamba_cache_mode="align"` — the only prefix-caching mode these models support … — retains, per request, only the Mamba state checkpoint at the last block boundary before the prompt ends". When that checkpoint lands in request-unique tokens, reuse "drops to exactly 0%". A later re-measurement on current main shows a smaller effect, 54.0% vs 25.5% hits and about 22% higher time to first token ([vLLM #45238](https://github.com/vllm-project/vllm/issues/45238)).
  - vLLM #53749: "Prefix caching registers whole blocks only, so a shared prefix shorter than one block is structurally uncacheable". Hybrid checkpoints auto-select attention blocks of 2,096 or 1,920 tokens ([vLLM #53749](https://github.com/vllm-project/vllm/issues/53749)).
- **LMCache:** Hugging Face's SageMaker recipe runs "with LMCache disabled as the hybrid attention layers of Qwen4-35B-A3B aren't supported by it" (`HF_ENABLE_LMCACHE=0`) ([HF blog](https://huggingface.co/blog/qwen4)). **Unresolved:** the vLLM recipe builder still lists LMCache among its KV-offload options ([vLLM recipe](https://recipes.vllm.ai/Qwen/Qwen4-35B-A3B)).
- **Engine support:**
  - Model card: "compatible with Hugging Face Transformers, vLLM, SGLang, TokenSpeed". For local use it lists "llama.cpp, ollama, unsloth, mlx-vlm, and LiteRT-LM" ([model card](https://huggingface.co/Qwen/Qwen4-35B-A3B)).
  - HF blog: "mlx-lm support for the language model is on its way to the official repository"; oMLX "uses custom Metal kernels for QSA and the gated residual … MTP and PLE offloading to SSD"; vLLM and SGLang use "dedicated `qwen4` images" ([HF blog](https://huggingface.co/blog/qwen4)).
  - Unsloth: llama.cpp support starts at PR #33626. Its MLX quant requires `patch_qwen4_moe()` and is "text only (no vision encoder and no MTP head)" ([Unsloth](https://unsloth.ai/docs/models/qwen4)).
  - lifeidle (4 Dec): Basalt and Strata had only unmerged PRs at that point; Basalt runs on Blackwell only; Ollama had day-zero support but no public size or speed data ([lifeidle README](https://raw.githubusercontent.com/lifeidle/Qwen4-35B-A3B-Benchmarks/main/README.md)).
  - vLLM on DGX Spark: "NVFP4 K/V cache is not supported on SM121; the command uses FP8 instead". The first start can exceed the 600 s ready timeout ([vLLM recipe](https://recipes.vllm.ai/Qwen/Qwen4-35B-A3B)).
- **Launch-week llama.cpp bugs:**
  - #33723 (opened 4 Dec, closed): the MTP hidden norm was applied per stream instead of globally. It was fixed by commit 0a06981 on 5 Dec: "Target output is unchanged. Draft acceptance improves". The reporter measured pos-1 acceptance rising from 61.4% to 70.2% and accepted tokens per round from 2.73 to 3.00 (+10%). No GGUF re-conversion is needed. ([issue #33723](https://github.com/ggml-org/llama.cpp/issues/33723); [commit](https://github.com/ggml-org/llama.cpp/commit/0a069810e605f3d5486bfea489164dba46647614))
  - #33673 (opened 4 Dec, open): CUDA illegal memory access with MTP draft depth ≥2 and two slots, "6 crashes out of 6 runs". Workarounds are `--spec-draft-n-max 1`, `--parallel 1` or disabling CUDA graphs. ([issue #33673](https://github.com/ggml-org/llama.cpp/issues/33673))
  - #33763: Vulkan on an Intel integrated GPU returns empty output after a prompt of about 23K tokens ([issue #33763](https://github.com/ggml-org/llama.cpp/issues/33763)).
  - #33789: Windows crash on longer Chinese prompts with UD-Q3_K_XL ([issue #33789](https://github.com/ggml-org/llama.cpp/issues/33789)).
- **API and flag pitfalls:**
  - vLLM: "`none` (not `off`) disables thinking" ([vLLM recipe](https://recipes.vllm.ai/Qwen/Qwen4-35B-A3B)).
  - u/RobertVanZandt: sending `enable_thinking: false` together with `reasoning_effort` returns HTTP 400, and "medium" is not accepted ([Thomas Wilde Tech](https://thomaswildetech.com/software-development/ai-agents/hardware-comparison/qwen4-35b-a3b/)).
  - llama.cpp: putting `reasoning_effort` inside `chat_template_kwargs` returns HTTP 500 ([lifeidle README](https://raw.githubusercontent.com/lifeidle/Qwen4-35B-A3B-Benchmarks/main/README.md)).
  - mmap: "reading via mmap without `--lazy-mode on` halved prompt reading speed" ([Pillitteri](https://pasqualepillitteri.it/en/news/39173/qwen4-35b-a3b-local-speed-vram-pc-mac)).
  - Table placement: "Keep the GGUF on NVMe and leave `--ple-io` unset (Qwen4 reads PLE rows every token)" ([Xolotl README](https://raw.githubusercontent.com/Indras-Mirror/Xolotl/main/README.md)).
- **Tokenizer:** "The implementation additionally depends on `tiktoken`, and `trust_remote_code=True` is required when creating the tokenizer instance." The Jinja template in `tokenizer-compat/` is "for backward compatibility only … the resulting token IDs can be different, since the reference implementation distinguishes control tokens from regular tokens at the ID level." — [model card](https://huggingface.co/Qwen/Qwen4-35B-A3B)
- **Self-reported, concurrency limit (u/grumd):** setting was two modded RTX 3080 20 GB cards under vLLM. "Beyond ~10 parallel agents this behaves like a dense 35B — nearly every expert active, PCIe-saturated, the A3B saving gone". — [Thomas Wilde Tech](https://thomaswildetech.com/software-development/ai-agents/hardware-comparison/qwen4-35b-a3b/)

### Inferences
- Agentic workloads mostly re-read long contexts. AA counted 16.4B input tokens against 175M output across its index. Prefix-cache reliability on the hybrid layers therefore matters as much as decode speed, and it is the least mature part of the serving stack.
- The "3B active" advantage is a single-user or low-concurrency advantage. Under many parallel agents the experts all fire and memory bandwidth becomes the limit. That rests on one self-report.

### Gaps
- No Qwen4-specific measurement of prefix-cache hit rates in vLLM, SGLang or llama.cpp.
- Not established whether LMCache works with the vLLM recipe, given the conflicting signals.
- No first-party TokenSpeed benchmark beyond an AMD PR row.

## 6. Other independent results, and which of Qwen's own chart numbers have been reproduced

### Takeaway
Independent agentic results put it near the much larger Qwen models for a small fraction of the cost: Plotly 34/43 vs Qwen4 Max's 35, and Agent Arena 1,087 vs Qwen3.8-Max's 1,088. On absolute accuracy it sits in the lower half of both boards: 48th of 65 on Plotly, 46th of 78 overall on Agent Arena. Only 4 of the 12 panels on Qwen's launch chart come from an independent lab, all of them AA's, and Qwen cites them directly from AA, so they are not separate reproductions. On those 4 it trails Flash-Next on both coding tests. No independent re-run of Qwen4's GPQA (86.9) exists. The brief's "57.1" agentic coding index score belongs to GPT-6 Luna; Qwen4's is 57.2 on 4 Dec and 57.5 on 6 Dec.

### Cited Findings
- **Independent, controlled, Plotly DataAnalyticsBench (4 Dec):**
  - Setting: via OpenRouter, provider defaults, a single run, private exam, answers graded by a Claude Sonnet 5 judge at temperature 0.
  - "passed 34 (79%, a C) for $0.15, with a median of 15 seconds a question. That's one point behind Qwen4 Max, Alibaba's flagship, for a fifteenth of the cost and in under half the time."
  - Against Qwen 3.8 27B: "it didn't beat Qwen 3.8 27B, which scored 38 to its 34, but it was three and a half times as fast and about a tenth of the cost."
  - Rank: "ties it for 48th of the 65 models".
  - Breakdown: data quality 1/3, hidden patterns 1/5, analytics 18/20, ambiguous questions 5/5, impossible requests 5/5.
  - Not on Plotly's cost-accuracy frontier: GPT-6 Luna scored 38 for $0.13 and Hy4 flash 39 for $0.13.
  - Noise: "scores moved by up to three points between runs".
  - [Plotly](https://plotly.com/blog/qwen4-35b-a3b-plotly-data-analytics-bench/)
- **Independent, LMArena Agent Arena (published 4 Dec; reported by OrcaRouter 5 Dec):**
  - "1,087 … eleventh among open-weight entries and forty-sixth overall, computed from roughly 4,500 real agentic sessions … Qwen3.8-Max at 1,088 … $1.67 in median cost per task against $0.10 for the 35B."
  - Sub-indexes: work 1,105 (#36), coding 1,120 (#37), steering 1,094 (#38).
  - [OrcaRouter](https://www.orcarouter.ai/blog/qwen4-35b-a3b-agent-arena-debut)
  - The raw dataset: 4,502 sessions, 94,797 observations, score −0.0135 (95% CI −0.044 to +0.017), median cost per task $0.0992 ([LMArena dataset](https://huggingface.co/datasets/lmarena-ai/leaderboard-dataset/viewer/agent/latest)).
- **Independent, LMArena WebDev (published 4 Dec):** 1,563.2 (CI 1,543.9–1,582.5), rank 56, 1,017 votes. — [LMArena dataset](https://huggingface.co/datasets/lmarena-ai/leaderboard-dataset/viewer/webdev/latest)
- **Aggregator with imputation, ai-leaderboard.dev Agentic Coding Index:**
  - Read 6 Dec: Qwen4 35B A3B 57.5; GPT-6 Luna (max) 57.1; Qwen3.8 Flash Next 60.8; Qwen3.8 27B 45.2; Inkling 2 Mini 44.7.
  - "Missing evaluations are imputed via Logit-Transformed Correlation-Weighted Linear Equating", and the highest-weighted input, DeepSWE (15%), is vendor-reported for Qwen4 ([ai-leaderboard.dev](https://www.ai-leaderboard.dev/)).
  - Tiwen News on 4 Dec reported "57.2 to 57.1" against GPT-6 Luna ([Tiwen](https://tiwen.com/news/en/tech/qwen4-35b-gpt-luna-agentic-coding.html)).
- **Aggregators of AA data:**
  - SiliconReport, read 6 Dec: 24.7 intelligence (#36 of 74), 224.7 tok/s (#12 of 58), smarts per dollar 183.0 (#2 of 54) ([SiliconReport](https://www.siliconreport.com/benchmarks/models/qwen4-35b-a3b)).
  - BenchLeader, 5 Dec: BenchLeader Index 55.5 (#131 of 370). It also lists Design Arena Agentic at 1,208, and says "Not yet measured by Epoch AI, Vals AI, ARC Prize, Scale AI and SWE-bench" ([BenchLeader](https://www.benchleader.com/models/qwen4-35b-a3b)).
- **Independent, LiveBench 2.0, as listed by aggregators:** overall 61.1% (30 of 44), Reasoning 75.8%, Coding 77.8%, Data Analysis 74.2%, Long Agentic 24.7%. The label "max effort" does not match Qwen's effort names. — [llmbench](https://llmbench.site/models/qwen4-35b-a3b/), [BenchLeader](https://www.benchleader.com/models/qwen4-35b-a3b)
- **Vals AI:** not listed. The Vals Index updated on 3 Dec shows Qwen 4 Max at 61.66% (#14) and Inkling 2 Mini at 44.03%. — [Vals](https://www.vals.ai/benchmarks/vals_index)
- **Independent, community-run by Hugging Face** (shown on the model card's evaluation results), on the 29 dev tasks of the physical-engineering's-last-exam benchmark ("google/physical-engineerings-last-exam" on the card):
  - 24.8 with the "Codex 0.162.1 (reasoning effort high…), 6-hour limit per task. Mean of 3 runs".
  - 27.7 with "Harbor terminus-2 with a 150-turn cap … (not the leaderboard protocol)".
  - Both runs: "Community run by Hugging Face on HF Jobs sandboxes; model served via Inference Providers (akashml)".
  - [model card](https://huggingface.co/Qwen/Qwen4-35B-A3B)
- **Who produced each chart number:** the model card's footnote says "Terminal Bench 4.1, FrontierCode-AA 2.0, AA-Briefcase v1.1 and AutomationBench-AA: Scores are cited from Artificial Analysis. APEX-Agents v1.1: Scores are cited from the Mercor leaderboard. Work360: Our built-in benchmark" ([model card](https://huggingface.co/Qwen/Qwen4-35B-A3B)).
  - Metarix (4 Dec): "Only four of the twelve scores on Qwen's launch chart were measured by an independent lab". APEX-Agents: "Not yet: neither Qwen model is on the public board". DeepSWE, NL2Repo, HealthBench Professional, GPQA, Chartography and VideoIndex are vendor runs ([Metarix](https://metarix.io/qwen4-35b-a3b-benchmarks)).
  - AA's page matches the cited rows: TB 4.1 21.2%, FrontierCode 16.1%, AutomationBench 57.9%, Briefcase 1485 against the chart's 1486 ([AA](https://artificialanalysis.ai/models/qwen4-35b-a3b)).
  - On those AA rows it trails Flash-Next on Terminal-Bench (21.2 vs 24.2) and FrontierCode (16.1 vs 27.1), and leads on AutomationBench (57.9 vs 55.9) ([Unsloth's copy of the chart](https://unsloth.ai/docs/models/qwen4)).
- **GPQA:**
  - Qwen's chart gives both Qwen4-35B and Inkling 2 Mini 86.9. Thinking Machines' own card says 86.6%.
  - Frontier Log (4 Dec): "12 of the 18 audited rival figures match a reference score", one does not (Inkling's GPQA), and five have no reference ([Frontier Log](https://frontierlog.ai/stories/qwen4-35b-a3b-benchmark-audit)).
  - autotrust re-ran the released Inkling 2 Mini weights and got 80.8. Setting: "vLLM, thinking on (default `reasoning_effort` 0.9), temperature 0.9, max 32k tokens, one H200", 198 questions × 2 samples, with 42 answers truncated at 32k ([autotrust](https://huggingface.co/autotrust/inkling-2-mini-concise)).
  - canitrun.dev: "This is Qwen's run of a competitor's model, and no independent lab had reproduced it at time of writing" ([canitrun.dev](https://canitrun.dev/models/compare/qwen4-35b-a3b-vs-inkling-2-mini/)).
- **Self-reported quality A/B (u/RobertVanZandt):**
  - Setting: one H200, vLLM's official image, FP8 weights and MTP-3 for both models, about 640 questions.
  - Against Qwen3.8-27B: "parity on everyday questions (99.4% vs 98.8%) … about 3.5 points down on the hard lookup/fact/list tier (86.2% vs 89.7%)", and it abstains on live facts about twice as often.
  - [Thomas Wilde Tech](https://thomaswildetech.com/software-development/ai-agents/hardware-comparison/qwen4-35b-a3b/)

### Inferences
- "Independently reproduced" applies to none of Qwen's own runs. The four AA rows are independent measurements that Qwen quoted, not reproductions of Qwen's numbers. The rest are vendor-only as of 6 Dec.
- Independent results agree on near-parity with much larger Qwen models at a fraction of the cost. They also agree it does not beat the previous Qwen3.8-27B on Plotly's exam or on one H200 A/B, and does not beat Flash-Next on AA's index or AA's coding rows.
- The autotrust 80.8 is a re-run of Inkling 2 Mini, not of Qwen4. With 42 of 396 answers truncated at a 32k limit, it may understate Inkling. It shows that a rival's score on Qwen's chart could not be reproduced, not that Qwen's own score is wrong.

### Gaps
- No independent GPQA, DeepSWE, NL2Repo, HealthBench or VideoIndex run of Qwen4-35B-A3B.
- No Vals, Epoch, SWE-bench or ARC results yet.
- LiveBench's own page was not checked directly; its figures come via aggregators.

## 7. Real-world cost: what the token appetite means locally vs through an API

### Takeaway
Through the API the token appetite costs little: $0.55 per AA task, $0.15 per Plotly exam, $0.10 median per Agent Arena task. Most of AA's per-task cost appears to come from input tokens, not output. Locally the appetite costs time and energy. About 205k output tokens per AA-style task means roughly 24 to 98 minutes of decoding per task on consumer hardware, by my calculation. One energy test found the per-token saving cancelled by roughly twice the thinking.

### Cited Findings
- **Independent, controlled API cost:**
  - AA: $0.55 per task vs $3.27 for Qwen4-Max ([The New Stack](https://thenewstack.io/alibaba-qwen4-open-weights/)); price $0.06/$0.36 per million tokens with a 95% cache discount ([AA](https://artificialanalysis.ai/models/qwen4-35b-a3b)).
  - Plotly: "At $0.15 a run, Qwen4 35B A3B comes to about $9 per person per year at our rollout numbers" (1,000 people × 10 questions a day × 250 days); "the third cheapest of 65 models, against a median run of $3.16" ([Plotly](https://plotly.com/blog/qwen4-35b-a3b-plotly-data-analytics-bench/)).
  - Agent Arena: median $0.10 per task vs $1.67 for Qwen3.8-Max ([OrcaRouter](https://www.orcarouter.ai/blog/qwen4-35b-a3b-agent-arena-debut)).
- **Aggregator, OrcaRouter (4 Dec), comparing with Nemotron 3.5 Lightning on AA data:** "$0.55 versus $0.24 … The output price accounts for less than half of the gap … The other factor of two comes from how much it writes: 175 million output tokens … [vs] 77.8 million … The $0.55 per task is therefore a ceiling, not a tariff". — [OrcaRouter vs Nemotron](https://www.orcarouter.ai/blog/qwen-4-35b-a3b-vs-nemotron-3-5-lightning-30b-a3b)
- **Aggregator, OrcaRouter worked example for Qwen4-Max cache reads (4 Dec):** "A 500,000-token document read once costs $0.75 at full input rate. Read it again from cache and it costs $0.0375 … about $2.25 for the whole session" of forty questions. "Self-hosting wins on marginal cost and loses on utilisation." It was written before the open model had a listed price. — [OrcaRouter vs Qwen4-Max](https://www.orcarouter.ai/blog/qwen4-35b-a3b-vs-qwen-4)
- **Press, The New Stack:** "This is particularly relevant for developers running models on their own hardware, where they bear the computational cost directly." — [The New Stack](https://thenewstack.io/alibaba-qwen4-open-weights/)
- **Self-reported, energy:** 0.41 J/token, but the "full 30-cell run cost about the same as Flash-Next (92.9 Wh vs 76.7-89.4)" because of longer thinking. Setting: M5 Max, oMLX, 8-bit. — [Thomas Wilde Tech](https://thomaswildetech.com/software-development/ai-agents/hardware-comparison/qwen4-35b-a3b/)
- **Partner, server throughput:** "~2,660 output tokens per second across 64 concurrent requests" on one H200 under vLLM. — [HF blog](https://huggingface.co/blog/qwen4)

### Inferences (my arithmetic from the cited figures; none of these is a published measurement)
- **Output share of the API bill.** 205k output tokens × $0.36 per million is about $0.074, roughly 13% of AA's $0.55 per task. The rest is input and cache charges, consistent with AA's 16.4B input vs 175M output tokens. For API users, cache discounts and context length matter more than verbosity.
- **Same 40-question, 500K-token session on Qwen4-35B-A3B** (using OrcaRouter's scenario with AA's listed price and 95% cache discount): the first read costs about $0.03, and 39 cached re-reads at $0.003 per million cost about $0.06. That is about $0.09 of input against about $2.25 on Qwen4-Max, before output, which depends on effort.
- **Local decode time per AA-style task** (205k output tokens, single stream, decode only; prefill and tool time excluded):
  - RTX 5090 at 32K, ~140 tok/s: about 24 min.
  - RTX 5090 at 512K, 72.5 tok/s: about 47 min.
  - M5 Max with MLX 4-bit, 75 tok/s: about 46 min.
  - 24 GB MacBook Air, 45–50 tok/s: about 68–76 min, or about 98 min once throttled to 35 tok/s.
  - RTX 2070 Super, 40 tok/s: about 85 min.
  - Alibaba's API at 225 tok/s: 15.2 min (AA's own figure).
- **Energy per AA-style task** on the M5 Max at 0.41 J/token: 205k tokens is about 84 kJ, or about 23 Wh of chip energy.
- **Server scale:** at about 2,660 output tok/s, one H200 produces the output of roughly 47 AA-style xhigh tasks per hour, ignoring the much larger prefill load.
- For the script: through the API the verbosity is nearly free. Locally the same verbosity becomes waiting time, often several times the API's 15 minutes per task. Choosing "high" or "low" instead of "xhigh" is the main control, but no independent measurement yet shows how much it saves on long agentic tasks.

### Gaps
- No published end-to-end local cost per task including hardware amortisation and electricity.
- No measured per-task input-token figure for local agentic runs.
- No independent measurement of how much "high" or "low" effort cuts AA-style task cost.
- OrcaRouter's cache example is for Qwen4-Max. The Qwen4-35B-A3B version above is my extrapolation.
