# Independent benchmarks of GLM-5.3 vs GLM-5.4 (excluding Artificial Analysis and Z.ai)

All pages read 24 Dec 2026 unless noted. "max" = maximum reasoning effort. GLM-5.3 released 14 Aug 2026, GLM-5.4 announced 23 Nov 2026 (API 2 Dec). Reading notes:
- **[P]** = read at the evaluator's own page or data file. **[S]** = second-hand, evaluator's page did not render or was blocked.
- Several evaluator pages were read through a page-summarising fetch tool, not by eye. Epoch, Terminal-Bench, SWE-rebench, LiveBench and Surge numbers were checked in the raw data file or page source.
- The Chrome extension was not connected, so JavaScript-only tables could not be opened in a browser.

## Which third-party evaluations cover both models, and what do they show?

### Takeaway
Independent evaluators do not show a clean upgrade. GLM-5.4 is clearly ahead in Arena's human-preference web-dev voting and points ahead on terminal, security-patching and hardest-maths tests. It is level or behind on Vals' and Surge's professional knowledge-work tests and on factual recall. Most single-benchmark gaps are inside the error bars.

### Cited Findings

**Table A. Evaluations covering both models**

| Evaluator / benchmark | GLM-5.4 | GLM-5.3 | Better | Settings / harness | Date | Reliability | Source |
|---|---|---|---|---|---|---|---|
| Epoch Capabilities Index | 157.52 (90% CI 155.23-159.91) | 156.81 (90% CI 154.83-159.01) | Tie | Composite; different benchmark sets per model | data file 24 Dec | High, but overlapping CIs | [P] [Epoch CSV](https://epoch.ai/data/eci_scores.csv) |
| Epoch FrontierMath T1-3 v2 | 67.4% (SE 2.8) | 68.8% (SE 2.7) | Tie | max, Epoch-run | 3 Dec / 25 Aug | High | [P] [Epoch zip](https://epoch.ai/data/benchmark_data.zip) |
| Epoch FrontierMath T4 v2 | 41.5% (SE 7.8) | 29.3% (SE 7.2) | 5.4, not conclusive | max, Epoch-run | 3 Dec / 25 Aug | High method, small set | [P] same zip |
| Epoch OTIS Mock AIME | 97.2% (SE 1.3) | 91.1% (SE 3.5) | 5.4, marginal | max, Epoch-run | 3 Dec / 24 Aug | High, near ceiling | [P] same zip |
| Epoch GPQA Diamond | 90.5% (SE 1.8) | 90.9% (SE 1.6) | Tie | max, Epoch-run | 3 Dec / 24 Aug | High, saturated | [P] same zip |
| Epoch SimpleQA Verified (factual recall) | 37% (SE 1.5) | 41% (SE 1.6) | 5.3, borderline | max, Epoch-run | 3 Dec / 28 Aug | High | [P] same zip |
| Epoch Chess Puzzles | 39% (SE 4.9) | 37% (SE 4.9) | Tie | max | 3 Dec / 13 Oct | High, small set | [P] same zip |
| Epoch Mystery Game Puzzles | 43% (SE 5.0) | 33% (SE 4.7) | 5.4, not conclusive | max | 3 Dec / 30 Aug | High, small set | [P] same zip |
| APEX-Agents, Pass@1 (external, republished by Epoch) | 62.0% (SE 5.0) | 56.6% (SE 5.1) | 5.4, not conclusive | effort unknown | n/a | Medium | [P] same zip |
| CritPt v2 (external, republished by Epoch) | 70.0% max / 68.3% high / 66.6% low | 57.4% max / 45.7% low | 5.4 | as shown | n/a | Conflict, see below | [P] same zip |
| PostTrainBench v1.2 (external, republished by Epoch) | 32.1% | 34.5% | 5.3 | max, **OpenCode** vs **Claude Code** scaffold | 5.4 added 11 Dec; 5.3 added 30 Sep | Not like for like | [P] same zip; [changelog](https://posttrainbench.com/) |
| Terminal-Bench 4.1 official | 44.2% +/-3.4 (95% CI), rank 37 | 41.2% +/-3.3, rank 39 | 5.4, overlapping CIs | max, Claude Code, 330 trials each | rows created 3 Dec / 3 Nov | High for data; who submitted the runs not established | [P] [tbench 4.1](https://www.tbench.ai/leaderboard/terminal-bench/4.1) |
| Vals Terminal-Bench 4.0 | 41.92% | 38.89% (+/-5.12) | 5.4, within error | max, mini-SWE-agent | Dec | High | [P] [Vals TB4](https://www.vals.ai/benchmarks/terminal-bench-4) |
| Vals Index (as published 8 Dec) | 56.17% | 58.40% | 5.3, small | max | 8 Dec | High; index since re-versioned | [P] [Vals 5.4](https://www.vals.ai/models/zai_glm-5.4) |
| Vals Finance Index | 60.51% (+/-1.51) | 61.41% (+/-1.52) | Tie | max | current | High | [P] [5.4](https://www.vals.ai/models/zai_glm-5.4), [5.3](https://www.vals.ai/models/zai_glm-5.3) |
| Vals Legal Index | 74.71% (+/-1.85) | 76.89% (+/-1.85) | 5.3, within error | max | current | High | [P] same pages |
| Vals Finance Agent v2.1 | 62.55% (+/-2.04) | 65.00% (+/-2.01) | 5.3, within error | max | current | High | [P] same pages |
| Vals HLAB 1.1 (legal agent) | 10.00% (+/-2.55) | 14.58% (+/-2.86) | 5.3, within error | max | current | High | [P] same pages |
| Vals Legal Research Bench v2 | 53.37% (+/-3.47) | 55.29% (+/-3.46) | Tie | max | current | High | [P] same pages |
| Vals EMB v1.1 (Excel modelling) | 69.95% (+/-2.56) | 69.11% (+/-2.65) | Tie | max | current | High | [P] same pages |
| Vals Tax Agent Bench | 42.16% (+/-3.54) | 43.33% (+/-3.56) | Tie | max | current | High | [P] same pages |
| Vals Vibe Code Bench v1.1.1 | 64.11% (+/-4.58) | 66.27% (+/-4.79) | Tie | max | current | High | [P] same pages |
| Vals IOI | 66.72% (+/-7.48) | 68.44% (+/-7.48) | Tie | max | current | High | [P] same pages |
| Surge GDP.pdf (documents) | 41.4% | 36.6% | 5.4 | max | undated | Medium: no CI on page | [P] [Surge](https://surgehq.ai/benchmarks/gdp-pdf) |
| Surge GDP.xlsx (spreadsheets) | 19.1% | 24.4% | 5.3 | max | undated | Medium | [P] same page |
| Surge DAYJOB Finance | 8.8% | 11.0% | 5.3 | max | undated | Medium, low scores | [P] same page |
| Surge DAYJOB Healthcare | 4.0% | 4.4% | Tie | max | undated | Medium, floor | [P] same page |
| Surge DAYJOB Law / Newtonometry / DAYJOB Tax | 3.7% / 2.4% / 0% | 3.7% / 2.4% / 0.4% | Tie | max | undated | Floor effect | [P] same page |
| Arena Code (WebDev) | 1,692 +/-10, rank 24 of 178, 3,872 votes | 1,620 +/-6, rank 47 of 178, 16,099 votes | **5.4, clear** | max, human pairwise votes | 23 Dec | High for preference, not correctness | [P] [5.4](https://arena.ai/leaderboard/code/webdev/models/glm-5.4-max-19ae), [5.3](https://arena.ai/leaderboard/code/webdev/models/glm-5.3-max-5rxy) |
| Arena Agent, Coding Index | 1,151 +/-28, rank 35 of 82 | 1,125, rank 41 (CI not seen) | 5.4, probably within error | max | 23 Dec | Medium | [P] [page](https://arena.ai/leaderboard/agent/code/models/glm-5.4-max-19ae) |
| CWE-bench v2 (Collinear, security patching) | pass@1 49.6%, pass@4 68.8%, rank 23 of 29 | pass@1 42.0%, pass@4 63.6%, rank 29 of 29 | 5.4 | "high" reasoning, opencode | as of 24 Dec | Medium: 5.3 ran under a 32k output cap | [P] [CWE-bench](https://cwe-bench.collinear.ai/) |
| OpenHarmony Bench v1.2 | 67.23%, rank 4 of 7 | 60.65%, rank 5 of 7 | 5.4 | DevEco Code, mean of 3 full runs, effort not stated | v1.2 released 10 Nov | Medium, not verified at source | [S] [BenchLM](https://benchlm.ai/benchmarks/openharmonybench); [original](https://bench.matrix.openharmony.cn/) did not render |
| Bug Hunt Bench (independent, GitHub) | 28/105 (13+15), 70 min | 19/105 (9+10), 40 min | 5.4, single run each | max, Claude Code with Z.ai API | 24 Nov / 10 Sep | Open method, but n=1 | [P] [README](https://raw.githubusercontent.com/phuryn/bug-hunt-bench/main/README.md) |
| KingBench 4 (AICodeKing, YouTube) | 33.2/60, 7th of 19 | 27.5/60, tied 16th | 5.4 | 5.4 at max; 5.3 effort conflicting | article 24 Nov | Low: 6 apps, one reviewer, rubric not explained | [S] [MindStudio](https://www.mindstudio.ai/blog/glm-5-4-coding-benchmark-review), [EvoLink](https://evolink.ai/blog/glm-5-4-benchmarks) |
| ModelDial Coding overall | 48.0 | 47.2 | Tie | max | 2 Dec | Low: no task counts, runs or judge disclosed | [P] [ModelDial](https://modeldial.com/en/compare?basis=manual&compare=glm-5.3~max%2Cglm-5.4~max&compareAxis=overall) |
| ModelDial Backend / Frontend | 45.9 / 56.7 | 36.8 / 54.6 | 5.4 | max | 2 Dec | Low | [P] same page |
| ModelDial Autonomous delivery | 54.3 | 66.4 | 5.3 | max | 2 Dec | Low | [P] same page |
| Design Arena, Website | 1310 | 1327 | 5.3, CI unknown | not stated | n/a | Not verified; carried via OpenRouter | [S] [BenchLM 5.4](https://benchlm.ai/models/glm-5.4), [BenchLM 5.3](https://benchlm.ai/models/glm-5.3) |

**Table B. Notable results covering only one of the two**

| Evaluator | Model tested | Result | Other model | Source |
|---|---|---|---|---|
| SWE-rebench | GLM-5.4 max | 48.7% +/-1.20, Pass@3 73.0%, $2.58 per problem, rank 8 of the 10 models run; 100 tasks Jul-Oct 2026, 3 runs; update 15 Dec | **GLM-5.3 not tested** | [P] [swe-rebench.com](https://swe-rebench.com/) |
| LiveBench 2.0, release 2026-12-16 | GLM-5.4 max | Long agentic 41.3, reasoning 85.2, coding 60.4, browser 64.5, data analysis 72.2, research 86.0, design 75.8 | **GLM-5.3 flagship not in the v2 table**, only 5.3 Flash (20.7, 77.6, 63.4, 59.8, 76.4, 73.9, 73.7) | [P] [LiveBench table](https://livebench.ai/data/20261216/table.csv) |
| Vals Terminal-Bench 4.1 | GLM-5.4 max | 39.90% (+/-4.84), rank 26, $4.86 per test | GLM-5.3 not listed; Flash 37.37% | [P] [Vals TB4.1](https://www.vals.ai/benchmarks/terminal-bench-4-1) |
| Arena Agent Index (overall) | GLM-5.4 max | 1,132 +/-19, rank 34 of 82 | 5.3 is on the board but its value was not readable | [P] [Arena](https://arena.ai/leaderboard/agent/models/glm-5.4-max-19ae) |
| Plotly DataAnalyticsBench | GLM-5.4, provider defaults | 39/43, $6.40, one run, 2 Dec | GLM-5.3 flagship "haven't run"; Flash 38/43 at $0.69 | [P] [Plotly](https://plotly.com/blog/glm-5-4-plotly-data-analytics-bench/) |
| DeepSWE | GLM-5.3 max | 69.0% Pass@1 (+/-3.0), mini-swe-agent | No 5.4 entry in Epoch's copy | [P] [Epoch zip](https://epoch.ai/data/benchmark_data.zip) |
| FrontierCode (Cognition) | GLM-5.3 max | 40.1%, devin-cli, Mean@5 | No 5.4 entry in Epoch's copy | [P] same zip |
| FrontierSWE | GLM-5.3 max | 30.2%, Mean@5, $97.22 average cost | No 5.4 entry in Epoch's copy | [P] same zip |
| Vals SWE-bench | GLM-5.3 max | 95.40% (+/-0.94) | Not on the 5.4 page | [P] [Vals 5.3](https://www.vals.ai/models/zai_glm-5.3) |
| Vals Code Migration v1.1 (full) | GLM-5.3 max | 55.07% (+/-2.12), $34.91 per test | 5.4 not listed; a subset feeds the Vals Index | [P] [Vals](https://www.vals.ai/benchmarks/code-migration-v1-1) |
| Surge sudo L7 (engineering judgement) | GLM-5.3 max | 9.4% | 5.4 not listed | [P] [Surge](https://surgehq.ai/benchmarks/gdp-pdf) |
| SimpleBench; Vending-Bench 2 | GLM-5.3 | 66.2%; 8,163.61 | No 5.4 entry in Epoch's copy | [P] [Epoch zip](https://epoch.ai/data/benchmark_data.zip) |
| The New Stack, developer test | GLM-5.4 vs Claude Sonnet 5.5 | Quality comparable on bounded tasks but 5-10x the turns; one run per test | GLM-5.3 not tested | [S] page returned 403; search extract only, [article](https://thenewstack.io/glm54-vs-sonnet55-coding/) |

**Cost and speed measured by the same evaluators (list prices are identical, $1.40 in / $4.40 out)**

| Test | GLM-5.4 | GLM-5.3 | Change | Source |
|---|---|---|---|---|
| Terminal-Bench 4.1 official, 330 trials | $1,518; 3.95B total tokens; 78.4M output | $2,728; 8.68B total; 68.7M output | -44% cost | [tbench](https://www.tbench.ai/leaderboard/terminal-bench/4.1) |
| Vals Terminal-Bench 4.0, per test | $4.86, 32 min | $9.37, 1h23m | -48% cost | [Vals](https://www.vals.ai/benchmarks/terminal-bench-4) |
| Vals Index, per test | $6.39 | "25% less than GLM 5.3" | -25% | [Vals](https://www.vals.ai/models/zai_glm-5.4) |
| Vals Vibe Code Bench | $7.30 | $12.45 | -41% | [5.4](https://www.vals.ai/models/zai_glm-5.4), [5.3](https://www.vals.ai/models/zai_glm-5.3) |
| Vals Finance Agent | $0.63 | $1.03 | -39% | same |
| Vals Finance Index | $2.54 | $2.21 | +15% | same |
| Vals Legal Index | $4.42 | $2.67 | +66% | same |
| Vals Tax Agent Bench | $2.97 | $1.80 | +65% | same |
| Vals HLAB | $8.30 | $3.99 | +108% | same |
| CWE-bench v2, per rollout | $1.62 | $0.58 | +179% (5.3 output was capped) | [Collinear](https://cwe-bench.collinear.ai/) |
| Arena WebDev, per battle | $1.63 | $1.45 | +12% | [5.4](https://arena.ai/leaderboard/code/webdev/models/glm-5.4-max-19ae), [5.3](https://arena.ai/leaderboard/code/webdev/models/glm-5.3-max-5rxy) |

- Vals ran the two models through different default providers: Baseten for 5.4, zAI for 5.3. Latency and cost gaps may partly reflect the host — [5.4](https://www.vals.ai/models/zai_glm-5.4), [5.3](https://www.vals.ai/models/zai_glm-5.3)
- Vals' +/- figures are 1 standard error, not 95% intervals — [Vals comparison page](https://www.vals.ai/comparisons/zai_glm-5.3-vs-zai_glm-5.4)
- Vals Index is now v2.3 (Legal Research Bench v2 and Terminal-Bench 4.1 swapped in on 9 Dec). GLM-5.4 scores 56.09%, rank 28; GLM-5.3 flagship has no row on that board — [Vals Index](https://www.vals.ai/benchmarks/vals_index)
- AlphaSignal says code migration drove the Vals Index regression, including broken business logic on a COBOL task — [AlphaSignal, 9 Dec](https://alphasignal.ai/news/z-ai-s-glm-5-4-cuts-costs-25-but-stumbles-on-code-migration). Not confirmed at Vals, whose public Code Migration page has no GLM-5.4 row.
- Bug Hunt Bench's own notes show identical configurations of other models spreading 8 to 14 points across runs, so a 9-point single-run gap is not firm — [run notes](https://raw.githubusercontent.com/phuryn/bug-hunt-bench/main/results/run-notes.md)

### Inferences
- The "cheaper to run" story holds for terminal and app-building work and reverses on legal, tax and document work. On Terminal-Bench the saving came from far fewer total (mostly cached input) tokens, not fewer output tokens.
- Arena's 72-point WebDev gap implies roughly a 60% head-to-head preference for 5.4 under the standard Elo formula (my calculation).
- Terminal-Bench 4.1's 3-point gap is about 1.3 standard errors by my calculation from the published intervals, so it is not significant alone. Vals and the official board pointing the same way adds modest support.

### Gaps
- Vals: a GLM-5.3 page headline of 55.71% was seen but the page does not tie it to an index version. Do not present it as a current Vals Index score.
- No CIs for Surge, CWE-bench, ModelDial, KingBench or Design Arena.
- Who submitted the GLM rows to Terminal-Bench 4.1 (Z.ai or the maintainers) is not established. SuperIndex labels them "lab claim" — [SuperIndex](https://superindex.app/models/zhipuai/glm-5.4/)

## Epoch AI: is it 156.7 for GLM-5.4 vs 157.0 for GLM-5.3?

### Takeaway
Not confirmed: today's Epoch file gives 157.5 for GLM-5.4 and 156.8 for GLM-5.3, so the order is the reverse of the secondary claim. The difference is statistically meaningless either way.

### Cited Findings
- GLM-5.4: 157.52, interval 155.23-159.91. GLM-5.3: 156.81, interval 154.83-159.01. GLM-5.3-Flash 153.42; GLM-5.2 153.0 — [Epoch eci_scores.csv, 24 Dec](https://epoch.ai/data/eci_scores.csv)
- The intervals are 90%, computed from 500 bootstrap samples — [Epoch data zip, eci_bootstraps.json](https://epoch.ai/data/benchmark_data.zip)
- Model pages show rounded values: GLM-5.4 at 158, rank 36 of 276; GLM-5.3 at 157, rank 45 of 276 — [5.4](https://epoch.ai/models/glm-5-4), [5.3](https://epoch.ai/models/glm-5-3)
- An earlier indexed copy of the 5.4 page showed 157 and rank 40 of 256, so the score has moved since launch — [Epoch 5.4 page](https://epoch.ai/models/glm-5-4)
- Van Data Team independently read 157.5 vs 156.8 from the 23 Dec file — [Van Data Team](https://vandatateam.com/ai-model-benchmarks/glm-5-4)
- The index uses 11 inputs for GLM-5.4 and 17 for GLM-5.3. GLM-5.3's extra inputs include FrontierCode, FrontierSWE, WeirdML and SimpleBench — [Epoch zip, processed_data_for_eci.csv](https://epoch.ai/data/benchmark_data.zip)

### Inferences
- In Epoch's 500 bootstrap samples GLM-5.4 beats GLM-5.3 in 71% of them. Mean difference +0.7, 90% range -1.4 to +2.7 (my calculation).
- The 156.7 vs 157.0 pair is most likely an older snapshot, but I did not find a page showing it.

### Gaps
- Epoch's copy of CritPt v2 gives 70.0% vs 57.4% at max, while Keln quotes Artificial Analysis's CritPt v2 at 52.0% vs 33.5% ([Keln](https://keln.ai/blog/what-is-glm-5-4)). Same benchmark name, same direction, different numbers; not resolved.
- Epoch lists GLM-5.4 as closed weights, while BenchLM says weights were published on 23 Dec ([BenchLM](https://benchlm.ai/models/glm-5.4)). The release researcher should settle this.

## Arena (LMArena): text, coding and vision

### Takeaway
WebDev is the one Arena board with solid numbers for both, and GLM-5.4 leads clearly. The two flagships cannot be compared on Text or Vision, because each appears on only one of those boards.

### Cited Findings
- WebDev: see Table A. The intervals do not overlap — [5.4](https://arena.ai/leaderboard/code/webdev/models/glm-5.4-max-19ae), [5.3](https://arena.ai/leaderboard/code/webdev/models/glm-5.3-max-5rxy)
- "Ranked #15" in launch coverage was the 30 Nov snapshot; the rank is 24 now while the score is unchanged at 1,692 — [CryptoBriefing](https://cryptobriefing.com/zais-glm-54-max-ranks-15-on-code-arena-tops-open-source-models), [Arena](https://arena.ai/leaderboard/code/webdev/models/glm-5.4-max-19ae)
- Changelog: GLM-5.3 Max was added to Text and Code on 19 Aug and Agent on 24 Aug. GLM-5.4 Max was added to WebDev and Agent on 2 Dec and Safety on 14 Dec. No Text entry for GLM-5.4 — [Arena changelog](https://arena.ai/blog/leaderboard-changelog/)
- Vision: GLM-5.4 Max is on the board, and the only other GLM there is 5.3 Flash — [Arena Vision](https://arena.ai/leaderboard/vision). Score [S]: 1,291 (95% CI 1280-1302, 3,580 votes) — [SuperIndex](https://superindex.app/models/zhipuai/glm-5.4/)
- Text: GLM-5.3 Max is listed and GLM-5.4 is not among the GLM models shown — [Arena Text](https://arena.ai/leaderboard/text). GLM-5.3 [S]: 1,476 now — [SuperIndex](https://superindex.app/models/zhipuai/glm-5.3/); 1,482 +/-7, rank 17, in the week of 24-30 Aug — [ITHome](https://ithome.com/0/997/432.htm)
- GLM-5.4's weakest agent signals are Write and Manage Files (rank 72 of 82), Build and Test (60) and Execute (60). Its best is Read Efficiency (14) — [Arena Agent](https://arena.ai/leaderboard/agent/models/glm-5.4-max-19ae)

### Inferences
- GLM-5.3 is probably below GLM-5.4 on the overall Agent index: it is on the board but absent from the visible rank 27-41 list. This is weak evidence.

### Gaps
- GLM-5.4's vision rank, GLM-5.3's overall Agent score, and any Chinese or creative-writing category scores were not readable.

## "Doubles vision scores": whose scores, which benchmark, what baseline?

### Takeaway
The claim is AlphaSignal's reading of two Artificial Analysis tests against GLM-5.3, which is not on Arena's vision board and appears to have had no image input. It is a "gained eyes" effect, not a doubling of vision skill, and Surge's own version of one of the tests shows a much smaller gain.

### Cited Findings
- AlphaSignal, 4 Dec: "Vision benchmarks doubled: HLE-Diamond 18%-37%, GDP.pdf 11%-22%", citing Artificial Analysis, baseline GLM-5.3 — [AlphaSignal](https://alphasignal.ai/news/z-ai-s-glm-5-4-doubles-vision-scores-by-running-its-layers-twice)
- The same article describes GLM-5.4 as the first GLM flagship with native image and video input (read from a search extract) — [AlphaSignal](https://alphasignal.ai/news/z-ai-s-glm-5-4-doubles-vision-scores-by-running-its-layers-twice)
- Surge, which publishes GDP.pdf, reports 41.4% vs 36.6% at max — [Surge](https://surgehq.ai/benchmarks/gdp-pdf)
- On Artificial Analysis's GDP.pdf page, only models that support image input get an image-viewing tool — [AA GDP.pdf](https://artificialanalysis.ai/evaluations/gdp-pdf)
- BenchLM lists a third GLM-5.4 GDP.pdf figure, 42.8%, attributed to Artificial Analysis — [BenchLM](https://benchlm.ai/models/glm-5.4)
- Keln describes HLE-Diamond as "reasoning and knowledge", not vision — [Keln](https://keln.ai/blog/what-is-glm-5-4)
- Epoch's GLM-5.4 page lists no vision benchmark — [Epoch](https://epoch.ai/models/glm-5-4)

### Inferences
- The 22%, 41.4% and 42.8% figures probably use different scoring rules (for example all-pass vs criterion-level). Do not mix them.
- Do not credit the gain to the "layers run twice" design, as the headline does. Adding image input is the simpler explanation.

### Gaps
- No independent image-only benchmark covers both flagships. The fair vision comparison would be GLM-5.4 vs GLM-5.3 Flash or GLM-5V Turbo.
- The Artificial Analysis researcher should confirm which GDP.pdf metric gives 11% and 22%.

## Which evaluators have not tested one or both models?

### Takeaway
Many familiar leaderboards cannot settle this comparison, because they lack GLM-5.4, GLM-5.3 or both.

### Cited Findings
- **METR:** no GLM model listed; the page was last updated 8 Sep 2026 and is no longer actively updated — [METR](https://metr.org/time-horizons/)
- **ARC Prize:** GLM-5.2 and GLM-5.3-Flash (91.0% ARC-AGI-1, 65.8% ARC-AGI-2) were visible, neither flagship; the page was truncated — [ARC Prize](https://arcprize.org/leaderboard). Epoch's copy agrees — [Epoch zip](https://epoch.ai/data/benchmark_data.zip)
- **SWE-rebench:** GLM-5.4 only. The 15 Dec update is described as expected to be the final one — [SWE-rebench](https://swe-rebench.com/)
- **LiveBench 2.0:** GLM-5.4 and GLM-5.3 Flash only — [table](https://livebench.ai/data/20261216/table.csv). GLM-5.3's 76.1 overall is reported by an aggregator with the old category set and must not be set against GLM-5.4's v2 scores — [BenchGecko](https://benchgecko.ai/model/glm-5-3)
- **SWE-bench Verified and Pro:** EvoLink found no GLM-5.4 entry as of 2 Dec — [EvoLink](https://evolink.ai/blog/glm-5-4-benchmarks)

### Gaps
- Aider, BridgeBench, SuperCLUE, OpenCompass, EQ-Bench and Lech Mazur's writing benchmark: searches found no GLM-5.4 result. I did not open each leaderboard, so this means "not found", not "confirmed absent".

## Where do evaluators agree or disagree, by kind of work?

### Takeaway
Agreement is strongest that GLM-5.4 is better at front-end and terminal coding, with lower run cost there. Evaluators split on long autonomous work and lean to GLM-5.3 on finance, legal and spreadsheet work. Writing and Chinese are untested.

### Cited Findings
(All numbers and sources are in Table A.)

| Kind of work | Evidence for 5.4 | Evidence for 5.3 | Reading |
|---|---|---|---|
| Web and front-end coding | Arena WebDev +72 (clear); ModelDial frontend +2; KingBench +5.7 | Vals Vibe Code -2.2 (within error); Design Arena -17 (unverified) | 5.4 preferred by people; functional correctness no better on Vals |
| Terminal, bug fixing, security patches | Terminal-Bench 4.1 +3.0; Vals TB 4.0 +3.0; CWE-bench +7.6; Bug Hunt +9; OpenHarmony +6.6 | AlphaSignal's account of the Vals code-migration regression | Leans 5.4; each gap is modest or caveated |
| Long-horizon agents | APEX-Agents +5.4 (within error); Arena agent coding +26 | PostTrainBench -2.4 (different scaffolds); ModelDial autonomous delivery -12 | Mixed |
| Reasoning and maths | FrontierMath T4 +12; AIME +6; Mystery puzzles +10 | FrontierMath T1-3 -1.4; GPQA -0.4 | Slight 5.4 lean on the hardest items, level elsewhere |
| Factual recall | None found | SimpleQA -4 | Slight 5.3 lean |
| Finance, legal, tax, spreadsheets | Vals EMB +0.8 | Vals Finance Agent -2.5, HLAB -4.6, Legal Index -2.2; Surge GDP.xlsx -5.3, DAYJOB Finance -2.2 | Leans 5.3 from two independent evaluators; Vals gaps are individually within error |
| Documents with images | Surge GDP.pdf +4.8 | None found | 5.4 |
| Writing; Chinese-language | No independent data for 5.4 | No comparison possible | Unknown |

### Inferences
- A defensible one-line summary: "Independent tests call it a sidegrade with a better eye for front-end work, image input, and cheaper terminal runs, not an across-the-board jump."
- This contrasts with the large gap reported from Artificial Analysis's index (42 vs 32, via [Keln](https://keln.ai/blog/what-is-glm-5-4)). Epoch and Vals, the other two broad composites, show no such jump, and the report should say so.

### Gaps
- Few runs repeat at matched dates, providers and scaffolds, so small gaps cannot be separated from serving or harness differences.

## Source quality flags

### Takeaway
Prefer the evaluator's own page. Several high-ranking pages in search are aggregators, and some mix benchmark versions.

### Cited Findings
- **Van Data Team:** looks templated, with internal mismatches, but it attributes scores and its Epoch numbers match the source — [page](https://vandatateam.com/ai-model-benchmarks/glm-5-4)
- **BenchLM:** aggregator with its own composite score (66.2 vs 63.4, partial coverage). The rows I checked for Terminal-Bench, CWE-bench and FrontierMath matched the originals — [page](https://benchlm.ai/compare/glm-5-3-vs-glm-5-4)
- **BenchGecko:** ranks 5.3 above 5.4 on its own score (63.5 vs 55.7) without explaining it, and lists GLM-5.3 input at $0.077 per million, which conflicts with the $1.40 Vals lists. Avoid — [page](https://benchgecko.ai/model/glm-5-4)
- **MindStudio and EvoLink:** vendor blogs relaying KingBench. OrcaRouter says GLM-5.4's effort configuration was questioned after publication and left unresolved — [OrcaRouter](https://www.orcarouter.ai/blog/glm-5-4-benchmark)
- **LLM Stats:** a fair pointer; it states that Z.ai's win rates against GLM-5.3 (51.1% win, 25.7% tie, 23.1% loss) are self-reported and not verified — [page](https://llm-stats.com/blog/research/glm-5-4-launch)
- **Hermes-ai.net:** carries the same headline as AlphaSignal's Vals article; do not count it as a second source — [page](https://hermes-ai.net/news/z-ai-s-glm-5-4-cuts-costs-25-but-stumbles-on-code-migration/)

### Gaps
- Vals' X post and The New Stack returned 403, and the AICodeKing video was not watched.
