# Cost of Serving a Fine-Tuned, Quantized Open-Weight LLM (4B–32B), as of 30 Nov 2026

All prices are USD. "$/1M" means dollars per one million tokens. The conversion used throughout is:

> **$/1M tokens = (GPU $/hr) ÷ (tokens/sec × 3,600) × 1,000,000** = $/hr ÷ (tok/s × 0.0036)

"Total tok/s" counts input plus output tokens. A 30-day month is 2,592,000 seconds (720 hours). Pages were read on 29–30 Nov 2026 unless another date is given.

---

## 1. Measured throughput for 4B / 8B / 14B / 27–32B models by precision, GPU and engine

### Takeaway
On a single H100, a **Qwen3-14B in FP8 sustains about 10,000–12,300 total tokens/sec** on long-prompt workloads (4K and 32K-token inputs), and a **Qwen3-32B in FP8 sustains about 4,100–4,900 tok/s**. That is roughly **$0.10–0.12 per 1M tokens (14B) and $0.25–0.30 per 1M (32B)** at a $4.39/hr H100, if the GPU is kept full. On Blackwell cards, NVFP4 adds roughly another 1.5x over FP8 for a 32B model. On A100s, 4-bit AWQ did *not* raise throughput in GPUStack's test. Precision matters most when it frees memory for the KV cache.

### Cited Findings

**GPUStack Performance Lab: single H100 SXM, 1,000-request ShareGPT plus synthetic long-prompt sets.** "Very long prompt" means 32,000 input / 100 output tokens. "Long prompt" means 4,000 input / 200 output. Engines: vLLM v0.11.0, SGLang v0.5.5.post1, TensorRT-LLM v1.2.0rc1. The pages are undated, but these engine versions date from about Oct–Nov 2025, so treat the numbers as **late-2025 data**.
- **Qwen3-14B, H100.** The best configuration is SGLang with `Qwen3-14B-FP8`. Total tok/s, baseline (vLLM BF16, no tuning) → optimized: ShareGPT 6,596 → **10,426** (+58%); Short 5,797 → 16,885; Medium (2K/100) 10,597 → 14,764; **Long (4K/200) 9,218 → 12,258**; **Very long (32K/100) 8,299 → 10,014**. GPUStack: "FP8 quantization can achieve less than 1% accuracy drop for most models" — [GPUStack Qwen3-14B H100](https://docs.gpustack.ai/2.3/performance-lab/qwen3-14b/h100/)
- **Qwen3-32B, H100.** The best configuration is TensorRT-LLM with `Qwen3-32B-FP8 --max_seq_len=40960 --enable_chunked_prefill`. Baseline (vLLM BF16) → optimized: ShareGPT 2,353 → **4,285** (+82%); Short 4,006 → 6,826; Medium 3,195 → 5,902; **Long 2,149 → 4,929** (+129%); **Very long 2,772 → 4,068**. Untuned SGLang BF16 on ShareGPT reached only 1,691 tok/s — [GPUStack Qwen3-32B H100](https://docs.gpustack.ai/2.3/performance-lab/qwen3-32b/h100/)
- **Qwen3-14B, single A100 SXM.** The best configuration is TensorRT-LLM in **BF16** with chunked prefill: ShareGPT 5,770; **Long 6,419; Very long 4,414**. On A100, TensorRT-LLM FP8 failed ("Unsupported SM version for FP8 block scaling GEMM") and TensorRT-LLM AWQ failed (KeyError). vLLM FP8 on A100 reached only **3,335** and vLLM AWQ **3,746** tok/s on ShareGPT. Both were *below* untuned vLLM BF16 (3,922) and well below TensorRT-LLM BF16 (5,761) — [GPUStack Qwen3-14B A100](https://docs.gpustack.ai/2.3/performance-lab/qwen3-14b/a100/)
- **Qwen3-8B, H100, latency-optimized** (low concurrency, not a throughput test). SGLang FP8 at concurrency 4 gave **1,351 total tok/s**. With EAGLE-3 speculative decoding, mean latency fell from 1.66 s to **0.62 s per request (2.7x faster) at batch size 1**, and from 1.78 s to 1.10 s (1.6x) at batch size 8 — [GPUStack Qwen3-8B H100 latency](https://docs.gpustack.ai/2.0/performance-lab/qwen3-8b/h100-latency/). The throughput-optimized Qwen3-8B H100 page URL returned 404: [tried URL](https://docs.gpustack.ai/2.3/performance-lab/qwen3-8b/h100/)
- GPUStack's ShareGPT run used 217,393 input and about 201,600 output tokens, a ratio of roughly 1.08:1. So "total tok/s" on ShareGPT is about 2.08x the output tok/s — [GPUStack Qwen3-14B H100](https://docs.gpustack.ai/2.3/performance-lab/qwen3-14b/h100/)

**Cheap cards, Qwen3-8B** (TokenWatt, updated 13 Oct 2026). vLLM 0.31.0 with defaults; chat workload (median 1,024 in / 256 out). This is capacity *under a latency target* (p99 time to first token ≤ 2 s, p99 time per output token ≤ 50 ms), not maximum offline throughput:
- RTX 4090 FP8 ($0.89/hr): 0.74 req/s, **276 output tok/s**, **$0.90 per 1M output tokens**. A100 SXM BF16 ($1.79/hr): 469 output tok/s, $1.06/1M output. L40S FP8 ($1.09/hr): 268 output tok/s, $1.13/1M output. RTX 4090 BF16: 223 output tok/s. A40 BF16: 102 output tok/s, $1.61/1M output. GSM8K accuracy was 90–94% in every configuration. FP8 raised RTX 4090 capacity by 19% because BF16 left only about 5 GB for the KV cache — [TokenWatt Qwen3-8B benchmark](https://www.tokenwatt.io/qwen3-8b-inference-benchmark.html)
- RTX 5090, single-user decode for Qwen3-8B-FP8: vLLM 0.31.0 **149.6 tok/s**, SGLang 0.5.21 142.0 tok/s, a custom engine 186.3 tok/s — [KittenML inferencekit](https://github.com/KittenML/inferencekit-engines/blob/main/qwen3-8b-fp8_rtx-5090/README.md). An older test (Nov 2025, vLLM 0.11.0) measured single-user Qwen3-8B-AWQ at 75.5 tok/s and GPTQ at 80.2 tok/s on the 5090 — [Zenn](https://zenn.dev/toki_mwc/articles/ed9ad65bca8691?locale=en)

**Qwen3.8-27B across seven GPUs** (Lucas Rangel, independent; 2026). These are peak aggregate *output* tok/s from a load generator using mixed chat traffic, of which about 15% were ~10K-token document prompts:
- **AWQ 4-bit:** RTX 3090 257, RTX 4090 296, **RTX 5090 844**, L40S 216, RTX PRO 6000 693. **FP8:** L40S 337.5, PRO 6000 694; it failed on 24 GB and 32 GB cards. **FP8 with speculative decoding:** H100 NVL **1,402**. **NVFP4:** L40S 246, **RTX PRO 6000 1,466** (the highest of any run), GB10 221. NVFP4 does not fit on the RTX 5090: the checkpoint is 28.2 GiB against 31.4 GiB usable. Build sizes: AWQ ≈ 19 GB, NVFP4 29 GB, FP8 30 GB, BF16 54 GB — [Lucas Rangel, "What fits and what fails across seven GPUs"](https://lucas.rangeltech.net/articles/model-by-gpu-what-fits-runs-fails/)
- Caveat from the same author: the AWQ runs on the small cards *rejected* the ~10K-token prompts with HTTP 400 because of context limits. Their peaks are therefore short-prompt peaks. Configurations that accepted everything scored 3–6% lower on short prompts only — [same source](https://lucas.rangeltech.net/articles/model-by-gpu-what-fits-runs-fails/)

**NVFP4 vs FP8 vs BF16, Qwen3-32B on RTX PRO 6000 Blackwell** (Jarvislabs; vLLM 0.24.0; ShareGPT; max length 4,096):
- Peak output tok/s: **NVFP4-AWQ 3,079 (2.41x BF16)**, MXFP8 2,211, **FP8 2,076 (1.63x)**, MXFP4 1,715, **BF16 1,276**. KV-cache capacity: BF16 93K tokens vs NVFP4 264K. Wikitext perplexity: BF16 10.21, FP8 within +0.06, NVFP4 10.61 (+0.41). Prefix-cache hit rates differed slightly by run (0–14%), which favored the quantized runs a little — [Jarvislabs blog](https://jarvislabs.ai/blog/blackwell-dtypes-qwen3-32b)
- On B200 with vLLM 0.31, NVFP4 decodes 4–8% faster than MXFP4 at batch sizes of 1–32, with no difference at batch ≥ 64 (Qwen3-32B) — [Cezar Cocu](https://cezarcocu.com/blog/nvfp4-vs-mxfp4-decode-bench/)
- On H200, Qwen3-32B FP8 reached **2,146.57 output tok/s vs 776.52 for BF16** (search snippet only; full page not read) — [H200 quantization suite](https://saisakethch.com/projects/h200-quantization-suite.html)
- NVIDIA publishes `nvidia/Qwen3-32B-NVFP4` for TensorRT-LLM on B200, but the model card gives no throughput figures — [HF model card](https://huggingface.co/nvidia/Qwen3-32B-NVFP4)

### Inferences

**$/1M total tokens at full utilization (arithmetic):**

| Model / config | GPU price | Total tok/s | Tokens per hour | $/1M |
|---|---|---|---|---|
| Qwen3-14B FP8, H100, Long (4K/200) | $4.39 (RunPod Secure) | 12,258 | 12,258 × 3,600 = 44.13M | 4.39 ÷ 44.13 = **$0.099** |
| Qwen3-14B FP8, H100, Very long (32K/100) | $4.39 | 10,014 | 36.05M | **$0.122** |
| same, H100 Community | $2.69 | 10,014 | 36.05M | **$0.075** |
| Qwen3-32B FP8, H100, Long | $4.39 | 4,929 | 17.74M | **$0.247** |
| Qwen3-32B FP8, H100, Very long | $4.39 | 4,068 | 14.64M | **$0.300** |
| same, H100 Community | $2.69 | 4,068 | 14.64M | **$0.184** |
| Qwen3-32B BF16 untuned vLLM, H100, Long | $4.39 | 2,149 | 7.74M | **$0.568** |
| Qwen3-14B BF16 TRT-LLM, A100, Long | $2.19 (Secure) | 6,419 | 23.11M | **$0.095** |
| Qwen3-14B BF16 TRT-LLM, A100, Very long | $2.19 | 4,414 | 15.89M | **$0.138** |
| same, A100 Community / Vast.ai | $1.39 / $0.67 | 4,414 | 15.89M | **$0.087 / $0.042** |
| Qwen3-8B FP8, RTX 4090 (latency-capped chat) | $0.89 / $0.34 | ≈ 0.74 req/s × 1,280 ≈ 947 | 3.41M | **$0.261 / $0.100** |

**$/1M output tokens** (mixed or chat workloads where only output tok/s was reported):
- Qwen3.8-27B AWQ on RTX 5090: 844 × 3,600 = 3.04M per hour. At $0.69 (RunPod Community) that is **$0.227/1M output**; at $0.45 (Vast.ai floor) **$0.148**.
- Qwen3.8-27B NVFP4 on RTX PRO 6000: 1,466 × 3,600 = 5.28M per hour. At $2.69 that is **$0.510/1M output**.
- Qwen3.8-27B FP8 with speculative decoding on H100 NVL: 1,402 → 5.05M per hour. At $3.19 that is **$0.632/1M output**.
- Qwen3-32B on PRO 6000 at $2.69/hr: NVFP4 3,079 → 11.08M/hr → **$0.243/1M output**; FP8 2,076 → **$0.360**; BF16 1,276 → **$0.586**.
- For comparison, the median API output price for Qwen3.8-27B is about $2.00/1M (see `api_pricing.md`).

**Monthly capacity of one GPU** (30 days × 86,400 s = 2,592,000 s):
- 14B FP8 on H100: 10,014 × 2.592M = **26.0B tokens/month** (very long) to 31.8B (long).
- 32B FP8 on H100: **10.5B** to 12.8B tokens/month.
- 14B BF16 on A100: 11.4B to 16.6B tokens/month.
- So **a single H100 running a fine-tuned 32B FP8 model already exceeds the 7B tokens/month in the earlier break-even.** A 14B model has about 4x that headroom.

Other points:
- The GPUStack "very long" set (320:1 input:output) is more input-heavy than a 10:1 document workload, and "long" is 20:1. A 10:1 workload has more decode per request, so expect somewhat lower total tok/s. ShareGPT (≈1:1) gives a pessimistic bound that is still close: 10,426 tok/s for 14B and 4,285 for 32B.
- Optimized engine configuration (engine choice, FP8, chunked prefill) was worth +20% to +190% over an untuned vLLM BF16 baseline. An "untuned, unquantized" deployment roughly doubles $/1M.
- Moving from 27–32B to 14B cuts $/1M by about 2.5x on the same GPU (0.300 → 0.122 for very long prompts on H100).
- These engines are about a year old. TokenWatt and others now cite vLLM 0.31, which is likely faster, but I found no 2026 re-run of GPUStack's long-prompt suite.

### Gaps
- **No sourced throughput for 4B models** (Qwen3-4B, Qwen3.5-4B, Gemma 4 E4B), and none for Gemma 4 or Qwen3.8-27B on H100/H200/B200 from vendor labs.
- No official NVIDIA TensorRT-LLM or Baseten/Modal long-prompt (8K–32K) numbers for these model sizes were found. No measured B200 or H200 long-prompt throughput for 8B/14B models.
- No L4 throughput-mode benchmark. The only L4 figure is about 114 output tok/s at 8 users with short prompts, from the prefix-caching test cited in section 5.
- No head-to-head INT4 (AWQ/W4A16) vs FP8 throughput on H100 at long context was found. On A100, AWQ was slower than BF16 with TensorRT-LLM.

---

## 2. Hourly prices for cheaper GPUs (L4, L40S, RTX 4090/5090, A100) and reference H100/H200/B200

### Takeaway
Small quantized models fit on cards that cost **$0.25–$1.10/hr** (L4, RTX 4090/5090, L40S on marketplaces or RunPod Community). Hyperscalers charge 2–5x more for the same card. RunPod raised its Secure Cloud prices three times between September and November 2026.

### Cited Findings

| GPU | RunPod Community | RunPod Secure | Vast.ai (lowest listing) | Modal (per second, shown hourly) | AWS | GCP | Lambda |
|---|---|---|---|---|---|---|---|
| L4 24 GB | $0.44 | $0.69 | $0.25 | $0.80 | $0.80 | $0.56 | — |
| RTX 4090 24 GB | $0.34 | $0.89 | $0.36 | — | — | — | — |
| RTX 5090 32 GB | $0.69 | $1.39 | $0.45–0.68 | — | — | — | — |
| L40S 48 GB | $0.79 | $1.09 | $0.47–0.79 | $1.95 | $1.86 | — | — |
| A100 80 GB | $1.19 PCIe / $1.39 SXM | $2.09 / $2.19 | $0.67 SXM; $0.80 PCIe | $2.50 | $3.43 | $3.93 | $3.19 |
| RTX PRO 6000 96 GB | — | $2.69 | — | $3.03 | — | — | — |
| H100 SXM | $2.69 | $4.39 | $1.73 | $3.95 | $6.88 | — | $4.59 |
| H200 | $3.59 | $5.29 | $3.57 | $4.54 | $7.91 | — | — |
| B200 | — | $7.99 | $7.50 | $6.25 | $14.24 | — | $7.69 |

Sources:
- **RunPod:** pricing page "Updated November 26, 2026", with Community and Secure prices — [RunPod pricing](https://www.runpod.io/pricing); [RunPod GPU models](https://www.runpod.io/gpu-models). Full Secure/Community table, and the repricing history (A100 SXM +22% and L4/5090 about +17% in November) — [UsagePricing, checked 16 Nov 2026](https://www.usagepricing.com/blueprint/runpod)
- **Modal:** per-second list prices: L4 $0.000222, L40S $0.000542, A100-80 $0.000694, H100 $0.001097, H200 $0.001261, B200 $0.001736, RTX PRO 6000 $0.000842. CPU and memory are billed on top. Region pinning costs 1.15–1.75x and non-preemptible execution 3x. Containers scale to zero, with a default 60 s keep-alive that is billed — [Modal pricing](https://modal.com/pricing); hourly conversions — [DevShot, 17 Nov 2026](https://devshot.co/blog/modal-pricing)
- **Vast.ai, AWS, GCP, Lambda:** snapshot 28 Nov 2026 — [Frenzy Capital GPU tracker](https://www.frenzycap.com/gpu-prices); AWS vs Vast (28 Nov 2026) — [gpucompare.com](https://gpucompare.com/compare/aws-vs-vastai); lowest prices on 29 Nov 2026 (RTX 5090 $0.45, L4 $0.25, L40S $0.38 on Lium, A100 80GB PCIe $0.80) — [GPU Ledger](https://gpuledger.dev/); Lambda H100 $4.59, A100 $3.19, B200 $7.69 — [ComputeTick, 29 Nov 2026](https://computetick.com/)
- **Spot / interruptible prices** (28 Nov 2026): L4 $0.21, L40S $0.47, RTX 5090 $0.56, A100 80 GB $0.68 — [Frenzy Capital](https://www.frenzycap.com/gpu-prices)
- **DeepInfra dedicated GPUs for custom models:** A100 $1.49, H100 $2.90, H200 $3.49, B200 $4.89, B300 $5.89 per GPU-hour, billed by the minute — [DeepInfra pricing](https://deepinfra.com/pricing)

### Inferences
- Monthly cost at 720 hours: L40S Community $0.79 × 720 = **$568.80**; RTX 4090 Community $0.34 × 720 = **$244.80**; A100 SXM Community $1.39 × 720 = **$1,000.80**; H100 Secure $4.39 × 720 = **$3,160.80**; the earlier two-H100 setup = **$6,321.60**.
- Marketplace prices (Vast.ai, Lium) are 40–80% below RunPod Secure. However, they come from individual hosts with variable reliability, which matters for production SLAs.
- For a 4B or 8B model at 4-bit, a 24 GB card is enough, so the GPU "floor" is $250–$600/month.

### Gaps
- I did not fetch AWS/GCP/Lambda pages directly. Those prices come from daily trackers that read the providers' price lists.
- GCP L40S/RTX and Lambda L4/L40S were not listed by the trackers.

---

## 3. Managed serving of fine-tuned models: per-token pricing with no replica floor

### Takeaway
**True per-token serving of your own fine-tune with no GPU floor is rare.** Among the platforms checked, it is confirmed at only three places. **Alibaba Model Studio** serves Qwen3-14B LoRA at $0.35/$1.40 (Singapore) or $0.144/$0.574 (Beijing). **DeepInfra** serves LoRA at base price +50%. **Fireworks** offers a preview limited to GLM 5.3 Flash. **Together has discontinued serverless LoRA**, and Fireworks otherwise requires dedicated GPU-second deployments. Bedrock Custom Model Import scales to zero but bills per model-unit-minute, not per token.

### Cited Findings

**Alibaba Cloud Model Studio, "Token pay-as-you-go deployment"** (last updated 26 Oct 2026)
- It supports only LoRA fine-tunes. "No charge when not in use." Billing is per token. Supported base model: **Qwen3-14B**. **Singapore: $0.35 input / $1.40 output (non-thinking), $4.20 output (thinking). Beijing: $0.144 / $0.574 (non-thinking), $1.434 (thinking).** Throughput, concurrency and speed are preset by the platform and cannot be changed. Scaling requires a manual application. The deployment is released automatically after one month without use — [Alibaba token pay-as-you-go deployment](https://www.alibabacloud.com/help/en/model-studio/model-deployment-token)
- Alibaba positions this mode for "effect validation and low-cost scenarios with low concurrency and latency requirements". Every other fine-tuned model must use model-unit (dedicated) deployment — [Alibaba deployment intro, updated 23 Nov 2026](https://www.alibabacloud.com/help/en/model-studio/model-deployment-introduction)
- Training prices for context (per 1K training tokens): Qwen3.8-27B $0.007067 ($7.07/1M), Qwen3-14B $0.004126, Qwen3-8B and Qwen3-4B-2507 $0.000825 ($0.825/1M), Qwen3.5-4B $0.00212 — [Alibaba training & deployment billing](https://docs.modelstudio.console.alibabacloud.com/en/model-studio/model-training-and-deployment-billing)

**Fireworks AI**
- "Specialized Model Inference on Serverless" (**Preview, on request**): LoRA adapters run on shared serverless GPUs and are billed "per token at the base model's price". There is no charge for loading or idle time. **Only GLM 5.3 Flash is supported**: $0.15 input / $0.03 cached / $0.50 output, maximum 3 adapters per account, maximum LoRA rank 64 — [Fireworks Specialized Model Inference](https://docs.fireworks.ai/serverless/specialized-model-inference/overview)
- Otherwise: "Trained (LoRA) models require a dedicated deployment", billed per GPU-second, with live-merge or multi-LoRA (up to 100 adapters per deployment) — [Fireworks FAQ](https://docs.fireworks.ai/faq-new/billing-pricing/are-there-extra-fees-for-serving-fine-tuned-models). "Serverless per-token serving of your own LoRA is not available" — [Fireworks fine-tuning page](https://fireworks.ai/solutions/fine-tuning-evaluation) (this predates or ignores the preview above)
- Serverless prices for *base* models not listed individually: <4B $0.10/1M; **4B–16B $0.20/1M; >16B $0.90/1M** (same price for input and output) — [Fireworks serverless pricing](https://docs.fireworks.ai/serverless/pricing)
- Serverless Training API price for Qwen 3.8 27B: prefill $1.86, sample $5.595, train $4.103 per 1M — [Fireworks pricing](https://fireworks.ai/pricing)

**Together AI**
- "Serverless LoRA inference (including Serverless Multi-LoRA) has been discontinued." Adapters are served on dedicated endpoints — [Together LoRA vs full](https://docs.together.ai/docs/fine-tuning/lora-vs-full). Dedicated inference is "billed by the minute … not per token" — [Together dedicated pricing](https://docs.together.ai/docs/dedicated-endpoints/pricing). Multi-LoRA: "Five candidates on Qwen3.8 27B cost one deployment's GPUs … Attaching an adapter adds nothing" — [Together multi-LoRA](https://docs.together.ai/docs/post-training/multi-lora-deployment)
- The search engine's summary of the dedicated-pricing page gave **$5.49/hr per H100 and $9.29/hr per B200**. I did not see those figures in the excerpt I read, so verify them before use — [Together dedicated pricing](https://docs.together.ai/docs/dedicated-endpoints/pricing)
- Conflict: an aggregator (25 Nov 2026) says Together and Fireworks serve fine-tunes "at the base serverless rate". The primary docs above contradict this — [AI Tool Lab](https://www.aitoolbox.hk/articles/best-llm-fine-tuning-pricing-2026-together-vs-fireworks-vs-vertex-vs-predibase/)

**DeepInfra**
- Serverless LoRA: "Pricing is 50% higher than base model." Rate limits are shared across adapters on the same base. LoRA speed is "about 50–60% slower than base model". Merging the adapter and using a custom deployment brings speed close to the base model — [DeepInfra LoRA blog, Dec 2024](https://deepinfra.com/blog/inference-lora). The +50% premium was reaffirmed in Apr 2026 — [GetAIBook](https://getaibook.com/news/deepinfra-brings-0081m-inference-to-hugging-face-hub/); deployment docs — [DeepInfra LoRA docs](https://docs.deepinfra.com/private-models/lora)
- Service tiers: Flex is 0.8x the base price, Priority 1.5x. Custom LLMs are billed per GPU-hour (A100 $1.49 … B200 $4.89) — [DeepInfra pricing](https://deepinfra.com/pricing)

**Amazon Bedrock Custom Model Import** (supports Qwen architectures)
- **$0.05718 per Custom Model Unit per minute** in US East and US West ($3.43/CMU-hr), or $0.07144 in Frankfurt. Storage costs $1.95 per CMU per month. Billing runs in 5-minute windows from the first invocation. The model **scales to zero after 5 idle minutes**, with a cold start of "tens of seconds". By default there are at most 3 copies. Reference sizes: **Llama 3.1 8B (128K context) = 2 CMUs ($6.86/hr while active)**; 70B = 8 CMUs ($27.45/hr). Batch inference is not supported — [AWS Bedrock pricing](https://aws.amazon.com/bedrock/pricing/); [AWS cost formula](https://docs.aws.amazon.com/bedrock/latest/userguide/import-model-calculate-cost.html); [Licenseware, 4 Nov 2026](https://wiki.licenseware.io/wiki/amazon-bedrock-customization-knowledge-bases-and-guardrails/)
- Bedrock serverless *base* Qwen3 32B: $0.1545 / $0.618 (Sydney, Standard) — [AWS Bedrock pricing](https://aws.amazon.com/bedrock/pricing/)

**Others**
- **OpenPipe:** per-token prices for fine-tuned Llama 3.1 8B are **$0.30 in / $0.45 out**, and Llama 3.1 70B $1.80 / $2.00. Compute units: 8B $1.50/CU-hr; Qwen2.5 14B and Qwen2.5 32B Coder $6.00/CU-hr; 72B $12/CU-hr. The page date is unknown and the model list is old (no Qwen3) — [OpenPipe pricing](https://docs.openpipe.ai/pricing/pricing)
- **Groq:** LoRA inference is enterprise-only. Only Llama 3.1 8B is supported. "Please reach out … for pricing." There are public-cloud per-token and dedicated options — [Groq LoRA docs](https://console.groq.com/docs/lora)
- **Predibase:** the shared endpoints are "not intended for production". Private deployments scale from zero and are billed by usage — [Predibase shared](https://docs.predibase.com/inference/deployments/shared); [Predibase private](https://docs.predibase.com/inference/deployments/private). An aggregator lists $0.20/1M (8B class) and $0.80/1M (70B class) fine-tuned inference with 100 adapters per base. This is not confirmed on Predibase's own pages — [AI Tool Lab](https://www.aitoolbox.hk/articles/best-llm-fine-tuning-pricing-2026-together-vs-fireworks-vs-vertex-vs-predibase/)
- **Google Vertex AI:** an aggregator says tuned Gemini endpoints serve at the base rate in the global region (1.5x in non-global regions for Gemini 3-class), while tuned *open* models such as Llama 3.1 8B are served at the "base deployment rate", meaning a dedicated endpoint — [AI Tool Lab](https://www.aitoolbox.hk/articles/best-llm-fine-tuning-pricing-2026-together-vs-fireworks-vs-vertex-vs-predibase/)

### Inferences
**Blended $/1M at 10:1 input:output = (10 × input + 1 × output) ÷ 11:**
- Alibaba Qwen3-14B LoRA, Singapore: (10 × 0.35 + 1.40) ÷ 11 = 4.90 ÷ 11 = **$0.445**. Beijing: (1.44 + 0.574) ÷ 11 = **$0.183**.
- Fireworks GLM 5.3 Flash LoRA (preview): (1.50 + 0.50) ÷ 11 = **$0.182**.
- OpenPipe Llama 3.1 8B fine-tune: (3.00 + 0.45) ÷ 11 = **$0.314**.
- DeepInfra LoRA, *if* the base model were supported as a LoRA base (not verified): Gemma 4 31B fp8 base $0.20/$0.40 × 1.5 = $0.30/$0.60 → (3.0 + 0.6) ÷ 11 = **$0.327**. Qwen3.8-27B list $0.20/$2.50 × 1.5 = $0.30/$3.75 → **$0.614**.
- Bedrock CMI: 2 CMUs × $3.43 = $6.86/hr while warm. At an assumed 5,000 tok/s (unverified for Bedrock hardware) that would be 6.86 ÷ 18M = $0.38/1M. The real figure depends on per-copy throughput, which AWS sets at import. Treat this as illustrative only.
- All of these managed options are **9–22x cheaper than Sonnet 4.5 ($4.09 blended)** and need no GPU floor. However, Alibaba's mode is capped at low concurrency and requires a manual approval to scale.

### Gaps
- I found no per-token serving price for a fine-tuned Qwen3.8-27B, Gemma 4 or Qwen3-8B on any platform. Alibaba lists only Qwen3-14B for its token mode.
- I did not obtain Fireworks on-demand deployment GPU prices, Together's dedicated H100 price from the page text itself, Vertex open-model endpoint prices, or Cerebras custom-model pricing.
- DeepInfra's list of supported LoRA base models was not visible (it sits in a dashboard form).

---

## 4. Multi-LoRA serving (one base model, many adapters): throughput overhead

### Takeaway
Serving several fine-tuned tasks as LoRA adapters on one base model lets them share one GPU at no extra hosting cost (Together, Fireworks, Predibase all say so). The cost is throughput: **about 20–25% lower at ~10 active adapters with mixed traffic in vLLM**, and up to about 50% lower at 1,000 adapters. Research systems (S-LoRA, Punica) keep the overhead small. **For a single production task, merging the LoRA into the base weights and then quantizing removes the overhead entirely.**

### Cited Findings
- vLLM ≥ 0.15, Llama-3.1-8B fp16, one 80 GB GPU, rank-16 adapters, concurrency 32, `max_loras` = 32, uniform traffic: 1 adapter **1,935 tok/s**; 10 adapters **1,490 (−23%)**; 1,000 adapters **~884 (−54%)**. The bottleneck is scheduling and kernel cost that grows with adapter diversity in a batch, not memory. Under Zipf (skewed) traffic the loss is smaller. `max_loras` has a U-shaped optimum around 16–32 — [Priyal Taneja, "Multi-LoRA at scale"](https://www.priyaltaneja.com/multi-lora-at-scale)
- S-LoRA (LMSYS, Nov 2023, A100 80 GB, Llama-7B): throughput was 8.05 req/s with 5 adapters and **7.61 req/s with 2,000 adapters (about −5%)**. That is up to 4x vLLM-packed (separate merged copies) and up to 30x HF PEFT. vLLM-packed hit out-of-memory beyond about 5 adapters — [LMSYS S-LoRA](https://www.lmsys.org/blog/2023-11-15-slora/)
- Punica (MLSys 2024): batches requests across different LoRAs, with **12x throughput vs then state-of-the-art**; 1,044 tok/s (7B) and 693 tok/s (13B) — [Punica paper](https://www.yongjiwu.me/assets/pdf/mlsys24-punica.pdf); [GitHub](https://github.com/punica-ai/punica/)
- DeepInfra's serverless LoRA runs **50–60% slower than the base model** — [DeepInfra blog](https://deepinfra.com/blog/inference-lora)
- Platform limits: Fireworks allows up to 100 LoRAs per dedicated deployment — [Fireworks FAQ](https://docs.fireworks.ai/faq-new/billing-pricing/are-there-extra-fees-for-serving-fine-tuned-models). Together: attaching adapters adds nothing to deployment cost — [Together multi-LoRA](https://docs.together.ai/docs/post-training/multi-lora-deployment). Predibase's LoRAX serves up to 100 adapters per base with no extra hosting fee (aggregator) — [AI Tool Lab](https://www.aitoolbox.hk/articles/best-llm-fine-tuning-pricing-2026-together-vs-fireworks-vs-vertex-vs-predibase/)
- The vLLM blog (26 Feb 2026) describes multi-LoRA optimizations for SageMaker/Bedrock, for example +454% output tok/s for GPT-OSS 20B between vLLM 0.11.1 and 0.15.0 (search snippet; details not read) — [vLLM blog](https://vllm.ai/blog/2026-02-26-multi-lora)

### Inferences
- Example: five document tasks on one H100 running Qwen3-14B FP8 at about 10,000 tok/s base. With roughly 23% multi-LoRA overhead that is about 7,700 tok/s shared, or 7,700 × 2.592M ≈ **20B tokens/month across all tasks** for $3,160.80. That works out to 4.39 ÷ (7,700 × 0.0036) = **$0.158/1M**, still about 26x below Sonnet 4.5 blended.
- Separate merged deployments would need one GPU per task (5 × $3,160.80 = $15,804/month) unless traffic is low. Multi-LoRA is how a company with several small tuned tasks avoids multiplying the GPU floor.
- LoRA overhead stacks with quantization caveats: an adapter trained on BF16 weights and applied to an FP8 or INT4 base can differ numerically. Fireworks flags "small numeric differences from training" on serverless LoRA — [Fireworks SMI](https://docs.fireworks.ai/serverless/specialized-model-inference/overview).

### Gaps
- No 2026 measurement of multi-LoRA overhead for Qwen3/Qwen3.8 on FP8 or NVFP4 bases, and none for long-prompt (prefill-heavy) workloads, where LoRA overhead is likely to be proportionally different.

---

## 5. Other cost levers: prefix caching, speculative decoding, batch/offline utilization, chunked prefill

### Takeaway
**Prefix caching is the biggest lever for repeated templates.** It gave 2.2x–7.5x throughput when a 1K–4K-token system prompt is shared. It does not help with the unique document text. **Speculative decoding (EAGLE-3) mostly cuts latency.** Its throughput gain falls from about 1.8x at batch size 2 to about 1.0–1.4x at batch size 56–64, and it can even reduce throughput. Overnight batch pipelines get their cost advantage mainly from **utilization**: a GPU kept 100% busy costs a fraction per token of one that sits idle.

### Cited Findings

**Prefix caching**
- One L40S, Qwen2.5-7B BF16, vLLM 0.11.0; shared prefix plus 200 unique tokens and 128 output tokens. At **64 users with a 4,000-token shared prefix: 254 → 1,902 output tok/s (7.5x)**, and p99 time to first token 23.9 s → 0.38 s. With a 1,000-token prefix at 64 users: 849 → 1,870 (2.2x). At 1 user there was almost no throughput change (0.33 → 0.37 req/s): "the cache saves latency but not money" at low load. "The cache never helps the unique part of a prompt" — [Runcrate on DEV](https://dev.to/runcrate/vllm-prefix-caching-on-vs-off-75x-the-throughput-with-a-4000-token-system-prompt-on-one-l40s-31ol)
- L4, Qwen3-8B, vLLM 0.31.0 (prefix caching is on by default), 8 users: with a 1,024-token shared prompt, output went from 70.9 to **106.0 tok/s (+50%)** and time to first token dropped about 3x. Longer prefixes showed bigger gaps, but GPU thermal throttling confounded them — [AI Engineering from Scratch](https://aiengineeringfromscratch.com/manual-vllm-101/make-repeated-prompts-hit-the-prefix-cache)
- RTX 3060, Qwen2.5-3B, 2,048-token shared prompt: 95% hit rate, **3.7x throughput**. Random prompts: no change — [vLLM KV Cache Optimizer](https://wojciech-wais.github.io/vllm-local-benchmarks/)
- H100: time to first token improved 6.51x (vLLM) and 5.26x (TensorRT-LLM) with an 8,192-token shared prefix at concurrency 1 — [PrefixBench-H100, arXiv 2609.19657](https://arxiv.org/html/2609.19657)
- vLLM docs: automatic prefix caching "only reduces the time of processing the queries (the prefilling phase)". It helps when the same long document is queried repeatedly — [vLLM APC docs](https://docs.vllm.ai/en/stable/features/automatic_prefix_caching/)

**Speculative decoding (EAGLE-3)**
- EAGLE-3 paper, SGLang team, H100, Llama-3.1-8B, MT-Bench: throughput **1.81x at batch 2, 1.48x at 16, 1.38x at 64**. On vLLM (A100): 1.75x at batch 2 falling to **1.01x at batch 56** — [EAGLE-3, arXiv 2503.01840](https://arxiv.org/abs/2503.01840)
- Qwen3-Coder-30B-A3B, one H100, SGLang v0.4.5, FP16: total throughput **+87%** on code generation (512 in / 1,024 out, concurrency 64), +59% on chat, and **+63% on completion (1,024 in / 128 out, concurrency 128)**. Acceptance length 2.6–3.1 tokens. Time to first token rose 9–18% — [Jin Pan benchmark](https://jinnpan.com/en/blog/eagle3-qwen3-benchmark/)
- Counter-evidence: Qwen3-30B-A3B on 2x H100 with EAGLE-3 had *lower* throughput than baseline (batch 1: 222 → 160–208 tok/s) — [SGLang issue #14824](https://github.com/sgl-project/sglang/issues/14824); [SpecForge #339](https://github.com/sgl-project/SpecForge/issues/339)
- vLLM V1, Qwen3-32B on H100: EAGLE-3 speedup peaks at **2.10x** at low concurrency. At batch 128 and above, speculative decoding "becomes slower than vanilla decoding" — [Tomas Ruiz](https://tomasruizt.github.io/posts/06_vllm-spec-decode/)
- GPUStack Qwen3-8B FP8 with EAGLE-3: latency improved 2.7x at batch size 1 and 1.6x at batch size 8. GPUStack warns that the draft model was trained on English data — [GPUStack Qwen3-8B latency](https://docs.gpustack.ai/2.0/performance-lab/qwen3-8b/h100-latency/)

**Chunked prefill and engine tuning**
- GPUStack's best Qwen3-32B and Qwen3-14B (A100) configurations both use TensorRT-LLM with `--enable_chunked_prefill`. Overall optimized-vs-baseline gains were +10.7% (32B very long) to +129% (32B long), but chunked prefill was not measured on its own — [GPUStack 32B H100](https://docs.gpustack.ai/2.3/performance-lab/qwen3-32b/h100/)
- TokenWatt: under latency targets, capacity was decided by "stalls, when long prompts are processed in the same step as everyone else's next token". This is the problem chunked prefill addresses — [TokenWatt](https://www.tokenwatt.io/qwen3-8b-inference-benchmark.html)

**Batch / offline APIs as a comparison point**
- DeepInfra Flex is 0.8x the base price for "batch and async jobs that can wait" — [DeepInfra pricing](https://deepinfra.com/pricing). Fireworks Flex and Spot are 50% of Standard (for example GLM 5.3 Flash Flex $0.075/$0.25) — [Fireworks serverless pricing](https://docs.fireworks.ai/serverless/pricing). Anthropic's Batch API is 50% off — [Anthropic pricing](https://docs.anthropic.com/en/docs/about-claude/pricing)

### Inferences
- For a **document pipeline** (unique 8K–32K documents plus a fixed instruction template), prefix caching saves only the template share. A 1K-token template on an 8K document is about 11% of the prompt, so the saving is modest. It is large only when the *same document* is queried several times (extraction passes, multi-question QA). That is the vLLM docs' "long document query" case.
- Document workloads are prefill-dominated and run at high batch, which is exactly where EAGLE-3 helps least. **Speculative decoding should not be counted as a cost lever for 10:1 batch document jobs.** It is a latency lever for interactive use.
- Utilization arithmetic: at $4.39/hr, a 14B FP8 H100 costs $0.122/1M when 100% busy, $0.244 at 50% and $1.22 at 10%. Overnight queues that keep the GPU saturated are what make the full-utilization numbers in section 1 realistic. Scale-to-zero platforms (Modal, Bedrock CMI) remove idle cost but charge a 0–1.8x premium per GPU-hour over RunPod Secure.

### Gaps
- No isolated measurement of chunked prefill's throughput effect for Qwen3 at 8K–32K was found.
- No EAGLE-3 measurement on a long-prompt (≥8K) workload was found.
- No measurement of prefix caching with *many distinct* long documents and cache eviction was found.

---

## 6. Anthropic pricing reminder, and side-by-side $/1M at a 10:1 workload

### Takeaway
Verified prices: **Sonnet 4.5 is $3/$15 (and retires from the API on 30 Nov 2026)**, **Sonnet 5.5 is $2/$10**, and **Haiku 5.5 is $0.10/$0.50** for prompts ≤100K tokens. Batch is 50% off. At a 10:1 input:output mix, that is **$4.09, $2.73 and $0.136 per 1M blended**. A right-sized, quantized, self-hosted model ($0.04–0.30/1M at full utilization) crushes Sonnet, but **is roughly at parity with Haiku 5.5, and loses to Haiku 5.5 Batch ($0.068) unless the GPU is cheap and full.**

### Cited Findings
- Sonnet 4.5: $3 in / $15 out; batch $1.50 / $7.50; cache read $0.30. Sonnet 5.5: $2 / $10; batch $1 / $5; cache read $0.10. **Haiku 5.5: prompts ≤100K $0.10 / $0.50 (batch $0.05 / $0.25, cache read $0.01); prompts >100K $0.50 / $2.50.** Batch is 50% off and stacks with caching. Models from Claude 4.7 onward use a tokenizer that produces "approximately 30% more tokens for the same text" — [Anthropic pricing docs](https://docs.anthropic.com/en/docs/about-claude/pricing) (as recorded in `api_pricing.md`, read 29 Nov 2026)
- `claude-sonnet-4-5-20250929` was deprecated on 30 Sep 2026 and **retires on 30 Nov 2026**. The recommended replacement is Sonnet 5.5 — [Anthropic model deprecations](https://docs.anthropic.com/en/docs/about-claude/model-deprecations)

### Inferences

**Blended $/1M at 10:1** = (10 × input + output) ÷ 11:
- Sonnet 4.5: (30 + 15) ÷ 11 = **$4.09**; batch **$2.05**
- Sonnet 5.5: (20 + 10) ÷ 11 = **$2.73**; batch **$1.36**. With the ~30% extra tokens from the new tokenizer, the effective cost is ≈ $3.55, or $1.77 with batch.
- Haiku 5.5 (≤100K prompt): (1.0 + 0.5) ÷ 11 = **$0.136**; batch **$0.068**. With the tokenizer adjustment, ≈ $0.177, or $0.089 with batch.

**Side-by-side, $/1M total tokens:**

| Option | $/1M (10:1) | Floor |
|---|---|---|
| Sonnet 4.5 / 5.5 / Haiku 5.5 (standard) | 4.09 / 2.73 / 0.136 | none |
| Same, batch | 2.05 / 1.36 / 0.068 | none |
| Alibaba Qwen3-14B LoRA, Singapore / Beijing | 0.445 / 0.183 | none (low concurrency) |
| Fireworks GLM 5.3 Flash LoRA (preview) | 0.182 | none |
| OpenPipe Llama 3.1 8B fine-tune | 0.314 | none |
| Self-host Qwen3-32B FP8, 1x H100 Secure, full | 0.25–0.30 | $3,160.80/mo |
| Self-host Qwen3-14B FP8, 1x H100 Secure, full | 0.10–0.12 | $3,160.80/mo |
| Self-host Qwen3-14B BF16, A100 Community / Vast, full | 0.06–0.09 / 0.03–0.04 | $1,000.80 / $482.40 per month |
| Self-host Qwen3-8B FP8, RTX 4090 Community (latency-capped) | ~0.10 | $244.80/mo |

**Break-even recomputation** (people cost P is the analyst's input). Formula: break-even tokens/month = (GPU floor + P) ÷ (API $/1M − self-host marginal $/1M). The self-host marginal cost is about $0 below capacity.
- **GPU-only** (P = 0), 1x H100 Secure ($3,160.80): vs Sonnet 4.5 → 3,160.8 ÷ 4.09 = **0.77B tokens/month**; vs Sonnet 5.5 → **1.16B**; vs Haiku 5.5 → 3,160.8 ÷ 0.136 = **23.2B** (near the 26B capacity of a 14B model, and above the 10.5B capacity of a 32B model); vs Haiku 5.5 Batch → 46.5B, **above capacity, so it never breaks even**.
- GPU-only on Vast A100 ($0.67 × 720 = $482.40), 14B BF16 (capacity 11.4–16.6B): vs Haiku 5.5 Batch → 482.4 ÷ 0.068 = **7.1B tokens/month**. This is feasible, but only on marketplace hardware.
- **Implied people cost in the earlier analysis:** *if* it used the $4.09 blend, then 7B × $4.09 = $28,630/month, minus $6,321.60 of GPUs, leaves ≈ **$22,300/month** of non-GPU fixed cost. Keeping P = $22,300:
  - right-sizing to one H100 → (22,300 + 3,160.8) ÷ 4.09 ≈ **6.2B tokens/month**
  - one A100 Community → (22,300 + 1,000.8) ÷ 4.09 ≈ **5.7B**
  - vs Sonnet 5.5, one H100 → (22,300 + 3,160.8) ÷ 2.73 ≈ **9.3B**

  **Once the model is right-sized, the engineer, not the GPU, dominates break-even.** The analyst should confirm how the earlier figure was built.
- Managed per-token LoRA (Alibaba Singapore, $0.445) vs Sonnet 4.5 saves $3.645 per 1M with no GPU floor. Any engineering effort P then breaks even at P ÷ 3.645 M tokens; for example, $5,000/month of effort breaks even at about 1.37B tokens/month.

### Gaps
- Haiku 5.5 and Sonnet 5.5 quality versus a fine-tuned 8B–14B model on the target document task is outside this note (see `finetune_accuracy_evidence.md`). The cost comparison only matters if the quality is comparable.
- I did not re-fetch the Anthropic page in this session. These figures come from the 29 Nov 2026 reading in `api_pricing.md`.
