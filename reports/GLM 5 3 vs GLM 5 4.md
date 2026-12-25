# GLM-5.4 upgrades some jobs, not all

GLM-5.4 is the better choice for front-end work, anything with images, hard science and reasoning, and long terminal-style coding tasks. It is not a proven across-the-board improvement over GLM-5.3. **Artificial Analysis scores it 42 against 32**, but Epoch AI has the two models tied and the Vals Index puts GLM-5.3 slightly ahead. Z.ai charges the same for both, **$1.40 input, $0.26 cached input and $4.40 output per million tokens**, and at maximum effort an average Artificial Analysis task costs almost the same: **$5.08 for GLM-5.4 and $5.01 for GLM-5.3**. The bill changes with the route: GLM-5.4 uses about a third fewer credits per token on the GLM Coding Plan, while GLM-5.3 can cost about half as much on discount hosts. GLM-5.3 remains the sensible default for routine text-only coding, planning, and legal, tax and spreadsheet work, where GLM-5.4 shows no reliable gain and, on legal and tax tests, costs more. The main complaint about GLM-5.4 is not poor output but long thinking, which costs users time and quota.

## Choose by the job and how you pay

All evidence below is at maximum reasoning effort, the default for both models, unless stated. The reasoning and sources follow in later sections.

| Your situation | Choose | Why | Confidence |
|---|---|---|---|
| Web and front-end building | GLM-5.4 | Clear lead in human preference votes | High for preference, not for correctness |
| Images, video or file input | GLM-5.4 | GLM-5.3 accepts text only | High |
| Hard science and reasoning | GLM-5.4 | Largest gains on Artificial Analysis | Medium |
| Long terminal or app-building agents | GLM-5.4 | Quality is a statistical tie, but runs cost 41-48% less | Medium |
| Legal, tax and spreadsheet work | GLM-5.3 | Equal or slightly better scores; cheaper on the legal and tax tests | Medium |
| Planning and routine edits | GLM-5.3 | Users report little gain and longer waits | Low to medium, anecdotal |
| Lowest API bill | GLM-5.3 on a checked discount host | Far more price competition | High on price, medium on quality |
| GLM Coding Plan subscription | GLM-5.4, with effort lowered for open-ended jobs | About a third fewer credits per token | High on rates, medium on actual use |

## Z.ai changed the design but published no benchmark scores for GLM-5.4

*This section is first-party evidence.* GLM-5.3 kept the GLM-5.2 base model and [drew all its improvement from post-training](https://docs.z.ai/guides/llm/glm-5.3). GLM-5.4 changes the architecture: it [runs 28 layers of the GLM-5 base model twice](https://z.ai/blog/glm-5.4), which Z.ai calls a Loop Transformer. The stated size is [unchanged at 744B parameters, 40B active](https://github.com/zai-org/GLM-5), and both models offer a 1M-token context and 128K maximum output. GLM-5.4 also [adds image, video and file input](https://docs.z.ai/guides/llm/glm-5.4).

| Milestone | GLM-5.3 | GLM-5.4 |
|---|---|---|
| Launch | [About 14 Aug 2026](https://z.ai/blog/glm-5.3) | [23 Nov 2026](https://docs.bigmodel.cn/cn/update/new-releases.md) |
| API | [18 Aug](https://docs.z.ai/release-notes/new-released) | [2 Dec](https://docs.bigmodel.cn/cn/update/new-releases.md) |
| Open weights | [27 Aug UTC](https://huggingface.co/zai-org/GLM-5.3/commits/main) | [23 Dec](https://huggingface.co/zai-org/GLM-5.4/commits/main) |
| Licence: revenue above which model-hosting businesses need a Z.ai security review | [$10 billion](https://huggingface.co/zai-org/GLM-5.3/blob/main/LICENSE) | [$1 billion](https://huggingface.co/zai-org/GLM-5.4/blob/main/LICENSE) |

GLM-5.3 shipped with [16 named benchmarks and footnotes](https://huggingface.co/zai-org/GLM-5.3). For GLM-5.4, Z.ai published none. It offers one chart from an internal test, in which **GLM-5.4 beat GLM-5.3 in 51.1% of comparisons, tied in 25.7% and lost in 23.1%** ([chart](https://cdn.bigmodel.cn/markdown/feishu-77ddd119d9-1.jpg)). The Chinese guide says the test covered [200 real coding scenarios](https://docs.bigmodel.cn/cn/guide/models/glm-5.4). Z.ai does not say who judged them, at what effort, or how many runs were made. The architecture gains it does quantify come from [a 30B test model](https://z.ai/blog/glm-5.4), not GLM-5.4 itself.

Z.ai also admits the main weakness. GLM-5.4 "[tends to get caught in overly long 'marathon thinking' loops](https://z.ai/blog/glm-5.4)", though it says the extra reflection improves accuracy.

One default matters when switching. On the standard API, GLM-5.4 [keeps earlier reasoning in the conversation by default](https://docs.z.ai/guides/capabilities/thinking-mode), which GLM-5.3 did not. That can raise input tokens in multi-turn use; passing `clear_thinking: true` restores the old behaviour. Coding Plan users already had this setting on.

## Three broad indexes disagree about the size of the gain

*This section is independent evidence.* The three composite scores do not agree, and no single one should stand for the whole picture.

| Index | GLM-5.3 | GLM-5.4 | Reading |
|---|---|---|---|
| Artificial Analysis v5.0.2 | [32](https://web.archive.org/web/20261204174246/https://artificialanalysis.ai/models/glm-5-3) | [42](https://web.archive.org/web/20261215190951/https://artificialanalysis.ai/models/glm-5-4) | Large gain |
| Epoch Capabilities Index, 24 Dec | [156.8](https://epoch.ai/data/eci_scores.csv) (90% interval 154.8-159.0) | [157.5](https://epoch.ai/data/eci_scores.csv) (155.2-159.9) | Tie |
| Vals Index, 8 Dec | [58.40%](https://www.vals.ai/models/zai_glm-5.4) | [56.17%](https://www.vals.ai/models/zai_glm-5.4) | GLM-5.3 slightly ahead; no error range found |

The indexes measure different things, which probably explains part of the conflict; this is my inference, not an evaluator's finding. By my arithmetic from its published weights, about 6 of Artificial Analysis's 10 points come from three science and hard-reasoning tests: Terminal-Bench-Science (24.8% against 9.5%), CritPt physics (52.0% against 33.5%) and HLE-Diamond (36.9% against 17.9%), all from the pages linked above. Epoch builds its score from [11 inputs for GLM-5.4 and 17 for GLM-5.3](https://epoch.ai/data/benchmark_data.zip), so its two scores do not rest on identical tests. Vals ran GLM-5.4 through [Baseten](https://www.vals.ai/models/zai_glm-5.4) and GLM-5.3 through [Z.ai](https://www.vals.ai/models/zai_glm-5.3), so the host may also play a part. Test mix is not a full explanation, because Artificial Analysis favours GLM-5.4 even in its own legal and finance categories, where Vals does not.

### Artificial Analysis scores from 32 to 60 come from different tests

The index was rebuilt several times this autumn. GLM-5.3 scored [60 in August on v4.1.1](https://web.archive.org/web/20260818235611/https://artificialanalysis.ai/models/glm-5-3), [45 in September on v4.3](https://web.archive.org/web/20260908103548/https://artificialanalysis.ai/models/glm-5-3) and 32 on v5.0, without the model changing. GLM-5.4 dropped from 42 to [37 on v5.1](https://web.archive.org/web/20261220102555/https://artificialanalysis.ai/models/glm-5-4) for the same reason: a harder physics test replaced an easier one. **GLM-5.3 was never scored on v5.1 or later, so the 37 has no GLM-5.3 counterpart.** Only v5.0.2 covers both: 42 against 32 at maximum effort, and 31 against 23 at low effort.

### Front-end work is the clearest win; most other gaps are ties

| Type of work | GLM-5.4 | GLM-5.3 | Verdict |
|---|---|---|---|
| Web building, human votes ([Arena](https://arena.ai/leaderboard/code/webdev/models/glm-5.4-max-19ae)) | 1,692 ±10 | [1,620 ±6](https://arena.ai/leaderboard/code/webdev/models/glm-5.3-max-5rxy) | **GLM-5.4** |
| Working web apps ([Vals Vibe Code](https://www.vals.ai/models/zai_glm-5.4)) | 64.1% ±4.6 | [66.3% ±4.8](https://www.vals.ai/models/zai_glm-5.3) | Tie |
| Terminal tasks ([Terminal-Bench 4.1](https://www.tbench.ai/leaderboard/terminal-bench/4.1)) | 44.2% ±3.4 | 41.2% ±3.3 | Tie, leans 5.4 |
| Security patching ([CWE-bench v2](https://cwe-bench.collinear.ai/)) | 49.6% | 42.0% | Leans 5.4; GLM-5.3 ran under an output cap |
| Hardest maths ([Epoch FrontierMath T4](https://epoch.ai/data/benchmark_data.zip)) | 41.5% ±7.8 | 29.3% ±7.2 | Tie, leans 5.4 |
| Other maths ([Epoch FrontierMath T1-3](https://epoch.ai/data/benchmark_data.zip)) | 67.4% ±2.8 | 68.8% ±2.7 | Tie |
| Factual recall ([Epoch SimpleQA Verified](https://epoch.ai/data/benchmark_data.zip)) | 37% ±1.5 | 41% ±1.6 | Borderline, leans 5.3 |
| Finance agent ([Vals](https://www.vals.ai/models/zai_glm-5.4)) | 62.6% ±2.0 | [65.0% ±2.0](https://www.vals.ai/models/zai_glm-5.3) | Tie |
| Legal ([Vals Legal Index](https://www.vals.ai/models/zai_glm-5.4)) | 74.7% ±1.9 | [76.9% ±1.9](https://www.vals.ai/models/zai_glm-5.3) | Tie, leans 5.3 |
| Spreadsheets ([Surge GDP.xlsx](https://surgehq.ai/benchmarks/gdp-pdf)) | 19.1% | 24.4% | Leans 5.3; no error range |
| Documents ([Surge GDP.pdf](https://surgehq.ai/benchmarks/gdp-pdf)) | 41.4% | 36.6% | Leans 5.4; no error range |

*Ranges are 95% intervals for Terminal-Bench and one standard error for Epoch and Vals. Arena's interval type is not recorded in the notes.*

Read the headline that GLM-5.4 "[doubles vision scores](https://alphasignal.ai/news/z-ai-s-glm-5-4-doubles-vision-scores-by-running-its-layers-twice)" with care. It rests on two Artificial Analysis tests compared with GLM-5.3, a model that cannot see images, and one of them, HLE-Diamond, is [described elsewhere as a reasoning and knowledge test](https://keln.ai/blog/what-is-glm-5-4). No independent image-only test covers both models.

### Fewer wrong answers, mainly because it answers less

At maximum effort GLM-5.4's hallucination rate on Artificial Analysis is [11.9%](https://web.archive.org/web/20261215190951/https://artificialanalysis.ai/models/glm-5-4), against [38.9%](https://web.archive.org/web/20261204174246/https://artificialanalysis.ai/models/glm-5-3) for GLM-5.3. But **GLM-5.4 attempted [only 36% of the questions](https://x.com/ArtificialAnlys/status/2128925343851696499)**, and its share of correct answers fell to 26.0% from 32.3%. That suits work where a wrong answer costs more than no answer; it is a drawback for general question answering. The benefit also disappears at lower effort, where GLM-5.4's rate is [52.0% on high and 53.9% on low](https://web.archive.org/web/20261215190951/https://artificialanalysis.ai/models/glm-5-4).

## The same token price produces very different bills

[Z.ai's API prices](https://docs.z.ai/guides/overview/pricing) are identical for the two models, so any difference comes from how many tokens each uses and where you buy them.

### At maximum effort, cached input cancels the output saving

On Artificial Analysis, GLM-5.4 wrote a third fewer output tokens per task, yet the cost did not move. The breakdown confirms why: these agent tasks re-read a very large context, and about 98% of the input is billed at the cached rate.

| Per task, v5.0.2, maximum effort | GLM-5.3 | GLM-5.4 |
|---|---|---|
| Output tokens | 119.0k | 79.4k |
| Input tokens | [16.2M](https://web.archive.org/web/20261212124900/https://artificialanalysis.ai/models/glm-5-3) | [17M](https://web.archive.org/web/20261215150809/https://artificialanalysis.ai/models/glm-5-4) |
| Cost of output | $0.52 | $0.35 |
| Cost of cached input | $4.13 | $4.36 |
| **Total** | [**$5.01**](https://web.archive.org/web/20261204174246/https://artificialanalysis.ai/models/glm-5-3) | [**$5.08**](https://web.archive.org/web/20261215190951/https://artificialanalysis.ai/models/glm-5-4) |

GLM-5.4 saves $0.17 on output and spends $0.23 more on cached input. With a higher score at the same cost, it is better value on this particular index. Its newer figure of [$6.57 per task](https://artificialanalysis.ai/models/glm-5-4) belongs to v5.1.1 and must not be set against GLM-5.3's $5.01.

### At low effort GLM-5.4 costs more, but can replace GLM-5.3 at maximum

At low effort GLM-5.4 costs **[$2.71 per task](https://web.archive.org/web/20261215190951/https://artificialanalysis.ai/models/glm-5-4) against [$1.57](https://web.archive.org/web/20261204174246/https://artificialanalysis.ai/models/glm-5-3)**, about 72% more, because it reads far more input. It also scores 31 against 23. The more useful comparison is across effort levels: GLM-5.4 on low roughly matches GLM-5.3 on maximum overall (31.0 against 31.6) for 46% less money. That match hides weaker coding, however. GLM-5.4 on low scores 33.8% on Terminal-Bench 4.1 and 16.2% on FrontierCode, against 40.9% and 21.6% for GLM-5.3 on maximum. For a cheaper setting that still beats GLM-5.3's overall score, GLM-5.4 on high reaches [35.9 at $3.30](https://web.archive.org/web/20261215190951/https://artificialanalysis.ai/models/glm-5-4).

### Coding runs get cheaper; legal and tax runs get dearer

| Cost at maximum effort | GLM-5.4 | GLM-5.3 | Change |
|---|---|---|---|
| [Terminal-Bench 4.1](https://www.tbench.ai/leaderboard/terminal-bench/4.1), 330 trials | $1,518 | $2,728 | -44% |
| [Vals Terminal-Bench 4.0](https://www.vals.ai/benchmarks/terminal-bench-4), per test | $4.86 | $9.37 | -48% |
| Vals Vibe Code, per test | [$7.30](https://www.vals.ai/models/zai_glm-5.4) | [$12.45](https://www.vals.ai/models/zai_glm-5.3) | -41% |
| Vals Finance Agent, per test | [$0.63](https://www.vals.ai/models/zai_glm-5.4) | [$1.03](https://www.vals.ai/models/zai_glm-5.3) | -39% |
| Vals Legal Index, per test | [$4.42](https://www.vals.ai/models/zai_glm-5.4) | [$2.67](https://www.vals.ai/models/zai_glm-5.3) | +66% |
| Vals Tax Agent, per test | [$2.97](https://www.vals.ai/models/zai_glm-5.4) | [$1.80](https://www.vals.ai/models/zai_glm-5.3) | +65% |
| Vals legal agent (HLAB), per test | [$8.30](https://www.vals.ai/models/zai_glm-5.4) | [$3.99](https://www.vals.ai/models/zai_glm-5.3) | +108% |

Artificial Analysis shows the same split inside its flat average: GLM-5.4 cost less on its coding tests and more than twice as much on its [knowledge-work test](https://web.archive.org/web/20261215190951/https://artificialanalysis.ai/models/glm-5-4). Two independent evaluators therefore agree that **your workload, not the average, decides which model is cheaper**. Input is again the driver: on Terminal-Bench 4.1, GLM-5.4 wrote slightly more output but used [3.95 billion total tokens against 8.68 billion](https://www.tbench.ai/leaderboard/terminal-bench/4.1). The pattern is not universal: on CWE-bench, a security coding test, GLM-5.4 cost [$1.62 per run against $0.58](https://cwe-bench.collinear.ai/), although GLM-5.3's output was capped. Part of the Vals saving may also come from its host, since Baseten charges [$0.18 for cached input](https://www.baseten.co/pricing/) on GLM-5.4 where Z.ai charges $0.26.

### Discount hosts favour GLM-5.3; the subscription favours GLM-5.4

GLM-5.3 has about [50 endpoints on OpenRouter](https://openrouter.ai/api/v1/models/z-ai/glm-5.3/endpoints), many well below list price, while most of GLM-5.4's [18 endpoints](https://openrouter.ai/api/v1/models/z-ai/glm-5.4/endpoints) charge at or near it. The table prices one average Artificial Analysis task by each route; the DeepInfra and credit rows are calculations from published rates, not measured bills.

| Route, one heavy agent task | GLM-5.3 | GLM-5.4 |
|---|---|---|
| Z.ai API | $5.01 | $5.08 |
| DeepInfra, fp4 ([5.3](https://api.deepinfra.com/models/zai-org/GLM-5.3), [5.4](https://api.deepinfra.com/models/zai-org/GLM-5.4)) | $2.43 | $4.30 |
| [Coding Plan](https://docs.z.ai/devpack/overview) credits, peak | 3,166 | 2,086 |
| Coding Plan credits, off-peak | 1,583 | 1,043 |

Cheap endpoints need checking, because many run compressed (fp4) versions. Artificial Analysis rates some GLM-5.3 hosts at only [67% to 77% endpoint accuracy](https://artificialanalysis.ai/models/glm-5-3/providers), while DigitalOcean holds 99% at half Z.ai's input and output price.

On the Coding Plan, Z.ai says GLM-5.4 gets [1.5 times the quota of GLM-5.3](https://docs.z.ai/guides/llm/glm-5.4). That advantage vanishes if GLM-5.4 uses about 1.5 times as many tokens for your job. The entry Lite plan is tight either way: its [2,000 credits per five hours](https://docs.z.ai/devpack/overview) would not cover one of these heavy tasks at peak on either model. Z.ai's documentation confirms Lite from $18 a month; the $80 Pro and $168 Max prices come from [a secondary source](https://www.eesel.ai/blog/en/glm-5-4-pricing.md), so check them before buying.

## Reviewers like the output but not the wait

*This section is mostly anecdotal: small tests, usually one attempt per model, many from launch week.* Direct comparisons usually favour GLM-5.4 on quality and GLM-5.3 on time.

| Hands-on test | Quality, 5.4 vs 5.3 | Time, 5.4 vs 5.3 |
|---|---|---|
| [Conciencia Artificial, YouTube](https://www.youtube.com/watch?v=mkxe8FNZDbE), 3 shared tasks | Better on 2, tied on 1 | About 3 to 5 times longer |
| [AICodeKing, YouTube](https://www.youtube.com/watch?v=AnTx-vALNH4), affiliate link, early access | 33.2 vs 27.5 out of 60 | Not compared |
| [Bug Hunt Bench](https://github.com/phuryn/bug-hunt-bench), 105 planted bugs | 28 vs 19 fixed | 70 vs 40 minutes |
| [Dong Daoli, AiCoin](https://www.aicoin.com/en/article/559778), 3D and games | Better visuals | 79 vs 28 minutes |
| [ZeroQuarry, Hacker News](https://news.ycombinator.com/item?id=50924514), finding vulnerabilities | Found 71% vs 80%; severity right 83% vs 68% | 190 vs 154 minutes |

Bug Hunt Bench's own notes show identical set-ups of other models [varying by 8 to 14 points](https://raw.githubusercontent.com/phuryn/bug-hunt-bench/main/results/run-notes.md), so its nine-bug gap is not firm.

YouTube titles repeat one theme. Bijan Bowen's widely viewed review is called "[The BEST Model I Can't Recommend!](https://www.youtube.com/watch?v=UEgw4P7aWY4)", and y8y.systems asks "[So Why Won't I Use It?](https://www.youtube.com/watch?v=u1nwAIvIfto)". Max Blade reports [20 hours and about $170 in plan fees](https://www.youtube.com/watch?v=AP6-geE7OoI) to build four things. There are clear positives too: a Russian channel used GLM-5.4 to [split a service out of a production codebase and shipped it](https://www.youtube.com/watch?v=mBAk16uyj7w).

Everyday users see a smaller gain. One Hacker News user of both models calls GLM-5.4 "[marginally smarter at the cost of way over-thinking some problems](https://news.ycombinator.com/item?id=50754743)", and another says it plans "[as well as 5.3 did](https://news.ycombinator.com/item?id=51024821)". Chinese reviewers report [visible progress](https://www.woshipm.com/ai/6499715.html) on websites and 3D work, alongside rate limits and overload errors. A V2EX user found the coding feel [similar to 5.3 but image reading much better](https://www.v2ex.com/t/1259088).

### Benchmarks say GLM-5.4 is faster; most testers say slower

Artificial Analysis's figures put GLM-5.4 ahead on time per task on Z.ai's API. These are calculated, not timed: its pages define the figure as output tokens per task divided by output speed, which leaves out the time tools take to run. On 4 December GLM-5.4 came out at [15.8 minutes](https://web.archive.org/web/20261204165044/https://artificialanalysis.ai/models/glm-5-4) against [24.0](https://web.archive.org/web/20261204174246/https://artificialanalysis.ai/models/glm-5-3); in the mid-December archives it was [13.2](https://web.archive.org/web/20261215150809/https://artificialanalysis.ai/models/glm-5-4) against [23.0](https://web.archive.org/web/20261212124900/https://artificialanalysis.ai/models/glm-5-3). The gap therefore comes from writing fewer tokens, since both models now stream at [98 tokens per second](https://artificialanalysis.ai/models/glm-5-4). Vals also found GLM-5.4 faster on Terminal-Bench 4.0, at [32 minutes against 83](https://www.vals.ai/benchmarks/terminal-bench-4), though on different hosts.

Most testers who timed both found the opposite, and in the Conciencia Artificial test GLM-5.4 wrote 3.4 to 4.7 times more output tokens. So the conflict is about how much the model thinks, not only how fast the server runs. Open-ended jobs may trigger the long loops Z.ai describes, and launch-week load may have added to the delay: the Bug Hunt Bench author logged [73 overload errors](https://x.com/PawelHuryn/status/2125192951194083748). Load cannot be the whole story, because his 70 against 40 minutes already [excludes forced waits](https://github.com/phuryn/bug-hunt-bench). No source tests either explanation. If waiting is the problem, the host matters more than the model: GLM-5.4 takes from [3.7 to 24.9 minutes per task](https://artificialanalysis.ai/models/glm-5-4/providers) depending on provider, and the fastest charges about the same per task as Z.ai.

## What this evidence cannot settle

No YouTube transcripts were available, so video findings come from titles and creators' descriptions. No Reddit threads were read directly, which leaves out the community where many Coding Plan users post. X posts, including Artificial Analysis's own commentary, were seen only as search extracts. No tester was found who ran repeated trials of both models under identical conditions, and there is almost no self-hosting feedback because GLM-5.4's weights are one day old. No independent evidence compares the two on writing or Chinese-language work.

Four data points need care. Artificial Analysis's 33% output saving is a weighted per-task figure; [raw totals for the whole run](https://web.archive.org/web/20261204102126/https://artificialanalysis.ai/models/glm-5-4) differ by only 9%. The notes list the same $4.86 GLM-5.4 cost for Vals' Terminal-Bench 4.0 and [4.1](https://www.vals.ai/benchmarks/terminal-bench-4-1), which may be a coincidence or a copying error, so treat the 48% saving as less certain than the official leaderboard's 44%. CritPt physics scores appear as 52.0% against 33.5% on Artificial Analysis but [70.0% against 57.4%](https://epoch.ai/data/benchmark_data.zip) in Epoch's copy; Artificial Analysis uses a "hard subset", which probably explains it. Where secondary pages gave slightly different figures, such as 1,623 for GLM-5.3 on Arena, this report uses the evaluator's own page.

## Conclusion

GLM-5.4 is best treated as a second tool rather than a replacement. Its gains are concentrated in work that is visual, scientific or long and well specified, and its costs show up as waiting time and quota more than as a higher token price. Reasoning effort matters as much as the version number: most complaints come from the maximum setting, and GLM-5.4 on high is an option few reviewers tested.

The practical next step is a small trial on your own work. Run ten typical tasks through GLM-5.3 on maximum and GLM-5.4 on high and maximum, on the same host, and record total input tokens, time and whether the result was usable. Total input matters most, because it drives the bill on long agent tasks and is the number most reviews leave out.
