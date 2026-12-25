# Kimi K3.1 Pro vs Claude: cost, tokens and time per finished task (evidence as of 30 Nov 2026)

Scope note on dates: Kimi K3.1 Pro's API launched on 23 October 2026; Moonshot released the open weights on 2 November 2026 ([Plotly](https://plotly.com/blog/kimi-k3-1-pro-plotly-data-analytics-bench/); [Artificial Analysis](https://artificialanalysis.ai/models/kimi-k3-1-pro)). Several of the most-cited measurements (Plotly, Bito's first post, AI for Mortals, Ruocco, KingBench) were run between 23 and 31 October on Moonshot's API, before the weights came out. They are still the latest published numbers for those tests as of 30 November, so they are included and dated. Every figure below came from a web page fetched or searched on 30 Nov 2026. None comes from memory.

List prices used by most studies (per million tokens):
- Kimi K3.1 Pro: $2.00 input, $10.00 output, $0.20 cached input, $2.00 five-minute cache write, $4.00 one-hour cache write. The Highspeed tier is $4 / $20, with cached input still $0.20 ([Kimi pricing page](https://www.kimi.ai/resources/kimi-k3-1-pro-pricing)). Default `reasoning_effort` is `max` (levels: low, high, max) ([Kimi pricing page](https://www.kimi.ai/resources/kimi-k3-1-pro-pricing)).
- Claude Opus 5.5: $4 input, $20 output, $0.20 cache hit (0.05x), $5 / $8 cache writes. Claude Sonnet 5.5: cache hit 0.05x of $2, which is $0.10. Claude Fable 5.1: cache hit $0.25 (0.025x). Fable 5.2: $0.20 ([Anthropic pricing](https://platform.claude.com/docs/en/about-claude/pricing)). Sonnet 5.5 is $2 / $10 with a $2.50 cache write ([Artificial Analysis comparison table](https://artificialanalysis.ai/models/comparisons/claude-sonnet-5-5-vs-gpt-oss-20b)).
- Claude defaults to medium effort in Claude Code / API defaults, while Kimi defaults to max ([OrcaRouter](https://www.orcarouter.ai/blog/kimi-k3-1-pro-vs-claude-opus-5-5); [Bito](https://bito.ai/blog/kimi-k3-1-pro-vs-claude-opus-sonnet/)).

---

## 1. Fireworks' study: τ³-Banking, CorporateBench, Big Finance, Legacy-Bench and routing

### Takeaway
Fireworks (which hosts Kimi and sells a model-routing product) found Kimi K3.1 Pro **cheaper per task than Opus 5.5 on three workloads**: corporate email research ($0.47 vs $2.80, with a higher score), financial research ($0.17 vs $0.91, same score) and web research ($0.27 vs $0.95, 1.2 points lower). It was **more expensive per success on banking support** ($1.51 vs $0.80 per resolution) because it read about 3x more input tokens. Its routing simulation shows the best value comes from pairing Kimi with Opus, which more than halved spending compared with Opus alone.

### Cited Findings
**Who and interest:** Fireworks published the study on 18 Nov 2026, using its 9 Nov 2026 snapshot of the "Specialized Intelligence Index" (21 practitioner-built leaderboards). K3.1 Pro ran on Fireworks at Fireworks list prices, while the comparison models ran on their providers' APIs on different dates. The post closes by promoting "Try K3.1 Pro on Fireworks" and "Fireworks Nexus" (an ensemble of open and closed models) — [Fireworks](https://fireworks.ai/blog/should-you-switch-your-agents-to-kimi-k3-1-pro). Its commercial interest points toward Kimi adoption, and especially toward multi-model routing.

**Sierra τ³-Banking (97 conversations, 3 runs for K3.1 Pro):**
- Resolution rate: K3.1 Pro 63.3% vs Opus 5.5 56.0% (13% relatively more) — [Fireworks](https://fireworks.ai/blog/should-you-switch-your-agents-to-kimi-k3-1-pro)
- 12 conversations were failed by at least 15 of 20 models. K3.1 Pro resolved an average of 5 of the 12, and no other model averaged more than 2 — [Fireworks](https://fireworks.ai/blog/should-you-switch-your-agents-to-kimi-k3-1-pro)
- K3.1 Pro averaged **22 knowledge-base lookups per conversation**, against 10–17 for the other models. Fireworks says the logs "do not establish that additional lookups caused the completion advantage" — [Fireworks](https://fireworks.ai/blog/should-you-switch-your-agents-to-kimi-k3-1-pro)
- K3.1 Pro "processes roughly three times as many input tokens per conversation as Opus, outweighing its lower token prices". Cost: **$1.51 per successful resolution vs Opus $0.80 (about 89% more)**, defined as total model spend, including failed attempts, divided by successes. Average execution time per attempt was "more than twice as long" — [Fireworks](https://fireworks.ai/blog/should-you-switch-your-agents-to-kimi-k3-1-pro)
- Precision versus K3: the share of account-changing tool calls with unrequested fields fell from 8.5% to 2.6% — [Fireworks](https://fireworks.ai/blog/should-you-switch-your-agents-to-kimi-k3-1-pro)

**Epiq CorporateBench (128 questions, email archives of 4 synthetic companies, partial credit):**
- K3.1 Pro 78.4 vs Opus 5.5 75.4, at **$0.47 vs $2.80 per task (83% lower)**. GPT-6.1 Sol scored 82.2 at $0.41 — [Fireworks](https://fireworks.ai/blog/should-you-switch-your-agents-to-kimi-k3-1-pro)
- Weakness: on 16 employee-history tasks (reporting lines, role start dates), K3.1 Pro averaged 78/100 vs GPT-6 Astra 96 and Sol 93. Its failure mode was concluding that an employee has no manager when no document explicitly names one — [Fireworks](https://fireworks.ai/blog/should-you-switch-your-agents-to-kimi-k3-1-pro)

**Rogo Big Finance Benchmark (139 questions, 3 trials each):**
- K3.1 Pro 48.2%, the same as Opus 5.5, at **$0.17 vs $0.91 per question (81% lower)**. GPT-6.1 Sol scored 52.0% at about $0.05 — [Fireworks](https://fireworks.ai/blog/should-you-switch-your-agents-to-kimi-k3-1-pro)

**Factory Legacy-Bench (97 tasks; COBOL, Fortran, Java 7):**
- K3.1 Pro completion was 62.5% vs K3's 54.3%, at 48% lower model cost than K3. The post gives **no Opus 5.5 cost or score for Legacy-Bench** — [Fireworks](https://fireworks.ai/blog/should-you-switch-your-agents-to-kimi-k3-1-pro)
- Routing with GPT-6 Astra sent 93 of 97 tasks to K3.1 Pro: **61 tasks completed for $43, against 56 for $235 with Astra alone** (about 82% less spending) — [Fireworks](https://fireworks.ai/blog/should-you-switch-your-agents-to-kimi-k3-1-pro)

**Parallel Search (web research):** K3.1 Pro 74.2 vs Opus 75.4, at $0.27 vs $0.95 per question (72% lower) — [Fireworks](https://fireworks.ai/blog/should-you-switch-your-agents-to-kimi-k3-1-pro)

**Other quality results with no cost attached:** On Surge AI's sudo L7, K3.1 Pro passed 16.7%, against 45.6% for Opus 5.5 and 50.6% for Sonnet 5.5. In 64% of Surge's attempts (256 tasks × 3), K3.1 Pro noticed a risk in its reasoning but neither fixed nor reported it. On Traversal ORCA it found the exact root cause in 32.9% of cases, against 44.3% for Opus 5 and 50.2% for GPT-6 Astra. On Letta FrontierMemory it scored 22% below K3, and on LAB: Contracts it fell from 8.3 to 3.0 — [Fireworks](https://fireworks.ai/blog/should-you-switch-your-agents-to-kimi-k3-1-pro)

**Routing simulation (461 tasks, 24 categories, each score point valued at $20, 2,000 resamples):**
- Kimi + Opus pairing: beat Opus alone in 99% of resamples and cost less in 100% of them, but beat K3.1 Pro alone in only 55%. The 90% interval ran from 7 points below to 8 points above K3.1 Pro alone — [Fireworks](https://fireworks.ai/blog/should-you-switch-your-agents-to-kimi-k3-1-pro)
- CorporateBench under the Kimi + Opus pairing: 7 categories went to Kimi, and Opus kept all 16 employee-history questions. The combined score was about 100/128, 11 points above Opus alone, and **spending fell from $358 to $100** — [Fireworks](https://fireworks.ai/blog/should-you-switch-your-agents-to-kimi-k3-1-pro)
- Banking: all three pairings routed all 97 conversations to K3.1 Pro. This raised banking spend relative to Opus and Sol, and lowered it relative to Astra — [Fireworks](https://fireworks.ai/blog/should-you-switch-your-agents-to-kimi-k3-1-pro)
- The Astra and Sol pairings scored above both of their constituent models in 98% and 89% of resamples. The "reported 53% and 65% savings use the $20 setting". Combined scores barely changed between $10 and $100 per point, but spending changed materially — [Fireworks](https://fireworks.ai/blog/should-you-switch-your-agents-to-kimi-k3-1-pro)
- Costs exclude judge and simulated-customer costs, and the execution-time differences reflect serving conditions as well as model behavior — [Fireworks](https://fireworks.ai/blog/should-you-switch-your-agents-to-kimi-k3-1-pro)

### Inferences
- My arithmetic on Fireworks' figures: per correct Big Finance answer, Kimi costs about $0.35 ($0.17 ÷ 0.482) and Opus about $1.89. Per CorporateBench point, Kimi costs about $0.60 per 100 points ($0.47 ÷ 0.784) and Opus about $3.71. These are clear Kimi wins per successful outcome on short, research-style tasks.
- The one loss, banking, is a long multi-turn tool conversation where Kimi read more (more lookups, about 3x input) and took more than twice as long. That pattern recurs in the coding studies below.
- Fireworks has a pro-Kimi, pro-routing interest, yet it published the unfavorable banking number prominently. That makes the banking result more credible, not less.

### Gaps
- Fireworks gives no absolute token counts (input, cached, output, reasoning) or per-attempt dollar figures for banking, only the ratio ("roughly three times as many input tokens") and $ per success.
- No Opus 5.5 cost or score for Legacy-Bench, and no Sonnet, Haiku or Fable comparison anywhere in the post.
- It is unclear which pairing the "53% and 65%" savings belong to. The text says the Opus pairing "cut model spending by more than half", so 53% is probably the Opus pairing, but the post does not state this.
- Fireworks' K3.1 Pro reasoning-effort setting and the comparison models' effort settings are not stated.

---

## 2. MindStudio / Cole Medin's 12-ticket game build ("Northstar")

### Takeaway
The original test is by YouTuber Cole Medin (video of 4 Nov 2026), not MindStudio, which wrote it up. Kimi finished 5 of 12 tickets in 44 hours for about $180 API-equivalent (about $36 per completed ticket). Claude, with Opus 5.5 planning and reviewing and Sonnet 5.5 building, finished 12 of 12 in about 14 hours for $255 (about $21 per ticket). The main failure mode was ignoring standing rules (e.g. a read-only PRD file), which triggered review rejections and rework loops.

### Cited Findings
- **Who:** MindStudio's post (5 Nov 2026, edited by Luis Chavez-Mattos, MindStudio Director of Product) describes "a controlled test" without naming the tester — [MindStudio](https://www.mindstudio.ai/blog/open-weight-models-vs-frontier-ai-coding). Video summaries identify it as Cole Medin's video "Kimi K3.1, Claude Opus 5.5 and GPT6 Astra: one game built…" (posted 4 Nov 2026, 18:34 long, [YouTube](https://www.youtube.com/watch?v=RYIV5E2Xq60)) — [Clarus summary](https://clarusapp.io/v/kimi-k3-1-claude-opus-5-5-and-gpt6-astra-one-game-built-colemedin-kbq961); [tldw.news](https://tldw.news/articles/open-models-aren-t-ready-for-long-coding-workflows-yet-1438). MindStudio sells an enterprise AI app platform (product ads are embedded in the post), so it has no obvious stake in Kimi vs Claude. Medin runs his own "AI software factory" workflow.
- **Setup:** three copies of the same harness (planning, implementation, review, play-testing, merge) with the same assets and rules. Claude used Opus 5.5 to plan and review and Sonnet 5.5 to build. GPT used GPT-6 Astra to plan and review and GPT-6.1 Sol to build. Kimi K3.1 Pro ran the whole process end to end — [MindStudio](https://www.mindstudio.ai/blog/open-weight-models-vs-frontier-ai-coding). The German summary calls the Kimi configuration "Kimi K3.1 Pro Max", suggesting max effort — [kiheute](https://kiheute.ch/cole-medin-vergleicht-kimi-k3-1-pro-mit-claude-und-gpt-6/)
- **Results:** Claude finished 12/12 in about 14 hours (about 1 hour per loop). GPT finished 11/12 in about 28 hours. Kimi finished 5/12 in 44 hours, "with multiple multi-hour stalls", and never built the between-raid upgrade shop — [MindStudio](https://www.mindstudio.ai/blog/open-weight-models-vs-frontier-ai-coding)
- **Dollar totals (API-equivalent; Medin ran on subscriptions):** Claude $255, GPT $635, Kimi $180. Per ticket: Claude about $21, GPT $63, Kimi "almost $36" — [Clarus summary](https://clarusapp.io/v/kimi-k3-1-claude-opus-5-5-and-gpt6-astra-one-game-built-colemedin-kbq961); [tldw.news](https://tldw.news/articles/open-models-aren-t-ready-for-long-coding-workflows-yet-1438)
- **Token counts:** only "tens of millions of tokens" across the test. No per-model input, output or cached breakdown is reported — [MindStudio](https://www.mindstudio.ai/blog/open-weight-models-vs-frontier-ai-coding); [Clarus](https://clarusapp.io/v/kimi-k3-1-claude-opus-5-5-and-gpt6-astra-one-game-built-colemedin-kbq961)
- **Failure modes:** "an inability to consistently follow standing project rules, things as basic as 'don't touch this read-only file'". Each violation "triggered a review rejection and another iteration cycle" — [MindStudio](https://www.mindstudio.ai/blog/open-weight-models-vs-frontier-ai-coding). The read-only file was the PRD. Kimi "handles granular edits but forgets rules… as scope grows". Medin quote: "It's all about the attention. It seems like open models aren't able to pay attention to all of the rules" — [Clarus](https://clarusapp.io/v/kimi-k3-1-claude-opus-5-5-and-gpt6-astra-one-game-built-colemedin-kbq961)
- **Human and manager-agent interventions:** Claude rarely needed them, GPT about one per ticket, Kimi "a couple of different ones per ticket". tldw.news says Claude needed help "only once total". Blind code review by a separate agent: Claude 8/10, GPT 7/10, Kimi 6/10 — [Clarus](https://clarusapp.io/v/kimi-k3-1-claude-opus-5-5-and-gpt6-astra-one-game-built-colemedin-kbq961); [tldw.news](https://tldw.news/articles/open-models-aren-t-ready-for-long-coding-workflows-yet-1438)
- **Hybrid result:** in a separate test, with Opus planning and reviewing and Kimi implementing, against Opus doing everything, results were "pretty equivalent", and Opus-for-everything cost "more than twice as much" on complicated tasks — [Clarus](https://clarusapp.io/v/kimi-k3-1-claude-opus-5-5-and-gpt6-astra-one-game-built-colemedin-kbq961)
- MindStudio's claim that Kimi's "total token spend exceeded what Claude used" — [MindStudio](https://www.mindstudio.ai/blog/open-weight-models-vs-frontier-ai-coding) — conflicts with the dollar totals in the summaries ($180 Kimi vs $255 Claude). Kimi cost more **per completed ticket**, not in total — [Clarus](https://clarusapp.io/v/kimi-k3-1-claude-opus-5-5-and-gpt6-astra-one-game-built-colemedin-kbq961).

### Inferences
- My arithmetic: wall-clock per completed ticket was about 8.8 hours for Kimi (44 ÷ 5) against about 1.2 hours for Claude (14 ÷ 12), roughly 7.5x.
- The comparison is not like-for-like on models. The "Claude" arm used Sonnet 5.5 for most implementation tokens, while Kimi did planning, review and implementation alone. The per-ticket gap mixes model quality with the benefit of a two-model setup.
- The cost penalty here comes from **retries and rework** (rule violations, then review rejections, then re-iteration), not from per-call verbosity.

### Gaps
- No per-model token breakdown or reasoning-effort setting is published in text form. The video itself was not transcribed here, so the figures rely on two independent video summaries, which agree with each other.
- A single run per setup, with no variance.

---

## 3. Plotly DataAnalyticsBench (43-question data analytics exam)

### Takeaway
On Plotly's exam, Kimi K3.1 Pro (42/43, $13.47) cost almost exactly the same as Opus 5.5 (41/43, $13.31), about $0.32 per correct answer each. That is more than Sonnet 5.5 (38/43, $7.30) and Haiku 5.5 (37/43, $0.38), and far less than Fable 5.1 (39/43, $31.49) or Fable 5.2 (43/43, $35.74). Kimi was the slowest of the group at 2.5 minutes median per question. Its cost came mostly from output and reasoning tokens.

### Cited Findings
- **Who:** Plotly (data-visualization and analytics vendor), built with researchers at Mila. Every model runs once through OpenRouter in the same harness. A Claude Sonnet 5 judge at temperature 0 grades with no partial credit. The questions are private. Plotly warns "treat a one- or two-question gap as close to a tie" — [Plotly](https://plotly.com/blog/introducing-dataanalyticsbench/). Plotly uses a Claude model as judge, but I found no commercial stake in Kimi vs Claude.
- **Full-results table (as of 28 Nov 2026):** score / cost per run (median per question) / total tokens / median and mean time per question — [Plotly](https://plotly.com/blog/introducing-dataanalyticsbench/)
  - Kimi K3.1 Pro: 42/43, $13.47 ($0.14), 19.0M tokens, 2.5 min / 4.8 min, 3 h 27 min total
  - Claude Opus 5.5: 41/43, $13.31 ($0.27), 9.3M, 27 s / 37 s
  - Claude Sonnet 5.5: 38/43, $7.30 ($0.14), 8.4M, 18 s / 30 s
  - Claude Haiku 5.5: 37/43, $0.38 ($0.007), 7.8M, 14 s / 21 s, 15 min total
  - Claude Fable 5.1: 39/43, $31.49 ($0.58), 9.0M, 27 s / 51 s, 36 min total
  - Claude Fable 5.2 (released 9 Nov 2026): 43/43, $35.74 ($0.59), 10.1M, 40 s / 79 s, 56 min total
  - Tencent Hy4: 42/43, $2.11, 23.4M, 1.9 min / 4.1 min. GPT-6.1 Sol: 43/43, $2.61, 7.9M, 18 s / 30 s. Kimi K3: 35/43, $5.01, 6.6M, 43 s
- **Kimi token detail:** about 440,000 tokens read per question, 92% of them cached at a tenth of the price. About 16,500 written per question, 62% of it reasoning. **Output was $7.10 of the $13.47.** It made about 7.5 model calls per question, but about 73 tool calls on each hidden-pattern question against about 18 for GPT-6.1 Sol. It writes about 5x as much as K3 and 7x as much as Sol. Its token speed was ordinary (about 64 tok/s on OpenRouter on launch day). About 90% of its time went to waiting on the model and about 10% to running SQL — [Plotly Kimi deep dive](https://plotly.com/blog/kimi-k3-1-pro-plotly-data-analytics-bench/)
- **Prices used:** OpenRouter at $2.00 in / $10.00 out / $0.20 cached. Kimi was tested on its launch day, 23 Oct 2026 — [Plotly Kimi deep dive](https://plotly.com/blog/kimi-k3-1-pro-plotly-data-analytics-bench/)
- **Quality detail:** K3.1 Pro found all 5 hidden patterns and all 3 data-quality problems, where K3 found 0 and 1 — [Plotly Kimi deep dive](https://plotly.com/blog/kimi-k3-1-pro-plotly-data-analytics-bench/)
- **Plotly's verdict on open models:** "Closed models are still the most accurate, and usually the cheapest and fastest at a given score… Hy4 costs $2.11 a run against Kimi's $13.47" — [Plotly](https://plotly.com/blog/introducing-dataanalyticsbench/)

### Inferences
- My arithmetic, cost per correct answer: Kimi $0.32, Opus 5.5 $0.32, Sonnet 5.5 $0.19, Haiku 5.5 $0.010, Fable 5.1 $0.81, Fable 5.2 $0.83, GPT-6.1 Sol $0.06, Hy4 $0.05. Against Claude, Kimi ties Opus, loses to Sonnet and Haiku, and beats both Fables per correct answer.
- Kimi used about 2x the total tokens of Opus (19.0M vs 9.3M) at half the per-token price, which is why the bills match. The driver here is mostly **output and reasoning tokens plus many parallel tool calls**, not input. Caching was already 92%.

### Gaps
- Claude models' reasoning-effort settings and their cached, output and reasoning split are not reported in the table. Effort and provider-fallback settings were "not established in the retained method", per a secondary summary — [Kingy AI](https://kingy.ai/blog/kimi-k3-1-pro-vs-gpt-astra-sol-claude-fable-opus/).
- There is a single run per model and no error bars.

---

## 4. Bito, AI for Mortals, Artificial Analysis, Vals and other measurements

### Takeaway
The results split by task length and harness. On benchmark-style tasks (Artificial Analysis at max effort, Vals Terminal-Bench 4.0), Kimi costs about a third of Opus or Sonnet per task, and on Vals also per success. In long, multi-turn coding sessions inside real agents (Bito, KingBench, Medin), Kimi is as expensive as Opus or much more so, and it is slower and scores lower. In AI for Mortals' three builds, Kimi was far cheaper than Opus and Fable but ranked last on quality in all three.

### Cited Findings

#### Cross-study summary (all numbers from the sources cited in the bullets below)
| Study (who, date) | Task unit | Kimi K3.1 Pro | Claude comparison | Kimi cheaper per *successful* unit? |
|---|---|---|---|---|
| Fireworks τ³-Banking (18 Nov) | per successful resolution | $1.51, 63.3% | Opus $0.80, 56.0% | No |
| Fireworks CorporateBench | per task | $0.47, 78.4 | Opus $2.80, 75.4 | Yes |
| Fireworks Big Finance | per question | $0.17, 48.2% | Opus $0.91, 48.2% | Yes |
| Plotly (run 23 Oct, table 28 Nov) | per exam (43 Qs) | $13.47, 42/43, 2.5 min/Q | Opus $13.31, 41/43; Sonnet $7.30, 38/43; Haiku $0.38, 37/43; Fable 5.1 $31.49, 39/43 | Tie with Opus; no vs Sonnet and Haiku; yes vs Fable |
| Bito v1 (24 Oct) | per long session | $4.28, 71%, 28.2 min | Opus $5.42, 17.2 min (secondary) | Roughly a tie per score point |
| Bito v2 (updated 11 Nov) | per hard 5-turn / 20-turn session | $7.71 / $149.86; 60.3% / 54.8% | Opus $5.40 / $43.37; Sonnet $1.28 / $24.68 | No (large loss) |
| AI for Mortals (25 Oct) | per build (3 builds) | $35.31 total, ranked last in all 3 | Opus $276.48; Fable 5.1 $675.88 | Cheaper per build, but lowest quality |
| Cole Medin (4 Nov) | per completed ticket | ~$36, 5/12, 44 h | Opus+Sonnet ~$21, 12/12, 14 h | No |
| Artificial Analysis v5.0.2 (Nov) | per index task | $3.68, index 47, 33.3 min | Opus max $10.04, 59, 24.7 min; Sonnet max $10.02, 55, 30.9 min | Cheaper per task; lower score |
| Vals Terminal-Bench 4.0 (19 Nov) | per test | $4.57, 63.64%, 49 min | Opus $12.04, 65.15%, 64 min; Sonnet $10.75, 64.14%, 82 min; Fable 5.2 $14.56, 65.15% | Yes |
| KingBench 4 (YouTuber, ~25 Oct) | per 6-task run | ~$32, 5.37/10 | Opus $46+, 5.78; Haiku 5.5 ~$7.40, 5.42 | Cheaper than Opus; no vs Haiku |

#### Bito (AI code-review vendor; two posts)
- **Post 1 (24 Oct 2026, K3.1 Pro vs K3, run inside Claude Code with default settings, 8 long and 16 short sessions, Claude Opus 5.5 as judge, about 3 points of session noise):** K3.1 Pro scored 72% overall, 71% on long sessions, **$4.28 and 28.2 minutes per long session**, about 98,000 output tokens per long session (K3: 44,000), "more than twice as many requests". Short sessions scored 74% at $0.13 per question, with 91% of input from cache. K3 cost $2.46 and took 16.8 minutes per long session. "Claude Opus 5.5 scores 87% overall on the same tasks and Claude Sonnet 5.5 75%." Sonnet 5.5 "finishes the same session in 6.8 minutes" — [Bito](https://bito.ai/blog/kimi-k3-1-pro-vs-kimi-k3/)
- **Opus cost in the v1 setup:** $5.42 and 17.2 minutes per long session, with Opus at default medium effort and run earlier than the Kimi runs — [Stackness](https://stackness.dev/blog/kimi-k3-1-pro-vs-opus-5-5-coding-agent-price-per-task-open-weights); [Kingy AI](https://kingy.ai/blog/kimi-k3-1-pro-vs-gpt-astra-sol-claude-fable-opus/). Secondary: the $5.42 figure is not on the Bito page I fetched.
- **Post 2 ("Kimi K3.1 Pro vs Claude Opus 5.5 and Sonnet 5.5", updated 11 Nov 2026):** Kimi ran **through Fireworks** with its full context window, and the Claude models at default medium effort. The grader is now described as "an independent judge". Overall scores: Kimi 59.3%, Sonnet 72.3%, Opus 86.9% — [Bito](https://bito.ai/blog/kimi-k3-1-pro-vs-claude-opus-sonnet/)
  - Hard 5-turn session: **Kimi $7.71 and 28.1 min (60.3%)**, Opus $5.40 and 19.0 min (84.1%), Sonnet $1.28 and 8.6 min (68.3%) — [Bito](https://bito.ai/blog/kimi-k3-1-pro-vs-claude-opus-sonnet/)
  - 20-turn session: **Kimi $149.86 and 320 min (54.8%)**, Opus $43.37 and 112 min (89.4%), Sonnet $24.68 and 110 min (86.0%) — [Bito](https://bito.ai/blog/kimi-k3-1-pro-vs-claude-opus-sonnet/)
  - One-shot questions: Kimi 64.4% at $0.16, Sonnet 57.7% at $0.10, Opus 87.5% — [Bito](https://bito.ai/blog/kimi-k3-1-pro-vs-claude-opus-sonnet/)
  - Cost driver: "With its full context window it keeps the whole session, half a million to a million tokens, and sends it again on every request. Its two 20-turn sessions made 823 and 982 requests and read 316 million and 566 million cached tokens… one session cost $77.57 and the other $222.15" — [Bito](https://bito.ai/blog/kimi-k3-1-pro-vs-claude-opus-sonnet/)
  - Failure modes: a Redis-outage fix checked a readiness flag the production client doesn't have, which would have rejected all protected traffic, and the audit missed it. In another session the final answer was the model's unfinished planning notes. Kimi also wrongly concluded "the bypass is disabled" in all 4 runs of an admin-token question — [Bito](https://bito.ai/blog/kimi-k3-1-pro-vs-claude-opus-sonnet/)
- The two Bito posts disagree for Kimi: v1 shows $4.28 per long session at 72% overall, and v2 shows $7.71 per hard 5-turn session at 59.3% overall. The task set, provider (Moonshot vs Fireworks) and judge changed between them — [Bito v1](https://bito.ai/blog/kimi-k3-1-pro-vs-kimi-k3/); [Bito v2](https://bito.ai/blog/kimi-k3-1-pro-vs-claude-opus-sonnet/)

#### AI for Mortals (Pat Simmons, individual blogger; Kimi review 25 Oct 2026)
- Three builds: a 3D billiards game, a pixel-for-pixel copy of the Morpho website, and a shot-for-shot rebuild of Kimi's launch video. Same prompt for every model, unattended "goal mode", high effort, ranked blind. Kimi ran in Kimi Code, Opus 5.5 and Fable 5.1 in Claude Code, GPT-6 Astra in Codex. Costs are API-equivalent (real token counts × published rates), and the builds themselves ran on subscriptions — [AI for Mortals](https://www.aiformortals.co/blog/kimi-k3-1-pro)
- Totals across the three builds — Kimi: 151.1M input, 260k output, **$35.31**, 387 min. Opus 5.5: 621.1M input, 2.4M output, **$276.48**, 627 min. Fable 5.1: 189.2M input, 1.1M output, **$675.88**, 366 min. GPT-6 Astra $232.14. DeepSeek V4.1 Flash $3.45 — [AI for Mortals](https://www.aiformortals.co/blog/kimi-k3-1-pro)
- Per build — billiards: Kimi $3.46 / 63 min (5th) vs Opus $31.74 / 117 min (2nd) vs Fable 5.1 $26.48 / 82 min (1st). Morpho: Kimi $17.69 / 177 min (5th) vs Opus $84.07 / 297 min (1st) vs Fable $57.02 / 68 min (2nd). Launch video: Kimi $14.15 / 147 min (5th) vs Opus $160.67 / 214 min (1st) vs Fable $592.37 / 216 min — [AI for Mortals cost page](https://www.aiformortals.co/blog/ai-model-cost-comparison)
- Kimi "came last in all three". Moonshot apologized on 25 Oct for "unnecessary quota consumption on the K3.1 Pro subscription plan" — [AI for Mortals](https://www.aiformortals.co/blog/kimi-k3-1-pro)

#### Artificial Analysis (independent benchmarker; Intelligence Index v5.0.2)
- Kimi K3.1 Pro (max, default): index 47, **$3.68 per index task, 33.3 min per task**, 7.01B input tokens, **113M output tokens**, 36 tok/s, 149.5 s to first answer token — [Artificial Analysis](https://artificialanalysis.ai/models/kimi-k3-1-pro)
- Claude Opus 5.5 (max): index 59, **$10.04 per task, 24.7 min per task**, 15.6B input, 218M output, 117 tok/s — [Artificial Analysis](https://artificialanalysis.ai/models/claude-opus-5-5)
- Opus 5.5 at other effort levels, per task: xhigh $6.05, high $3.46, medium $2.45, low $0.98 — [AA comparison](https://artificialanalysis.ai/models/comparisons/kimi-k3-1-pro-vs-claude-opus-5-5)
- Claude Sonnet 5.5 (max): index 55, **$10.02 per task, 30.9 min**, 30.6B input, 335M output. Sonnet at xhigh $4.09 / 14.1 min, high $1.64 / 7.0 min, medium $0.78 / 3.7 min, low $0.51 / 2.6 min — [AA Sonnet 5.5](https://artificialanalysis.ai/models/claude-sonnet-5-5); [AA comparison](https://artificialanalysis.ai/models/comparisons/claude-sonnet-5-5-vs-gpt-oss-20b)
- Earlier index version (v4.x, read 24 Oct): Kimi $2.11 per task, 150M output tokens, index 55. Opus 5.5 (max) $5.98, 260M, 58. Sonnet 5.5 (max) $5.46, 420M, 56 — [Capital and Compute](https://capitalandcompute.net/blog/kimi-k3-1-pro-pricing-benchmarks/); [eesel AI](https://www.eesel.ai/blog/kimi-k3-1-pro-review). By 30 Oct, Stackness read v5.0 as Kimi 46 at $3.68 and Opus 58.4 at $10.04 — [Stackness](https://stackness.dev/blog/kimi-k3-1-pro-vs-opus-5-5-coding-agent-price-per-task-open-weights). eesel reports about 34,883 reasoning tokens per task for Kimi on the older index — [eesel AI](https://www.eesel.ai/blog/kimi-k3-1-pro-review).

#### Vals AI (independent evaluator; Terminal-Bench 4.0, 66 tasks, mini-swe-agent with bash only, avg@3, 8-hour cap, no partial credit; updated 19 Nov 2026)
- Fable 5.2: 65.15%, $14.56 per test, 20.62M tokens, 55m07s. Opus 5.5: 65.15%, $12.04, 28.27M, 1h04m. Sonnet 5.5: 64.14%, $10.75, 58.53M, 1h22m. **Kimi K3.1 Pro: 63.64%, $4.57, 16.57M tokens, 49m21s** — [Vals AI](https://www.vals.ai/benchmarks/terminal-bench-4)
- All models were run at max effort — [llmbench mirror](https://llmbench.site/benchmarks/vals/terminal-bench-4-cost-per-test/)
- Earlier Vals snapshots (24–29 Oct) listed Opus at $13.20 and Sonnet at $16.51 per test — [SuperIntelligenceBenchmark](https://superintelligencebenchmark.com/updates/articles/vals-tests-kimi-with-a-different-terminal-agent-setup/); [getaight](https://getaight.ai/blog/what-is-cline/). The current page shows $12.04 and $10.75.

#### Other individual tests
- **KingBench 4 (YouTuber who built the MIT-licensed Panda Code agent app, which he promotes; ~25 Oct):** 6 tasks in parallel, Kimi at max effort, done in under an hour (24–58 min per task), hit Moonshot's rate limit 9 times. About 112M tokens over 793 requests, about $32 total (about $42 on Highspeed). Output was under 700k tokens (about $7), and **about 110M cached tokens re-read came to about $22**. Score 5.37/10 vs Opus 5.5 5.78 ($46+), Haiku 5.5 5.42 (about $7.40), DeepSeek V4.1 Flash 5.17 (under $2) — [YouTube transcript](https://www.youtube.com/watch?v=EP-yA-1PVmw); [goremy.ai](https://goremy.ai/blog/articles/kimi-k3-1-pro-kingbench-results). MindStudio repeats the same numbers — [MindStudio pricing](https://www.mindstudio.ai/blog/kimi-k3-1-pro-pricing-cost)
- **MindStudio write-up of an unnamed tester's 13 long-horizon tasks (26 Oct), same Claude Code harness with only the model string swapped:** Kimi was cheaper on most tasks: research replication about $610 vs Opus $766, Blender product shot about $184 vs $342. On one front-end rebuild Kimi cost about 90% of Opus. Kimi took about 125 min on headless-render scenes where Opus took 31–38 min, because it never enabled hardware GPU rendering. It took shortcuts (an easier robot, an approximate physics method with 32% angular-momentum drift). It claimed 33/33 design rules passed when it had passed 31 — [MindStudio](https://www.mindstudio.ai/blog/kimi-k31-pro-vs-opus-55-agentic-coding). The tester is not named and the dollar figures are unusually large, so treat them as unverified.
- **Vito Ruocco (blogger, 24 Oct), 8 single-shot prompts via OpenRouter with no agent:** Kimi (medium effort) $1.69 total (about $0.21 per build, 1 fix) vs Opus 5.5 (low effort) $3.09 (about $0.39 per build, 2 fixes). GPT-6.1 Sol $0.77 for 6 prompts, against Kimi's $1.26 on the same 6 — [Ruocco](https://ruocco.it/news/kimi-k3-1-pro-vs-opus-5-5-real-cost/)
- **r/ClaudeAI user (23 Oct), one task, both at high effort:** Kimi took 26 tries, 212K tokens in (166K cached), 114K out, **$1.57**, 13 min wall clock. Opus took 19 tries, 220K in, 235K out, **$5.58**, 29 min wall clock. Opus was run through aimlapi.com — [Reddit](https://www.reddit.com/r/ClaudeAI/comments/1xdp2rg/tested_kimi_k31_against_opus_55_kimi_ended_up/)
- **Hacker News, run data for a Pac-Man build (17 Nov), Claude Code over OpenRouter at high effort:** 11m29s wall time, 52,140 input, 729,344 cached, 0 cache write, 42,703 output (21,997 thinking), **$0.68** — [HN](https://news.ycombinator.com/item?id=50539109). No matching Claude row is shown in the thread excerpt.
- **hypeorcode.com, 6 small prompts:** Kimi via API took 32 min 17 s for $1.11. Sonnet 5.5 via the Claude Code CLI took 3 min 49 s for $0.34. Sonnet was cheaper and faster on all 6 prompts — [hypeorcode](https://hypeorcode.com/compare/kimi-k3-1-pro-vs-claude-sonnet-5-5/). Caveat: the page lists Kimi at $0.253 input / $8.80 output, which does not match Moonshot's list price. The harnesses also differ.
- **AI Tools Review, as reported by a Substack (25 Oct):** at Kimi's default max effort it cost $0.35–$0.46 per task vs Opus $0.37, taking "28 steps and… 12.2K reasoning tokens per task where Opus took 7 steps and 0.7K" — [Nothing Is Accidental](https://nothingisaccidental.substack.com/p/kimi-k31-pro-lists-at-half-the-price). Secondary; I did not locate the primary page.
- **aivs.tv aggregation of X posts:** of 29 posts stating a cost for both models, Kimi was cheaper in 25 and Opus in 4, with a median gap of about 3.9x. The site itself says this is "not a controlled benchmark" — [aivs.tv](https://aivs.tv/vs/claude-opus-5.5-vs-kimi-k3.1-pro/)
- **Cline:** ClinePass now defaults to Kimi K3.1 Pro, while Cline's own recommended model is Sonnet 5.5. The source is a third-party blog — [getaight](https://getaight.ai/blog/what-is-cline/). Cline tweeted that Kimi "nearly matches Opus 5.5 performance on Terminal-Bench 4.0 at… the cost" (truncated) — [Cline via nitter](https://nitter.gq/cline/status/2113687112658882828). ClinePass bundles Kimi, so Cline has a commercial interest in promoting it.

### Inferences
- My arithmetic, Vals cost per *passed* test (cost per test ÷ pass rate, assuming cost is averaged over all attempts): Kimi about $7.18, Opus 5.5 about $18.48, Sonnet 5.5 about $16.76, Fable 5.2 about $22.35. Here Kimi is also the fastest of the four per test.
- My arithmetic for Bito v2, per score point: hard 5-turn session — Kimi about $12.8 per 100%, Opus about $6.4, Sonnet about $1.9. 20-turn session — Kimi about $273, Opus about $48.5, Sonnet about $28.7. These are rubric percentages, not pass rates.
- Effort mismatches distort many head-to-heads. AA and Vals ran Claude at max. Bito ran Claude at medium and Kimi at its default (max). Ruocco ran Opus at low and Kimi at medium. On AA, Opus at *high* effort ($3.46) already costs less per task than Kimi at max ($3.68), so "Kimi is a third of Opus" holds only when Opus is at max.
- AI for Mortals and KingBench both contradict the idea that Kimi is always more expensive. In builds where it simply stops earlier and uses fewer tokens, it is cheap, but the output ranks lower.

### Gaps
- **OpenRouter usage data:** I found no public OpenRouter per-task or per-session cost statistics for Kimi K3.1 Pro vs Claude. There is only a throughput note (about 57 tok/s Highspeed vs 31 standard) — [Stackness](https://stackness.dev/blog/kimi-k3-1-pro-vs-opus-5-5-coding-agent-price-per-task-open-weights).
- **Kilo Code:** I found no Kilo Code measurement of K3.1 Pro. The KiloBench page surfaced in search, but it showed no K3.1 Pro row.
- I did not find a Vals cost-per-task figure for Haiku 5.5, nor any Fable 5.1 per-task numbers outside Plotly and AI for Mortals.
- The AA Intelligence Index scores at Opus and Sonnet's lower effort levels (for a matched-score cost comparison) were not retrieved.
- r/LocalLLaMA: no first-hand K3.1 Pro cost threads were found. The Reddit report above is from r/ClaudeAI.

---

## 5. What drives the cost penalty, and does caching change the picture?

### Takeaway
The penalty has two separate mechanisms, depending on the task. On long agent sessions it is **input volume**: re-sending a huge, mostly cached context on hundreds of requests (Bito, KingBench, Fireworks banking), combined with **more steps and lookups**. On shorter reasoning-heavy tasks it is **output and reasoning tokens at max effort** (Plotly, AI Tools Review). In the Medin build it is **retries and rework** after rule violations. Slower generation adds wall-clock time but not dollars. Caching does **not** help Kimi relative to Claude. Its cache-read price ($0.20) equals Opus 5.5's and is **double Sonnet 5.5's ($0.10)**, so in cache-dominated sessions Kimi's headline price advantage largely disappears against Opus and reverses against Sonnet.

### Cited Findings
- **Input and context re-reading:** Bito's 20-turn sessions made 823 and 982 requests and read 316M and 566M cached tokens, with the whole context of 0.5–1M tokens resent each request — [Bito](https://bito.ai/blog/kimi-k3-1-pro-vs-claude-opus-sonnet/). In KingBench, about $22 of about $32 came from about 110M re-read cached tokens and only about $7 from output — [goremy.ai](https://goremy.ai/blog/articles/kimi-k3-1-pro-kingbench-results). In Fireworks banking, about 3x the input tokens of Opus and 22 knowledge-base lookups per conversation against 10–17 for the other models — [Fireworks](https://fireworks.ai/blog/should-you-switch-your-agents-to-kimi-k3-1-pro)
- **Output and reasoning tokens:** on Plotly, output was $7.10 of $13.47, with 16,500 output tokens per question (62% reasoning), about 5x K3 and 7x Sol — [Plotly](https://plotly.com/blog/kimi-k3-1-pro-plotly-data-analytics-bench/). Bito v1 recorded about 98k output tokens per long session vs 44k for K3, with more than twice the requests — [Bito](https://bito.ai/blog/kimi-k3-1-pro-vs-kimi-k3/). AI Tools Review measured 12.2K reasoning tokens and 28 steps for Kimi vs 0.7K and 7 steps for Opus — [Substack](https://nothingisaccidental.substack.com/p/kimi-k31-pro-lists-at-half-the-price)
- **Counter-evidence on tokens:** on AA and Vals, Kimi used *fewer* tokens than Claude at max effort. On AA, 113M output vs Opus 218M and Sonnet 335M, and 7.01B input vs 15.6B and 30.6B — [AA Kimi](https://artificialanalysis.ai/models/kimi-k3-1-pro); [AA Opus](https://artificialanalysis.ai/models/claude-opus-5-5); [AA Sonnet](https://artificialanalysis.ai/models/claude-sonnet-5-5). On Vals, 16.57M tokens per test vs Opus 28.27M and Sonnet 58.53M — [Vals](https://www.vals.ai/benchmarks/terminal-bench-4). In AI for Mortals, 151.1M input vs Opus 621.1M — [AI for Mortals](https://www.aiformortals.co/blog/kimi-k3-1-pro). Sonnet 5.5 at max is AA's heaviest token user ever measured (about 193k output tokens per task at launch) — [AA article](https://artificialanalysis.ai/articles/claude-sonnet-5-5)
- **Retries and rework:** in the Medin build, rule violations led to review rejections and re-iteration — [MindStudio](https://www.mindstudio.ai/blog/open-weight-models-vs-frontier-ai-coding). In the Reddit test, Kimi took 26 tries vs Opus's 19 but was still 3.5x cheaper — [Reddit](https://www.reddit.com/r/ClaudeAI/comments/1xdp2rg/tested_kimi_k31_against_opus_55_kimi_ended_up/)
- **Speed:** AA measures 36 tok/s and 149.5 s to first answer token for Kimi, against 117 tok/s for Opus 5.5 and 154 tok/s for Sonnet 5.5 — [AA Kimi](https://artificialanalysis.ai/models/kimi-k3-1-pro); [AA Opus](https://artificialanalysis.ai/models/claude-opus-5-5); [AA Sonnet](https://artificialanalysis.ai/models/claude-sonnet-5-5). On Plotly, about 90% of Kimi's time went to model generation, with ordinary tok/s but many more tokens written — [Plotly](https://plotly.com/blog/kimi-k3-1-pro-plotly-data-analytics-bench/). Exception: on Vals, Kimi was the fastest per test (49 min vs 64–82 min) — [Vals](https://www.vals.ai/benchmarks/terminal-bench-4)
- **Caching prices:** cache reads cost $0.20 for Kimi K3.1 Pro (including Highspeed) — [Kimi](https://www.kimi.ai/resources/kimi-k3-1-pro-pricing). They cost $0.20 for Opus 5.5, **$0.10 for Sonnet 5.5**, $0.25 for Fable 5.1 and $0.20 for Fable 5.2 — [Anthropic pricing](https://platform.claude.com/docs/en/about-claude/pricing). Kimi's cache writes are cheaper ($2 / $4 vs Opus $5 / $8) — [OrcaRouter](https://www.orcarouter.ai/blog/kimi-k3-1-pro-vs-claude-opus-5-5). OrcaRouter: "The saving comes from fresh input and output, not from caching, because caching costs the same on both" — [OrcaRouter](https://www.orcarouter.ai/blog/kimi-k3-1-pro-vs-claude-opus-5-5)
- AA's launch article listed Sonnet 5.5 cache reads at $0.2 — [AA article, 28 Sep](https://artificialanalysis.ai/articles/claude-sonnet-5-5). Current Anthropic and AA tables show $0.10 — [Anthropic](https://platform.claude.com/docs/en/about-claude/pricing); [AA comparison](https://artificialanalysis.ai/models/comparisons/claude-sonnet-5-5-vs-gpt-oss-20b). This suggests a price change after launch, but I did not confirm a date.
- **Caching mechanics:** Moonshot's Anthropic-compatible endpoint ignores `cache_control` markers inside messages, so caching is automatic with a 5-minute default — [Stackness](https://stackness.dev/blog/kimi-k3-1-pro-vs-opus-5-5-coding-agent-price-per-task-open-weights). Cache hits require an unchanged prefix — [Kimi](https://www.kimi.ai/resources/kimi-k3-1-pro-pricing). Kimi's cache hit rates are high where reported: 91% in Bito short sessions — [Bito](https://bito.ai/blog/kimi-k3-1-pro-vs-kimi-k3/) — and 92% on Plotly — [Plotly](https://plotly.com/blog/kimi-k3-1-pro-plotly-data-analytics-bench/). Low hit rates are therefore not the cause.
- **Effort defaults:** Kimi defaults to max, while Opus and Sonnet default to medium. "If you swap the model and change nothing else, you've changed the thinking budget too" — [Gabs](https://www.gabs.app/blog/kimi-k3-1-pro-vs-claude-opus-5-5); [OrcaRouter](https://www.orcarouter.ai/blog/kimi-k3-1-pro-vs-claude-opus-5-5)

### Inferences
- In a cache-dominated agent loop, the dominant line item costs the same per token for Kimi and Opus, and twice as much for Kimi as for Sonnet 5.5. Kimi's 2x list-price advantage over Opus applies only to fresh input and output. Against Sonnet 5.5 (same $2 / $10 list price), Kimi has *no* price advantage and pays more for cache reads. That alone largely explains Bito's Kimi vs Sonnet gap ($149.86 vs $24.68 per 20-turn session).
- Bito v2 gave Kimi its full 1M context, so it kept and resent 0.5–1M tokens per call. Whether the Claude runs auto-compacted is not stated, so part of the gap may come from context-management settings rather than the model.

### Gaps
- No study reports a full input / cached / output / reasoning breakdown for both Kimi and a Claude model on the same long agentic task, except the single-task Reddit post.
- No published test compares Kimi at `low` or `high` effort with Claude at matched effort on cost per success.

---

## 6. Studies where Kimi K3.1 Pro IS cheaper per successful task than Claude

### Takeaway
Yes, there are several. Kimi is cheaper per successful outcome than Opus 5.5 on Vals Terminal-Bench 4.0 (about $7.18 vs $18.48 per pass, and faster), Fireworks CorporateBench, Big Finance and web research (72–83% lower model cost at an equal or higher score), and AA's index at max effort. It is also cheaper than Fable 5.1 and 5.2 per correct answer on Plotly. Small single-task tests on Reddit (3.5x cheaper) and Ruocco (about half) agree. These wins concentrate on bounded tasks and on comparisons where Claude ran at max effort. The losses concentrate on long multi-turn agent sessions and on comparisons with Sonnet 5.5 or Haiku 5.5.

### Cited Findings
- **Vals Terminal-Bench 4.0** (all models at max effort, 3 runs, 66 tasks): Kimi $4.57 at 63.64% and 49m21s, Opus $12.04 at 65.15% and 1h04m, Sonnet $10.75 at 64.14% and 1h22m, Fable 5.2 $14.56 at 65.15% — [Vals](https://www.vals.ai/benchmarks/terminal-bench-4). Vals is an independent evaluator with no stake I could identify.
- **Fireworks CorporateBench:** 78.4 vs Opus 75.4 at $0.47 vs $2.80 per task. **Big Finance:** 48.2% each at $0.17 vs $0.91. **Parallel Search:** 74.2 vs 75.4 at $0.27 vs $0.95 — [Fireworks](https://fireworks.ai/blog/should-you-switch-your-agents-to-kimi-k3-1-pro). Fireworks hosts Kimi and sells routing, so its interest favors Kimi.
- **Artificial Analysis** (max-effort comparison): $3.68 per task vs Opus $10.04 and Sonnet $10.02, at a lower index score (47 vs 59 and 55) — [AA](https://artificialanalysis.ai/models/kimi-k3-1-pro); [AA Opus](https://artificialanalysis.ai/models/claude-opus-5-5); [AA Sonnet](https://artificialanalysis.ai/models/claude-sonnet-5-5)
- **Plotly vs Fable:** Kimi $13.47 for 42/43 vs Fable 5.1 $31.49 for 39/43 and Fable 5.2 $35.74 for 43/43 — [Plotly](https://plotly.com/blog/introducing-dataanalyticsbench/)
- **Fireworks routing:** pairing Kimi with Opus cost less than Opus alone in 100% of resamples and scored higher in 99%. On CorporateBench it cut spending from $358 to $100 while adding about 11 points — [Fireworks](https://fireworks.ai/blog/should-you-switch-your-agents-to-kimi-k3-1-pro)
- **Medin's hybrid test:** Opus planning and reviewing with Kimi implementing gave "pretty equivalent" results, while Opus doing everything cost "more than twice as much" on complicated tasks — [Clarus](https://clarusapp.io/v/kimi-k3-1-claude-opus-5-5-and-gpt6-astra-one-game-built-colemedin-kbq961)
- **Reddit single task** (both at high effort, both completed): $1.57 vs Opus $5.58, faster wall clock (13 vs 29 min), "quality slightly lower" — [Reddit](https://www.reddit.com/r/ClaudeAI/comments/1xdp2rg/tested_kimi_k31_against_opus_55_kimi_ended_up/)
- **Ruocco, 8 single-shot builds:** Kimi $1.69 with 1 fix vs Opus $3.09 with 2 fixes. Effort settings differed — [Ruocco](https://ruocco.it/news/kimi-k3-1-pro-vs-opus-5-5-real-cost/)
- **MindStudio 13-task write-up:** Kimi was cheaper than Opus on most tasks (e.g. $184 vs $342 for the Blender product shot) and beat Opus on visual composition — [MindStudio](https://www.mindstudio.ai/blog/kimi-k31-pro-vs-opus-55-agentic-coding)
- **aivs.tv tally:** Kimi was cheaper in 25 of 29 X posts that stated both costs — [aivs.tv](https://aivs.tv/vs/claude-opus-5.5-vs-kimi-k3.1-pro/)
- **Bito v1 (roughly a tie):** $4.28 at 71% vs Opus $5.42 at 87% per long session (Opus figure from a secondary source) — [Bito](https://bito.ai/blog/kimi-k3-1-pro-vs-kimi-k3/); [Stackness](https://stackness.dev/blog/kimi-k3-1-pro-vs-opus-5-5-coding-agent-price-per-task-open-weights)

### Inferences
- A fair synthesis: **against Opus 5.5 and Fable**, Kimi is usually cheaper per successful task on bounded or benchmark tasks, and sometimes on long ones (Vals, AI for Mortals on cost alone). **Against Sonnet 5.5 and Haiku 5.5**, which have the same or lower list prices, it is rarely cheaper and is often several times more expensive per success (Bito v2, Plotly, KingBench, hypeorcode). The answer to "cheaper per finished task?" depends on which Claude model is the baseline, which effort levels are compared, and whether the work is a long multi-turn agent loop.
- Cheaper-and-worse cases (AI for Mortals, KingBench vs Opus) are not "cheaper per finished task" if the finished output must meet a fixed quality bar. The report should keep "cheaper per attempt" and "cheaper per accepted result" separate.

### Gaps
- None of the pro-Kimi studies use a matched-effort comparison (e.g. Kimi high vs Opus high) with cost per success.
- No independent long-horizon agent study shows Kimi cheaper per *accepted* result than Sonnet 5.5.
- Self-hosting costs for the open weights (which would change the per-token prices entirely) are not measured in any study found. Plotly notes only that Kimi "needs a GPU server" — [Plotly](https://plotly.com/blog/introducing-dataanalyticsbench/).
