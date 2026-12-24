# What Z.ai officially says about GLM-5.3 and GLM-5.4

Accessed 24 December 2026. Labels: **[1P]** = first-party (z.ai, docs.z.ai, docs.bigmodel.cn, huggingface.co/zai-org, github.com/zai-org). **[2P]** = secondary. Quotes come from the raw page source, not from a summary. Chinese quotes carry my own translation. Chart values were read directly from Z.ai's image files.

## 1. What was announced, and when?

### Takeaway
GLM-5.4 was launched on 23 Nov 2026 (Coding Plan, ZCode, chat), its API opened on 2 Dec, and its open weights went up on Hugging Face on **23 Dec 2026, the day before this research**. Any source saying "GLM-5.4 weights are not available" is now out of date. GLM-5.3 followed the same pattern faster: about 14 Aug launch, 18 Aug API, 28 Aug weights.

### Cited Findings

| Milestone | GLM-5.3 | GLM-5.4 |
|---|---|---|
| Announcement / blog | About 14 Aug 2026. [1P] blog says "Today we are releasing GLM-5.3" but shows no date; a footnote reads "Dominance score reported as of 2026/08/14" — [Z.ai blog](https://z.ai/blog/glm-5.3). [2P] gives 14 Aug — [Apidog](https://apidog.com/id/blog/what-is-glm-5-3/) | 23 Nov 2026. [1P] "**2026-11-23** GLM-5.4 新一代旗舰模型上线" (new-generation flagship goes live) — [BigModel release notes](https://docs.bigmodel.cn/cn/update/new-releases.md) |
| Coding Plan | At launch. [1P] "We've rolled out GLM-5.3 to all GLM Coding Plan users." — [Z.ai blog](https://z.ai/blog/glm-5.3) | At launch. [1P] blog lists Coding Plan, ZCode and Z.ai Chat as available and "API (Coming Soon)" — [Z.ai blog](https://z.ai/blog/glm-5.4) |
| API | 18 Aug 2026 [1P] — [Z.ai release notes](https://docs.z.ai/release-notes/new-released). Chinese notes say 19 Aug — [BigModel release notes](https://docs.bigmodel.cn/cn/update/new-releases.md). [2P] reported on 18 Aug — [VentureBeat](https://venturebeat.com/technology/glm-5-3-hits-the-api-at-1-4-4-4-per-million-tokens) | 2 Dec 2026. [1P] "**2026-12-02** GLM-5.4 模型 API 上线" (model API goes live) — [BigModel release notes](https://docs.bigmodel.cn/cn/update/new-releases.md) |
| Open weights | 28 Aug 2026. [1P] first commit "Initial commit 0828", timestamp 2026-08-27 17:16 UTC — [HF commits](https://huggingface.co/zai-org/GLM-5.3/commits/main) | **23 Dec 2026**. [1P] "Initial commit" 2026-12-23 11:21 UTC; "Update LICENSE" 15:32 UTC — [HF commits](https://huggingface.co/zai-org/GLM-5.4/commits/main). GitHub commit "Add GLM-5.4" merged 2026-12-23 — [zai-org/GLM-5](https://github.com/zai-org/GLM-5/commits/main) |

- [1P] On weights at launch, GLM-5.3: "We will release the weights in two weeks after launch, once safety evaluation and hardening are complete." — [Z.ai blog](https://z.ai/blog/glm-5.3)
- [1P] On weights at launch, GLM-5.4: "We plan to open-source the model weights responsibly after completing necessary safety hardening." No date was given — [Z.ai blog](https://z.ai/blog/glm-5.4)
- [1P] Three GLM-5.4 repos are public and ungated: [GLM-5.4](https://huggingface.co/zai-org/GLM-5.4) (listed as MXFP8), [GLM-5.4-FP8](https://huggingface.co/zai-org/GLM-5.4-FP8), [GLM-5.4-BF16](https://huggingface.co/zai-org/GLM-5.4-BF16). ModelScope links are listed in the [GitHub README](https://github.com/zai-org/GLM-5)
- [2P quoting 1P] Z.ai's X post of 2 Dec: "GLM-5.4 API is now available on Z.ai API Platform (api.z.ai) and across partner ecosystems." and "Pricing remains the same as GLM-5.3." — quoted by [labmemo](https://labmemo.com/zai-glm-5-4-api-available-2026-12/); original at x.com/Zai_org/status/2127978422441767192 could not be opened
- [1P] The company is listed in Hong Kong (2513). [2P, search summary only, filing not opened] It is now named Z.AI Co., Ltd, short name "Z.AI" since 17 July 2026 — [stock code 2513 filing](https://www1.hkexnews.hk/listedco/listconews/sehk/2026/0714/2026071400984.pdf)

### Inferences
- The gap from launch to weights was about 14 days for GLM-5.3 and 30 days for GLM-5.4.
- Hugging Face shows a repo "createdAt" of 1 Dec for GLM-5.4. The first commit is dated 23 Dec, so 1 Dec is probably when a private repo was set up, not the release date.
- "GLM-5.4 is closed / proprietary" claims were right until 22 Dec and are stale now.

### Gaps
- The English release notes page has no GLM-5.4 entry at all; its newest entry is 26 Aug 2026. The 23 Nov and 2 Dec dates rest on Z.ai's Chinese platform notes.
- No blog post or X post announcing the 23 Dec weights was found. The evidence is the repos themselves.
- No HKEX filing mentioning GLM-5.4 was found. Search was limited, not exhaustive.

## 2. What is technically different?

### Takeaway
Confirmed: GLM-5.4 is a "Loop Transformer" that runs 28 layers of the GLM-5 base twice, and it adds image, video and file input. The parameter count is essentially unchanged (744B total, 40B active for both). Context (1M) and max output (128K) are the same.

### Cited Findings

| Item | GLM-5.3 | GLM-5.4 |
|---|---|---|
| Positioning | "uses the same base model as GLM-5.2, with all improvements driven by post-training" — [docs](https://docs.z.ai/guides/llm/glm-5.3) | "the first built on the Loop Transformer architecture" — [docs](https://docs.z.ai/guides/llm/glm-5.4) |
| Size stated by Z.ai | 744B-A40B — [GitHub README](https://github.com/zai-org/GLM-5) | 744B-A40B — [GitHub README](https://github.com/zai-org/GLM-5); blog says "750B scale" — [blog](https://z.ai/blog/glm-5.4) |
| Parameters counted in the HF files | 753.33B — [HF API](https://huggingface.co/api/models/zai-org/GLM-5.3) | 753.99B — [HF API](https://huggingface.co/api/models/zai-org/GLM-5.4) |
| Download size, main repo | about 756 GB (same source) | about 780 GB (same source) |
| Layers | 78 — [config](https://huggingface.co/zai-org/GLM-5.3/raw/main/config.json) | 78 stored: 26 prelude + 28 looped (x2) + 24 coda — [config](https://huggingface.co/zai-org/GLM-5.4/raw/main/config.json) |
| Input | "currently supports text-only inputs" — [docs](https://docs.z.ai/guides/llm/glm-5.3) | "Video / Image / Text / File" — [docs](https://docs.z.ai/guides/llm/glm-5.4) |
| Output | Text | Text |
| Context / max output | 1M / 128K | 1M / 128K |
| Thinking | Always on; `low`, `high`, `max` (default `max`) | Always on; `low`, `high`, `max` (default `max`) — [migration guide](https://docs.z.ai/guides/overview/migrate-to-glm-new) |
| Speed claimed | None found in the GLM-5.3 guide | "up to 200 tokens/s during off-peak hours and 70–80 tokens/s at peak load" — [docs](https://docs.z.ai/guides/llm/glm-5.4) |
| Licence | "GLM-5.3 License": security review if revenue exceeds **10 billion** US dollars — [LICENSE](https://huggingface.co/zai-org/GLM-5.3/blob/main/LICENSE) | "GLM-5.4 License": same text, threshold cut to **1 billion** — [LICENSE](https://huggingface.co/zai-org/GLM-5.4/blob/main/LICENSE) |

All rows are [1P].

- [1P] Loop: "GLM-5.4 loops 28 layers of the GLM-5 base model for two iterations." — [blog](https://z.ai/blog/glm-5.4)
- [1P] How it was made: "Instead of pre-training from scratch, we adapted an already pre-trained base model into a Loop Transformer through continued training." — [blog](https://z.ai/blog/glm-5.4)
- [1P] Three supporting changes: per-token gates on each pass; a hybrid KV cache where "an extra loop only costs one sliding window of KV cache rather than a full context cache"; reuse of the first pass's sparse attention indices — [blog](https://z.ai/blog/glm-5.4)
- [1P] The architecture diagram places the loop at layers 27–54 with a 128-token second-pass window — [diagram](https://z-ai-bj.oss-cn-beijing.aliyuncs.com/prompts-rich-media-resources/5.4-blog/image.png); the config agrees (`loop_layers` 28, `loop_cycles` 2, `loop_swa_window` 128) — [config](https://huggingface.co/zai-org/GLM-5.4/raw/main/config.json)
- [1P] Headline claim: "reaching intelligence levels comparable to 2T-3T parameter models" — [blog](https://z.ai/blog/glm-5.4)
- [1P] Admitted weakness: "it tends to get caught in overly long 'marathon thinking' loops, though this prolonged reflection and self-correction does consistently improve accuracy" — [blog](https://z.ai/blog/glm-5.4)
- [1P] Deployment cost is acknowledged as higher than GLM-5.3 but "well under control"; no figure given — [blog](https://z.ai/blog/glm-5.4)
- [1P] Licence clause (GLM-5.4): applies if the licensee or an affiliate "operates a Model as a Service business, and the aggregate revenue of the Licensee and its affiliates exceeds 1 billion US dollars ... in total over any consecutive 12 months"; it "must pass Z.AI's security review before using the Software or its derivative works for any commercial purpose." Otherwise free to use, modify, distribute and sell — [LICENSE](https://huggingface.co/zai-org/GLM-5.4/blob/main/LICENSE). GLM-5.2 was MIT — [HF](https://huggingface.co/zai-org/GLM-5.2)
- [1P] API file input: single file limit "50M"; pdf, txt, word, jsonl, xlsx, pptx; files cannot be sent together with images or video in one request — [API reference](https://docs.z.ai/api-reference/llm/chat-completion)

### Inferences
- 26 + 28x2 + 24 = 106 layer executions per token against 78 for GLM-5.3, about 36% more layer passes. This is my arithmetic from the config; Z.ai does not state it. It is not a direct measure of cost.
- The extra 0.66B parameters in the HF files are probably mostly the new vision encoder plus the loop gates.
- The two licences are word for word the same apart from the name and the threshold (checked with a text diff).

### Gaps
- No GLM-5.4 technical report. The model card cites the older GLM-5 report (arXiv 2602.15763), which I did not open.
- Z.ai does not say how "2T-3T" equivalence was measured.

## 3. Which official benchmark numbers exist?

### Takeaway
Confirmed: Z.ai published **no named-benchmark score for the GLM-5.4 flagship**, in the blog, English docs, Chinese docs, Hugging Face card or GitHub README. It offers one internal win-rate chart (51.1% wins vs GLM-5.3) and an ablation on a 30B test model. GLM-5.3 by contrast shipped with 16 benchmarks and detailed footnotes.

### Cited Findings

**GLM-5.4 win-rate chart** [1P] — [chart image](https://cdn.bigmodel.cn/markdown/feishu-77ddd119d9-1.jpg), shown in the [English guide](https://docs.z.ai/guides/llm/glm-5.4) and [Chinese guide](https://docs.bigmodel.cn/cn/guide/models/glm-5.4)

| GLM-5.4 against | Win | Tie | Lose |
|---|---|---|---|
| GLM-5.3 | 51.1% | 25.7% | 23.1% |
| Kimi K3.1 Pro | 41.8% | 26.9% | 31.3% |
| DeepSeek-V4.1-Flash-1017 | 36.6% | 30.2% | 33.2% |

- [1P] Methodology appears only in Chinese: "为了测试模型在实际编程任务中的能力，我们进行了 200 个真实场景的编程实战评测。" (To test the model on practical coding tasks, we ran a hands-on coding evaluation of 200 real scenarios.) — [Chinese guide](https://docs.bigmodel.cn/cn/guide/models/glm-5.4)
- [1P] Chinese claim attached to it: "GLM-5.4 依旧是 Coding 体感最强的国产模型" (still the domestic model with the strongest coding feel), strong in visual coding, visual replication and long tasks — [Chinese guide](https://docs.bigmodel.cn/cn/guide/models/glm-5.4)
- [1P] The English guide shows the chart with no explanation. The blog post does not contain the chart at all (checked in the page's source) — [English guide](https://docs.z.ai/guides/llm/glm-5.4), [blog](https://z.ai/blog/glm-5.4)

**30B ablation (not the flagship)** [1P] — [table image](https://cdn.bigmodel.cn/markdown/feishu-66636cb34d-3.jpg), [blog](https://z.ai/blog/glm-5.4)

| Benchmark | 30B baseline | 30B + loop | Gain | Average length change |
|---|---|---|---|---|
| AIME25 | 19.17 | 30.42 | 11.3 | -635 tokens (-2%) |
| GPQA-Diamond | 47.58 | 56.26 | 8.7 | -2,473 (-11.7%) |
| AA-LCR | 40.33 | 47.67 | 7.3 | -539 (-9.7%) |
| MMLU-Pro | 71.65 | 75.05 | 3.4 | -863 (-14.9%) |
| IFBench | 50.20 | 53.47 | 3.3 | -763 (-13.0%) |

- [1P] Conditions: same parameter count, "only ~10% more total training compute", evaluated "after 200K long-context SFT, with thinking mode enabled" — [blog](https://z.ai/blog/glm-5.4)
- Conflict between Z.ai's own versions: English says the largest gains are in "math, scientific reasoning, and long-context tasks"; Chinese says "数学推理、长上下文和代码" (math, long context **and code**). The published table has no coding benchmark — [English](https://docs.z.ai/guides/llm/glm-5.4), [Chinese](https://docs.bigmodel.cn/cn/guide/models/glm-5.4)

**GLM-5.3 benchmark table** [1P, vendor-reported] — [Hugging Face card](https://huggingface.co/zai-org/GLM-5.3)

| Benchmark | GLM-5.3 | GLM-5.2 | Kimi K3 | DeepSeek-V4 Pro-0813 | Qwen3.8-Max | Opus 4.8 | Fable 5 (w/ fallback) | GPT-5.6 Sol |
|---|---|---|---|---|---|---|---|---|
| Terminal Bench 2.1 | 88.2 | 81.0 | 88.3 | 87.9 | 86.6 | 85.0 | 88.0 | 88.8 |
| Terminal Bench 3.0 | 28.3 | 4.6 | 17.4 | – | – | 21.1 | 33.7 | 34.6 |
| DeepSWE v1.1 | 66.9 | 46.2 | 67.5 | 62.7 | 56.6 | 58.0 | 69.7 | 72.7 |
| NL2Repo | 58.0 | 48.9 | 58.0 | 61.1 | 55.9 | 69.7 | – | – |
| ProgramBench (Almost Solved) | 19.0 | 9.5 | 17.5 | – | 10.5 | 15.5 | 33.0 | 23.0 |
| FrontierSWE | 78.1 | 67.5 | – | – | – | 66.5 | 88.2 | – |
| SWE-Marathon v1.1 | 42.5 | 19.4 | 48.1 | – | – | 48.8 | 33.1 | 42.5 |
| PostTrainBench | 39.8 | 31.7 | 32.0 | – | – | 32.9 | 41.8 | 36.2 |
| CyberGym | 84.5 | 77.2 | 80.0 | 83.3 | 78.5 | 78.1 | 83.8 | 83.6 |
| ExploitGym (2h / 6h) | 105 / 130 | 29 / 39 | 36 / 70 | – | 14 / 26 | 80 / 120 | 181 / 247 | 216 / 293 |
| ExploitBench | 54.4 | 24.4 | 32.2 | – | 28.8 | 40.0 | 78.0 | 76.5 |
| Toolathlon Verified | 73.0 | 59.9 | 76.5 | 74.1 | 72.5 | 76.2 | 74.7 | 74.9 |
| AutomationBench v1.0.6 | 48.2 | 26.2 | 46.7 | 43.2 | 39.8 | 41.0 | 46.2 | 45.8 |
| Agents' Last Exam (CLI) | 28.5 | 23.8 | 27.6 | 25.7 | 27.0 | 25.7 | 23.8 | 28.6 |
| HLE w/ Tools | 62.5 | 54.7 | 59.8 | 60.0 | 56.2 | 57.9 | 63.9 | 64.5 |
| GDPval-AA v2 | 1769 | 1508 | 1682 | 1590 | 1739 | 1588 | 1743 | 1730 |

- [1P] Label mismatch: the card files 83.8 / 78.0 / 181-247 under "Fable 5 (w/ fallback)", while Z.ai's text and chart attribute the same cyber scores to "Mythos 5" — [card](https://huggingface.co/zai-org/GLM-5.3), [docs](https://docs.z.ai/guides/llm/glm-5.3)
- [1P] Z.ai Code Bench (private, in-house): at Max effort GLM-5.3 "reaches 34.5% at roughly 75K output tokens per task, compared with 23.4% at 96K for GLM-5.2"; at High, 31.4% at about 50K, against Claude Opus 4.8 at 29.5% with 120K; Claude Fable 5 leads at 39.5% — [docs](https://docs.z.ai/guides/llm/glm-5.3)
- [1P] Most scores were run by Z.ai in the Claude Code 2.1.207 harness; GDPval-AA v2 was "evaluated by Artificial Analysis" and FrontierSWE by Proximal — [card footnotes](https://huggingface.co/zai-org/GLM-5.3)
- [1P] Security work: "2,436 vulnerabilities across 269 projects, including 1,097 medium-to-high severity issues" — [docs](https://docs.z.ai/guides/llm/glm-5.3)

### Inferences
- Counting only decided matchups, GLM-5.4 beat GLM-5.3 in about 69% of them (51.1 / 74.2), Kimi K3.1 Pro in 57%, and DeepSeek-V4.1-Flash-1017 in 52%. The last is close to a coin flip on 200 tasks. My arithmetic.
- GLM-5.4 failed to beat GLM-5.3 (tied or lost) in 48.8% of comparisons.
- The "50%" gain for GLM-5.3 is relative: 23.4% to 34.5% is 11.1 points, or about 47%.
- Left out for GLM-5.4: every benchmark used for GLM-5.3, Z.ai Code Bench, all cyber benchmarks, any vision benchmark, and any comparison with OpenAI, Anthropic or Google models. No official source allows a like-for-like benchmark comparison of 5.3 and 5.4.

### Gaps
- Not disclosed for the win-rate test: who judged (human or model), prompts, effort level, harness, number of runs, confidence interval, task list. The Chinese text says 200 scenarios but does not say whether each competitor was run on all 200.
- Z.ai gives no reason for omitting benchmarks.

## 4. Official prices and Coding Plan quota

### Takeaway
API list prices are identical: $1.40 input, $0.26 cached input, $4.40 output per 1M tokens. The difference is in the Coding Plan, where GLM-5.4 costs about one third less quota per token than GLM-5.3, giving 1.5x the usage.

### Cited Findings

| Per 1M tokens [1P] | GLM-5.3 | GLM-5.4 | GLM-5.3-Flash (context) |
|---|---|---|---|
| Input | $1.40 | $1.40 | $0.15 |
| Cached input | $0.26 | $0.26 | $0.03 |
| Cached input storage | Limited-time free | Limited-time free | Limited-time free |
| Output | $4.40 | $4.40 | $0.50 |
| China platform, input / cached / output | 8 / 2 / 28 yuan | 8 / 2 / 28 yuan | 0.8 / 0.23 / 2.8 yuan |

Sources: [Z.ai pricing](https://docs.z.ai/guides/overview/pricing), [BigModel pricing](https://docs.bigmodel.cn/cn/guide/start/pricing). Neither page lists a context-length tier or an off-peak API discount for these two models. The China page says models that support its Batch API are billed at half price, but its [Batch API guide](https://docs.bigmodel.cn/cn/guide/tools/batch) does not list GLM-5.3 or GLM-5.4 among supported models (it lists older GLM-4 family models).

**Coding Plan credit rates** [1P] — [plan overview](https://docs.z.ai/devpack/overview)

| Multiplier | Input | Cached input | Output |
|---|---|---|---|
| GLM-5.4 | 4.6 | 1.1 | 16 |
| GLM-5.3 | 6.9 | 1.7 | 24 |
| GLM-5.3-Flash (promo) | 1.15 | 0.28 | 4 |

- [1P] Formula: (input x multiplier + cached x multiplier + output x multiplier) / 10,000 — [plan overview](https://docs.z.ai/devpack/overview)
- [1P] "During off-peak hours, model usage is charged at 50% of the standard credit rate." Peak is Monday to Friday 14:00–18:00 UTC+8 — [plan overview](https://docs.z.ai/devpack/overview)
- [1P] Credits per 5 hours / per week: Lite 2,000 / 10,000; Pro 12,000 / 60,000; Max 28,000 / 140,000. Plans start "at just 18 USD per month" — [plan overview](https://docs.z.ai/devpack/overview)
- [1P] Z.ai's estimate at 95% cache hits, million tokens per week: Lite 72–146 (5.4) vs 48–97 (5.3); Pro 440–870 vs 290–580; Max 1,014–2,028 vs 676–1,352 — [plan overview](https://docs.z.ai/devpack/overview)
- [1P] "For users on weekly quota plans, the available quota for GLM-5.4 is increased to 1.5× that of GLM-5.3." — [GLM-5.4 guide](https://docs.z.ai/guides/llm/glm-5.4)
- [1P] Legacy V2 plans: GLM-5.4 counts "0.67× during off-peak hours and 2× during peak hours"; GLM-5.3 counts "1× ... and 3×" — [plan update notice](https://docs.z.ai/devpack/notice/usage-revision)
- [1P] Promotion for Flash only: half-rate quota from 24 Nov 2026 to 31 Jan 2027 — [plan overview](https://docs.z.ai/devpack/overview). The team-plan and legacy-plan pages still say it ends 24 Dec — [team plan](https://docs.z.ai/devpack/teamplan), [notice](https://docs.z.ai/devpack/notice/usage-revision)

### Inferences
- Same price per token does not mean same cost per task. Z.ai admits GLM-5.4 can think for a very long time, and output tokens are the expensive part. Official sources give no tokens-per-task figure for GLM-5.4.
- Worked example (my arithmetic): 1M fresh input + 1M output costs $5.80 on either model.

### Gaps
- Pro and Max dollar prices could not be read; the [subscribe page](https://z.ai/subscribe) loads them by script.
- No end date is given for free cache storage.

## 5. What changes when moving from 5.3 to 5.4?

### Takeaway
Little breaks. Z.ai says text parameters are the same. The one real behaviour change on the standard API is that earlier reasoning is now kept by default (`clear_thinking` defaults to `false`), which can raise input tokens in multi-turn use.

### Cited Findings
- [1P] "Text parameters are consistent with GLM-5.3, with support for a 1M-token context window." — [GLM-5.4 guide](https://docs.z.ai/guides/llm/glm-5.4)
- [1P] Default changed: "Starting from **GLM-5.4**, this capability is **enabled by default** (`thinking.clear_thinking` defaults to `false`) on **all endpoints**. For earlier models, it is **enabled by default** on the **Coding Plan endpoint** and **disabled by default** on the **standard API endpoint**." — [Thinking Mode](https://docs.z.ai/guides/capabilities/thinking-mode)
- [1P] What it requires: "you must return the complete, unmodified reasoning_content back to the API" — [Thinking Mode](https://docs.z.ai/guides/capabilities/thinking-mode). The API reference warns that missing or reordered blocks "may degrade performance", and recommends clearing for general chat "to reduce context length and cost" — [API reference](https://docs.z.ai/api-reference/llm/chat-completion)
- [1P] To keep the old behaviour, pass `clear_thinking: true`. The Chinese migration guide has this step; the English one leaves it out — [Chinese guide](https://docs.bigmodel.cn/cn/guide/start/migrate-to-glm-new), [English guide](https://docs.z.ai/guides/overview/migrate-to-glm-new)
- [1P] Thinking cannot be turned off on either model; `thinking.type: "disabled"` returns an error. This began with GLM-5.3, so it only affects people coming from 5.2 or earlier — [Deep Thinking](https://docs.z.ai/guides/capabilities/thinking), [GLM-5.3 guide](https://docs.z.ai/guides/llm/glm-5.3)
- [1P] New input: images through `image_url` blocks (URL preferred, or Base64), plus video and files — [GLM-5.4 guide](https://docs.z.ai/guides/llm/glm-5.4)
- [1P] Recommended settings: `temperature: 1`, `top_p: 0.95`, `reasoning_effort: max`, `clear_thinking: false`, and both `stream` and `tool_stream` on for streaming — [GLM-5.4 guide](https://docs.z.ai/guides/llm/glm-5.4)
- [1P] Context advice differs by site. The Chinese Coding Plan guide recommends a 512,000-token client window "为获得更好的编码效果" (for better coding results); the English page sets 1,000,000 — [Chinese](https://docs.bigmodel.cn/cn/coding-plan/latest-model), [English](https://docs.z.ai/devpack/latest-model)
- [1P] Z.ai suggests pairing models: GLM-5.4 for design and review, GLM-5.3-Flash for everyday coding and tests — [Chinese usage guide](https://docs.bigmodel.cn/cn/coding-plan/learning-resources/flash-and-glm-5-4)
- [1P] GLM-5.3 remains listed in current pricing and in all Coding Plans — [pricing](https://docs.z.ai/guides/overview/pricing), [plan overview](https://docs.z.ai/devpack/overview)

### Inferences
- Someone on GLM-5.3 through the Coding Plan already had preserved thinking on, so the switch is close to a model-name change. Someone on the standard API should decide on `clear_thinking` first.
- Self-hosters see no default change: both Hugging Face chat templates already default `clear_thinking` to false. They do need new serving code, because the architecture class changed from `glm_moe_dsa` to `glm_loop`.

### Gaps
- No deprecation or shutdown date for GLM-5.3 was found in the pages checked. That is absence of evidence, not a promise of support.
- The migration guide is written for people coming "from GLM-5.2 or other earlier models"; there is no dedicated 5.3-to-5.4 guide.
- Z.ai's docs disagree on unknown `reasoning_effort` values: one page says other input "will result in an error", then lists mappings for some of them — [Deep Thinking](https://docs.z.ai/guides/capabilities/thinking).
