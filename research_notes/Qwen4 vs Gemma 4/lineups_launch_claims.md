# Qwen4 vs Gemma 4: official lineups, launch claims, comparison choices (as of 13 Dec 2026)

Source-tier legend (same as `../Qwen4 launch claims vs reality/launch_claims.md`):
- **[OFFICIAL]**: the vendor's own Hugging Face model cards, repo metadata and commit history, vendor blogs and docs, vendor pricing pages, vendor chart images, vendor X posts, and the Gemma 4 technical report.
- **[PARTNER]**: the Hugging Face blog written with the vendor.
- **[PRESS]**: news outlets.
- **[UNVERIFIED]**: aggregators, search-result summaries, or pages I did not open myself.

Method note: I pulled Gemma 4 data from the HF API (`/api/models?author=google`, per-repo metadata, and `/commits/main`), so repo creation dates, safetensors parameter totals and license tags are exact. I downloaded the raw model-card READMEs, including the **launch-day revision** of the 31B card (commit `419b2efe42`, 2026-04-02), and diffed it against today's card. Google's launch charts are images only. I downloaded them from the blog's storage bucket and read the values off by eye. All Qwen4 facts below come from `launch_claims.md` (researched 10 Dec), cited back to its primary links. On 13 Dec I re-checked only the Qwen HF repo list, the LICENSE file, and Alibaba's own pricing page. I did not do any architecture deep-dives or leaderboard work.

---

## 1. Gemma 4: every model, variant and point release up to 13 Dec 2026

### Takeaway
Gemma 4 launched on **2 April 2026** with four sizes: **E2B, E4B, 26B A4B (MoE) and 31B (dense)**. Google added a fifth size, **Gemma 4 12B "Unified"**, on **3 June 2026**. After that came MTP drafters ("-assistant", April), QAT quantized checkpoints (April to June), and spin-offs: **DiffusionGemma 26B A4B** (June 10), **EmbeddingGemma 2** (Sept/Oct), **CellGemma E4B**, and a gated **MedGemma 2** (26B A4B and E4B, HF repos created Dec 1). I found **no "Gemma 4.1" or any other point release** of the core models. The core weights have had no re-release since launch. Later commits only touched the chat template and tokenizer, plus a Nov 3 "glitch token" fix on E2B/E4B.

### Cited Findings
- **[OFFICIAL] Launch date and announcers**: the blog is titled "Gemma 4: Byte for byte, the most capable open models", with datePublished `2026-04-02T16:00:00+00:00`. The authors are Clement Farabet (VP Research, Google DeepMind) and Olivier Lacombe (Director PM, Google DeepMind). — [Google blog](https://blog.google/innovation-and-ai/technology/developers-tools/gemma-4/)
- **[OFFICIAL] The X launch post** ("We just released Gemma 4 — our most intelligent open models to date. Built from the same world-class research as Gemini 3…") has a status ID that decodes to **2026-04-02 16:06 UTC**. — [X @Google](https://x.com/Google/status/2039736220834480233). The HF cards' first commit, "Preparing for release!", is dated 2026-04-02 10:52 UTC. — [HF commits, 31B-it](https://huggingface.co/google/gemma-4-31B-it/commits/main)
- **Date conflict, flagged**: Google's own Gemma releases page says "**March 31, 2026**: Release of Gemma 4 in E2B, E4B, 31B and 26B A4B sizes." — [Gemma releases page](https://gemma.ai/models/releases/). The blog, the X post, the Google Open Source blog (dated "Thursday, April 2, 2026") and the HF commits all point to **April 2**. — [Google Open Source blog](https://opensource.googleblog.com/2026/03/gemma-4-expanding-the-gemmaverse-with-apache-20.html). The HF repos were *created* privately on 2026-03-02 (E2B/E4B) and 2026-03-11/12 (26B A4B, 31B). — [HF API](https://huggingface.co/api/models?author=google&search=gemma-4)
- **[OFFICIAL] Core lineup, from the current model card** — [HF card, gemma-4-31B-it](https://huggingface.co/google/gemma-4-31B-it); [HF card, gemma-4-12B-it](https://huggingface.co/google/gemma-4-12B-it)

| Model | Type | Params (card) | HF safetensors total | Context | Input modalities | Released |
|---|---|---|---|---|---|---|
| Gemma 4 E2B | Dense, PLE | "2.3B effective (5.1B with embeddings)" | 5,123,178,051 | 128K | Text, image, audio (video as frames) | Apr 2 |
| Gemma 4 E4B | Dense, PLE | "4.5B effective (8B with embeddings)" | 7,996,156,490 | 128K | Text, image, audio (video as frames) | Apr 2 |
| Gemma 4 12B "Unified" | Dense, encoder-free | 11.95B | 11,959,730,224 | 256K | Text, image, audio (video as frames) | Jun 3 |
| Gemma 4 26B A4B | MoE, "8 active / 128 total and 1 shared" experts, 30 layers | 25.2B total, **3.8B active** | 25,805,936,206 | 256K | Text, image (video as frames) | Apr 2 |
| Gemma 4 31B | Dense, 60 layers | 30.7B | 31,273,088,876 | 256K | Text, image (video as frames) | Apr 2 |

  - Safetensors totals and dates are from the HF API. — [HF API 26B A4B](https://huggingface.co/api/models/google/gemma-4-26B-A4B-it); [HF API 31B](https://huggingface.co/api/models/google/gemma-4-31B-it)
  - The card explains the "E": "The 'E' in E2B and E4B stands for 'effective' parameters… Per-Layer Embeddings (PLE)… These embedding tables are large but are only used for quick lookups."
  - The card explains the "A": "The 'A' in 26B A4B stands for 'active parameters'… runs almost as fast as a 4B-parameter model."
  - On video and audio length: "All models support image inputs and can process videos as frames… Audio supports a maximum length of 30 seconds. Video supports a maximum of 60 seconds assuming the images are processed at one frame per second."
  - The card gives a training data cutoff of "January 2025". — [HF card](https://huggingface.co/google/gemma-4-31B-it)
- **[OFFICIAL] The blog's own modality wording is broader than the card's**: it says the models "natively process video and images", and that E2B/E4B "feature native audio input". — [Google blog](https://blog.google/innovation-and-ai/technology/developers-tools/gemma-4/)
- **[OFFICIAL] Gemma 4 12B (June 3, 2026)**: the blog is "Introducing Gemma 4 12B", datePublished `2026-06-03T16:00:00+00:00`. Quotes: "our latest model designed to bring agentic multimodal intelligence directly to laptops"; "our first mid-sized model to feature native audio inputs"; "No multimodal encoders." — [Google blog, 12B](https://blog.google/innovation-and-ai/technology/developers-tools/introducing-gemma-4-12B/). The card adds: "projecting raw image patches and audio waveforms directly into the LLM's embedding space through lightweight linear layers." — [HF card, 12B](https://huggingface.co/google/gemma-4-12B-it)
- **[OFFICIAL] After 12B shipped, the family went from "four distinct sizes" to "five distinct sizes"**. The launch-day card said "four distinct sizes: E2B, E4B, 26B A4B, and 31B". The current card says "five distinct sizes: E2B, E4B, 12B, 26B A4B, and 31B". — [launch revision 419b2efe42](https://huggingface.co/google/gemma-4-31B-it/blob/419b2efe42/README.md) vs [current card](https://huggingface.co/google/gemma-4-31B-it)
- **[OFFICIAL] Variants and derivatives, with HF repo creation dates and the releases-page date where one exists**:
  - **MTP drafters (`-assistant`)**. The releases page says "April 16, 2026: Release of Gemma 4 - MTP for E2B, E4B, 31B, and 26B A4B". The HF repos were created on Apr 23 (and May 23 for 12B). The card claims "significant decoding speedups (up to 3x) while guaranteeing the exact same quality as standard generation." — [Gemma releases](https://gemma.ai/models/releases/); [HF card, 26B-A4B-it-assistant](https://huggingface.co/google/gemma-4-26B-A4B-it-assistant)
  - **QAT checkpoints**: `-qat-q4_0-unquantized` (Apr 28–30), `-qat-q4_0-gguf` (May 1), `-qat-mobile-*` (Jun 1–2), `-qat-w4a16-ct` (Jun 4–5), and 12B QAT (Jun 4–5). None of these appear on the releases page. — [HF API](https://huggingface.co/api/models?author=google&search=gemma-4)
  - **DiffusionGemma 26B A4B**. The HF repo was created Jun 9. The blog ("DiffusionGemma: 4x faster text generation") is dated `2026-06-10`. It says "delivering up to 4x faster text generation on GPUs" and that it is built on "the industry-leading intelligence-per-parameter of our Gemma 4 family". It is not on the releases page. — [Google blog, DiffusionGemma](https://blog.google/innovation-and-ai/technology/developers-tools/diffusion-gemma-faster-text-generation/); [HF card](https://huggingface.co/google/diffusiongemma-26B-A4B-it)
  - **EmbeddingGemma 2**. The HF repo was created Sep 14, while the releases page says "October 6, 2026". The license is Apache 2.0. — [HF API](https://huggingface.co/api/models/google/embeddinggemma-2); [Gemma releases](https://gemma.ai/models/releases/)
  - **CellGemma E4B**. The HF repo was created Sep 27, while the releases page says "December 1, 2026". — [HF API](https://huggingface.co/api/models?author=google&sort=createdAt&direction=-1); [Gemma releases](https://gemma.ai/models/releases/)
  - **MedGemma 2 (26B-A4B-it, E4B-it)**. The HF repos were created 2026-12-01. They are **gated**, and the license tag is **"other"**, not Apache. It is not on the releases page. I could not read the card. — [HF API, medgemma-2-26B-A4B-it](https://huggingface.co/api/models/google/medgemma-2-26B-A4B-it)
- **[OFFICIAL] Post-launch changes to the core repos**: the 31B-it commit history shows only chat-template and tool-call fixes (Apr 10, Apr 28, May 18, Jul 15), metadata, "Add MMMU-Pro evaluation result" (May 27), "Add Technical Report" (Jul 10) and `response_template` (Jul 20). E2B/E4B received "fix: Remediate 219 glitch tokens in tokenizer.json" on **2026-11-03**. — [HF commits 31B-it](https://huggingface.co/google/gemma-4-31B-it/commits/main); [HF commits E4B-it](https://huggingface.co/google/gemma-4-E4B-it/commits/main)
- **[OFFICIAL] Tech report**: "Gemma 4 Technical Report", arXiv 2607.02770, submitted 2 Jul 2026. — [arXiv](https://arxiv.org/abs/2607.02770)

### Inferences
- The two Gemma 4 dates to use on camera are **2 April 2026** (core four) and **3 June 2026** (12B). The "March 31" date on Google's releases page disagrees with every other Google source, including Google's own X post, blog and HF commits. It is probably a staging date.
- Gemma 4 is about **8 months older** than Qwen4-35B-A3B (Dec 4). In a December 2026 comparison, Qwen4 has the recency advantage. Google has not refreshed the core models since launch, apart from adding the 12B.
- Google's own releases page is incomplete: it has no QAT, DiffusionGemma or MedGemma 2 entries. HF metadata is the more complete record.

### Gaps
- I could not read the MedGemma 2 card or find its launch blog, because the repo is gated. Its license ("other") and claims are unverified.
- I did not open the CellGemma or EmbeddingGemma 2 cards. They are not relevant to a general-purpose LLM comparison.
- I found no official statement about whether a Gemma 4 refresh or "Gemma 5" is coming. A search for November 2026 Gemma announcements returned nothing newer than the June 12B release. — [search via Google blog/AWS results](https://developers.googleblog.com/bring-state-of-the-art-agentic-skills-to-the-edge-with-gemma-4/)

---

## 2. Qwen4: which sizes have shipped by 13 Dec 2026

### Takeaway
The Qwen4 open-weight family is **one model**: **Qwen4-35B-A3B** (plus its FP8 copy), launched **4 Dec 2026** (UTC/Beijing; the evening of Dec 3 in US time). The other Qwen4 model is **Qwen4-Max**, launched Nov 16–17 and **API-only** (2.4T total / 71B active). No Qwen4-27B, Qwen4-Flash or small or on-device Qwen4 exists or has been officially dated. Alibaba says only that "the Qwen4 open model series is now on its way".

### Cited Findings
- **[OFFICIAL] I re-checked the HF repo list on 13 Dec**: it shows only `Qwen/Qwen4-35B-A3B` (created 2026-12-03T02:45:46Z) and `Qwen/Qwen4-35B-A3B-FP8` (2026-12-03T02:46:44Z). — [HF API](https://huggingface.co/api/models?author=Qwen&search=Qwen4)
- **[OFFICIAL] Launch timing**: the X launch post decodes to 2026-12-04 02:06 UTC. The HF partner blog is dated Dec 4. — [launch_claims.md §1](../Qwen4%20launch%20claims%20vs%20reality/launch_claims.md); [X @Alibaba_Qwen](https://x.com/Alibaba_Qwen/status/2128672205282435077); [HF blog](https://huggingface.co/blog/qwen4)
- **[OFFICIAL] Specs**: "35B with 3B activated, plus 20B n-gram embedding and 2B MTP". The context length is "1,048,576 natively". It is a "native multimodal MoE". The HF safetensors total is **56,823,261,843**. The HF partner blog instead says "~3.8B active parameters per token". — [HF card](https://huggingface.co/Qwen/Qwen4-35B-A3B); [HF API](https://huggingface.co/api/models/Qwen/Qwen4-35B-A3B); [HF blog](https://huggingface.co/blog/qwen4)
- **[OFFICIAL] Alibaba's API page lists modalities and limits**: input "Text, Image, Video", output "Text". The context window is "1,000,000". Max input is 991K (non-thinking) or 983K (thinking). Max output is 128K (non-thinking) or 256K (thinking). The page was last updated Dec 10, 2026. — [Alibaba Cloud Model Studio, qwen4-35b-a3b](https://www.alibabacloud.com/help/en/model-studio/qwen4-35b-a3b). The official sources I found mention no audio input.
- **[OFFICIAL] Qwen4-Max**: "the flagship model of the Qwen4 series", with "2.4 trillion total parameters, with 71 billion active per token", "up to 1 million tokens of context", and API only. — [Alibaba Cloud blog](https://www.alibabacloud.com/blog/alibaba-cloud-brings-qwen4-max-to-the-enterprise-an-ai-colleague-that-plans-builds-and-delivers-finished-work_603786)
- **[OFFICIAL] Promise of more sizes, with no names or dates**: "the Qwen4 open model series is now on its way". — [HF card](https://huggingface.co/Qwen/Qwen4-35B-A3B). Release dates for a "27B and Flash" come only from speculative tracker sites. — [launch_claims.md §5](../Qwen4%20launch%20claims%20vs%20reality/launch_claims.md)

### Inferences
- Gemma 4 has **five open sizes** (2B-effective to 31B, including on-device E models with audio). Qwen4 has **one open size**. A fair video compares Qwen4-35B-A3B against one Gemma 4 model, not "Qwen4 vs Gemma 4" as whole families. Qwen4 has no answer yet to E2B, E4B or 12B, and Gemma has no answer to Qwen4-Max, which is closed.

### Gaps
- I did not check ModelScope for any extra Qwen4 repos. A Qwen4 model could appear after 13 Dec. Re-check the HF API before publishing.

---

## 3. The fairest head-to-head pair

### Takeaway
**Qwen4-35B-A3B vs Gemma 4 26B A4B** is the fairest pair. Both are MoE models with almost identical *active* parameters: Gemma's card gives **3.8B**, Qwen's card gives **3B**, and HF's blog gives **~3.8B** for Qwen. Both take text, image and video input with text output, and neither takes audio. Both ship with MTP speculative-decoding drafters. Both are Apache 2.0. They are not matched on *total* size: on disk, Qwen4 is **~2.2× larger** (56.8B vs 25.8B). The 31B dense model is the "quality ceiling" comparison, and Alibaba itself used Gemma4-31B that way for Qwen3.6.

### Cited Findings
- **[OFFICIAL] Gemma 4 26B A4B**: "Total Parameters 25.2B; Active Parameters 3.8B; Layers 30; Context Length 256K tokens; Expert Count 8 active / 128 total and 1 shared; Supported Modalities Text, Image". The HF safetensors total is 25,805,936,206. — [HF card](https://huggingface.co/google/gemma-4-26B-A4B-it); [HF API](https://huggingface.co/api/models/google/gemma-4-26B-A4B-it)
- **[OFFICIAL] Qwen4-35B-A3B**: "35B with 3B activated, plus 20B n-gram embedding and 2B MTP". The HF safetensors total is 56,823,261,843, and context is 1,048,576 natively. — [HF card](https://huggingface.co/Qwen/Qwen4-35B-A3B); [HF API](https://huggingface.co/api/models/Qwen/Qwen4-35B-A3B)
- **[PARTNER] Active-parameter conflict on the Qwen side**: the HF blog gives "~35B main parameters and ~3.8B active parameters per token", while the official card says "3B activated". — [HF blog](https://huggingface.co/blog/qwen4)
- **[OFFICIAL] Alibaba itself treated the 26B A4B as its MoE peer last generation**: the Qwen3.6-35B-A3B card's tables put "Gemma4-26B-A4B" next to "Qwen3.5-35B-A3B", with "Gemma4-31B" next to the dense "Qwen3.5-27B". — [Qwen3.6 card](https://huggingface.co/Qwen/Qwen3.6-35B-A3B)
- **[OFFICIAL] Both models have MTP drafters**: Gemma's `-assistant` drafters are separate checkpoints ("up to 3x"). Qwen4 has a 2B MTP head inside the checkpoint. — [HF card, 26B-A4B-it-assistant](https://huggingface.co/google/gemma-4-26B-A4B-it-assistant); [HF card, Qwen4](https://huggingface.co/Qwen/Qwen4-35B-A3B)
- **[OFFICIAL] A Google speed reference point for the 26B A4B**: the DiffusionGemma "Intelligence vs. Latency" chart (1×H100, fp8, batch size 1) plots "Gemma 4 26B A4B + MTP" at about **300 tok/s**, "31B + MTP" at about 175, "12B + MTP" at about 440, and DiffusionGemma 26B A4B at about 1,120. Values are read by eye from the chart. — [chart image](https://storage.googleapis.com/gweb-uniblog-publish-prod/images/updated-Intelligence_vs_Latency_.width-1200.format-webp.webp) in the [DiffusionGemma blog](https://blog.google/innovation-and-ai/technology/developers-tools/diffusion-gemma-faster-text-generation/). For comparison, HF's figure for Qwen4 is "~330 tokens per second" single-request on 1×H200 BF16 with vLLM. That is different hardware and precision, so it is **not** like-for-like. — [HF blog](https://huggingface.co/blog/qwen4)

### Inferences
- On camera, call it "the same *active* size, but Qwen's file is about twice as big". Qwen4's extra 20B n-gram table and 2B MTP head mean the "35B vs 26B" names understate the real gap in memory footprint, which is 56.8B vs 25.8B stored parameters.
- Gemma 4 26B A4B has a **256K** context window and Qwen4 has **1M**. Gemma 4 has no 1M-context model at any size.
- A secondary pair is **Gemma 4 31B dense vs Qwen4-35B-A3B**. That matches the "best Gemma that fits on one 80GB GPU" against Qwen's only open model. It suits quality comparisons, but is unfair on speed and active parameters (30.7B vs 3B).

### Gaps
- I found no official like-for-like speed or memory test between the two models from either vendor.

---

## 4. Launch charts: who each launch compared itself against, and what is conspicuously missing

### Takeaway
**Neither vendor's current-generation launch compares against the other's current model.** Qwen4-35B-A3B's chart is Qwen-only plus "Inkling2 Mini", with **no Gemma**. That is a reversal: **Qwen3.6-35B-A3B's April launch benchmarked directly against Gemma4-31B and Gemma4-26B-A4B**. Gemma 4's launch materials include **Qwen only in one Arena Elo scatter plot**, which shows **Qwen3.5** models (27B, 122B-A10B, 397B-A17B). It leaves out **Qwen3.5-35B-A3B**, the obvious MoE peer of the 26B A4B. No Gemma *benchmark table*, whether in the blog, card, 12B blog or tech report, contains any non-Google model. Gemma 4 predates Qwen3.6 and Qwen4, and Google never published any Gemma material that compares against Qwen3.6 or Qwen4.

### Cited Findings
- **[OFFICIAL] Gemma 4 launch scatter plot**: the caption is "Open model performance vs size on Arena.ai's chat arena as of 4/1". The plot title is "Model Performance VS Size", the y-axis is "Elo Score" and the x-axis is "Total Model Size (Billion Parameters)" on a log scale. Approximate values read from the image:
  - gemma-4-31B-thinking about 1451 and gemma-4-26B-A4B-thinking about 1441, both inside a highlighted blue triangle
  - glm-5 about 1457
  - kimi-k2.5-thinking about 1456
  - qwen3.5-397b-a17b about 1450
  - deepseek-v3.2-exp-thinking about 1425
  - qwen3.5-122b-a10b about 1415
  - mistral-large-3 about 1415
  - qwen3.5-27b about 1404
  - gpt-oss-120b about 1354

  — [chart image](https://storage.googleapis.com/gweb-uniblog-publish-prod/documents/gemma-4__elo-score__eval__dark_Web.png) in the [Google blog](https://blog.google/innovation-and-ai/technology/developers-tools/gemma-4/)
- **[OFFICIAL] Gemma 4 launch benchmark table (image)**: the columns are only Gemma 4 31B IT, 26B A4B IT, E4B IT, E2B IT (all "Thinking") and Gemma 3 27B IT. **There are no third-party models.** — [table image](https://storage.googleapis.com/gweb-uniblog-publish-prod/documents/gemma-4-table_light_Web_with_Arena.jpg)
- **[OFFICIAL] Gemma 4 model card table**: the comparison columns are only Gemma 4 sizes plus "Gemma 3 27B (no think)". A search of all Gemma 4 card READMEs found no mention of Qwen, Llama, DeepSeek, Mistral or gpt-oss. — [HF card 31B-it](https://huggingface.co/google/gemma-4-31B-it); [HF card 12B-it](https://huggingface.co/google/gemma-4-12B-it)
- **[OFFICIAL] The Gemma 4 12B launch chart** compares only "Gemma 3 27B", "Gemma 4 12B" and "Gemma 4 26B". The blog names no competitors. — [chart image](https://storage.googleapis.com/gweb-uniblog-publish-prod/images/1920x1080_xMVEyWv.width-1200.format-webp.webp) in the [12B blog](https://blog.google/innovation-and-ai/technology/developers-tools/introducing-gemma-4-12B/)
- **[OFFICIAL] The DiffusionGemma chart and card** compare only against Gemma 4 models. — [DiffusionGemma card](https://huggingface.co/google/diffusiongemma-26B-A4B-it)
- **[OFFICIAL] The Gemma 4 Technical Report (Jul 2026)** has a Table 4 of "Leading open-weight models on Arena Text (as of June 19, 2026)". Its only Qwen row is "57 Qwen 3.5 397B-A17B 1444". Other rows include GLM 5.1/5.2/5, MiMo V2.5 Pro, Kimi K2.6/K2.5, DeepSeek V4 Pro/Flash, "43 Gemma 4 31B 1451 ±8" and "61 Gemma 4 26B-A4B 1438 ±8". **No Qwen3.6 model appears**, although Qwen3.6-35B-A3B had been out since mid-April. The only other Qwen mention in the report is a citation of the Qwen3.5-Omni report. — [arXiv HTML](https://arxiv.org/html/2607.02770)
- **[OFFICIAL] Qwen4-35B-A3B launch chart**: the bars are Qwen4-35B-A3B, Qwen3.8-Flash-Next, Qwen3.8-27B and "Inkling2 Mini". There are "no GPT, Gemini, Claude, DeepSeek, Gemma or Llama bar". There is also no bar for its own predecessor, Qwen3.6-35B-A3B. — [launch_claims.md §3](../Qwen4%20launch%20claims%20vs%20reality/launch_claims.md); [score.png](https://qianwen-res.oss-cn-beijing.aliyuncs.com/qwen4-35ba3b/score.png)
- **[OFFICIAL/PARTNER] No Gemma mention in Qwen4 launch materials**: a text search of the Qwen4-35B-A3B card README and the HF "qwen4" blog for "Gemma" returned zero hits (checked 13 Dec). — [HF card](https://huggingface.co/Qwen/Qwen4-35B-A3B); [HF blog](https://huggingface.co/blog/qwen4)
- **[OFFICIAL] The contrast with Qwen3.6 (April 2026)**: Alibaba's blog said Qwen3.6-35B-A3B was "rivaling much larger dense models such as Qwen3.5-27B and Gemma4-31B". Its card has full columns for Gemma4-31B and Gemma4-26B-A4B. — [Alibaba Cloud blog](https://www.alibabacloud.com/blog/qwen3-6-35b-a3b-agentic-coding-power-now-open-to-all_603043); [Qwen3.6 card](https://huggingface.co/Qwen/Qwen3.6-35B-A3B). The Decoder ran the headline "Alibaba's open model Qwen3.6 leads Google's Gemma 4 across agentic coding benchmarks". — [The Decoder](https://the-decoder.com/alibabas-open-model-qwen3-6-leads-googles-gemma-4-across-agentic-coding-benchmarks/)
- **[PRESS] The only Gemma-vs-Qwen4 number in launch coverage is third-party**: VentureBeat's Artificial Analysis chart lists "Gemma 4 26B A4B 4" against Qwen4-35B-A3B "25" on the AA Intelligence Index v5.0.2 (xhigh). That is Artificial Analysis data, not a vendor claim, and the "4" looks anomalous. The leaderboard researcher should check it. — [VentureBeat](https://venturebeat.com/technology/qwen4-35b-a3b-stuns-a-small-fast-cheap-apache-2-0-open-weights-model-that-can-run-locally-on-standard-laptops)

### Inferences
- The conspicuous omissions on each side:
  - **Qwen4** dropped Gemma, the rival it had beaten loudly in April. It also dropped its own Qwen3.6-35B-A3B.
  - **Gemma 4's** Arena chart put Qwen3.5's dense 27B and the much larger 122B and 397B MoEs on the plot, but not Qwen3.5-35B-A3B, the same-class MoE.
  - Gemma's chart uses **total** parameters on the x-axis. That places the 26B A4B (3.8B active) far left of Qwen3.5-122B-A10B and 397B-A17B, which flatters a small MoE more than an active-parameter axis would.
  - Gemma's **benchmark tables** compare only with Gemma 3. The only cross-vendor evidence Google offers is Arena Elo, which is a human preference vote, not a capability benchmark.
- One fair framing for the video is that both vendors show competitors only where they look good. Google uses an Arena scatter plot at launch, and Qwen used benchmark tables when it had a win over Gemma (3.6). Since then each has gone quiet about the other.

### Gaps
- I could not confirm from an official source whether Qwen3.5-35B-A3B or any Qwen3.6 model was ranked on Arena on 1 April or 19 June 2026. That decides whether the omission was a choice or a data gap. The leaderboard researcher covers this.
- I could not identify "Inkling2 Mini" from official sources (same gap as in launch_claims.md).

---

## 5. Official benchmark numbers and how little they overlap

### Takeaway
Google's Gemma 4 card publishes **17 benchmark rows**, and Qwen4-35B-A3B's chart has **12**. They share **one benchmark, GPQA**. Even that is not strictly the same: Gemma says "GPQA Diamond" and Qwen says just "GPQA", with no harness disclosed. On vendor numbers, **Qwen4-35B-A3B scores 86.9 and Gemma 4 26B A4B scores 82.3** (31B: 84.3). There is no official overlap in coding, agents, vision or long-context. Google's own launch *blog* table also **mislabels a row and uses a friendlier τ2 subset** than the card.

### Cited Findings
- **[OFFICIAL] Gemma 4 card table** (instruction-tuned models; columns are 31B / 26B A4B / 12B Unified / E4B / E2B / Gemma 3 27B no-think). The numbers are unchanged since launch: the 12B column was added in June, and the launch revision has identical values for the other columns. — [HF card](https://huggingface.co/google/gemma-4-31B-it); [launch revision](https://huggingface.co/google/gemma-4-31B-it/blob/419b2efe42/README.md)
  - MMLU Pro: 85.2 / 82.6 / 77.2 / 69.4 / 60.0 / 67.6
  - AIME 2026 no tools: 89.2 / 88.3 / 77.5 / 42.5 / 37.5 / 20.8
  - LiveCodeBench v6: 80.0 / 77.1 / 72.0 / 52.0 / 44.0 / 29.1
  - Codeforces ELO: 2150 / 1718 / 1659 / 940 / 633 / 110
  - GPQA Diamond: 84.3 / 82.3 / 78.8 / 58.6 / 43.4 / 42.4
  - Tau2 (average over 3): 76.9 / 68.2 / 69.0 / 42.2 / 24.5 / 16.2
  - HLE no tools: 19.5 / 8.7 / 5.2 / – / – / –
  - HLE with search: 26.5 / 17.2 / – / – / – / –
  - BigBench Extra Hard: 74.4 / 64.8 / 53.0 / 33.1 / 21.9 / 19.3
  - MMMLU: 88.4 / 86.3 / 83.4 / 76.6 / 67.4 / 70.7
  - MMMU Pro: 76.9 / 73.8 / 69.1 / 52.6 / 44.2 / 49.7
  - OmniDocBench 1.5 (edit distance, lower is better): 0.131 / 0.149 / 0.164 / 0.181 / 0.290 / 0.365
  - MATH-Vision: 85.6 / 82.4 / 79.7 / 59.5 / 52.4 / 46.0
  - MedXPertQA MM: 61.3 / 58.1 / 48.7 / 28.7 / 23.5 / –
  - CoVoST: – / – / 38.5* / 35.54 / 33.47 / – (*12B excludes Chinese)
  - FLEURS (lower is better): – / – / 0.069* / 0.08 / 0.09 / –
  - MRCR v2 8 needle 128k (average): 66.4 / 44.1 / 43.4 / 25.4 / 19.1 / 13.5
- **[OFFICIAL] Gemma 4 launch-blog table (image)**: Arena AI (text) "As of 4/2/26": 31B **1452**, 26B A4B **1441**, Gemma 3 27B 1365. Other rows: "MMMLU Multilingual Q&A, No tools" 85.2 / 82.6 / 69.4 / 60.0 / 67.6; MMMU Pro 76.9 / 73.8 / 52.6 / 44.2 / 49.7; AIME 2026 89.2 / 88.3 / 42.5 / 37.5 / 20.8; LiveCodeBench v6 80.0 / 77.1 / 52.0 / 44.0 / 29.1; GPQA Diamond 84.3 / 82.3 / 58.6 / 43.4 / 42.4; "τ2-bench Agentic tool use, Retail" **86.4 / 85.5 / 57.5 / 29.4 / 6.6**. — [table image](https://storage.googleapis.com/gweb-uniblog-publish-prod/documents/gemma-4-table_light_Web_with_Arena.jpg)
- **Discrepancy 1, row label (blog vs card)**: the blog row labeled "MMMLU" (85.2 / 82.6 / 69.4 / 60.0 / 67.6) matches the card's **MMLU Pro** row exactly. The card's actual MMMLU row is 88.4 / 86.3 / 76.6 / 67.4 / 70.7. — [table image](https://storage.googleapis.com/gweb-uniblog-publish-prod/documents/gemma-4-table_light_Web_with_Arena.jpg) vs [HF card](https://huggingface.co/google/gemma-4-31B-it)
- **Discrepancy 2, τ2 subset**: the blog shows the τ2 **Retail** domain (31B 86.4%, 26B 85.5%). The card shows the **average over 3** domains (76.9%, 68.2%). For the 26B A4B, the blog figure is 17.3 points higher. — same sources
- **[OFFICIAL] Gemma 4 12B blog chart** (Gemma 3 27B / 12B / 26B): it labels only the 12B values (GPQA Diamond 78.8, BBEH 53, MMLU Pro 77.2, LiveCodeBench 72, DocVQA 94.9, InfoVQA 88.4, MMMU Pro 69.1, MRCR v2 8-needle 128k 43.4). **DocVQA and InfoVQA appear in the blog chart but not in the card.** — [chart image](https://storage.googleapis.com/gweb-uniblog-publish-prod/images/1920x1080_xMVEyWv.width-1200.format-webp.webp)
- **[OFFICIAL] Qwen4-35B-A3B chart** (12 benchmarks): DeepSWE v1.1 61.8; Terminal Bench 4.1 21.2; FrontierCode-AA 2.0 16.1; NL2Repo 51.7; Work360 (internal) 42.9; APEX Agents v1.1 59.0; AA-Briefcase v1.1 Elo 1486; AutomationBench-AA 57.9; HealthBench Professional 47.4; **GPQA 86.9**; Chartography 27.8; VideoIndex 52.9. — [launch_claims.md §3](../Qwen4%20launch%20claims%20vs%20reality/launch_claims.md); [score.png](https://qianwen-res.oss-cn-beijing.aliyuncs.com/qwen4-35ba3b/score.png)
- **Overlap count**:
  - Qwen4 chart (12) ∩ Gemma 4 card (17) = **1 (GPQA)**.
  - Qwen4 chart ∩ Gemma launch-blog table (7 rows) = **1 (GPQA)**.
  - Qwen4 chart ∩ Gemma 12B chart (8) = **1 (GPQA)**.
  - Same-pair vendor numbers: Qwen4-35B-A3B **86.9** vs Gemma 4 26B A4B **82.3** vs Gemma 4 31B **84.3**.

  — [score.png](https://qianwen-res.oss-cn-beijing.aliyuncs.com/qwen4-35ba3b/score.png); [HF card](https://huggingface.co/google/gemma-4-31B-it)
- **[OFFICIAL] An indirect bridge via Qwen3.6's card, which Alibaba measured or copied**: Qwen3.6's Gemma4-26B-A4B column reproduces Google's own figures exactly (MMLU-Pro 82.6, GPQA 82.3, LiveCodeBench v6 77.1, AIME26 88.3, HLE 8.7, MMMU-Pro 73.8*). It also adds Alibaba-run numbers Google never published, for example SWE-bench Verified **17.4**, Terminal-Bench 2.0 34.2 and NL2Repo **11.6**. — [Qwen3.6 card](https://huggingface.co/Qwen/Qwen3.6-35B-A3B). Qwen4 reports NL2Repo 51.7, but neither card gives the version or harness, so **51.7 vs 11.6 is not a valid comparison**.
- **[OFFICIAL] Long-context evidence is lopsided**: Gemma publishes MRCR v2 8-needle at 128k (26B A4B: 44.1%). Qwen4 publishes no long-context benchmark, despite claiming 1M context. The 5.6% MLCR-AA figure for Qwen4 comes from Artificial Analysis via VentureBeat. — [HF card](https://huggingface.co/google/gemma-4-31B-it); [launch_claims.md §4](../Qwen4%20launch%20claims%20vs%20reality/launch_claims.md)

### Inferences
- With exactly one shared benchmark, **no fair official head-to-head can be built from the vendors' own tables.** On GPQA alone, Qwen4-35B-A3B is 4.6 points above the 26B A4B and 2.6 above the 31B dense. Qwen4 is also 8 months newer, and its GPQA variant and settings are undisclosed.
- The two vendors measure different things. Gemma reports classic academic and multimodal suites (MMLU Pro, AIME, LiveCodeBench, MMMU Pro, audio, MRCR). Qwen4 reports new agentic and professional-work suites, mostly sourced from Artificial Analysis and Mercor, plus one internal benchmark. Independent evals are the only way to line them up.
- The blog mislabel and the τ2 subset choice are small, but worth showing on camera as examples of how launch graphics differ from the model card.

### Gaps
- Qwen4's chart does not say whether "GPQA" means Diamond, or what reasoning effort was used. Gemma's card does not state the thinking budget either.
- I could not find an official Google number for any agentic coding benchmark (SWE-bench, Terminal-Bench) for Gemma 4. The only such figures come from Alibaba's Qwen3.6 table.

---

## 6. Licenses

### Takeaway
**Both are plain Apache 2.0.** Gemma 4 is the **first Gemma release under Apache 2.0**. Earlier Gemma models used Google's custom Gemma Terms of Use and its Prohibited Use Policy. The Gemma 4 license link resolves to the unmodified Apache 2.0 text, with no Gemma-specific preamble. Qwen4-35B-A3B ships an Apache 2.0 LICENSE file. One loose end: Google still publishes a "Gemma Prohibited Use Policy" that covers "Gemma or Model Derivatives" with no carve-out for Gemma 4, but the Gemma 4 license does not incorporate it. The gated **MedGemma 2** repos are tagged license **"other"**, not Apache.

### Cited Findings
- **[OFFICIAL] Gemma 4 card metadata**: `license: apache-2.0`, `license_link: https://ai.google.dev/gemma/docs/gemma_4_license`. Card header: "License: Apache 2.0". The launch-day revision is the same. — [HF card](https://huggingface.co/google/gemma-4-31B-it); [launch revision](https://huggingface.co/google/gemma-4-31B-it/blob/419b2efe42/README.md)
- **[OFFICIAL] The license link** 301-redirects to `gemma.ai/resources/apache-2/`. The page is titled "Apache License 2.0", the header says "Version 2.0, January 2004", and it ends at "END OF TERMS AND CONDITIONS". There are **no added terms, preamble or prohibited-use reference** in the body. — [Gemma 4 license](https://ai.google.dev/gemma/docs/gemma_4_license) → [gemma.ai/resources/apache-2](https://gemma.ai/resources/apache-2/)
- **[OFFICIAL] Google blog**: "released under a commercially permissive Apache 2.0 license". — [Google blog](https://blog.google/innovation-and-ai/technology/developers-tools/gemma-4/)
- **[OFFICIAL] Google Open Source blog (Apr 2, 2026)**: "Gemma 4 models are the first in the Gemmaverse to be released under the OSI-approved Apache 2.0 license." Also: "we are providing clarity about developers' rights and responsibilities… without the need to navigate prescriptive terms of service." The post never names the old Gemma Terms of Use. — [Google Open Source blog](https://opensource.googleblog.com/2026/03/gemma-4-expanding-the-gemmaverse-with-apache-20.html)
- **[OFFICIAL] The legacy Prohibited Use Policy is still published**: it is titled "Gemma Prohibited Use Policy", last modified February 21, 2024. It says "You may not use nor allow others to use Gemma or Model Derivatives to:…" and "Google reserves the right to update this Gemma Prohibited Use Policy from time to time." It does not say which licenses it applies to. — [gemma.ai prohibited use](https://gemma.ai/resources/prohibited-use/)
- **[OFFICIAL] Gemma variants**: DiffusionGemma, the MTP drafters and EmbeddingGemma 2 are Apache 2.0. MedGemma 2 is tagged `other` and gated. — [DiffusionGemma card](https://huggingface.co/google/diffusiongemma-26B-A4B-it); [HF API embeddinggemma-2](https://huggingface.co/api/models/google/embeddinggemma-2); [HF API medgemma-2](https://huggingface.co/api/models/google/medgemma-2-26B-A4B-it)
- **[OFFICIAL] Qwen4-35B-A3B**: the card is tagged `license: apache-2.0`, and the repo's `LICENSE` file is the standard "Apache License, Version 2.0, January 2004" (checked 13 Dec). The X post says: "open-weight under Apache 2.0". — [HF repo LICENSE](https://huggingface.co/Qwen/Qwen4-35B-A3B/blob/main/LICENSE); [X @Alibaba_Qwen](https://x.com/Alibaba_Qwen/status/2128672205282435077)
- **[PRESS] Framing of the Gemma switch**: VentureBeat ran "Google releases Gemma 4 under Apache 2.0 — and that license change may matter". eWeek ran "Gemma 4 Arrives: Google Drops Restrictions, Embraces True Open Models", and per a search summary said the older terms pushed many organizations to Mistral or Qwen. I saw these as search results only and did not open them. — [VentureBeat](https://venturebeat.com/technology/google-releases-gemma-4-under-apache-2-0-and-that-license-change-may-matter); [eWeek](https://www.eweek.com/news/google-gemma-4-apache-2-open-models/); [The Decoder](https://the-decoder.com/googles-gemma-4-is-now-available-with-apache-2-0-licensing-for-the-first-time/)
- **[PRESS] Both are "open-weight, not open-source" by OSI's definition, because training data is withheld.** That point was made about Qwen4. — [VentureBeat](https://venturebeat.com/technology/qwen4-35b-a3b-stuns-a-small-fast-cheap-apache-2-0-open-weights-model-that-can-run-locally-on-standard-laptops). Gemma's card describes its training data only in general categories, with a "cutoff date of January 2025". — [HF card](https://huggingface.co/google/gemma-4-31B-it)

### Inferences
- On licensing, the two are now **at parity**. The old talking point that "Qwen is Apache and Gemma has restrictive terms" stopped being true on 2 Apr 2026 for the core Gemma 4 models. Google's "OSI-approved" phrasing refers to the license, not to the model being open-source.
- Whether the 2024 Prohibited Use Policy binds Gemma 4 users is unclear from Google's pages. The Apache text does not incorporate it, so legally it most likely does not apply. Do not state on camera that it applies.

### Gaps
- I did not open the current Gemma Terms of Use page to see whether it now excludes Gemma 4.
- A user reported on HF that one Gemma 4 repo lacked a physical LICENSE file. I saw this in a search result only and did not verify it. — [HF discussion](https://huggingface.co/google/gemma-4-E4B-it/discussions/44)

---

## 7. Official API pricing

### Takeaway
Google AI Studio serves Gemma 4 **free of charge**, with no paid tier. On Vertex AI, Google prices only **"Gemma 4 26B"** as a managed model: **$0.15 in / $0.60 out / $0.015 cache hit per 1M tokens**. Alibaba prices **qwen4-35b-a3b at $0.06 in / $0.36 out / $0.003 cache hit** (Singapore), or $0.057 / $0.339 in other regions. Alibaba's list price is **2.5× cheaper on input and about 1.7× cheaper on output** than Vertex's Gemma 4 26B. That gap can be eaten up if Qwen4 is far more verbose, as Artificial Analysis reported.

### Cited Findings
- **[OFFICIAL] Google AI Studio / Gemini API pricing**: the "Gemma 4" section lists input, output and context caching as "Free of charge" on the Free Tier and "Not available" on the Paid Tier. Tuning and Search grounding are "Not available". No model IDs are listed. — [AI Studio pricing](https://aistudio.google.com/docs/pricing). The launch blog says the 31B and 26B MoE are available in AI Studio. — [Google blog](https://blog.google/innovation-and-ai/technology/developers-tools/gemma-4/)
- **[OFFICIAL] Vertex AI pricing, "Gemma" section**: "Gemma 4 26B — Input $0.15, Output $0.60, Cache Hit $0.015" per 1M tokens. Savings-plan rows show $0.135/$0.54 and $0.12/$0.48. **No 31B, 12B or E-model MaaS price is listed.** — [Vertex AI pricing](https://cloud.google.com/vertex-ai/generative-ai/pricing)
- **[UNVERIFIED] A conflicting aggregator figure**: Bifrost lists Vertex Gemma 4 26B A4B at $0.07 / $0.34 (Dec 9, 2026). This conflicts with Google's own page above. — [getmaxim.ai](https://www.getmaxim.ai/bifrost/llm-cost-calculator/provider/vertex_ai/model/gemma-4-26b-a4b-it)
- **[OFFICIAL] Alibaba Cloud Model Studio, qwen4-35b-a3b** (list price, excluding promotions, page last updated Dec 10, 2026):
  - Singapore: input 0.06, output 0.36, cache hit 0.003. Explicit cache creation is 0.075 for 5 min or 0.12 for 1 h.
  - Beijing, Frankfurt, Virginia, Tokyo and Hong Kong: 0.057 / 0.339 / 0.003.
  - No tiers and no free quota are listed.

  This confirms the press figure in launch_claims.md. — [Alibaba Cloud Model Studio](https://www.alibabacloud.com/help/en/model-studio/qwen4-35b-a3b)
- **[PRESS, via Artificial Analysis] Cost per task**: Qwen4-35B-A3B is "notably verbose", "#16 of 16" for output tokens in its class, and costs $0.55 per AA task. — [VentureBeat](https://venturebeat.com/technology/qwen4-35b-a3b-stuns-a-small-fast-cheap-apache-2-0-open-weights-model-that-can-run-locally-on-standard-laptops)

### Inferences
- Per-token, Qwen4 is cheaper than Gemma 4 26B on each vendor's own cloud. Gemma 4 is **free** on AI Studio, so for hobbyists the cheapest official option is Gemma. A fair cost comparison needs tokens per task, not just price per token. The independent-evals researcher covers that.

### Gaps
- I could not tell whether AI Studio's free Gemma 4 has rate limits; none were listed. I found no official third-party-cloud pricing from Google for the 31B, 12B or E models.

---

## 8. Slogans and striking claims worth fact-checking on camera

### Takeaway
Google's best-known lines are **"Byte for byte, the most capable open models"**, "the most capable model family you can run on your hardware", "#3 open model in the world" on Arena, "outcompetes models 20x its size", and "fit efficiently on a single 80GB NVIDIA H100 GPU". The 12B is "laptop ready" with 16GB. Qwen4's lines are "matches Qwen3.8-Flash-Next at ~1/3 the size" and "run it on a single GPU when quantized". The press, not Alibaba, added "runs on standard laptops". Each Google claim is tied to Arena on launch day, or to bf16 weights alone, and some have already aged.

### Cited Findings
- **[OFFICIAL] Gemma 4 launch blog, verbatim**:
  - Title: "Gemma 4: Byte for byte, the most capable open models". The page HTML also contains the string "Gemma 4: Our most capable open models to date", probably a share or related-content title. I did not confirm where it is displayed.
  - "our most intelligent open models to date… Gemma 4 delivers an unprecedented level of intelligence-per-parameter."
  - "Built from the same world-class research and technology as Gemini 3, Gemma 4 is the most capable model family you can run on your hardware."
  - "with the 31B model currently ranking as the #3 open model in the world on the industry-standard Arena AI text leaderboard, and the 26B model securing the #6 spot. There, Gemma 4 outcompetes models 20x its size."
  - "our unquantized bfloat16 weights fit efficiently on a single 80GB NVIDIA H100 GPU."
  - "developers have downloaded Gemma over 400 million times, building a vibrant Gemmaverse of more than 100,000 variants."

  — [Google blog](https://blog.google/innovation-and-ai/technology/developers-tools/gemma-4/)
- **[OFFICIAL] Model card**: "designed to deliver frontier-level performance at each size". — [HF card](https://huggingface.co/google/gemma-4-31B-it)
- **[OFFICIAL] 12B blog**: "Laptop ready: Small enough to run locally with just 16GB of VRAM or unified memory." Elsewhere the same blog says "consumer laptops with 16GB of RAM", which is an internal inconsistency (VRAM/unified vs RAM). Also "performance nearing our larger 26B MoE model on standard benchmarks, but at less than half the total memory footprint", and "Gemma 4 models have now crossed 150 million downloads." — [Google blog, 12B](https://blog.google/innovation-and-ai/technology/developers-tools/introducing-gemma-4-12B/)
- **[OFFICIAL] DiffusionGemma**: "4x faster text generation" and "up to 4x faster text generation on GPUs". The model trails the AR 26B A4B on 9 of 10 card benchmarks (e.g., AIME 2026 69.1 vs 88.3; GPQA Diamond 73.2 vs 82.3) and beats it only on HLE no tools (11.0 vs 8.7). — [DiffusionGemma blog](https://blog.google/innovation-and-ai/technology/developers-tools/diffusion-gemma-faster-text-generation/); [DiffusionGemma card](https://huggingface.co/google/diffusiongemma-26B-A4B-it)
- **[OFFICIAL] The Arena claim, checked against Google's own later data**: on launch day the 31B scored 1452 and was "#3 open". By the tech report's June 19 snapshot, the 31B was at overall rank 43 (1451 ±8), behind at least eight open models listed above it (GLM 5.1, GLM 5.2, MiMo V2.5 Pro, Kimi K2.6, DeepSeek V4 Pro Thinking, GLM 5, DeepSeek V4 Pro, plus elided rows). The report re-framed the claim as "Gemma 4 31B is the leading dense open model on the leaderboard". — [table image](https://storage.googleapis.com/gweb-uniblog-publish-prod/documents/gemma-4-table_light_Web_with_Arena.jpg); [arXiv HTML](https://arxiv.org/html/2607.02770)
- **The "20x its size" claim, checked against Google's own scatter plot**: the 26B A4B (about 1441) sits above deepseek-v3.2-exp-thinking (about 1425, plotted at roughly 650–700B total) and mistral-large-3 (about 1415, roughly 650–700B). That is about 25× the 26B's total size, so the claim holds against those two on Arena Elo only. The 26B sits *below* qwen3.5-397b-a17b (about 1450), glm-5 and kimi-k2.5-thinking. — [chart image](https://storage.googleapis.com/gweb-uniblog-publish-prod/documents/gemma-4__elo-score__eval__dark_Web.png)
- **"Single 80GB H100", arithmetic from official parameter counts**: 31.27B params × 2 bytes ≈ **62.5 GB** of bf16 weights, and 25.81B × 2 ≈ **51.6 GB**. Both fit in 80 GB with room left for KV cache. The claim is about weights fitting, not full 256K-context serving. — [HF API 31B](https://huggingface.co/api/models/google/gemma-4-31B-it); [HF API 26B](https://huggingface.co/api/models/google/gemma-4-26B-A4B-it)
- **[OFFICIAL] Qwen4 slogans** (from launch_claims.md):
  - "Outperforms dense Qwen3.8-27B, and matches Qwen3.8-Flash-Next at ~1/3 the size". The chart shows a 6–6 split against Flash-Next.
  - "you can run it on a single GPU when quantized", with no GPU, VRAM or quant specified.
  - "native 1,000,000-token context window", with no official long-context benchmark.
  - "Improved token efficiency", which conflicts with AA's "#16 of 16" verbosity ranking.
  - The "laptop" headline came from VentureBeat and Wccftech, not Alibaba.

  — [launch_claims.md §2, §4, §7](../Qwen4%20launch%20claims%20vs%20reality/launch_claims.md); [X @QwenDevs](https://x.com/QwenDevs/status/2128676358192857276)
- **Applying Qwen's "single GPU" claim to the same weights arithmetic**: 56.82B × 2 ≈ **113.6 GB** of BF16 weights, which does not fit on one 80 GB H100 unquantized. That is why Alibaba added "when quantized". Gemma 4 26B A4B fits unquantized. — [HF API Qwen4](https://huggingface.co/api/models/Qwen/Qwen4-35B-A3B); [Wccftech "about 113.68GB in unquantized BF16"](https://wccftech.com/alibaba-qwen4-35b-a3b-llm-1m-context-run-everyday-laptops/)

### Inferences
- The strongest on-camera contrast: **Gemma 4 26B A4B fits on one 80 GB GPU at full bf16 precision, and Qwen4-35B-A3B needs quantization or SSD offload of its 20B n-gram table to do the same**. Qwen4 in turn offers 4× the context (1M vs 256K) and is 8 months newer.
- "Byte for byte, the most capable" is an intelligence-per-parameter claim backed by **Arena Elo as of 1–2 April 2026**. It predates Qwen3.6-35B-A3B (mid-April) and Qwen4 (Dec). Google has not re-made the claim against either.
- "Most capable model family you can run on your hardware" has no metric attached and cannot be falsified. Treat it as marketing, not a claim to check.

### Gaps
- I could not see the Elo values or open-model ranks for Qwen3.6-35B-A3B or Qwen4-35B-A3B on Arena. That data belongs to the leaderboard researcher, and the "#3 open" claim can only be updated with it.
- I found no official Google statement on memory needs for the 26B A4B at long context, or for quantized local use. The only figures are "single 80GB H100" (bf16 weights) and the 12B's "16GB".
