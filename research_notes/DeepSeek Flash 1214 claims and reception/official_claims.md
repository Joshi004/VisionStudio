# DeepSeek-V4.1-Flash-1214: official DeepSeek claims and Flash-line lineage

Research date: 2026-12-15, one day after the release. Source labels used below:
- **[OFFICIAL]**: DeepSeek's own pages: the API changelog, the news posts (EN and zh-cn), the pricing page, and the Hugging Face model cards.
- **[OFFICIAL-image]**: numbers that appear only in DeepSeek chart images. I could not read the image text myself, so these come to us through press.
- **[3P]**: press or third-party paraphrase.

Fetch notes:
- X/Twitter returned HTTP 402, so I could not read DeepSeek's X posts directly.
- I could not open the ModelScope page.
- The news page's three chart images have empty alt text.

---

## 1. What is new in 1214 versus 1017 (headline claims)

### Takeaway
DeepSeek pitches 1214 as **"More autonomy. Less effort."** It is a weights-only agent upgrade on the same API. The claimed changes are:
- parallel tool calls, which cut end-to-end time at about the same output length
- a better performance vs. wall-clock-time Pareto frontier on DeepSWE v1.1 and Terminal-Bench 4.1
- long-horizon computer use through supported harnesses
- vibe-coding and project-from-scratch building, including 3D and video-to-3D scene reconstruction
- "self-improvement" skills such as kernel and operator writing and infra/framework design
- joint training on NVIDIA GPUs and Huawei Ascend 950DT

### Cited Findings
- **[OFFICIAL]** The news post is titled "DeepSeek-V4.1-Flash-1214: More Autonomy, Less Effort" and dated 2026/12/14. The model is live on Web, App and API, and API calls are unchanged. [DeepSeek news](https://api-docs.deepseek.com/news/news261214/)
- **[OFFICIAL]** Changelog, 2026-12-14:
  - V4.1 Flash is updated to V4.1-Flash-1214, "trained on NVIDIA and Ascend 950DT GPUs".
  - "The API calling method and pricing remain unchanged." Use `deepseek-flash`.
  - [Changelog](https://api-docs.deepseek.com/updates/)
- **[OFFICIAL, zh]** Joint training: "通过英伟达 GPU 和昇腾 950DT 联合训练" ("jointly trained on NVIDIA GPUs and Ascend 950DT"). [DeepSeek zh news](https://api-docs.deepseek.com/zh-cn/news/news261214)
  - DeepSeek gives no compute split. AI Weekly, via VentureBeat, notes that the ratio is withheld. [VentureBeat](https://venturebeat.com/technology/deepseek-v4-1-flash-1214-arrives-as-open-weights-under-mit-license-with-autonomous-desktop-control)
- **[OFFICIAL, zh] Parallel tool calls:** "借助并行工具调用，显著压缩了模型等待工具返回结果的次数与时间，将端到端任务耗时极大缩短" ("parallel tool calls significantly cut the number and duration of waits for tool results, greatly shortening end-to-end task time"). [zh news](https://api-docs.deepseek.com/zh-cn/news/news261214)
  - The changelog adds that total output length is similar to the previous version. [Changelog](https://api-docs.deepseek.com/updates/)
  - The HF card says that, compared with 1017, the model "keeps total output length comparable while using parallel tool calling to reduce round trips and end-to-end time" (paraphrase by the fetch tool). [HF card](https://huggingface.co/deepseek-ai/DeepSeek-V4.1-Flash-1214)
- **[OFFICIAL, zh] Pareto claim:** "在 Coding 任务（DeepSWE v1.1）与长程任务（Terminal-Bench 4.1）上，性能—墙钟时间帕累托前沿显著优化" ("on coding (DeepSWE v1.1) and long-horizon (Terminal-Bench 4.1) tasks, the performance–wall-clock-time Pareto frontier is significantly improved"). [zh news](https://api-docs.deepseek.com/zh-cn/news/news261214)
  - The Decoder quotes the English chart caption as "a major improvement in the trade-off between quality and runtime". [The Decoder](https://the-decoder.com/deepseeks-v4-1-flash-1214-update-speeds-up-agents-with-parallel-tool-calls-and-expanded-computer-control/)
- **[OFFICIAL, zh] Computer use:** "模型即可通过后台使用电脑、读取屏幕信息并完成一系列操作行为" ("the model can use a computer in the background, read the screen and carry out a series of operations"). This applies with a suitable agent framework, permissions and clear instructions. [zh news](https://api-docs.deepseek.com/zh-cn/news/news261214)
  - The changelog says it requires "the required permissions and clear instructions" and describes "improved long-horizon autonomous operation". [Changelog](https://api-docs.deepseek.com/updates/)
  - **Harnesses:** DeepSeek Harness, Codex, Claude Code, OpenCode.
  - **CUA backends:** DSH CUA, Trycua, Codex CUA.
  - [Changelog](https://api-docs.deepseek.com/updates/)
  - CUA support in DeepSeek Harness needs version **0.3.0-rc2** or later. [zh news](https://api-docs.deepseek.com/zh-cn/news/news261214)
  - The zh page has four demo cases: shopping, job applications, 3D modeling plus poster design, and PPT redesign. [zh news](https://api-docs.deepseek.com/zh-cn/news/news261214)
  - **[3P]** Demo details from DeepSeek's X demos, reported via a third-party hub and not verified by VentureBeat:
    - a 3D living room built in Blender 5.2.1 LTS, plus a Photoshop poster
    - buying a monitor under RMB 3,000 on JD.com
    - [VentureBeat](https://venturebeat.com/technology/deepseek-v4-1-flash-1214-arrives-as-open-weights-under-mit-license-with-autonomous-desktop-control)
- **[OFFICIAL] Project building and vibe coding:**
  - The changelog says the model is better at building projects from scratch, "including 3D modeling and dynamic scene reconstruction from video", and at kernel authoring and infra/framework design. [Changelog](https://api-docs.deepseek.com/updates/)
  - The news post says the model turns simple ideas into complete projects and recreates complex, dynamic scenes from video in 3D with minimal prompting. [News](https://api-docs.deepseek.com/news/news261214/)
- **[OFFICIAL, zh] Self-improvement:** "对算子编写、框架设计等模型自我训练所需的能力进行了增强" ("strengthened abilities needed for the model's own training, such as operator/kernel writing and framework design"). [zh news](https://api-docs.deepseek.com/zh-cn/news/news261214)
  - **Internal-RSI-Infra-Bench** covers distributed parallelism, RL infra, agent-harness development, fault-tolerant storage, and failure diagnosis in large clusters. [News](https://api-docs.deepseek.com/news/news261214/)
  - **Internal-Ascend-Kernel-Bench** covers "编写复杂算子" (writing complex kernels) on the **Ascend 950DT**. [zh news](https://api-docs.deepseek.com/zh-cn/news/news261214)

### Inferences
- "RSI" in the internal bench name very likely means recursive self-improvement. DeepSeek frames it as abilities "needed for the model's own training", not as a claim that the model trains itself.
- DeepSeek says the 1214 change is efficiency (wall-clock) plus agent breadth, not longer reasoning. The output length is stated as comparable.

### Gaps
- I could not read the original English wording of the "Pareto" sentence because the EN fetch was summarized. The zh text above is verbatim.
- I could not access the X launch post (status 2132452693746864478), so its exact text is unverified.

---

## 2. Benchmarks published by DeepSeek (1214 and predecessors)

### Takeaway
DeepSeek's 1214 headline table has five benchmarks and compares 1214 against 1017, Minimax M4, Kimi K3.1 Pro, GPT 6.2 Sol and Claude Opus 5.5. 1214 **leads only on SWE-sweep**; it is second on OSWorld V2.1 behind Opus 5.5. The 1017 column comes from DeepSeek's own HF card, so these "old scores" are official and not only from VentureBeat. The wall-clock numbers and the internal RSI/kernel bench numbers, however, exist only in chart images and are known to us only through press.

### Cited Findings
- **[OFFICIAL] 1214 table (HF card).** Coding-agent results used the **Claude Code harness**. [HF card](https://huggingface.co/deepseek-ai/DeepSeek-V4.1-Flash-1214) The Decoder reproduced the same table. [The Decoder](https://the-decoder.com/deepseeks-v4-1-flash-1214-update-speeds-up-agents-with-parallel-tool-calls-and-expanded-computer-control/)

| Benchmark | V4.1-Flash-1214 | V4.1-Flash-1017 | Minimax M4 | Kimi K3.1 Pro | GPT 6.2 Sol | Claude Opus 5.5 |
|---|---|---|---|---|---|---|
| Terminal-Bench 4.1 | 61.1 | 39.2 | 56.6 | **68.2** | 61.5 | 66.4 |
| Terminal-Bench Science 0.1 | 46.5 | 11.3 | 42.9 | 38.1 | **67.1** | 63.3 |
| SWE-sweep | **13.1** | 4.9 | 3.9 | 2.9 | 11.6 | 10.1 |
| OSWorld V2.1 | 83.3* | 74.9* | 80.0 | 79.6 | 75.5* | **87.2*** |
| THU-ResearchMath | 65.7 | 42.7 | 44.3 | 53.9 | **86.2** | 81.3 |

- **[OFFICIAL] Footnotes on the 1214 table:**
  - \* OSWorld V2.1 uses the "official offline subset" of **82 tasks without internet access**, so models cannot look answers up.
  - Unmarked competitor scores are "cited from their respective official reports".
  - THU-ResearchMath is a **private** Tsinghua set of **65 research-level problems**.
  - [HF card](https://huggingface.co/deepseek-ai/DeepSeek-V4.1-Flash-1214); [Changelog](https://api-docs.deepseek.com/updates/)
- **[OFFICIAL-image → 3P] Wall-clock charts (DeepSWE v1.1), as read by VentureBeat:**
  - 1214 Low: about 80.5% Pass@1 in about 0.24 h.
  - 1017 Max: 80.5% in 0.79 h.
  - 1214 High: about 83% in 0.32 h.
  - [VentureBeat](https://venturebeat.com/technology/deepseek-v4-1-flash-1214-arrives-as-open-weights-under-mit-license-with-autonomous-desktop-control)
- **[OFFICIAL-image → 3P] Terminal-Bench 4.1 time:** from 1.46 h at 39.2% (1017) to 0.97 h at 61.1% (1214). [VentureBeat](https://venturebeat.com/technology/deepseek-v4-1-flash-1214-arrives-as-open-weights-under-mit-license-with-autonomous-desktop-control)
- **[OFFICIAL-image → 3P] Internal-RSI-Infra-Bench:** 1214 48.1%, 1017 41.5%, **V4-Pro 28.8%**. Source is DeepSeek charts plus Chinese financial press, via VentureBeat. [VentureBeat](https://venturebeat.com/technology/deepseek-v4-1-flash-1214-arrives-as-open-weights-under-mit-license-with-autonomous-desktop-control)
- **[OFFICIAL-image → 3P] Internal-Ascend-Kernel-Bench:**
  - 1214: 65.3% Pass@1, with a **3.57x geometric-mean speedup** over 1017.
  - 1017: 50.0% at 1.00x.
  - V4-Pro: 6.7% at 0.73x.
  - [VentureBeat](https://venturebeat.com/technology/deepseek-v4-1-flash-1214-arrives-as-open-weights-under-mit-license-with-autonomous-desktop-control)
  - The Decoder confirms the chart shows 1214 beating V4-Pro on both internal benches, but gives no numbers. [The Decoder](https://the-decoder.com/deepseeks-v4-1-flash-1214-update-speeds-up-agents-with-parallel-tool-calls-and-expanded-computer-control/)
- **[OFFICIAL] 1017 (2026-10-17) changelog benchmarks:**
  - HLE (w/o tools) 42.6 (44.0* on the pure-text subset)
  - **Terminal-Bench 4.0 42.3** (Claude Code harness)
  - DeepSWE v1.1 77.0 (Mini-SWE-V2 harness)
  - ProgramBench 29.1
  - NL2Repo-Bench 68.2
  - Automation-Bench v1.0.6 60.5
  - Agents' Last Exam 35.4
  - Apex Bench v1.1 72.1
  - Chartography (w/tools) 83.0
  - BabyVision (w/tools) 92.5
  - ZeroBench-main (w/tools) 51.0 (Pass@5)
  - The changelog also claims lower task runtime and output length, with optimizations for DeepSeek Harness, Tencent CodeBuddy and WorkBuddy, and recommends Harness 0.2.1-rc.1 or later.
  - [Changelog](https://api-docs.deepseek.com/updates/)
- **[OFFICIAL] V4.1 Flash (2026-09-10) changelog benchmarks:**
  - GPQA Diamond 90.9
  - HLE 36.8 (39.1*)
  - Codeforces 3471
  - MathArena Apex 65.6
  - Terminal-Bench 2.1 90.6; TB 3.0 30.0; TB 4.0 31.2
  - DeepSWE v1.1 74.2
  - ProgramBench 20.3
  - NL2Repo-Bench 65.4
  - CyberGym 88.1
  - SEC-Bench Pro 62.8
  - ExploitGym 15.3
  - HLE (w/tools) 63.9
  - Automation-Bench 54.8
  - Agents' Last Exam 31.8
  - Chartography 78.9
  - BabyVision 89.6
  - ZeroBench-main 49.0
  - [Changelog](https://api-docs.deepseek.com/updates/)
  - The HF card compares it against Opus-5.0, GPT-5.6 Sol, K3, GLM-5.3, DS-V4-Pro and DS-V4-Flash, run at `reasoning_effort=100`. Examples:
    - Terminal-Bench 2.1: 90.6 vs Opus-5.0 89.1
    - DeepSWE v1.1: 74.2 vs Opus-5.0 74.0
    - It trails on GPQA (90.9 vs 94.1 GPT-5.6 Sol) and HLE (36.8 vs 56.3 Opus-5.0)
    - [HF V4.1-Flash card](https://huggingface.co/deepseek-ai/DeepSeek-V4.1-Flash)
- **[OFFICIAL] V4-Flash (2026-07-31, the V4-Flash-0731 public beta) changelog benchmarks:**
  - Terminal Bench 2.1 82.7
  - NL2Repo 54.2
  - Cybergym 76.7
  - DeepSWE 54.4
  - Toolathlon verified 70.3
  - Agent Last Exam 25.2
  - Automation Bench (Public) 25.1
  - DSBench-FullStack 68.7 and DSBench-Hard 59.6 (both internal sets)
  - These used DeepSeek Harness minimal mode ("not yet released"), max effort, top-p 0.95 and temperature 1.0.
  - [Changelog](https://api-docs.deepseek.com/updates/)

### Inferences
- **Version mismatch to note on screen.** The 1017 changelog reported **Terminal-Bench 4.0 = 42.3**, while the 1214 table gives 1017 **39.2 on Terminal-Bench 4.1**. These are different benchmark versions, so they do not contradict each other, but a viewer could confuse them.
- The **SWE-sweep** absolute numbers are tiny: 13.1 is the best score, and every model is under 14. A "lead" here is a lead on a very hard, low-ceiling benchmark.
- **Mixed conditions in the table.** The OSWorld scores mix offline-subset runs (*: DeepSeek, GPT 6.2 Sol, Opus 5.5) with unmarked vendor-reported scores (Minimax, Kimi). Those cells are not strictly like-for-like.

### Gaps
- I could not verify the RSI-Infra and Ascend-Kernel numbers or the wall-clock numbers from DeepSeek text; they exist only in chart images. Treat them as "per DeepSeek charts as reported by VentureBeat".
- **Discrepancy in the brief.** The brief says "1017 old scores only reported by VentureBeat". That does not hold for the five-benchmark table: the 1017 column is on DeepSeek's own HF card. VentureBeat's own text calls the baseline "prior" without naming it. The statement does hold for the RSI/kernel/wall-clock numbers.

---

## 3. Specs (model card, tech report)

### Takeaway
The 1214 card lists **763B total params**, which is the HF Safetensors metadata. DeepSeek's text describes a **552B MoE backbone** with **8B active (prefill/input) and 16B active (decode/output)**, plus **196B of Engram conditional memory**. Other specs:
- 1M context
- MIT license for repo and weights
- served with vLLM, SGLang or Docker Model Runner
- DeepSeek gives no hardware requirements

### Cited Findings
- **[OFFICIAL] 1214 HF card:**
  - 763B params (Safetensors metadata)
  - tensor types BF16 / F32 / F8_E4M3 / I8
  - 1M context
  - recommended max_tokens ≥256K, temperature 1.0, top_p 1.0
  - **MIT** license for the repository and weights
  - vLLM: `vllm serve "deepseek-ai/DeepSeek-V4.1-Flash-1214"`
  - SGLang: `sglang.launch_server`, Docker `lmsysorg/sglang:latest`
  - Docker Model Runner
  - The `encoding.py` reference implementation is authoritative, and the Jinja template is "for reference only". `deepseek-recipe` (Rust with Python bindings) is offered for production.
  - No hardware requirements and no active-param count appear on the 1214 card.
  - [HF card](https://huggingface.co/deepseek-ai/DeepSeek-V4.1-Flash-1214)
- **[OFFICIAL] V4.1-Flash HF card (Sept):**
  - "552B backbone parameters"
  - 8B active in prefill and 16B in decode
  - "Engram conditional memory (196B parameters, sparsely accessed via token-based lookup)"
  - Causal Encoder-Decoder: 40 layers, a 20-layer causal encoder plus a 20-layer decoder
  - MoE with 1 shared and 384 routed experts, 6 routed active per token
  - CSA2 attention (Full / Reindex / Reuse modes) with a Hierarchical Sparse Indexer
  - FP4 KV cache (E2M1)
  - SWA Bounded Replay
  - Single-Pass mHC
  - DSpark speculative decoding
  - DeepSeek-ViT vision encoder
  - Context extended to 1M at 34T tokens
  - Post-training: SFT → RL → on-policy distillation
  - reasoning effort adjustable from 1 to 100
  - [HF V4.1-Flash card](https://huggingface.co/deepseek-ai/DeepSeek-V4.1-Flash)
- **[OFFICIAL] Sept news post:**
  - "552B-parameter MoE"
  - "New Causal Encoder–Decoder architecture: just 8B active parameters for input, 16B for output"
  - KV cache needs "1/4 the HBM" and "1/8 the SSD storage" vs the previous generation
  - [News 260910](https://api-docs.deepseek.com/news/news260910)
- **[OFFICIAL] Tech report:** arXiv:2609.19969, "DeepSeek-V4.1-Flash: Pushing the Limits of KV Cache Compression", submitted 17 Sep 2026.
  - 552B backbone; 16B active in decode, 8B in prefill
  - global KV cache of **890 bytes/token** (about 1/4 of V4-Flash); persistent KV about 1/8
  - **45T tokens** of multimodal pretraining
  - context up to 1M
  - The abstract does not mention Engram.
  - [arXiv](https://arxiv.org/abs/2609.19969)
- **[3P, citing the vLLM docs]:**
  - 763B = 552B MoE plus 196.6B Engram hash-table memory
  - Engram tables at layers 1 and 14, about 384M rows × 256 dims, about 183 GiB
  - quantization: MXFP4 experts, MXFP8 non-expert weights, BF16 embeddings and heads
  - 48 safetensors shards totalling over 500 GB
  - verified minimum hardware of 4× H200 (TP4 with Engram CPU offload) or 2× MI325X (TP2); 2× H200 fails
  - [VentureBeat](https://venturebeat.com/technology/deepseek-v4-1-flash-1214-arrives-as-open-weights-under-mit-license-with-autonomous-desktop-control)
- **[OFFICIAL] V4 lineage (arXiv:2606.19348), "DeepSeek-V4: Towards Highly Efficient Million-Token Context Intelligence":**
  - V4-Pro: 1.6T total, 49B active
  - V4-Flash: 284B total, 13B active
  - 1M context
  - CSA + HCA attention, mHC, Muon, more than 32T pretraining tokens
  - The fetched page showed a v1 date of 26 Apr 2026, which does not match the 2606 ID; possibly an error.
  - [arXiv](https://arxiv.org/abs/2606.19348)

### Inferences
- **Parameter-count discrepancy.**
  - 552B + 196B (or 196.6B) = about 748–749B, not 763B.
  - The remaining roughly 14B is unexplained in DeepSeek text. Plausibly it is the vision encoder, the DSpark draft head and the embeddings, but that is not verified.
  - For the video: say "552B backbone, about 763B in total including Engram memory, per Hugging Face metadata".
  - Avoid "763 = 552 + 196".
- From V4-Flash to V4.1-Flash, total size roughly doubled (284B to 552B backbone), but active parameters fell from 13B to 16B in decode and 8B in prefill. The KV cache shrank about 4x in HBM.

### Gaps
- The max output on the card is a *recommended* ≥256K. The API page says up to 384K. These are two different numbers for different contexts.
- ModelScope page not checked.
- No official hardware requirements were found.
- I found no 1214-specific tech report. 1214 is a weights update on the same architecture; the 1017 changelog called 1017 weight-only, and 1214 is presumed the same, which I did not verify.

---

## 4. API: names, routing, pricing, formats, modes

### Takeaway
- **Name and routing:** `deepseek-flash` now serves 1214. The legacy names `deepseek-v4-flash` and `deepseek-v4-flash-vision-exp` are still accepted but route to 1214 and bill at the Flash price.
- **Pricing:** unchanged from 1017. Per 1M tokens: **$0.15 input / $0.60 output / $0.003 cache hit** off-peak, and double that at peak.
- **Formats:** OpenAI format and Anthropic Messages, plus Responses.
- **Thinking:** thinking mode is the default; non-thinking mode is available.

### Cited Findings
- **[OFFICIAL] Pricing page:**
  - `deepseek-flash` is served by DeepSeek-V4.1-Flash-1214; `deepseek-v4-pro` is V4-Pro-0813.
  - OpenAI base URL: `https://api.deepseek.com`. Anthropic base URL: `https://api.deepseek.com/anthropic`.
  - Legacy `deepseek-v4-flash` and `deepseek-v4-flash-vision-exp` are still accepted, but "the corresponding models have been retired". They route to 1214 at the Flash price.
  - Both models have 1M context, up to **384K** max output, and thinking (default) and non-thinking modes.
  - Supported: JSON output, tool calls, Responses API, Anthropic API, Chat Prefix Completion (beta). FIM is available in non-thinking mode only.
  - Vision: Flash only.
  - Concurrency limit: Flash 2,500, Pro 500.
  - [Pricing](https://api-docs.deepseek.com/quick_start/pricing)
- **[OFFICIAL] Prices per 1M tokens (off-peak / peak):**
  - Flash: cache hit $0.003 / $0.006; cache miss $0.15 / $0.30; output $0.60 / $1.20.
  - V4-Pro: cache hit $0.022 / $0.044; cache miss $0.66 / $1.32; output $1.98 / $3.96.
  - Peak hours are **01:00–04:00 and 06:00–10:00 UTC, Mon–Fri**, excluding Chinese public holidays. Off-peak is half the peak price.
  - [Pricing](https://api-docs.deepseek.com/quick_start/pricing)
  - VentureBeat reports the same figures. [VentureBeat](https://venturebeat.com/technology/deepseek-v4-1-flash-1214-arrives-as-open-weights-under-mit-license-with-autonomous-desktop-control)
  - The fetch tool flagged the table layout as hard to parse. The column mapping is consistent with VentureBeat and The Decoder.
- **[OFFICIAL] Other priced services:**
  - Search/Fetch API: $0.75 per 1,000 requests.
  - Since 2026-11-18 12:00 Beijing time, search and fetch calls triggered by the model are no longer billed separately; their results count as input tokens.
  - OCR / file parsing: $0.225 per 1,000 pages.
  - TTS: $0.45 per 10K characters (limited-time $0.225).
  - ASR: $0.116 per hour (limited-time $0.058).
  - [Pricing](https://api-docs.deepseek.com/quick_start/pricing)
- **[OFFICIAL]** The 2026-11-13 changelog says `deepseek-flash` works with the Messages, Responses and Chat Completions APIs. It also added the `deepseek_web_search` and `deepseek_read_url` tools, file input and a safety parameter. [Changelog](https://api-docs.deepseek.com/updates/)
- **[OFFICIAL]** Thinking effort: the 2026-08-13 changelog introduced low / high / max effort: "use low for simple tasks, high for daily Agent tasks, and max for more complex scenarios". [Changelog](https://api-docs.deepseek.com/updates/)
  - The V4.1 HF card describes a 1–100 numeric reasoning effort. [HF V4.1-Flash card](https://huggingface.co/deepseek-ai/DeepSeek-V4.1-Flash)
- **[3P discrepancies]:**
  - **OpenRouter price.** A search snippet cited OpenRouter at $0.018/M input and $0.45/M output, which differs from DeepSeek's first-party pricing. This is a third-party host and I did not verify it. [OpenRouter](https://openrouter.ai/deepseek/deepseek-v4.1-flash-1214)
  - **Legacy names.** One search summary claimed the "legacy names have been discontinued". DeepSeek's pricing page contradicts this: the names are still accepted and only the *models* are retired. [Pricing](https://api-docs.deepseek.com/quick_start/pricing)

### Inferences
- Because 1214 routes through the same name, every `deepseek-flash` user was silently upgraded, and the price did not change. This is a useful point for the explainer.

### Gaps
- The Sept 10 price cut was announced, but the old prices appear only in an image, so I have no before/after price numbers.
- The V4-Flash (July) launch price was not checked.

---

## 5. Limitations DeepSeek admits

### Takeaway
There is one main admission: 1214 rivals open models several times its size, but "a gap remains with leading proprietary models". The zh text says "海外顶尖模型" (leading *overseas* models). DeepSeek's own table supports this: 1214 trails on four of the five benchmarks.

### Cited Findings
- **[OFFICIAL, zh]** "V4.1-Flash-1214 的整体性能已媲美参数规模为其数倍的其他开源模型，但仍与海外顶尖模型存在差距" ("overall performance rivals other open-source models several times its parameter size, but a gap remains with leading overseas models"). [zh news](https://api-docs.deepseek.com/zh-cn/news/news261214)
  - The EN wording "a gap remains with leading proprietary models" is quoted by VentureBeat. [VentureBeat](https://venturebeat.com/technology/deepseek-v4-1-flash-1214-arrives-as-open-weights-under-mit-license-with-autonomous-desktop-control)
  - The EN news page carries the same message. [News](https://api-docs.deepseek.com/news/news261214/)
  - The HF card says the model "still trails leading proprietary models". [HF card](https://huggingface.co/deepseek-ai/DeepSeek-V4.1-Flash-1214)
- **[OFFICIAL]** Computer use needs "the required permissions and clear instructions" and a compatible harness. [Changelog](https://api-docs.deepseek.com/updates/)
- **[OFFICIAL]** The 2026-11-13 changelog asks public-facing services to enable the safety parameter and to meet obligations such as content-safety review, model registration and AI labeling. [Changelog](https://api-docs.deepseek.com/updates/)
- **[3P]** The Decoder's own analysis says the gap is "significant", the update came late, and earlier DeepSeek releases closed gaps faster. [The Decoder](https://the-decoder.com/deepseeks-v4-1-flash-1214-update-speeds-up-agents-with-parallel-tool-calls-and-expanded-computer-control/)

### Inferences
- The EN version ("proprietary") and the zh version ("overseas") differ subtly. The zh version frames the gap geographically. This could make a nice on-screen detail.

### Gaps
- DeepSeek did not quantify the gap and gave no details on the internal benchmarks.

---

## 6. Lineage: V4 Flash → V4.1 Flash → 1017 → 1214

### Takeaway
DeepSeek released a Flash update roughly every 5–7 weeks:
- V4-Flash-0731 (beta)
- V4-Flash-Vision-Exp on 08-21
- V4.1-Flash on 09-10, a new architecture
- 1017 on 10-17, plus the Search API
- 1214 on 12-14, adding parallel tools and computer use

The benchmark suite moved to harder or newer versions with each release, so direct before/after comparisons work only on overlapping benchmarks.

### Cited Findings (all from the [Changelog](https://api-docs.deepseek.com/updates/) unless noted)

| Release (date) | Official headline | Size | Example overlapping numbers |
|---|---|---|---|
| V4-Flash-0731 (2026-07-31) | API public beta. Same architecture and size as V4-Flash-Preview; "was only re-post-trained". Native Responses API for Codex | 284B total / 13B active ([arXiv](https://arxiv.org/abs/2606.19348)) | TB 2.1 82.7; DeepSWE 54.4; NL2Repo 54.2; CyberGym 76.7; Agents' Last Exam 25.2 |
| V4-Flash-Vision-Exp (2026-08-21) | Experimental multimodal model; multimodal agent capability "close to Opus-4.8" | same as V4-Flash | TB 2.1 83.9; DeepSWE 59.3; NL2Repo 57.7 |
| V4.1-Flash (2026-09-10) | "Smarter, Faster, More Efficient"; "the smallest model in our new architecture family, with native visual understanding"; "benchmark results ahead of flagship models, including DeepSeek-V4-Pro" ([News](https://api-docs.deepseek.com/news/news260910)) | 552B backbone, 8B/16B active, plus 196B Engram | TB 2.1 90.6; TB 4.0 31.2; DeepSWE v1.1 74.2; NL2Repo 65.4; CyberGym 88.1; ALE 31.8 |
| V4.1-Flash-1017 (2026-10-17) | Weights update; lower runtime and output length; launched with the in-house Search API | same | TB 4.0 42.3; DeepSWE v1.1 77.0; NL2Repo 68.2; ALE 35.4 |
| V4.1-Flash-1214 (2026-12-14) | "More autonomy. Less effort."; parallel tool calls, computer use, self-improvement skills; trained on NVIDIA + Ascend 950DT | same | TB 4.1 61.1 (1017: 39.2); OSWorld V2.1 83.3 (1017: 74.9) |

- **[OFFICIAL]** V4-Pro GA on 2026-08-13 (`deepseek-v4-pro`):
  - HLE 42.7 / 60.0 (without / with tools)
  - TB 2.1 87.9
  - DeepSWE 62.7
  - Peak/off-peak pricing introduced on 2026-08-16
  - [Changelog](https://api-docs.deepseek.com/updates/)
- **[OFFICIAL]** The 2026-09-10 note says the Flash API price was reduced. [Changelog](https://api-docs.deepseek.com/updates/)
- **[OFFICIAL]** The Sept news page now carries a banner saying the model "has been updated to version V4.1-Flash-1214". [News 260910](https://api-docs.deepseek.com/news/news260910)

### Inferences
- A clean like-for-like chain exists for DeepSWE v1.1:
  - V4-Flash 54.4 (older DeepSWE version and harness)
  - V4.1-Flash 74.2
  - 1017 77.0 (Mini-SWE-V2 harness)
  - 1214 about 83 at High effort (chart, via VentureBeat)
  - The harnesses differ between rows, so caveat this.
- Terminal-Bench versions changed with almost every release: 2.1, then 4.0, then 4.1. Don't plot them on one axis.

### Gaps
- No official 1214 numbers on TB 2.1 / 4.0, NL2Repo, HLE or GPQA, so a uniform table across all four Flash releases is impossible.
- V4-Flash-Preview (the April preview) details were not researched.

---

## 7. V4 Pro status and hints of a larger V4.1 model

### Takeaway
On Sept 10 DeepSeek announced that V4-Pro would be phased out and routed to Flash "until V4.1-Pro launches". The changelog footnote now says the V4-Pro API **continues after Sept 14 with billing unchanged**. Trackers date that reversal to Sept 11–12. As of today, `deepseek-v4-pro` is listed on the pricing page as V4-Pro-0813 with its own prices.

**V4.1-Pro** has been named once officially but has no date. The 1214 materials do not mention it. In the internal benches, V4-Pro appears only as a weak baseline.

### Cited Findings
- **[OFFICIAL, original Sept 10 news text]:**
  - "We're phasing out V4-Pro."
  - "Starting at 04:00 UTC on Sept 14, 2026, all `deepseek-v4-pro` requests will route to V4.1-Flash at V4.1-Flash rates."
  - "This will continue until V4.1-Pro launches."
  - [News 260910](https://api-docs.deepseek.com/news/news260910)
- **[OFFICIAL, current changelog]** For 2026-09-10 the V4 Pro note reads: API continues after September 14, 2026, with billing unchanged. [Changelog](https://api-docs.deepseek.com/updates/)
- **[OFFICIAL, current pricing]** `deepseek-v4-pro` is DeepSeek-V4-Pro-0813: $0.66 / $1.32 input and $1.98 / $3.96 output, concurrency 500, no vision. [Pricing](https://api-docs.deepseek.com/quick_start/pricing)
- **[3P]** Pricing trackers report the reversal on Sept 11–12. [PricingSaaS](https://pricingsaas.com/news/article/deepseek-reverses-course-keeps-v4-pro-api-billing-unchanged-past-sept-14); [UsagePricing](https://www.usagepricing.com/blueprint/activity/deepseek-2026-09-11-v4-pro-retirement-reversed)
  - Some later third-party posts still describe the reroute as having happened, for example [Lyceum](https://lyceum.technology/magazine/deepseek-v4-pro-retires-move-to-v4-1-flash/).
  - The current official pricing page contradicts them.
- **[OFFICIAL-image → 3P]** V4-Pro scores 28.8% on RSI-Infra and 6.7% on Ascend-Kernel in DeepSeek's 1214 charts, far below Flash-1214. [VentureBeat](https://venturebeat.com/technology/deepseek-v4-1-flash-1214-arrives-as-open-weights-under-mit-license-with-autonomous-desktop-control)
- **[3P]** VentureBeat cites a Reddit commenter anticipating a "Pro" release. This is unconfirmed. [VentureBeat](https://venturebeat.com/technology/deepseek-v4-1-flash-1214-arrives-as-open-weights-under-mit-license-with-autonomous-desktop-control)
- **[OFFICIAL]** The V4.1-Flash card names no larger V4.1 model. V4-Pro-Base is 1.6T backbone / 49B active. [HF V4.1-Flash card](https://huggingface.co/deepseek-ai/DeepSeek-V4.1-Flash)

### Inferences
- The Sept 10 news body still has the original "phasing out" text, while the changelog shows the reversal. The record was changed in one place and not the other.
- The only official V4.1-Pro reference is the conditional "until V4.1-Pro launches" from Sept 10. Since then DeepSeek has been silent on it.

### Gaps
- I found no official statement explaining the reversal. "User backlash" is third-party inference.
- There is no official V4.1-Pro timeline.
- I could not access DeepSeek's X thread for Sept 10 (status 2097930608790167907) or for 1214, so any X-only wording is unverified.
