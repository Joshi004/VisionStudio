# API Pricing: Open-Weight ~4B / ~27-32B Models and Claude Sonnet (as of 29 Nov 2026)

All prices are USD per 1 million tokens (input / output) unless stated otherwise. "Checked" means the page was fetched on 29 Nov 2026 unless a different date is given.

---

## 1. Which open-weight models exist (Nov 2026), and do "Qwen 3.8" and "GLM 5.3" exist?

### Takeaway
Both names the user gave are real. Qwen3.8 shipped in August 2026, and its open-weight lineup includes a **27B dense model (Qwen3.8-27B)** that fits Phase 1 well. GLM-5.3 is also real, but it is a ~753B flagship, nowhere near 27-32B. The best Phase 1 candidates are **Qwen3.8-27B** (newest, 23 API providers), **Gemma 4 31B** (cheapest per token), and **Qwen3.6-35B-A3B** (a mixture-of-experts model). For a ~4B model, use **Gemma 4 E4B** or **Qwen3.5-4B**, because Qwen3.8 has no 4B size.

### Cited Findings
**Qwen**
- Qwen3.8-Max was announced 2 Aug 2026 (2.4T parameters total, 95B active per token). Open weights: Qwen3.8-2.4T-A95B on 12 Aug 2026 and Qwen3.8-27B on 14 Aug 2026 — [QwenLM/Qwen3.8 GitHub](https://github.com/QwenLM/Qwen3.8); [Qwen blog](https://qwen.ai/blog?id=qwen3.8); [Alibaba Cloud press release, 3 Aug 2026](https://www.alibabacloud.com/en/press-room/alibaba-unveils-qwen3-8-max?_p_lc=1)
- Qwen3.8-27B is a 27B dense, native vision-language model. Context is 262,144 tokens natively, extensible to 1M. Thinking is on by default and can be disabled per request — [Hugging Face model card](https://huggingface.co/Qwen/Qwen3.8-27B)
- Qwen Cloud's changelog says Qwen3.8-27B "builds upon the 3.6-27B version", so a Qwen3.6-27B dense model also exists. A Qwen3.7 series also existed, since the changelog says Qwen3.8-Max improved "over the 3.7 series" — [QwenCloud model changelog](https://docs.qwencloud.com/changelog/models)
- Qwen3.6-35B-A3B is a mixture-of-experts model: 35B total parameters, 3B active per token, hybrid Gated DeltaNet plus gated-attention layers, 262K context, Apache 2.0 licence, released 27 Apr 2026 — [OpenRouter model page](https://openrouter.ai/qwen/qwen3.6-35b-a3b/providers)
- The small Qwen3.5 sizes are 0.8B, 2B, 4B, 9B, 27B, 35B-A3B, 122B-A10B and 397B-A17B. All appear in Together AI's fine-tuning price list — [Together AI pricing](https://www.together.ai/pricing). Qwen3.5-4B release date: 2 Mar 2026 (aggregator, not primary) — [AnotherWrapper](https://anotherwrapper.com/tools/llm-pricing/gemma-4-e4b-it/qwen3.5-4b)

**Gemma**
- Gemma 4 was released 31 Mar / 2 Apr 2026 in sizes E2B, E4B, 31B dense and 26B A4B (mixture-of-experts). A 12B "Unified" model followed on 3 Jun 2026 — [Gemma releases page](https://gemma.ai/models/releases/); [Google blog, 2 Apr 2026](https://blog.google/innovation-and-ai/technology/developers-tools/gemma-4/)
- Gemma 4 31B: 30.7B parameters, 256K context, text and image input. Gemma 4 E4B: 4.5B effective parameters (8B including embeddings), 128K context. Gemma 4 26B A4B: 25.2B total, 3.8B active — [HF model card google/gemma-4-31B](https://huggingface.co/google/gemma-4-31B); [HF blog](https://huggingface.co/blog/gemma4)
- Google says the bf16 weights of the 26B and 31B models fit on a single 80 GB H100. Memory needed: Gemma 4 31B is 69.9 GB at BF16, 34.9 GB at 8-bit and 17.5 GB at 4-bit; E4B is 17.9 GB at BF16 — [Google blog](https://blog.google/innovation-and-ai/technology/developers-tools/gemma-4/); [Gemma 4 overview](https://gemma.ai/models/gemma-4/)

**GLM (Zhipu / Z.ai)**
- GLM-5.3 was released 14 Aug 2026 (blog) and listed in the release notes on 18 Aug 2026. It uses the same base model as GLM-5.2 and is open-weight; the weights followed about two weeks after launch — [Z.ai blog](https://z.ai/blog/glm-5.3); [Z.ai release notes](https://docs.z.ai/release-notes/new-released); [HF zai-org/GLM-5.3](https://huggingface.co/zai-org/GLM-5.3)
- GLM-5.3-Flash (26 Aug 2026) is a mixture-of-experts model with 320B total and 18B active parameters — [Z.ai release notes](https://docs.z.ai/release-notes/new-released)
- GLM-5.3 has a 1M context window and a 128K maximum output, and reasoning is always on — [Z.ai GLM-5.3 guide](https://docs.z.ai/guides/llm/glm-5.3)
- The "753B parameters" figure comes only from the search engine's summary of the Z.ai pages, not from a page I read directly — [Z.ai blog](https://z.ai/blog/glm-5.3)

### Inferences
- If the video says "Qwen 3.8", it should specify **Qwen3.8-27B**: that is the only Qwen3.8 size in the 27-32B range. "GLM 5.3" should not be used for Phase 1, because neither GLM-5.3 nor GLM-5.3-Flash is a mid-size model that fits on one GPU.
- A 27-32B dense model at 8-bit (~35 GB) or 4-bit (~17.5 GB) fits on a single 48-80 GB GPU. That makes Qwen3.8-27B and Gemma 4 31B the natural "rent one GPU" models.

### Gaps
- I did not verify whether Mistral Small, GLM or other families have a current (2026) ~24-32B release. Those pages were not checked.
- I did not read the Qwen3.5-4B model card directly. Its existence is confirmed by Together's fine-tuning list, but the release date and 32.8K context figure come from an aggregator.
- GLM-5.3's exact parameter count is not confirmed from a primary page I read.

---

## 2. Per-token API prices for 3-4 representative open models (cheapest and median)

### Takeaway
For the Phase 1 model, **Qwen3.8-27B**, the official Alibaba price is **$0.50 in / $3.00 out**. Third-party vendors on OpenRouter are much cheaper: the **median list price is about $0.19 in / $2.00 out**, and the cheapest is **$0.035 / $1.50** (Darkbloom). **Gemma 4 31B** is roughly 5x cheaper on output (**median $0.14 / $0.40**), and ~4B models cost only cents (**Gemma 4 E4B ≈ $0.02 / $0.10**).

### Cited Findings

#### A. Qwen3.8-27B (27B dense) — recommended Phase 1 model
- **Alibaba Cloud Model Studio / Qwen Cloud, Singapore (international):** $0.50 in / $3.00 out for prompts up to 1M tokens, with no long-context surcharge. Implicit cache hits cost $0.10; explicit 5-minute cache writes $0.625 and reads $0.05. New users get a 1M-token free quota for 90 days — [Qwen Cloud model page](https://www.qwencloud.com/models/qwen3.8-27b); [Alibaba Model Studio pricing, updated 27 Nov 2026](https://www.alibabacloud.com/help/en/model-studio/model-pricing); [QwenCloud price doc](https://docs.qwencloud.com/developer-guides/getting-started/model-prices)
- **Alibaba, China (Beijing) region:** $0.424 in / $1.696 out — [Alibaba Model Studio pricing](https://www.alibabacloud.com/help/en/model-studio/model-pricing)
- **OpenRouter provider list** (23 providers, 24 standard endpoints), from [OpenRouter Qwen3.8-27B providers](https://openrouter.ai/qwen/qwen3.8-27b/providers):

| Provider | In | Out | Cache read | Throughput (P50) | Uptime |
|---|---|---|---|---|---|
| Darkbloom (cheapest input) | 0.035 | 1.50 | 0.0175 | 44 tok/s | 99.80% |
| Chutes | 0.039 | 1.25 | 0.0039 | 36 tok/s | 99.43% |
| NEAR AI | 0.04 | 1.35 | 0.018 | 97 tok/s | 99.24% |
| Modal | 0.04 | 2.30 | 0.02 | 126 tok/s | 100% |
| Ionstream | 0.04 | 1.95 | 0.02 | 59 tok/s | 99.14% |
| Wafer (31.6% of traffic) | 0.06 | 1.96 | 0.059 | 360 tok/s | 100% |
| River | 0.10 | 2.00 | 0.02 | 188 tok/s | 100% |
| Pearl Research | 0.10 | 2.00 | 0.02 | 117 tok/s | 100% |
| Mancer | 0.125 | 1.50 | 0.03 | 82 tok/s | 99.52% |
| Tenstorrent | 0.13 | 1.40 | 0.044 | 124 tok/s | 99.85% |
| DeepInfra (25% promo; list 0.20/2.50) | 0.15 | 1.875 | 0.0375 | 46 tok/s | 100% |
| StreamLake (65% promo; list 0.50/3.00) | 0.175 | 1.05 (cheapest output) | 0.035 | 84 tok/s | 99.13% |
| ModelRun (Modular) | 0.20 | 2.50 | 0.09 | 226 tok/s | 93.28% |
| AkashML | 0.225 | 1.98 | 0.05 | 37 tok/s | 99.82% |
| Parasail | 0.24 | 2.20 | 0.05 | 114 tok/s | 100% |
| Prime Intellect | 0.24 | 2.20 | 0.05 | 18 tok/s | 99.96% |
| CoreWeave | 0.40 | 3.00 | 0.15 | 66 tok/s | 99.69% |
| Alibaba Cloud Int. | 0.425 | 2.55 | 0.085 | 67 tok/s | 99.52% |
| SiliconFlow | 0.425 | 2.55 | 0.085 | 21 tok/s | 94.44% |
| Nebius Token Factory (25.1% of traffic) | 0.45 | 3.00 | 0.10 | 205 tok/s | 100% |
| Reka AI | 0.45 | 3.20 | 0.05 | 124 tok/s | 100% |
| Prime Intellect Fast | 0.45 | 3.20 | 0.05 | 99 tok/s | 99.71% |
| Cloudflare | 0.45 | 3.20 | 0.05 | 28 tok/s | 100% |
| Cerebras (fastest) | 0.99 | 1.49 | 0.99 | 736 tok/s, 0.13 s latency | 100% |
| *Prime Intellect Flex tier* | 0.06 | 1.95 | 0.05 | 114 tok/s | 100% |

- My median across the 24 standard endpoints (calculated from the table above): **$0.1875 in / $2.00 out**. Range: $0.035–$0.99 in, $1.05–$3.20 out — [OpenRouter](https://openrouter.ai/qwen/qwen3.8-27b/providers)
- OpenRouter's **weighted-average price actually paid**, after caching and discounts, is **$0.084 in / $2.05 out**. Cache-hit rates per provider run from 0% to 96% — [OpenRouter](https://openrouter.ai/qwen/qwen3.8-27b/providers)
- Uptime across all providers over 3 days: 99.99%. Availability was 99.88% over 24 hours with OpenRouter's failover routing, versus 98.97% without it — [OpenRouter](https://openrouter.ai/qwen/qwen3.8-27b/providers)
- **Together AI:** its public serverless list (Chat tab) shows no Qwen3.8-27B entry. It lists "Qwen3.8 Flash" at $0.15/$0.47 and "Qwen3.5 9B" at $0.17/$0.25. Fine-tuning Qwen3.8-27B costs $1.05 per 1M tokens (supervised fine-tuning) and $2.62 (DPO), with a $4 minimum charge — [Together AI pricing](https://www.together.ai/pricing)

#### B. Gemma 4 31B (30.7B dense) — cheapest mid-size option
From [OpenRouter Gemma 4 31B providers](https://openrouter.ai/google/gemma-4-31b-it/providers) (14 providers, 16 endpoints):

| Provider | In | Out | Throughput | Uptime |
|---|---|---|---|---|
| KT | 0.10 | 0.34 | 135 tok/s | 99.86% |
| CoreWeave | 0.10 | 0.34 | 71 tok/s | 99.64% |
| Prime Intellect | 0.105 | 0.176 | 25 tok/s | 99.15% |
| Venice | 0.12 | 0.36 | 39 tok/s | 100% |
| Chutes | 0.12 | 0.37 | 21 tok/s | 99.97% |
| Nextbit | 0.125 | 0.34 | 103 tok/s | 99.97% |
| DeepInfra (fp4 Turbo) | 0.135 | 0.51 | 52 tok/s | 100% |
| Friendli | 0.14 | 0.40 | 104 tok/s | 100% |
| Crusoe | 0.14 | 0.40 | 39 tok/s | 100% |
| Parasail | 0.15 | 0.40 | 49 tok/s | 100% |
| DeepInfra (fp8) | 0.20 | 0.40 | 23 tok/s | 100% |
| DeepInfra (fp8 Priority) | 0.30 | 0.60 | 23 tok/s | 98.88% |
| Modal (listed in $0.34 / out $0.10, likely swapped) | 0.34 | 0.10 | 141 tok/s | 99.77% |
| SambaNova | 0.38 | 1.15 | 158 tok/s | 87.68% |
| ModelRun (Modular) | 0.75 | 1.00 | 209 tok/s | 100% |
| SiliconFlow | 0.75 | 1.00 | 44 tok/s | 96.76% |
| *DeepInfra fp8 Flex tier* | 0.16 | 0.32 | 27 tok/s | 100% |

- My median across the 16 standard endpoints: **$0.14 in / $0.40 out**. The cheapest credible endpoints are $0.10 / $0.34 (KT, CoreWeave). OpenRouter's weighted average actually paid is **$0.129 in / $0.461 out** — [OpenRouter](https://openrouter.ai/google/gemma-4-31b-it/providers)
- Vendors sell at different precisions (fp4 vs fp8), and each endpoint carries its quantization label, so quality may differ between vendors — [OpenRouter](https://openrouter.ai/google/gemma-4-31b-it/providers)

#### C. Qwen3.6-35B-A3B (mixture-of-experts, 3B active)
- **Alibaba official:** $0.375 / $2.25 in Singapore (international). Frankfurt, Virginia and Beijing: $0.248 / $1.485. Thinking and non-thinking output cost the same — [Alibaba Model Studio qwen3.6-35b-a3b](https://www.alibabacloud.com/help/en/model-studio/qwen3-6-35b-a3b.md); [Qwen Cloud model page](https://www.qwencloud.com/models/qwen3.6-35b-a3b)
- **Alibaba official, Qwen3.6-27B (dense):** $0.60 / $3.60 (Singapore); $0.4126 / $2.4754 (Beijing) — [Alibaba Model Studio pricing](https://www.alibabacloud.com/help/en/model-studio/model-pricing)
- **OpenRouter** (8 providers, 10 standard endpoints): Darkbloom $0.05/$0.70 (cheapest); CoreWeave $0.10/$0.89; Prime Intellect $0.115/$0.861; DeepInfra $0.10/$0.95; Venice $0.10/$1.00; Ambient $0.10/$0.88; AkashML $0.10/$0.90; DeepInfra Priority $0.15/$1.425; Prime Intellect Fast $0.24/$1.80 (388 tok/s); SiliconFlow $0.24/$1.80. Flex tiers: Prime Intellect $0.06/$0.45, DeepInfra $0.08/$0.76. My median: **$0.10 in / $0.925 out**. OpenRouter's weighted average: **$0.085 / $0.931** — [OpenRouter Qwen3.6-35B-A3B providers](https://openrouter.ai/qwen/qwen3.6-35b-a3b/providers)

#### D. ~4B models
- **Gemma 4 E4B:** DeepInfra $0.02 / $0.10, 131K context (aggregator, checked 28 Nov 2026) — [CtrlAltDebrief](https://ctrlaltdebrief.com/tools/pricing/models/gemma-4-e4b-it); same figures with "price book 2026-10-30" — [Veqen](https://veqen-app.com/models/deepinfra/google/gemma-4-E4B-it). Featherless $0.10 / $0.20 (checked 8 Nov 2026) — [Model Menu](https://modelmenu.dev/models/gemma-4-e4b/pricing). One aggregator claims $0.02 / $0.04 on Google's Gemini API — [AnotherWrapper](https://anotherwrapper.com/tools/llm-pricing/gemma-4-e4b-it/qwen3.5-4b). That conflicts with the DeepInfra-only listings and is not verified on Google's page.
- **Qwen3.5-4B:** Alibaba $0.08 / $0.12, 32.8K context (aggregator, 29 Nov 2026, citing the Alibaba pricing page) — [AnotherWrapper](https://anotherwrapper.com/tools/llm-pricing/qwen3.5-4b/qwen3.5-9b)
- OpenRouter has no Gemma 4 E4B page: `openrouter.ai/google/gemma-4-e4b-it` returned 404 on 29 Nov 2026 — [OpenRouter URL tried](https://openrouter.ai/google/gemma-4-e4b-it/providers)

### Inferences
- **Recommended Phase 1 numbers for Qwen3.8-27B:** official price $0.50 / $3.00; typical market (median) $0.19 / $2.00; floor $0.035 / $1.50. Output is the dominant cost: it is about 10x input at the median, and 6x at the official price.
- At a 3:1 input:output blend, Qwen3.8-27B works out to about $0.64 per 1M tokens at the median and about $1.13 at the official price. Gemma 4 31B works out to about $0.21.
- Effective prices are well below list prices because providers apply caching automatically. On Qwen3.8-27B, OpenRouter's paid input average ($0.084) is less than half the list median.
- Self-hosting a ~4B model only beats an API priced at $0.02–0.10 per million tokens at very high, steady utilisation. The ~27-32B tier is where the comparison is more interesting.

### Gaps
- I did not check **Fireworks, Groq, Novita, Amazon Bedrock or Google Vertex** prices for these exact open models directly. Cerebras, DeepInfra, Chutes, SiliconFlow, CoreWeave and Nebius appear via OpenRouter only. Groq, Fireworks and Novita do not appear among the providers listed for Qwen3.8-27B, Gemma 4 31B or Qwen3.6-35B-A3B on OpenRouter.
- Together's serverless table may be rendered client-side and incomplete. The absence of Qwen3.8-27B and Gemma 4 31B from it is not confirmed from Together's model pages.
- The ~4B prices come from third-party aggregators, not from DeepInfra's or Alibaba's own pages.
- I did not check Artificial Analysis provider pages directly. OpenRouter's page does embed Artificial Analysis benchmark scores for Qwen3.8-27B.

---

## 3. Claude Sonnet 4.5 pricing and newer Claude models

### Takeaway
**Critical for the video:** Claude Sonnet 4.5 is **deprecated and retires from the Claude API on 30 Nov 2026**, one day after these notes were written. Anthropic's recommended replacement is **Claude Sonnet 5.5**, which costs **$2 in / $10 out**, cheaper than Sonnet 4.5's **$3 / $15**. Phase 2 should benchmark against Sonnet 5.5, or Sonnet 5 / 4.6, not 4.5.

### Cited Findings

**Anthropic first-party prices** — [Anthropic pricing docs](https://docs.anthropic.com/en/docs/about-claude/pricing):

| Model | In | 5m cache write | 1h cache write | Cache read | Out | Batch in / out |
|---|---|---|---|---|---|---|
| **Claude Sonnet 4.5** | 3.00 | 3.75 | 6.00 | 0.30 | 15.00 | 1.50 / 7.50 |
| Claude Sonnet 4.6 | 3.00 | 3.75 | 6.00 | 0.30 | 15.00 | 1.50 / 7.50 |
| Claude Sonnet 5 | 2.00 | 2.50 | 4.00 | 0.20 | 10.00 | 1.00 / 5.00 |
| **Claude Sonnet 5.5** | 2.00 | 2.50 | 4.00 | 0.10 | 10.00 | 1.00 / 5.00 |
| Claude Haiku 4.5 | 1.00 | 1.25 | 2.00 | 0.10 | 5.00 | 0.50 / 2.50 |
| Claude Haiku 5.5 (prompt ≤100K) | 0.10 | 0.125 | 0.20 | 0.01 | 0.50 | 0.05 / 0.25 |
| Claude Haiku 5.5 (prompt >100K) | 0.50 | 0.625 | 1.00 | 0.05 | 2.50 | 0.25 / 1.25 |
| Claude Opus 5.5 | 4.00 | 5.00 | 8.00 | 0.20 | 20.00 | 2.00 / 10.00 |
| Claude Opus 5 / 4.8 / 4.7 / 4.6 / 4.5 | 5.00 | 6.25 | 10.00 | 0.50 | 25.00 | 2.50 / 12.50 |
| Claude Fable 5.2 / Mythos 5.2 (Mythos: limited access) | 8.00 | 10.00 | 16.00 | 0.20 | 40.00 | 4.00 / 20.00 |
| Claude Fable 5.1 / Mythos 5.1 | 10.00 | 12.50 | 20.00 | 0.25 | 50.00 | 5.00 / 25.00 |

- Sonnet 5 launched with "introductory" pricing of $2/$10 through 31 Aug 2026. That is now the standard price, and the planned increase to $3/$15 on 1 Sep 2026 "will not occur" — [Anthropic pricing docs](https://docs.anthropic.com/en/docs/about-claude/pricing)
- Batch API: **50% off** both input and output. It stacks with prompt-caching discounts — [Anthropic pricing docs](https://docs.anthropic.com/en/docs/about-claude/pricing)
- Prompt-cache multipliers: 5-minute write 1.25x base input; 1-hour write 2x; read 0.1x on most models (0.05x on Sonnet 5.5 and Opus 5.5) — [Anthropic pricing docs](https://docs.anthropic.com/en/docs/about-claude/pricing)
- Long context: "Claude 4.6 and later models (except Claude Haiku 5.5)" get the full 1M-token context at standard prices. The first-party page gives **no long-context price for Sonnet 4.5** — [Anthropic pricing docs](https://docs.anthropic.com/en/docs/about-claude/pricing)
- Data residency: on Claude 4.6+ models, US-only inference (`inference_geo: "us"`) costs **1.1x** — [Anthropic pricing docs](https://docs.anthropic.com/en/docs/about-claude/pricing)
- **Tokenizer change:** "Claude 4.7 and later models … use a newer tokenizer … approximately 30% more tokens for the same text." Sonnet 4.6 and earlier use the old tokenizer — [Anthropic pricing docs](https://docs.anthropic.com/en/docs/about-claude/pricing)
- **Deprecations:** `claude-sonnet-4-5-20250929` was deprecated 30 Sep 2026 and retires 30 Nov 2026; recommended replacement `claude-sonnet-5-5`. Sonnet 4.6 is active until "not sooner than 17 Feb 2027", Sonnet 5 until 30 Jun 2027, Sonnet 5.5 until 28 Sep 2027. Opus 4.5 retires 22 Jan 2027 — [Anthropic model deprecations](https://docs.anthropic.com/en/docs/about-claude/model-deprecations)

**Amazon Bedrock (Claude)**
- Sonnet 4.5: global endpoint $3 / $15 (cached $0.30); geo/in-region $3.30 / $16.50 (cached $0.33); batch, geo $1.65 / $8.25. Sonnet 4.6 is the same. Sonnet 5: global $2 / $10, geo $2.20 / $11 (aggregator reading AWS's us-east-1 price list, checked 21 Nov 2026) — [BroadRouter Bedrock list](https://broadrouter.com/llm-api-pricing/providers/amazon-bedrock/)
- Sonnet 5.5 on Bedrock (geo): $2.20 / $11.00, cached $0.11 (verified 29 Nov 2026) — [InfraRabbit](https://infrarabbit.com/prices/llm/aws-bedrock). AWS note: "Starting October 7, 2026, cache read pricing for Claude Sonnet 5.5 is reduced by 50%" — [AWS Bedrock pricing](https://aws.amazon.com/bedrock/pricing/)
- Regional and multi-region endpoints cost 10% more than global, for Claude Sonnet 4.5, Haiku 4.5, Opus 4.5 and later — [Anthropic pricing docs](https://docs.anthropic.com/en/docs/about-claude/pricing). As of 29 Sep 2026, Bedrock supported only the Standard tier for Sonnet 5 (no Priority, Flex or Reserved) — [Wolkn Minds](https://wolknminds.com/blog/claude-bedrock-cost)

**Google Vertex AI (Claude Sonnet 4.5)** — [Google Cloud partner models pricing](https://cloud.google.com/model-garden/partner-models/pricing)
- Global: input $3.00 (prompts ≤200K) / $6.00 (>200K); output $15.00 / $22.50; batch $1.50 / $7.50; 5m cache write $3.75 / $7.50; 1h cache write $6.00 / $12.00; cache hit $0.30 / $0.60; batch cache hit $0.15.
- Regional: $3.30 / $16.50 (≤200K) and $6.60 / $24.75 (>200K); batch $1.65 / $8.25.
- If a prompt is ≥200K tokens, all of that request's tokens are charged at the long-context rate.
- One aggregator lists Vertex's `claude-sonnet-4-5@20250929` as "Retired 29 Sep 2026" — [Agent Pulse](https://www.agentspulse.ai/model-prices/VERTEX_AI/claude-sonnet-4-5%4020250929). Google's own pricing page still lists it. This conflict is unresolved.

**OpenRouter (Claude Sonnet 4.5)**
- Anthropic, Bedrock, Claude Platform on AWS, Vertex and Azure all charge $3 / $15 (cache read $0.30). Throughput is 34-47 tok/s on standard routing. Regional endpoints are $3.30 / $16.50 — [OpenRouter Claude Sonnet 4.5](https://openrouter.ai/anthropic/claude-sonnet-4.5)

### Inferences
- **Per-token Sonnet prices fell about 33% between Sonnet 4.5 and Sonnet 5/5.5** ($3/$15 → $2/$10). However, the new tokenizer produces about 30% more tokens for the same text (applies to "Claude 4.7 and later", which should include Sonnet 5/5.5). The **real cost for the same text is therefore roughly $2.60 / $13**, only about 13% cheaper than Sonnet 4.5. This is an estimate; the 30% figure is Anthropic's approximation.
- Output price ratio, Sonnet vs Qwen3.8-27B: Sonnet 4.5 at $15 is about 7.5x the open-model median ($2.00) and 5x the official Alibaba price ($3.00). Sonnet 5.5 at $10 is about 5x the median. On input: $3 vs $0.19 is about 16x.
- For a sustained, cache-heavy workload, Sonnet 5.5's $0.10 cache-read price and the 50% batch discount narrow the gap considerably. The cost model should include a cache-hit-rate assumption.

### Gaps
- Sonnet 4.5's first-party long-context (>200K) price is not on the current Anthropic page. From memory of 2025-era docs (older information, not re-verified), it was $6 / $22.50, which matches the current Vertex figures cited above.
- I did not fetch Vertex prices for Sonnet 5 / 5.5.
- I did not fetch the anthropic.com/pricing marketing page. The docs page says it mirrors the docs.

---

## 4. Rate limits, throughput and SLA differences that matter for a business

### Takeaway
Open-model vendors vary hugely in speed: **18 to 736 tokens/sec** on the same Qwen3.8-27B model. Uptime runs from 93% to 100%. Price and speed are not correlated: Cerebras is the fastest but charges the highest input price. Anthropic sells rate limits in tiers, and enterprise customers negotiate custom limits.

### Cited Findings
- Qwen3.8-27B speed: Cerebras 736 tok/s at 0.13 s latency (priced $0.99/$1.49); Wafer 360 tok/s; ModelRun 226 tok/s but 93.28% uptime; SiliconFlow 21 tok/s, 12 s latency and 94.44% uptime; Prime Intellect standard 18 tok/s — [OpenRouter](https://openrouter.ai/qwen/qwen3.8-27b/providers)
- Gemma 4 31B: SambaNova 158 tok/s but 87.68% uptime; ModelRun 209 tok/s at $0.75/$1.00; Chutes 21 tok/s at 2.56 s latency — [OpenRouter](https://openrouter.ai/google/gemma-4-31b-it/providers)
- Several vendors sell "Flex" (cheaper, lower priority), "Priority" or "Fast" tiers of the same model. For example, DeepInfra Priority for Qwen3.6-35B-A3B is $0.15/$1.425 versus $0.10/$0.95 standard — [OpenRouter](https://openrouter.ai/qwen/qwen3.6-35b-a3b/providers)
- OpenRouter says failover across providers raised Qwen3.8-27B availability from 98.97% to 99.88% over 24 hours — [OpenRouter](https://openrouter.ai/qwen/qwen3.8-27b/providers)
- Anthropic has Start, Build and Scale usage tiers, plus custom rate limits and volume discounts for enterprise. "Fast mode" (up to 2.5x output speed) is offered only on Opus/Fable-class models, at 2x price (for example Opus 5.5 at $8/$40) — [Anthropic pricing docs](https://docs.anthropic.com/en/docs/about-claude/pricing)
- Claude Sonnet 4.5 throughput on OpenRouter: 34-47 tok/s globally; 126 tok/s on Bedrock's regional endpoint — [OpenRouter Claude Sonnet 4.5](https://openrouter.ai/anthropic/claude-sonnet-4.5)
- Alibaba Model Studio: models, prices and rate limits differ by region and deployment scope — [QwenCloud price doc](https://docs.qwencloud.com/developer-guides/getting-started/model-prices)

### Inferences
- A business that needs high throughput can either pay a premium (Cerebras-class vendors) or self-host. A self-hosted single GPU running a 27B model will likely deliver far below 736 tok/s per stream. That is a fair point for the video, but it is speculative: self-hosted throughput is outside this research's scope.

### Gaps
- I did not fetch exact requests-per-minute or tokens-per-minute numbers for Anthropic's tiers or any open-model vendor.
- I found no formal uptime SLAs (contractual percentages) for the open-model vendors. OpenRouter's uptime numbers are observed values, not SLAs.

---

## 5. Price-trend data (2024-2026)

### Takeaway
Epoch AI (22 Sep 2026) estimates that **the cost of a fixed level of AI performance fell about 47% per quarter (about 13x per year) since 2023**. The decline is faster right after a capability first appears (66% per quarter) and slows two years later (32% per quarter).

### Cited Findings
- About 47% per quarter, or 13x per year, averaged over five benchmarks since 2023. Math: 50–52% per quarter (16–19x per year). Game puzzles: 39–43% per quarter (7–10x per year). The decline is 66% per quarter (75x per year) for performance that has just become state of the art, falling to 32% per quarter (4.7x per year) two years later. Epoch calls this faster than DNA sequencing (4x), compute (6x), lithium batteries (18x) and electricity (54x). Epoch's caveats include benchmark gaming ("benchmaxxing") and the assumption that users always switch to the cheapest capable model — [Epoch AI, "The plunging price of thought"](https://epoch.ai/publications/the-plunging-price-of-thought). Publication date of 22 Sep 2026 per [Axis Intelligence](https://axis-intelligence.com/ai-inference-cost-statistics/)
- **Older data (Epoch, about March 2025):** the price to reach a given benchmark milestone fell between 9x and 900x per year, with a median of 50x per year. Using only post-Jan-2024 data, the median was 200x per year. The price for GPT-4-level performance on PhD-level science questions fell 40x per year. Prices are a 3:1 input:output blend, using the median price across providers for open models — [Epoch AI data insight](https://epoch.ai/data-insights/llm-inference-price-trends). The page's exact publication date was not confirmed on the copy I fetched.
- Quartz reported Epoch's figure as "work that costs $100 one year costs less than $8 the next" and noted that businesses are spending more overall — [Quartz](https://qz.com/ai-token-prices-fall-anthropic-ipo-spending-111826)

### Inferences
- These are "price for a fixed capability" trends, not "price of a named model over time". For the video, the more direct example is Anthropic's Sonnet line: $3/$15 (Sonnet 4.5, Sep 2025) to $2/$10 (Sonnet 5/5.5, 2026), a 33% nominal per-token cut. Mid-size open models now cost $0.10–0.50 per million input tokens.
- Any self-hosting break-even calculated today could shift within a year if API prices keep falling at 4.7–13x per year for a given capability.

### Gaps
- OpenRouter's price-history chart for Qwen3.8-27B showed "No effective price data for this selection", so I have no model-specific price history for the open models.
- I did not fetch Artificial Analysis trend charts.
