# Qwen4-35B-A3B launch claims (and the Qwen3.6-35B-A3B baseline): what Alibaba officially said

Source-tier legend used below:
- **[OFFICIAL]**: Qwen's own Hugging Face model card / repo metadata, Qwen's own image assets, Qwen or Alibaba Cloud blogs, @Alibaba_Qwen / @QwenDevs on X.
- **[PARTNER]**: the Hugging Face blog (written by HF staff "in collaboration with the Qwen Team"), and the AMD blog.
- **[PRESS]**: VentureBeat, Wccftech, The Decoder, etc.
- **[UNVERIFIED]**: aggregator or tracker sites, search-engine summaries, or anything I could not open myself.

Method note: I downloaded the official model card's raw README (`huggingface.co/Qwen/Qwen4-35B-A3B/raw/main/README.md`) and the HF API metadata directly. The Qwen4 benchmark chart is published only as an image (`score.png`). I downloaded that image and read the numbers off it by eye. X posts could not be fetched (HTTP 402), so their wording comes from search-result titles and from press quotes. The qwen.ai blog pages render client-side, so only the page title came back.

---

## 1. Where it was announced, and the exact release date

### Takeaway
Qwen4-35B-A3B was announced on Qwen's Hugging Face/ModelScope repos and in an @Alibaba_Qwen X post. Hugging Face published a companion blog. The Dec 3 vs Dec 4 disagreement is a time-zone and staging artifact. The HF repo was *created* on 2026-12-03 at 02:45 UTC. The official X launch post's ID decodes to **2026-12-04 02:06 UTC**, which is Dec 3 at 18:06 US Pacific and Dec 4 at 10:06 Beijing. The model card itself gives only "December 2026". **Dec 4, 2026 (UTC/Asia), which is the evening of Dec 3 in US time**, is the best-supported public launch date.

### Cited Findings
- **[OFFICIAL] HF model card**: the citation block says `month = {December}, year = {2026}`. There is no day. — [HF model card](https://huggingface.co/Qwen/Qwen4-35B-A3B)
- **[OFFICIAL] HF API metadata**: `Qwen/Qwen4-35B-A3B` createdAt `2026-12-03T02:45:46Z`. `Qwen/Qwen4-35B-A3B-FP8` createdAt `2026-12-03T02:46:44Z`. Both last modified 2026-12-08. Repo creation time is not necessarily the moment it went public. — [HF API](https://huggingface.co/api/models/Qwen/Qwen4-35B-A3B)
- **[OFFICIAL] Card changelog**: "Update (2026/12/07): The Multi-Token Prediction (MTP) module has been updated to improve generation speed; the main model weights remain unchanged, so output quality should be unaffected." — [HF model card](https://huggingface.co/Qwen/Qwen4-35B-A3B)
- **[OFFICIAL] X launch post** (@Alibaba_Qwen, status 2128672205282435077). The status ID decodes (Twitter snowflake) to 2026-12-04 02:06:17 UTC. The text visible in search titles: "Qwen4-35B-A3B is open-weight under Apache 2.0, ready to tackle your real-world tasks! 🎉 ⚡ Qwen4-35B-A3B: - A native multimodal MoE model (35B total, 3B activated), 1M-token native context. - Outperforms dense Qwen3.8-27B, and matches Qwen3.8-Flash-Next at ~1/3 the size. - Enhanced age…" (the text is truncated in the search title). — [X @Alibaba_Qwen](https://x.com/Alibaba_Qwen/status/2128672205282435077)
- **[OFFICIAL] @QwenDevs X post**, as it appears in the search-result title: "You asked for Qwen4-35B, and here it is :) Only 3B active parameters with native multimodality, you can run it on a single GPU when quantized". — [X @QwenDevs](https://x.com/QwenDevs/status/2128676358192857276)
- **[PARTNER] Hugging Face blog "qwen4"**, dated December 4, 2026. It is written by HF staff (merve, Adina Yakefu, Pedro Cuenca and others) in collaboration with the Qwen Team. — [HF blog](https://huggingface.co/blog/qwen4)
- **[PRESS]** The Standard (HK): "Alibaba announced on Friday that it has released its Qwen4-35B-A3B." Dec 4, 2026 was a Friday. The page itself returned 403, so this quote comes from a search snippet. — [The Standard](https://www.thestandard.com.hk/innovation/article/350498/Alibabas-Qwen-releasesQwen4-35B-A3B)
- **[PRESS]** VentureBeat (Carl Franzen) published Dec 4, 2026, 11:44 am PT. Wccftech (Omar Sohail) published Dec 4, 2026, 10:34 PM EST. — [VentureBeat](https://venturebeat.com/technology/qwen4-35b-a3b-stuns-a-small-fast-cheap-apache-2-0-open-weights-model-that-can-run-locally-on-standard-laptops); [Wccftech](https://wccftech.com/alibaba-qwen4-35b-a3b-llm-1m-context-run-everyday-laptops/)
- **[UNVERIFIED] aggregators**: some say Dec 3 on HF. Others say "public by about 02:00 UTC on December 4". Examples: [betterclaw.io](https://www.betterclaw.io/blog/qwen-4-vs-qwen-3-8), [cellcog.ai](https://cellcog.ai/blog/qwen4-35b-a3b/), [stealthmodels.com](https://stealthmodels.com/qwen-4). None of these is a primary source.
- **[OFFICIAL] Also listed**: the API name `qwen4-35b-a3b` on Qwen Cloud, and the line "For streamlined integration, we recommend using Qwen4-35B-A3B via APIs." — [HF model card](https://huggingface.co/Qwen/Qwen4-35B-A3B)

### Inferences
- The "Dec 3" date most likely comes from the HF repo creation timestamp, or from US-time reporting of a post made on the evening of Dec 3 PT. The "Dec 4" date matches the official X post in UTC and Beijing time, the HF blog, and the press.
- The official card recommends the paid API first ("we recommend using Qwen4-35B-A3B via APIs"), even though the release is open-weight. That framing is worth noting.

### Gaps
- I could not fetch the full X post text, its timestamp as displayed, or engagement numbers (HTTP 402). I could not check whether qwen.ai has a dedicated Qwen4-35B-A3B blog post, because the page renders client-side. The model card links only to the Qwen4-Max blog. I did not check the ModelScope page or its date.

---

## 2. Headline claims, verbatim

### Takeaway
The official claims are about architecture efficiency, a "native 1,000,000-token context window", "long-horizon agentic capabilities" and "improved token efficiency". The X posts add "Outperforms dense Qwen3.8-27B, and matches Qwen3.8-Flash-Next at ~1/3 the size" and "run it on a single GPU when quantized". **Alibaba did not make the "runs on a laptop" claim in any official text I found.** That framing comes from the press, mainly VentureBeat's headline and Wccftech's inference from memory figures.

### Cited Findings
- **[OFFICIAL] Card intro**: "Since the release of Qwen3.8-Flash-Next, the community has embraced the Qwen4 architecture with remarkable creativity… especially in local, self-hosted deployment." — [HF model card](https://huggingface.co/Qwen/Qwen4-35B-A3B)
- **[OFFICIAL]** "Building on the same architecture and training techniques, the Qwen4 open model series is now on its way, making the latest advances in Qwen's frontier AI available to an ever-wider community." — [HF model card](https://huggingface.co/Qwen/Qwen4-35B-A3B)
- **[OFFICIAL] Highlight 1, efficiency**: "Built on a hybrid of linear attention and sparse attention, the Qwen4 architecture delivers outstanding efficiency in long-sequence scenarios — with faster inference and a drastically reduced cache footprint, enabling a native 1,000,000-token context window. Combined with n-gram embeddings, the architecture improves model quality without extra compute or accelerator memory overhead." — [HF model card](https://huggingface.co/Qwen/Qwen4-35B-A3B)
- **[OFFICIAL] Highlight 2, agentic**: "Significantly enhanced long-horizon agentic capabilities… achieved substantial progress in scenarios that demand sustained, long-term task delivery, with the goal of becoming a truly capable work assistant. Qwen4 also delivers stronger performance in coding for visual and creative deliverables, such as frontend development, 3D modeling, and game development with professional software & tools." — [HF model card](https://huggingface.co/Qwen/Qwen4-35B-A3B)
- **[OFFICIAL] Highlight 3, tokens**: "Improved token efficiency: Qwen4 substantially lowers the overall cost of task completion. Tasks require fewer interaction rounds, and within each round, thinking is markedly more concise across all effort levels, with the levels now clearly better separated." — [HF model card](https://huggingface.co/Qwen/Qwen4-35B-A3B)
- **[OFFICIAL] Context**: "Context Length: 1,048,576 natively." — [HF model card](https://huggingface.co/Qwen/Qwen4-35B-A3B)
- **[OFFICIAL] X**: "Outperforms dense Qwen3.8-27B, and matches Qwen3.8-Flash-Next at ~1/3 the size." — [X @Alibaba_Qwen](https://x.com/Alibaba_Qwen/status/2128672205282435077), wording confirmed by [VentureBeat](https://venturebeat.com/technology/qwen4-35b-a3b-stuns-a-small-fast-cheap-apache-2-0-open-weights-model-that-can-run-locally-on-standard-laptops) and [Wccftech](https://wccftech.com/alibaba-qwen4-35b-a3b-llm-1m-context-run-everyday-laptops/)
- **[OFFICIAL] X**: "you can run it on a single GPU when quantized". Neither post names a GPU model, a VRAM figure, a quant level or a context length. — [X @QwenDevs](https://x.com/QwenDevs/status/2128676358192857276). VentureBeat and Wccftech attribute "runs on a single GPU when quantized" to the Alibaba launch post.
- **[PARTNER] HF blog**: "comparable to the much larger Qwen 3.8 Flash Next, or even better in some tasks." It says "a 1M token native context window." Speed figures: on vLLM with one H200, "a single request generates ~330 tokens per second (~90 ms to first token)", about 2,660 output tok/s at 64 concurrent requests, and SGLang about 260 tok/s single-request. MTP drafting raised generation speed "22% on an Apple Silicon M5 with the Q4 quant." — [HF blog](https://huggingface.co/blog/qwen4)
- **[PRESS] Laptop claim (not Alibaba's)**: VentureBeat's headline says "…open weights model that can run locally on standard laptops". The body says "small enough to run locally on a standard 24 GB Apple MacBook Air or MacBook Pro… or a mid-range Windows laptop with 32 GB of memory", and "compressed versions of the model require roughly 18 GB to 25 GB of memory." — [VentureBeat](https://venturebeat.com/technology/qwen4-35b-a3b-stuns-a-small-fast-cheap-apache-2-0-open-weights-model-that-can-run-locally-on-standard-laptops). Wccftech's headline says "Run Comfortably On Everyday Laptops". The 24 GB Mac / 32 GB Windows feasibility is the outlet's own inference from memory figures, not an Alibaba claim. — [Wccftech](https://wccftech.com/alibaba-qwen4-35b-a3b-llm-1m-context-run-everyday-laptops/)
- **[OFFICIAL, via press] API pricing**: $0.06 per 1M input tokens, $0.36 per 1M output tokens, $0.003 per 1M cached input. — [VentureBeat](https://venturebeat.com/technology/qwen4-35b-a3b-stuns-a-small-fast-cheap-apache-2-0-open-weights-model-that-can-run-locally-on-standard-laptops); [Wccftech](https://wccftech.com/alibaba-qwen4-35b-a3b-llm-1m-context-run-everyday-laptops/). I did not check this against Qwen Cloud's own pricing page.

### Inferences
- The chain from "single GPU when quantized" (official, vague) to "runs on standard laptops" (press headline) is a clear case of amplification. The video can show the two side by side.
- The official "token efficiency" claim conflicts with third-party data that VentureBeat relays. See section 4.

### Gaps
- I could not see the rest of the X post text after "Enhanced age…". I found no official numeric speed or VRAM figure from Alibaba. The speed numbers come from HF (partner) and AMD (vendor).

---

## 3. Every benchmark in the launch, and the comparison models

### Takeaway
The official card shows one chart with **12 benchmarks** and four bars each. The bars are **Qwen4-35B-A3B, Qwen3.8-Flash-Next, Qwen3.8-27B and "Inkling2 Mini"**, the only non-Qwen model. **There is no Qwen3.6-35B-A3B bar, and no GPT, Gemini, Claude, DeepSeek, Gemma or Llama bar.** Qwen4-35B-A3B scores highest on 6 of the 12 and ties for highest on a 7th (Chartography). It **trails Qwen3.8-Flash-Next on 6 of 12**. On GPQA it is tied for last.

### Cited Findings
The official chart is an image. These values were read from [score.png](https://qianwen-res.oss-cn-beijing.aliyuncs.com/qwen4-35ba3b/score.png), which is embedded in the [HF model card](https://huggingface.co/Qwen/Qwen4-35B-A3B).

| Benchmark (category label on chart) | Qwen4-35B-A3B | Qwen3.8-Flash-Next | Qwen3.8-27B | Inkling2 Mini |
|---|---|---|---|---|
| DeepSWE v1.1 (Software Engineering) | **61.8** | 58.7 | 42.2 | 48.2 |
| Terminal Bench 4.1 (Terminal Agent) | 21.2 | **24.2** | 5.6 | 5.6 |
| FrontierCode-AA 2.0 (Software Engineering) | 16.1 | **27.1** | 14.9 | 15.1 |
| NL2Repo (Repository Development) | **51.7** | 48.1 | 42.3 | 41.8 |
| Work360 (Professional Work; Qwen-internal) | 42.9 | **43.7** | 37.1 | 30.4 |
| APEX Agents v1.1 (Professional Agent Tasks) | 59.0 | **61.0** | 47.5 | 50.9 |
| AA-Briefcase v1.1 (Elo) (Professional Work) | 1486 | **1567** | 1391 | 1263 |
| AutomationBench-AA (Task Automation) | **57.9** | 55.9 | 48.2 | 41.8 |
| HealthBench Professional (Healthcare Reasoning) | **47.4** | 34.8 | 29.8 | 45.7 |
| GPQA (Graduate-Level Reasoning) | 86.9 | **91.7** | 89.2 | 86.9 |
| Chartography (Chart Understanding) | 27.8 | 24.6 | 27.8 | 22.1 |
| VideoIndex (Video Understanding) | **52.9** | 51.4 | 51.9 | 44.0 |

- **[OFFICIAL] Chart footnotes, verbatim**: "1. Terminal Bench 4.1, FrontierCode-AA 2.0, AA-Briefcase v1.1 and AutomationBench-AA: Scores are cited from Artificial Analysis. 2. APEX-Agents v1.1: Scores are cited from the Mercor leaderboard. 3. Work360: Our built-in benchmark for evaluating models' capabilities across industrial and professional workflows. 4. ChartoGraphy: The scores of our models were obtained with min_pixels set to 4096×32×32." — [HF model card](https://huggingface.co/Qwen/Qwen4-35B-A3B)
- **The "Outperforms dense Qwen3.8-27B" claim against the chart**: Qwen4 beats or ties 27B on 11 of 12. It ties on Chartography (27.8) and is lower on GPQA (86.9 vs 89.2). — [score.png](https://qianwen-res.oss-cn-beijing.aliyuncs.com/qwen4-35ba3b/score.png)
- **The "matches Qwen3.8-Flash-Next" claim against the chart**: Qwen4 is higher on 6 (DeepSWE, NL2Repo, AutomationBench, HealthBench, Chartography, VideoIndex) and lower on 6. The biggest gaps are FrontierCode-AA 16.1 vs 27.1 and GPQA 86.9 vs 91.7. — [score.png](https://qianwen-res.oss-cn-beijing.aliyuncs.com/qwen4-35ba3b/score.png). VentureBeat gives the same win/loss split. — [VentureBeat](https://venturebeat.com/technology/qwen4-35b-a3b-stuns-a-small-fast-cheap-apache-2-0-open-weights-model-that-can-run-locally-on-standard-laptops)
- **[PRESS] Extra numbers in VentureBeat that are not on the official chart**: Artificial Analysis Intelligence Index v5.0.2 (xhigh): Qwen4-35B-A3B 25, Qwen3.8-Flash-Next 28, Ling-3.2-air 23, Inkling 2 Mini 20, Nanbeige4.3-33B 20, Qwen3.8-27B 20, Gemma 4 26B A4B 4. Closed models: Claude Fable 5.2 65, Gemini 4 Neon 62, Qwen4-Max 43. Cost per AA task: Qwen4-35B-A3B $0.55, Inkling 2 Mini $0.59, Flash-Next $0.57, Qwen3.8-27B $3.53. Also CritPt v2 13.5% and HLE-Diamond 11.1%, described as a regression of about 4 points vs Qwen3.8-27B. Also MLCR-AA 5.6%, AA-Omniscience accuracy 18.93% with a 79.56% non-hallucination rate, and Openness Index 39/100. — [VentureBeat](https://venturebeat.com/technology/qwen4-35b-a3b-stuns-a-small-fast-cheap-apache-2-0-open-weights-model-that-can-run-locally-on-standard-laptops). These come from Artificial Analysis, not Alibaba. I did not check them on the AA site.
- **[UNVERIFIED]** A WebFetch summary of the rendered HF page also listed "Long-Horizon Terminal Bench (LHTB2 solved) 13" and "Physical Engineering Last Exam 24.8 / 27.7 under two community harnesses". These are not in the README text. They probably come from HF's community "eval-results" widget (the repo carries an `eval-results` tag). Treat them as community-submitted, not official launch claims. — [HF model card](https://huggingface.co/Qwen/Qwen4-35B-A3B)

### Inferences
- The comparison set is all in-house plus one small competitor. The launch does not invite comparison with frontier closed models or with popular open models such as Gemma or Llama. Most importantly, it leaves out the same-size predecessor, Qwen3.6-35B-A3B. The comparison is framed against the *dense* 27B and the *larger* Flash-Next, which sets up the "punches above its size" story.
- "Matches" Flash-Next is a fair summary of a 6–6 split. GPQA, where Qwen4 is tied for last of four, does not appear in the X-post framing.

### Gaps
- I could not identify the maker of "Inkling2 Mini" from official sources. The Qwen card does not say. The official total size of Qwen3.8-Flash-Next is also unconfirmed. VentureBeat itself is inconsistent: "176B" in its text and "125B MoE" in a table footnote. So the basis for "~1/3 the size" cannot be checked.
- Because the official chart is an image, all values above were read from the image. I checked each one against the press transcription where it was available, and they matched.

---

## 4. Omissions and selective framing

### Takeaway
There are five main omissions. (1) The headline "35B" excludes a 20B n-gram embedding table and a 2B MTP head, and the checkpoint actually holds **56.82B** parameters, while Qwen3.6-35B-A3B's checkpoint held ~35.95B. (2) There is no head-to-head with Qwen3.6-35B-A3B, and almost none of Qwen3.6's benchmarks carry over. (3) The 1M-context claim has no long-context quality evidence. (4) The token-efficiency claim conflicts with Artificial Analysis data, relayed by VentureBeat, that ranks the model **last of 16 for verbosity**. (5) There are no official hardware or VRAM requirements.

### Cited Findings
- **[OFFICIAL] Parameter disclosure**: "Number of Parameters: 35B with 3B activated, plus 20B n-gram embedding and 2B MTP". Also "N-gram Embedding: 10,000,000 (bigrams/trigrams at layer 2)." — [HF model card](https://huggingface.co/Qwen/Qwen4-35B-A3B). The disclosure is in the card, but the name, the X post ("35B total") and the headline numbers all use 35B.
- **[OFFICIAL] HF safetensors metadata**: Qwen4-35B-A3B total **56,823,261,843** params (BF16). Qwen3.6-35B-A3B total **35,951,822,704**. — [HF API Qwen4](https://huggingface.co/api/models/Qwen/Qwen4-35B-A3B); [HF API Qwen3.6](https://huggingface.co/api/models/Qwen/Qwen3.6-35B-A3B)
- **[PARTNER] Active parameters**: the HF blog says "~35B main parameters and ~3.8B active parameters per token," plus "~20.5B Per-Layer N-gram Embedding (PLE) parameters" for "~56B total". Each token reads 16 rows from the table. **This conflicts with "3B activated" on the official card and in the X post.** — [HF blog](https://huggingface.co/blog/qwen4)
- **[PRESS]** VentureBeat says the model "carries 56.82 billion total parameters on disk". Wccftech says "57B total on disk… about 113.68GB in unquantized BF16". — [VentureBeat](https://venturebeat.com/technology/qwen4-35b-a3b-stuns-a-small-fast-cheap-apache-2-0-open-weights-model-that-can-run-locally-on-standard-laptops); [Wccftech](https://wccftech.com/alibaba-qwen4-35b-a3b-llm-1m-context-run-everyday-laptops/)
- **[OFFICIAL] The memory claim needs care**: the card says n-gram embeddings improve quality "without extra compute or accelerator memory overhead". That only holds if the 20B table stays off the GPU. The HF blog mentions SSD offloading of PLE in oMLX, and VentureBeat cites a 3-bit GGUF that fits "into 18 GB at short context" by offloading the embedding table to SSD. — [HF model card](https://huggingface.co/Qwen/Qwen4-35B-A3B); [HF blog](https://huggingface.co/blog/qwen4); [VentureBeat](https://venturebeat.com/technology/qwen4-35b-a3b-stuns-a-small-fast-cheap-apache-2-0-open-weights-model-that-can-run-locally-on-standard-laptops)
- **[OFFICIAL] No hardware requirements on the card**: the serving section names engines (SGLang, vLLM, TokenSpeed, llama.cpp, ollama, unsloth, mlx-vlm, LiteRT-LM) but gives no GPU or VRAM requirement. — [HF model card](https://huggingface.co/Qwen/Qwen4-35B-A3B). The HF partner blog's reference setups are a single H200 141GB for BF16, a single H100 80GB for FP8 (SageMaker), and 2×H100 (Google Cloud). — [HF blog](https://huggingface.co/blog/qwen4)
- **[OFFICIAL] Thinking-mode token cost**: by default the card runs at `reasoning_effort="high"` with `preserve_thinking` enabled. It recommends a maximum of **262,144 tokens for reasoning content** plus 131,072 for the final response. It also warns: "In multi-turn agentic tasks, lower reasoning effort does not always reduce overall task completion time… may increase total latency and token consumption." — [HF model card](https://huggingface.co/Qwen/Qwen4-35B-A3B)
- **[PRESS, via Artificial Analysis] Token efficiency in practice**: "notably verbose", 175 million output tokens on the AA Intelligence Index, "#16 of 16" in its size class. It is also slower per task than Inkling 2 Mini (about 15.6 vs about 9 minutes). — [VentureBeat](https://venturebeat.com/technology/qwen4-35b-a3b-stuns-a-small-fast-cheap-apache-2-0-open-weights-model-that-can-run-locally-on-standard-laptops). This contradicts the official claim that "thinking is markedly more concise across all effort levels" in absolute terms. The official claim may be relative to earlier Qwen models, and the card does not give a baseline.
- **[OFFICIAL] No long-context benchmark**: the 12-benchmark chart has no long-context or retrieval test (no RULER, NIAH, LongBench, MRCR, etc.), despite the headline "native 1,000,000-token context window". — [HF model card](https://huggingface.co/Qwen/Qwen4-35B-A3B). VentureBeat reports an MLCR-AA score of 5.6% from Artificial Analysis. — [VentureBeat](https://venturebeat.com/technology/qwen4-35b-a3b-stuns-a-small-fast-cheap-apache-2-0-open-weights-model-that-can-run-locally-on-standard-laptops)
- **[OFFICIAL] Benchmarks that Qwen3.6-35B-A3B reported but Qwen4 dropped** (comparing the two official cards): SWE-bench Verified, SWE-bench Multilingual, SWE-bench Pro, Claw-Eval, SkillsBench, QwenClawBench, QwenWebBench, TAU3-Bench, VITA-Bench, DeepPlanning, Tool Decathlon, MCPMark, MCP-Atlas, WideSearch, MMLU-Pro, MMLU-Redux, SuperGPQA, C-Eval, HLE, LiveCodeBench v6, HMMT (×3), IMOAnswerBench, AIME26. All the vision benchmarks are gone too: MMMU, MMMU-Pro, MathVista, ZEROBench, RealWorldQA, MMBench, SimpleVQA, HallusionBench, OmniDocBench, CharXiv, CC-OCR, AI2D, RefCOCO, ODInW13, EmbSpatialBench, RefSpatialBench, VideoMME, VideoMMMU, MLVU, MVBench and LVBench. **Only GPQA and NL2Repo appear in both.** — [Qwen3.6 card](https://huggingface.co/Qwen/Qwen3.6-35B-A3B); [Qwen4 card](https://huggingface.co/Qwen/Qwen4-35B-A3B)
- **[OFFICIAL] Lineage**: the citation block references a tech report titled "On the Design of Qwen3.8-Next Architecture: Evaluation, Efficiency, and Training Stability" (August 2026). This suggests the "Qwen4 architecture" is the Qwen3.8-Next architecture, previewed in Qwen3.8-Flash-Next ("Since the release of Qwen3.8-Flash-Next, the community has embraced the Qwen4 architecture"). — [HF model card](https://huggingface.co/Qwen/Qwen4-35B-A3B)
- **[PRESS] Licensing nuance**: the model is "open-weight" but not open-source by the OSI definition, because training datasets are withheld. — [VentureBeat](https://venturebeat.com/technology/qwen4-35b-a3b-stuns-a-small-fast-cheap-apache-2-0-open-weights-model-that-can-run-locally-on-standard-laptops); [Wccftech](https://wccftech.com/alibaba-qwen4-35b-a3b-llm-1m-context-run-everyday-laptops/)

### Inferences
- The predecessor's card had a ~50-row, five-model table full of widely used public benchmarks: SWE-bench, AIME, MMLU-Pro, MMMU and others. The Qwen4 card replaces it with 12 bars, mostly newer or third-party agentic suites plus one internal benchmark (Work360). Because the benchmark set changed, nobody can check the generational gain over Qwen3.6-35B-A3B from official numbers.
- On disk, the model is ~58% larger than its predecessor (56.8B vs 36.0B) while keeping the same "35B-A3B" name. Memory needs for local users depend on whether the 20B table can be offloaded. The official text never states that.

### Gaps
- The official card does not say whether the benchmark scores used `xhigh` or `high` effort, or what context length and token budgets were used. I found no official per-task token counts that would support the token-efficiency claim.

---

## 5. Context: Qwen4-Max (Nov 16–17, 2026), family framing, promised models

### Takeaway
Qwen4-Max is the API-only flagship. Alibaba Cloud's own page says it has 2.4T total and 71B active parameters, 1M context and native vision. It is pitched as an AI "colleague" that "delivers finished work", and is compared **only with Qwen3.8-Max**, which Alibaba states explicitly. The Qwen4-35B-A3B card calls Qwen4-Max "the flagship of the Qwen4 series". I found **no official promise of a Qwen4-27B or a Qwen4 "Flash"**. Those dates come from tracker sites.

### Cited Findings
- **[OFFICIAL] qwen.ai blog title**: "Qwen4-Max：新同事，已就位" (roughly "Qwen4-Max: the new colleague is in place"). The body would not render. — [qwen.ai blog](https://qwen.ai/blog?id=qwen4-max)
- **[OFFICIAL] Alibaba Cloud blog** (Nov 17, 2026, Johnny Mai): "Qwen4-Max is the flagship model of the Qwen4 series"; "It is built to use professional tools, carry long tasks through to completion and deliver finished work, not just answers."; "Qwen4-Max has 2.4 trillion total parameters, with 71 billion active per token"; "It reads images natively and holds up to 1 million tokens of context." — [Alibaba Cloud blog](https://www.alibabacloud.com/blog/alibaba-cloud-brings-qwen4-max-to-the-enterprise-an-ai-colleague-that-plans-builds-and-delivers-finished-work_603786)
- **[OFFICIAL]** "while using about 24% and 35% fewer tokens at Xhigh and High reasoning effort"; "Average cost per Work360 task is 58% lower"; Work360 "52.69, up from 47.74 for Qwen3.8-Max"; secure-code rate "rose from 22.0% for Qwen3.8-Max to 31.8%"; and "They are not comparisons with any other provider's models." — [Alibaba Cloud blog](https://www.alibabacloud.com/blog/alibaba-cloud-brings-qwen4-max-to-the-enterprise-an-ai-colleague-that-plans-builds-and-delivers-finished-work_603786)
- **Conflict on the cost figure**: VentureBeat gives Work360 cost per task falling from $4.43 to $1.67, "about 62%". Alibaba Cloud's own blog says 58%. — [VentureBeat Qwen4-Max](https://venturebeat.com/technology/alibabas-qwen4-max-cuts-ai-task-costs-but-benchmarks-show-an-uneven-challenge-to-frontier-rivals) vs [Alibaba Cloud blog](https://www.alibabacloud.com/blog/alibaba-cloud-brings-qwen4-max-to-the-enterprise-an-ai-colleague-that-plans-builds-and-delivers-finished-work_603786)
- **[PRESS, transcribing Qwen's chart] Qwen4-Max benchmarks** (columns: Qwen4-Max / Qwen3.8-Max / Opus 5.5 / GPT-6.1 Sol / Kimi K3.1):
  - DeepSWE v1.1: 75.7 / 69.3 / 74.2 / 75.2 / 75.5
  - Terminal-Bench 4.0: 48.5 / 38.9 / 59.6 / 56.1 / 67.2
  - ProgramBench: 31.5 / 28.0 / 65.0 / 52.5 / 25.0
  - APEX-Agents v1.1: 72.1 / 63.3 / 73.5 / 60.0 / 65.5
  - AutomationBench-AA: 72.5 / 56.2 / 69.5 / 64.9 / 73.3
  - ChartoGraphy: 54.2 / 42.0 / 66.3 / 67.8 / 50.0
  - Agents' Last Exam v1.1: Qwen4-Max 46.7, Qwen3.8-Max 27.9, Opus 43.4
  - 328B additional parameters for "local token-pattern representations" (the n-gram analog)
  - "about 25% fewer" active parameters than Qwen3.8-Max
  - Pricing $1.50 / $4.50 per 1M tokens (input/output), cached input $0.075
  - AA Intelligence Index 43 (vs Kimi K3.1 Pro 46, GPT-6.1 Sol 55, Opus 5.5 59, Claude Fable 5.2 65)
  - "promises open releases of smaller Qwen4 models", with no names or dates
  — [VentureBeat Qwen4-Max](https://venturebeat.com/technology/alibabas-qwen4-max-cuts-ai-task-costs-but-benchmarks-show-an-uneven-challenge-to-frontier-rivals)
- **Inconsistency between official channels**: the Alibaba Cloud enterprise blog says the numbers "are not comparisons with any other provider's models". The Qwen chart that VentureBeat transcribed does include Opus 5.5, GPT-6.1 Sol and Kimi K3.1. These are probably different official venues (qwen.ai vs Alibaba Cloud); I have not verified this.
- **[OFFICIAL] 35B-A3B card on the family**: Qwen4-Max is "the flagship of the Qwen4 series: an ultra-sparse model designed for long-horizon agentic applications, with cost-effectiveness optimized across the board." The card also says "the Qwen4 open model series is now on its way". — [HF model card](https://huggingface.co/Qwen/Qwen4-35B-A3B)
- **[OFFICIAL, API metadata]** Only two Qwen4 repos exist in the Qwen HF org as of today: `Qwen4-35B-A3B` and `Qwen4-35B-A3B-FP8`. There is no 27B and no Flash. — [HF API search](https://huggingface.co/api/models?author=Qwen&search=Qwen4)
- **[UNVERIFIED]** "27B & Flash Release Date" pages, such as [stealthmodels.com](https://stealthmodels.com/qwen-4), [betterclaw.io](https://www.betterclaw.io/blog/qwen-4-vs-qwen-3-8) and [askthisguy.com](https://www.askthisguy.com/en/blog/qwen-4-vs-qwen-3-8-27b/), are speculation. None cites an official promise of a 27B or Flash model.

### Inferences
- The family follows a pattern: a closed flagship first (Nov 16–17), then one mid-size open model about 2.5 weeks later, with further open models promised only vaguely.

### Gaps
- I could not read the full qwen.ai Qwen4-Max blog. The Nov 16 vs Nov 17 dating is unresolved: secondary sources give Nov 16, and Alibaba Cloud's blog and VentureBeat are dated Nov 17. That may be a time-zone effect again.

---

## 6. Baseline: Qwen3.6-35B-A3B at launch

### Takeaway
Qwen3.6-35B-A3B launched in mid-April 2026. The HF repo was created on 2026-04-15, and the Alibaba Cloud blog and The Decoder are dated Apr 17. The launch was pitched as an agentic-coding model, "the first open-weight variant of Qwen3.6". It had a large, public-benchmark-heavy table that **included its own predecessor (Qwen3.5-35B-A3B)** plus Gemma 4 and Claude Sonnet 4.5. That is the opposite of the Qwen4 launch's choices.

### Cited Findings
- **[OFFICIAL] Dates**: HF repo createdAt `2026-04-15T05:59:19Z`. — [HF API](https://huggingface.co/api/models/Qwen/Qwen3.6-35B-A3B). The Alibaba Cloud blog is dated April 17, 2026. — [Alibaba Cloud blog 603043](https://www.alibabacloud.com/blog/qwen3-6-35b-a3b-agentic-coding-power-now-open-to-all_603043). Epoch AI lists April 14, 2026, per a search snippet. — [Epoch](https://epoch.ai/models/qwen-3-6-35b-a3b). An NYU Shanghai RITS page says April 2, probably conflating it with the Qwen3.6-Plus API release. — [RITS](https://rits.shanghai.nyu.edu/ai/qwen3-6-35b-a3b-alibaba-open-sources-a-frontier-class-agentic-coder/)
- **[OFFICIAL] Card intro**: "Following the February release of the Qwen3.5 series, we're pleased to share the first open-weight variant of Qwen3.6. Built on direct feedback from the community, Qwen3.6 prioritizes stability and real-world utility, offering developers a more intuitive, responsive, and genuinely productive coding experience." Highlights: "Agentic Coding: the model now handles frontend workflows and repository-level reasoning with greater fluency and precision" and "Thinking Preservation". — [Qwen3.6 card](https://huggingface.co/Qwen/Qwen3.6-35B-A3B)
- **[OFFICIAL] Specs**: "35B in total and 3B activated", with no n-gram table. The checkpoint holds 35.95B params. "Context Length: 262,144 natively and extensible up to 1,010,000 tokens." The card's serving examples use `--tp-size 8` (8 GPUs). — [Qwen3.6 card](https://huggingface.co/Qwen/Qwen3.6-35B-A3B)
- **[OFFICIAL] Alibaba Cloud blog quotes**: "rivaling much larger dense models such as Qwen3.5-27B and Gemma4-31B"; "surpassing its predecessor Qwen3.5-35B-A3B by a wide margin"; "With only 3B active parameters, it delivers performance that rivals dense models several times its active size"; "Across most vision-language benchmarks, its performance matches Claude Sonnet 4.5." It made no laptop or consumer-hardware claim. — [Alibaba Cloud blog](https://www.alibabacloud.com/blog/qwen3-6-35b-a3b-agentic-coding-power-now-open-to-all_603043)
- **[OFFICIAL] Full language table**, from the card. Columns: Qwen3.5-27B / Gemma4-31B / Qwen3.5-35B-A3B / Gemma4-26B-A4B / **Qwen3.6-35B-A3B**. — [Qwen3.6 card](https://huggingface.co/Qwen/Qwen3.6-35B-A3B)
  - Coding agent:
    - SWE-bench Verified: 75.0 / 52.0 / 70.0 / 17.4 / **73.4**
    - SWE-bench Multilingual: 69.3 / 51.7 / 60.3 / 17.3 / **67.2**
    - SWE-bench Pro: 51.2 / 35.7 / 44.6 / 13.8 / **49.5**
    - Terminal-Bench 2.0: 41.6 / 42.9 / 40.5 / 34.2 / **51.5**
    - Claw-Eval Avg: 64.3 / 48.5 / 65.4 / 58.8 / **68.7**
    - Claw-Eval Pass^3: 46.2 / 25.0 / 51.0 / 28.0 / **50.0**
    - SkillsBench Avg5: 27.2 / 23.6 / 4.4 / 12.3 / **28.7**
    - QwenClawBench (internal): 52.2 / 41.7 / 47.7 / 38.7 / **52.6**
    - NL2Repo: 27.3 / 15.5 / 20.5 / 11.6 / **29.4**
    - QwenWebBench (internal, Elo): 1068 / 1197 / 978 / 1178 / **1397**
  - General agent:
    - TAU3-Bench: 68.4 / 67.5 / 68.9 / 59.0 / **67.2**
    - VITA-Bench: 41.8 / 43.0 / 29.1 / 36.9 / **35.6**
    - DeepPlanning: 22.6 / 24.0 / 22.8 / 16.2 / **25.9**
    - Tool Decathlon: 31.5 / 21.2 / 28.7 / 12.0 / **26.9**
    - MCPMark: 36.3 / 18.1 / 27.0 / 14.2 / **37.0**
    - MCP-Atlas: 68.4 / 57.2 / 62.4 / 50.0 / **62.8**
    - WideSearch: 66.4 / 35.2 / 59.1 / 38.3 / **60.1**
  - Knowledge:
    - MMLU-Pro: 86.1 / 85.2 / 85.3 / 82.6 / **85.2**
    - MMLU-Redux: 93.2 / 93.7 / 93.3 / 92.7 / **93.3**
    - SuperGPQA: 65.6 / 65.7 / 63.4 / 61.4 / **64.7**
    - C-Eval: 90.5 / 82.6 / 90.2 / 82.5 / **90.0**
  - STEM and reasoning:
    - GPQA: 85.5 / 84.3 / 84.2 / 82.3 / **86.0**
    - HLE: 24.3 / 19.5 / 22.4 / 8.7 / **21.4**
    - LiveCodeBench v6: 80.7 / 80.0 / 74.6 / 77.1 / **80.4**
    - HMMT Feb 25: 92.0 / 88.7 / 89.0 / 91.7 / **90.7**
    - HMMT Nov 25: 89.8 / 87.5 / 89.2 / 87.5 / **89.1**
    - HMMT Feb 26: 84.3 / 77.2 / 78.7 / 79.0 / **83.6**
    - IMOAnswerBench: 79.9 / 74.5 / 76.8 / 74.3 / **78.9**
    - AIME26: 92.6 / 89.2 / 91.0 / 88.3 / **92.7**
- **[OFFICIAL] Vision table**. Columns: Qwen3.5-27B / Claude-Sonnet-4.5 / Gemma4-31B / Gemma4-26BA4B / Qwen3.5-35B-A3B / **Qwen3.6-35B-A3B**. — [Qwen3.6 card](https://huggingface.co/Qwen/Qwen3.6-35B-A3B)
  - MMMU: 82.3 / 79.6 / 80.4 / 78.4 / 81.4 / **81.7**
  - MMMU-Pro: 75.0 / 68.4 / 76.9* / 73.8* / 75.1 / **75.3**
  - MathVista(mini): 87.8 / 79.8 / 79.3 / 79.4 / 86.2 / **86.4**
  - ZEROBench_sub: 36.2 / 26.3 / 26.0 / 26.3 / 34.1 / **34.4**
  - RealWorldQA: 83.7 / 70.3 / 72.3 / 72.2 / 84.1 / **85.3**
  - MMBenchEN-DEV-v1.1: 92.6 / 88.3 / 90.9 / 89.0 / 91.5 / **92.8**
  - SimpleVQA: 56.0 / 57.6 / 52.9 / 52.2 / 58.3 / **58.9**
  - HallusionBench: 70.0 / 59.9 / 67.4 / 66.1 / 67.9 / **69.8**
  - OmniDocBench1.5: 88.9 / 85.8 / 80.1 / 74.4 / 89.3 / **89.9**
  - CharXiv(RQ): 79.5 / 67.2 / 67.9 / 69.0 / 77.5 / **78.0**
  - CC-OCR: 81.0 / 68.1 / 75.7 / 74.5 / 80.7 / **81.9**
  - AI2D_TEST: 92.9 / 87.0 / 89.0 / 88.3 / 92.6 / **92.7**
  - RefCOCO(avg): 90.9 / -- / -- / -- / 89.2 / **92.0**
  - ODInW13: 41.1 / -- / -- / -- / 42.6 / **50.8**
  - EmbSpatialBench: 84.5 / 71.8 / -- / -- / 83.1 / **84.3**
  - RefSpatialBench: 67.7 / -- / -- / -- / 63.5 / **64.3**
  - VideoMME(w sub.): 87.0 / 81.1 / -- / -- / 86.6 / **86.6**
  - VideoMME(w/o sub.): 82.8 / 75.3 / -- / -- / 82.5 / **82.5**
  - VideoMMMU: 82.3 / 77.6 / 81.6 / 76.0 / 80.4 / **83.7**
  - MLVU: 85.9 / 72.8 / -- / -- / 85.6 / **86.2**
  - MVBench: 74.6 / -- / -- / -- / 74.8 / **74.6**
  - LVBench: 73.6 / -- / -- / -- / 71.4 / **71.4**
- **[OFFICIAL] Qwen3.6 footnotes, selected**: "SWE-Bench Series: Internal agent scaffold (bash + file-edit tools)… We correct some problematic tasks in the public set of SWE-bench Pro and evaluate all baselines on the refined benchmark." "NL2Repo: Others are evaluated via Claude Code." "QwenClawBench: An internal real-user-distribution Claw agent benchmark (open-sourcing soon)." "QwenWebBench: An internal front-end code generation benchmark." — [Qwen3.6 card](https://huggingface.co/Qwen/Qwen3.6-35B-A3B)
- **Cross-generation overlap**:
  - GPQA: Qwen3.6-35B-A3B 86.0 vs Qwen4-35B-A3B 86.9 (+0.9). — [Qwen3.6 card](https://huggingface.co/Qwen/Qwen3.6-35B-A3B); [Qwen4 chart](https://qianwen-res.oss-cn-beijing.aliyuncs.com/qwen4-35ba3b/score.png)
  - NL2Repo: 29.4 vs 51.7. Neither card states the NL2Repo version or harness for Qwen's own model, so this jump may not be like-for-like. Same sources.
  - Terminal-Bench: Qwen3.6 reported Terminal-Bench 2.0 (51.5) and Qwen4 reported Terminal Bench 4.1 (21.2). These are different versions, and Qwen4's score comes from Artificial Analysis. They are not comparable.

### Inferences
- In 3.6's own table, the dense Qwen3.5-27B beat Qwen3.6-35B-A3B on SWE-bench Verified, Multilingual and Pro, TAU3, VITA, Tool Decathlon, MCP-Atlas, WideSearch, HLE and MMLU-Pro. "Rivaling", rather than "beating", was the accurate official verb. The 3.6 launch was more transparent: it showed the cases where it lost.

### Gaps
- I could not reach the qwen.ai Qwen3.6-35B-A3B blog or the original @Alibaba_Qwen X post for 3.6. Their wording comes only through Alibaba Cloud's blog and the press.

---

## 7. Media coverage: amplification and reframing

### Takeaway
The press repeated Alibaba's X framing nearly word for word. It added a "runs on standard laptops" headline that Alibaba never made, and it brought in third-party Artificial Analysis data. VentureBeat was the only outlet I found that spelled out the 56.82B on-disk count, the verbosity ranking and the 6–6 split against Flash-Next. For Qwen3.6, The Decoder's headline compared only against Gemma 4 and skipped the in-house dense model that beat it.

### Cited Findings
- **VentureBeat (Qwen4-35B-A3B)**: the headline is "Qwen4-35B-A3B stuns: a small, fast, cheap Apache 2.0 open weights model that can run locally on standard laptops." The caveats it lists are verbosity "#16 of 16", the open-weight-not-open-source point, being "well behind frontier closed models", and the HLE-Diamond regression. It gives speed as 219 tok/s and 17.75 s time-to-first-answer-token on Alibaba Cloud. It does not mention Qwen3.6-35B-A3B. It is internally inconsistent on Flash-Next's size (176B vs 125B). — [VentureBeat](https://venturebeat.com/technology/qwen4-35b-a3b-stuns-a-small-fast-cheap-apache-2-0-open-weights-model-that-can-run-locally-on-standard-laptops)
- **Speed figures conflict across sources**: VentureBeat gives 219 tok/s on Alibaba Cloud. The HF blog gives ~330 tok/s single-request on 1×H200 with vLLM and ~260 tok/s on SGLang. — [VentureBeat](https://venturebeat.com/technology/qwen4-35b-a3b-stuns-a-small-fast-cheap-apache-2-0-open-weights-model-that-can-run-locally-on-standard-laptops); [HF blog](https://huggingface.co/blog/qwen4). AMD's blog gives 191 tok/s on one Radeon AI PRO R9700; this number comes from a search summary and I did not fetch the page. — [AMD blog](https://www.amd.com/en/blogs/2026/run-qwen4-35b-a3b-on-amd-ryzen-ai-max-agentic-and-pcs-radeon-gpus.html)
- **Wccftech**: the headline is "The Magic That Is Alibaba's Qwen4-35B-A3B LLM, A 57B Sparse Engine & 1M Context Window, With The Ability To Run Comfortably On Everyday Laptops." The laptop and RTX 4090 claims are the outlet's own inferences. It says Qwen4 "edges past" Flash-Next on DeepSWE and NL2Repo without mentioning the six losses. — [Wccftech](https://wccftech.com/alibaba-qwen4-35b-a3b-llm-1m-context-run-everyday-laptops/)
- **Other headlines (search titles only, not fetched)**: "Alibaba releases open Qwen4-35B-A3B model that can run on a 24 GB Mac" — [mlq.ai](https://mlq.ai/news/alibaba-releases-open-qwen4-35b-a3b-model-that-can-run-on-a-24-gb-mac/). "Alibaba's Qwen4-35B-A3B Packs a 1M-Token Window Into One GPU" — [AlphaSignal](https://alphasignal.ai/news/alibaba-s-qwen4-35b-a3b-packs-a-1m-token-window-into-one-gpu). A Catalan outlet's URL slug reads "3,000 million parameters and a single GPU", which mixes up the active-parameter figure with the model's size. — [modernetdigital.cat](https://www.modernetdigital.cat/en/tech/qwen4-35b-a3b-3000-millions-parameters-one-gpu/20261205162823064997.html). The Pandaily page body did not load. — [Pandaily](https://pandaily.com/qwen4-35b-a3b-open-weights)
- **VentureBeat (Qwen4-Max)**: the headline is "Alibaba's Qwen4-Max cuts AI task costs, but benchmarks show an uneven challenge to frontier rivals". It quotes @kimmonismus: "Qwen 4 is not a good release." It gives a 62% cost reduction where Alibaba says 58%. — [VentureBeat Qwen4-Max](https://venturebeat.com/technology/alibabas-qwen4-max-cuts-ai-task-costs-but-benchmarks-show-an-uneven-challenge-to-frontier-rivals)
- **The Decoder (Qwen3.6, Apr 17, 2026, Matthias Bastian)**: the headline is "Alibaba's open model Qwen3.6 leads Google's Gemma 4 across agentic coding benchmarks." It also says "it leads every coding benchmark listed, scoring 73.4 to 52.0 on SWE-bench Verified." That is true only against Gemma. In the same official table, Qwen3.5-27B scored 75.0. — [The Decoder](https://the-decoder.com/alibabas-open-model-qwen3-6-leads-googles-gemma-4-across-agentic-coding-benchmarks/); [Qwen3.6 card](https://huggingface.co/Qwen/Qwen3.6-35B-A3B)
- **No MarkTechPost or SCMP or Reuters coverage of Qwen4-35B-A3B turned up** in my searches.

### Inferences
- The "laptop" story was created by the press, from official "single GPU when quantized" language plus community GGUF memory numbers. Of the outlets I fetched, VentureBeat raised the most caveats and Wccftech the fewest.
- The press numbers I checked (DeepSWE, NL2Repo, GPQA, Terminal Bench, Chartography, AA-Briefcase, pricing) match the official chart. The discrepancies are about framing and parameter counts, not altered scores. The one numeric conflict is Qwen4-Max's cost reduction (58% official vs 62% in VentureBeat).

### Gaps
- I did not fetch The Standard (403), Pandaily (body missing), mlq.ai, AlphaSignal, or Chinese-language coverage. Coverage in SCMP, Reuters and MarkTechPost was not found and may not exist.
