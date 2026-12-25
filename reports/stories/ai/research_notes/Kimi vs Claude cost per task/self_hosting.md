# Self-hosting Kimi K3.1 Pro: hardware, throughput, cost per million tokens, license and risk (as of 30 Nov 2026)

Notation used throughout: figures tagged **[My arithmetic]** are computed by the researcher from the cited inputs. They are not stated in any source. "Total tokens" means input (cached and uncached) plus output. "Output tokens" means generated tokens only. This difference decides how the headline numbers should be read (see Question 3).

## 1. Minimum and recommended hardware; memory for weights plus KV cache

### Takeaway
The smallest verified deployments are **one 8-GPU node of 288 GB-class accelerators**: 8× B300, 8× AMD MI355X/MI350X, or 8× GB300 (two 4-GPU trays). An 8× MI325X node also works if the experts are requantized to INT4. On previous-generation parts you need **16× B200 (two nodes)**, 16× GB200 (four trays) or **32× H100 (four nodes)**. 16× H200 is listed only as an unverified placeholder. The weights alone take roughly 1.56 TB. Long context is affordable because of DSA and DCP, but under plain tensor parallelism one 8× GB300 node holds only about three full 1M-token contexts.

### Cited Findings
**Model and weights**
- Model card: 2.8T total / 104B active MoE, 93 layers (69 KDA + 24 Gated DSA), 896 experts with 16 selected per token plus 2 shared, 1,048,576-token context, "MXFP4 weights / MXFP8 activations (quantization-aware training)". Recommended engines are vLLM, SGLang and TokenSpeed — [Hugging Face model card](https://huggingface.co/moonshotai/Kimi-K3.1-Pro)
- The checkpoint ships MXFP4 routed-expert weights (about 1.56 TB on disk). Attention, shared experts and the vision tower stay in BF16. The recipes page labels the variant "MXFP4 1874 GB" without saying what the 1,874 GB covers — [vLLM Recipes](https://recipes.vllm.ai/moonshotai/Kimi-K3.1-Pro)
- The checkpoint is 1,561,293,160,568 bytes across 96 shards, about 357 MB more than Kimi K3, and "every expert has to stay resident in GPU memory" — [Hyperstack deployment guide](https://www.hyperstack.cloud/technical-resources/tutorials/deploy-kimi-k3.1-pro-on-hyperstack-a-comprehensive-guide-for-coders)
- When the original model is loaded on eight cards, each card holds **192.5 GiB** — [Tileward TWX2.5 model card](https://huggingface.co/Tileward-Inc/Tileward-Kimi-K3.1-Pro-TWX2.5)

**Per-GPU memory as listed by vLLM**
- H100 80G, H200 141G, B200 180G, GB200 NVL4 192G, B300 268G, GB300 NVL4 288G, VR200 NVL4 288G, MI300X 192G, MI325X 256G, MI355X/MI350X 288G, TPU7x 103G — [vLLM Recipes](https://recipes.vllm.ai/moonshotai/Kimi-K3.1-Pro)

**vLLM baseline layouts**
- The baseline is "TP8 on two GB300 trays, one B300 node, one MI355X node, or one MI325X node, for the MXFP4 checkpoint; TP32 on a 4-host TPU slice." On B300 the baseline sets `--max-num-seqs 128` "since the KV cache can't hold the default 1,024 sequences" — [vLLM Recipes](https://recipes.vllm.ai/moonshotai/Kimi-K3.1-Pro)
- On MI325X, one 8-GPU node runs "with the routed experts requantized online to groupwise INT4" — [vLLM Recipes](https://recipes.vllm.ai/moonshotai/Kimi-K3.1-Pro)
- GB200 presets use four 4-GPU trays (16 GPUs) at TP16 + DCP16. Disaggregated presets use 32 or 48 GPUs — [vLLM Recipes](https://recipes.vllm.ai/moonshotai/Kimi-K3.1-Pro)
- TPU: validated on a 2x2x4 TPU v7x slice (16 chips, 32 devices, 4 hosts) at TP32, text-only. The vision tower is not loaded — [vLLM Recipes](https://recipes.vllm.ai/moonshotai/Kimi-K3.1-Pro); [vLLM day-0 blog](https://vllm.ai/blog/2026-11-04-kimi-k31-pro)
- Alibaba Zhenwu PPU: two 16-PPU 810E nodes (TP32/EP32, W4A16) or four 8-PPU M890 nodes — [vLLM day-0 blog](https://vllm.ai/blog/2026-11-04-kimi-k31-pro)

**NVIDIA Dynamo recipes**
- B200: **16× B200, TP8 × PP2 across 2 nodes** with DSpark speculative decoding. "No B200 disaggregated recipe is published" — [NVIDIA Dynamo docs](https://docs.nvidia.com/dynamo/dev/recipes/kimi-k3-1-pro)
- GB300 layouts are 8 GPUs (1 worker), 16 (1P1D) and 24 (2P1D). VR200 layouts are 16 and 24. SGLang targets in Dynamo are "experimental, text-only, and functional-only; no performance claims are made" — [NVIDIA Dynamo docs](https://docs.nvidia.com/dynamo/dev/recipes/kimi-k3-1-pro)

**SGLang cookbook**
- Placeholder "Balanced" shapes: "TP8 on Vera Rubin, TP16 · DCP16 on B200 and GB200, TP16 · EP16 on H200, TP32 · EP32 on H100, TP32 · EP8 on TPU7x." Only the B300 decode cells and the MI350X/MI355X cells are marked Verified. "No cell has a cookbook-format speed sweep yet" — [SGLang cookbook](https://docs.sglang.io/cookbook/autoregressive/Moonshotai/Kimi-K3.1-Pro)
- A secondary source summarises the H200 TP16·EP16 and GB200 TP16·DCP16 shapes as "placeholder shapes, not verified", with 109.5 GB of weights per GPU at TP16 — [The Serving Stack](https://theservingstack.com/kimi-k31-pro-serving)
- Ascend A3: four 8-card nodes (64 dies) running a ModelSlim W4A8 checkpoint — [SGLang cookbook](https://docs.sglang.io/cookbook/autoregressive/Moonshotai/Kimi-K3.1-Pro)

**H100**
- H100 needs four 8-GPU nodes (32 GPUs) and uses the Marlin W4A16 MoE kernel, because SGLang's native MXFP4 runner resolves automatically only on Blackwell. The H100 layout caps concurrency at `--max-running-requests 64` — [Hyperstack guide](https://www.hyperstack.cloud/technical-resources/tutorials/deploy-kimi-k3.1-pro-on-hyperstack-a-comprehensive-guide-for-coders)

**KV cache and per-request state**
- Bytes per token, per GPU, across the 24 full-attention layers. Under TP these are replicated on every GPU:

  | Model and KV format | Bytes per token per GPU |
  | --- | --- |
  | Kimi K3, FP8 MLA latent | 13,824 |
  | K3.1 Pro, FP8 latent + FP8 index keys | 16,992 |
  | K3.1 Pro, NVFP4 latent + MXFP4 index keys | 10,080 |

  KDA state is held per request — [vLLM day-0 blog](https://vllm.ai/blog/2026-11-04-kimi-k31-pro)
- Measured on 8× GB300 at TP8 with FP8 + FP8 keys: the KV cache holds **3.04M tokens (2.9 full 1M-token contexts)** using 49.1 GiB of KV memory per GPU. With NVFP4 + MXFP4 it holds 5.27M tokens (5.0 contexts). DCP8 holds 21.8M tokens of FP8 KV, rising to about 36 full 1M contexts with NVFP4 + MXFP4 — [vLLM day-0 blog](https://vllm.ai/blog/2026-11-04-kimi-k31-pro)
- SGLang: "The KDA state pool (FP32, ~52 MB per request per rank at TP8) sets the concurrency ceiling; the MLA + indexer KV (~18.9 KB per token) fills the rest. TP and PCP replicate the MLA KV; DCP is the only axis that shards it." — [SGLang cookbook](https://docs.sglang.io/cookbook/autoregressive/Moonshotai/Kimi-K3.1-Pro)

**Practitioners on the predecessor, Kimi K3**
- DigitalOcean calls 8× HGX B300 or 8× MI350X "the practical unit of deployment" for K3 — [DigitalOcean](https://www.digitalocean.com/blog/serving-kimi-k3-inference-engine)
- imec: K3 "does not fit within the memory budget of the 8×B200 node… (1.5TB of total HBM leaves no headroom for KV cache)", so they used 8× B300 — [imec AI Stack blog](https://aistack.imec-int.com/blog/gpu-self-hosting)

**Conflicts between sources**
- imec gives K3's weights as 1.4 TB and B200 memory as 192 GB. Other sources give about 1.56 TB for K3 ([Hermes](https://www.hermes-llm.ai/blog/running-kimi-k3-on-gpu.html)) and 180 GB per B200 ([vLLM Recipes](https://recipes.vllm.ai/moonshotai/Kimi-K3.1-Pro)). 1.56 × 10¹² bytes is about 1.42 TiB, so imec probably used binary units.

### Inferences
- **[My arithmetic]** Resident weights are about 8 × 192.5 GiB = 1,540 GiB ≈ 1.65 TB (Tileward figure). On B200, 8 × 180 GB = 1.44 TB, which cannot hold them. That explains why every B200 recipe uses 16 GPUs. On B300, 8 × 268 GB = 2.14 TB, leaving roughly 0.49 TB for KV, KDA state and activations. On H200, 8 × 141 GB = 1.13 TB is insufficient, while 16 × 141 GB = 2.26 TB would fit, matching SGLang's TP16 H200 placeholder.
- **[My arithmetic]** One 1M-token request under TP8 with FP8 + FP8 keys needs 16,992 B × 1,048,576 ≈ 17.8 GB (16.6 GiB) of KV on every GPU, plus about 52 MB of KDA state per rank. That is why TP8 fits only about three such requests and DCP is needed for many long sessions.
- The MXFP4 weights are already 4-bit, produced by quantization-aware training. The usual cost lever of quantizing a BF16 model to 4 bits is therefore already used up, and further shrinking means sub-4-bit formats or expert pruning (see Question 5).

### Gaps
- I found no TokenSpeed recipe page. Hardware guidance from TokenSpeed is unverified.
- I found no measured 16× H200 configuration. It appears only as an SGLang placeholder.
- No source says what the vLLM "MXFP4 1874 GB" figure means (in-memory footprint or recommended total memory).
- I found no GB200 NVL72 full-rack sizing beyond the 16-GPU and 32/48-GPU presets.

## 2. Measured throughput (Kimi K3.1 Pro, with K3 as a proxy)

### Takeaway
Measured numbers exist, but they come in two incompatible units. Agentic **total**-token throughput on the SemiAnalysis AgentX benchmark is in the **thousands to tens of thousands of tokens per second per GPU**. The same kind of traffic yields only **tens of output tokens per second per GPU**. On synthetic prompts without a prefix cache, output runs at hundreds of tokens per second per GPU. Single-user decode speed is 50–800 tokens per second depending on hardware and speculative decoding.

### Cited Findings
**vLLM day-0 blog (4 Nov 2026), AgentX benchmark**
- On GB300: up to 375.9 tok/s per user at the latency end; above 100 tok/s per user at 19.2K total tok/s per GPU; **37.8K total tok/s per GPU at the throughput end, with about 54 tok/s per user**. Uses 4 speculative tokens with a synthetic acceptance length of 3.36 — [vLLM blog](https://vllm.ai/blog/2026-11-04-kimi-k31-pro)
- On Rubin: up to 815.6 tok/s per user; 46.0K total tok/s per GPU at above 100 tok/s per user; 68.7K total tok/s per GPU at about 75 tok/s per user — [vLLM blog](https://vllm.ai/blog/2026-11-04-kimi-k31-pro)

**vLLM day-0 blog, single-request latency (8× GB300)**
- Single-request TTFT at TP8: 0.71 s at 27K tokens, 2.89 s at 108K, 9.42 s at 340K (token-sharded prefill) — [vLLM blog](https://vllm.ai/blog/2026-11-04-kimi-k31-pro)
- Concurrency-1 TPOT is 9.35 ms at TP8 and 32K context. With DSpark (7 draft tokens) and the fused path it falls to 2.14 ms per token. The DSpark preview reaches an acceptance length of 4.597 on GSM8K, a 3.0× decode speedup at batch 1 — [vLLM blog](https://vllm.ai/blog/2026-11-04-kimi-k31-pro)

**vLLM day-0 blog, AMD MI355X (TP8/DCP8, concurrency 16, development benchmarks)**
- 8K input / 1K output: **6,015.4 total tok/s and 668.4 output tok/s** for the 8-GPU node, TTFT 1.875 s, TPOT 22.06 ms. 128K input / 100 output: 17,678 total tok/s — [vLLM blog](https://vllm.ai/blog/2026-11-04-kimi-k31-pro)

**NVIDIA Dynamo, AgentX, text only, measured as "System Output tok/s/GPU"**

| SKU and recipe | Concurrency | Output tok/s per GPU | User tok/s (P50) | TTFT P50 |
| --- | --- | --- | --- | --- |
| **16× B200**, vLLM aggregated | 48 | **≈26.41** | 64.02 | 550 ms |
| GB300 TP8, 1 replica | 32 | 39.89 | 76.7 | 428 ms |
| GB300 disaggregated 2P1D | 48 | 23.08 | 87.1 | — |
| VR200 aggregated, 2 replicas | 180 | 153.01 | 57.71 | 1,534 ms |

Source: [NVIDIA Dynamo docs](https://docs.nvidia.com/dynamo/dev/recipes/kimi-k3-1-pro)

**InferenceX (SemiAnalysis) on B200, FP4, AgentX workload, runs 6–11 Nov 2026**

| Per-user speed target | Total tok/s per GPU | Engine |
| --- | --- | --- |
| 30 tok/s | 7,777 | vLLM |
| **50 tok/s** | **6,383** | Dynamo SGLang |
| 75 tok/s | 3,803 | Dynamo SGLang |
| 100 tok/s | 2,971 | Dynamo SGLang |
| 150 tok/s | 902 | Dynamo SGLang |

Peak across all configs is 9,066 tok/s per GPU. The page also reports a "fastest TTFT 0.3 ms; TPOT 0.0 ms", which looks like a measurement artefact and should not be quoted — [InferenceX B200 page](https://inferencex.semianalysis.com/run/kimi-k31-pro-on-b200)

**SGLang**
- Day-0 blog, GB300 NVL72, AgentX: "Throughput grows from 1,563 tokens/s per GPU at one session to 33,688 at 300 sessions, while per-user speed goes from 449.0 to 69.8 tokens/s." 300 sessions use 2P1D or 3P1D on 32–40 GPUs — [SGLang blog](https://www.sglang.io/blog/kimi-k3.1-pro-day0-support)
- Cookbook, measured 1P1D on B300 (2 × 8 GPUs):
  - Prefill at a 90% prefix hit: 362,093 tok/s at concurrency 32.
  - Decode at 8K context, batch 64: **2,583 tok/s** (TPOT p90 26.07 ms, acceptance length 2.77).
  - Concurrency-1 TPOT: 4.89 ms with speculation, 9.6 ms without.

  Source: [SGLang cookbook](https://docs.sglang.io/cookbook/autoregressive/Moonshotai/Kimi-K3.1-Pro)
- Cookbook, TPU7x 16-chip slice, single request: 133 tok/s at 8K input and 112 tok/s at 128K, up to about 590 tok/s with the experimental megakernel and DFlash — [SGLang cookbook](https://docs.sglang.io/cookbook/autoregressive/Moonshotai/Kimi-K3.1-Pro)

**Hosted API providers (Artificial Analysis)**
- 21 endpoints from 19 providers. Time per Intelligence Index task ranges from 3.6 minutes (LithosAI ULTRA) to 33.3 minutes (Kimi's own API). Error rates reach 15.9% at DeepInfra and Together AI — [Artificial Analysis providers](https://artificialanalysis.ai/models/kimi-k3-1-pro/providers)

**Kimi K3 as a proxy**
- imec, 8× B300 with SGLang, real SWE-bench Pro agentic coding: 16 concurrent sessions, **122 aggregate output tok/s for the full system**, median task time 38 minutes ("roughly 8 times slower than our Claude Code baseline") — [imec](https://aistack.imec-int.com/blog/gpu-self-hosting)
- Hermes LLM Consulting: 16× B200 (two servers) running vLLM, "200–300 tokens/sec per conversation" — [Hermes](https://www.hermes-llm.ai/blog/running-kimi-k3-on-gpu.html)
- CoreWeave, 16 GPUs, 95% cache hit agentic workload: "GB200 peaked at 149,000 TPM per GPU at concurrency 16". GB300 had 18–32% lower TTFT — [CoreWeave](https://www.coreweave.com/blog/get-started-with-kimi-k3-dedicated-inference)

### Inferences
- **[My arithmetic]** On Dynamo's B200 recipe, 26.41 output tok/s per GPU × 16 GPUs ≈ 423 output tok/s for the whole system at 48 sessions. That is about 8.8 output tok/s per session on average, although P50 streaming speed is 64 tok/s. The gap suggests sessions spend most of their wall time in tool calls, prefill or idle time between turns. This is an inference; Dynamo does not explain it.
- **[My arithmetic]** imec's K3 figure, 122 output tok/s ÷ 8 GPUs ≈ 15 output tok/s per GPU, is in the same range as Dynamo's 23–40 output tok/s per GPU on GB300/B200. Both are agentic workloads. Two independent sources therefore agree that agentic output is tens of tokens per GPU per second.
- The very large "total tok/s per GPU" numbers (6K–68K) are dominated by input tokens, mostly cached prefix, that are re-sent each agent turn. They cannot be compared directly with output-token throughput or with API output prices.
- **[My arithmetic]** CoreWeave's 149,000 tokens per minute ÷ 60 ≈ 2,483 tok/s per GPU (K3, GB200). The source does not make clear whether these are output or total tokens.

### Gaps
- I found no NVIDIA or AMD developer-blog posts specific to K3.1 Pro beyond what appears in the vLLM and Dynamo docs.
- SGLang has no B200 or H200 speed sweep ("benchmark card shows pending").
- The AgentX input/output/cached token mix behind InferenceX's numbers was not published in the pages I read.
- Artificial Analysis per-provider output speed (tok/s) was not in the retrieved text; only time per task and time to first answer token were.

## 3. GPU rental prices (Nov 2026) and implied self-hosted cost per million tokens

### Takeaway
On a **total-token** basis, using InferenceX's best B200 point, self-hosting costs about **$0.35 per million tokens at 100% utilization on on-demand B200s**. That rises to about $0.50 at 70% and $1.17 at 30%, against Kimi's API at $1.54 blended (7:2:1 mix) or roughly $0.37 for a cache-heavy agentic mix (my assumption). On an **output-token** basis the picture is much less favourable: about $10–$85 per million output tokens, depending on GPU price and config. Self-hosting only clearly beats the API with cheap or owned GPUs, high sustained utilization, and serving-engineering skill.

### Cited Findings
**GPU prices, per GPU-hour, around 29 Nov 2026**
- 06.ai on-demand index (trimmed mean): H100 $3.81, **H200 $5.52, B200 $8.09, B300 $10.00, GB200 NVL72 $16.00**. Spot: H200 $2.91, B200 $4.99, B300 $5.66. 3-year commitments: H200 $4.65, B200 $7.18, B300 $11.11. These are "offered prices, not transactions; large term contracts are negotiated privately and usually below posted rates" — [06.ai GPU Compute Price Index](https://06.ai/trackers/gpu-compute-price-index/)
- Cheapest on-demand prices by provider — [rentservers.com](https://rentservers.com/gpu-prices/):

  | GPU | Prices per GPU-hour |
  | --- | --- |
  | B200 | Together AI $4.65, Hyperstack $6.00, Lambda $7.69, Nebius $8.50, CoreWeave $8.60, OCI $14.00, **AWS p6-b200 $14.24** |
  | B300 | Together $5.75, Hyperstack $7.40, Crusoe $8.96, Nebius $9.50, OCI $15.00, **AWS p6-b300 $17.80** |
  | H200 | Together $3.00, Hyperstack $3.99, Nebius $5.40, CoreWeave $6.30, AWS $7.91, OCI $10.00 |
  | GB200 | CoreWeave $10.50, OCI $16.00, **Azure $27.04** |
  | GB300 NVL72 | OCI $18.00 (only one provider) |

- Marketplace medians: B200 $9.44, B300 $10.49, H200 $4.52, GB200 $9.38 — [gpumarket.cc](https://gpumarket.cc/price-index). gpucompare lists B200 at a $8.99 median and H200 SXM5 at $5.29 — [gpucompare.com](https://gpucompare.com/price-index). Nexus lists cloud averages of B200 $10.10, B300 $11.24 and H200 $7.43 — [Nexus Compute](https://www.nexuscompute.ai/gpu-rental-rates)

**InferenceX's own cost conversion (B200, 50 tok/s per user, total tokens)**
- "Owning at Large Hyperscaler Volume" at $1.73/GPU-hr gives **$0.075 per 1M total tokens**. "Retail" at $3.70/GPU-hr gives **$0.16** — [InferenceX](https://inferencex.semianalysis.com/run/kimi-k31-pro-on-b200)

**Real deployment cost and API prices**
- Hermes paid about **$150/hour** for 16× B200 running K3 — [Hermes](https://www.hermes-llm.ai/blog/running-kimi-k3-on-gpu.html)
- Kimi's official API for `kimi-k3.1-pro`: **$2.00 input / $10.00 output / $0.20 cached input** per million tokens; cache writes $2.00 (5-minute) or $4.00 (1-hour). The highspeed tier costs $4 / $20 / $0.20. There is no context-length tiering — [Kimi pricing page](https://www.kimi.ai/resources/kimi-k3-1-pro-pricing)
- Blended price at a 7:2:1 cache-hit/input/output ratio is **$1.54/M** on Kimi's API. The cheapest blended providers are PrimaLabs $1.39, DeepInfra $1.46 and Makora $1.49. Cost per Intelligence Index task is $3.68 on Kimi's API and ranges from $2.94 (PrimaLabs) to $11.14 (Verda) — [Artificial Analysis](https://artificialanalysis.ai/models/kimi-k3-1-pro); [AA providers](https://artificialanalysis.ai/models/kimi-k3-1-pro/providers)
- DeepInfra Flex tier: $1.52 / $7.60 / $0.152, about $1.17 blended — [DeepInfra blog](https://deepinfra.com/blog/best-kimi-k3-1-pro-api-providers)
- An aggregator lists an OpenRouter input price of $0.253/M. This is out of line with every other listing (≥$0.80) and should be treated as suspect — [Sovyron](https://sovyron.com/models/kimi-k3-1-pro/)

### Inferences (all [My arithmetic])

**Method.** Cost per million tokens = (price per GPU-hour) ÷ (tokens per second per GPU × 3,600 ÷ 10⁶) ÷ utilization. "Utilization" means the fraction of rented hours running at the benchmarked load. Idle hours are paid for but produce no tokens. The figures cover GPUs only, not staff, storage, networking or egress.

**A. Total-token basis, InferenceX B200 at 50 tok/s per user (6,383 tok/s per GPU = 22.98M tokens per GPU-hour)**

| B200 price per GPU-hour | 100% | 70% | 30% |
| --- | --- | --- | --- |
| $1.73 (owned, hyperscaler volume) | $0.075 | $0.108 | $0.251 |
| $3.70 (SemiAnalysis retail) | $0.161 | $0.230 | $0.537 |
| $4.65 (Together, cheapest on-demand) | $0.202 | $0.289 | $0.675 |
| $8.09 (06.ai on-demand index) | $0.352 | $0.503 | $1.174 |
| $14.24 (AWS p6-b200) | $0.620 | $0.885 | $2.066 |

The 100% figures for $1.73 and $3.70 reproduce InferenceX's own $0.075 and $0.16.

**B. Total-token basis, GB300 at OCI's $18.00 per GPU-hour (only one provider lists it)**
- vLLM, 37.8K tok/s per GPU (about 54 tok/s per user): $0.132/M at 100%, $0.189 at 70%, $0.441 at 30%.
- vLLM, 19.2K tok/s per GPU (above 100 tok/s per user): $0.260/M at 100%.
- SGLang, 33,688 tok/s per GPU (300 sessions): $0.148/M at 100%.

**C. Output-token basis, Dynamo vLLM B200 recipe (26.41 output tok/s per GPU = 0.0951M output tokens per GPU-hour)**
This charges all GPU cost to output tokens, so input processing comes free.

| B200 price per GPU-hour | 100% | 70% | 30% |
| --- | --- | --- | --- |
| $4.65 | $48.9 | $69.9 | $163 |
| $8.09 | $85.1 | $122 | $284 |

**D. Output-token basis, SGLang B300 1P1D (16 GPUs; decode node 2,583 tok/s at batch 64, 8K context = 9.30M output tokens per hour)**
The prefill node's measured capacity (362K tok/s) is far above the roughly 20K input tok/s that an 8:1 input:output stream would need, so decode is treated as the bottleneck.

| B300 price per GPU-hour | Cluster cost per hour | 100% | 70% | 30% |
| --- | --- | --- | --- | --- |
| $5.75 | $92 | $9.89 | $14.1 | $33.0 |
| $10.00 | $160 | $17.2 | $24.6 | $57.4 |

Comparable API cost per million output tokens for an 8K-input/1K-output request on Kimi's API:
- Uncached: 8 × $2 + $10 = **$26**.
- With a 90% cache hit on input: 8 × (0.9 × $0.20 + 0.1 × $2) + $10 = **$13.04**.

**E. Kimi K3 proxy (imec, 8× B300, 122 output tok/s, 16 sessions, 38-minute median task)**
- At $10/GPU-hr ($80/hr): $80 ÷ 0.439M output tokens per hour ≈ **$182 per million output tokens**.
- Per task: $80 ÷ 16 sessions × 38/60 h ≈ **$3.17 per coding task**.

**F. Matching API mixes to the total-token figures**
- With the 7:2:1 mix, Kimi's API is $1.54/M. Self-hosting on B200 is cheaper at every price point in table A, even at 30% utilization on on-demand B200s ($1.17).
- The AgentX traffic behind table A is probably far more cache-heavy than 7:2:1. Table C's output rate is about 0.4% of table A's total rate, although the two come from different configs.
- Using an **illustrative** mix of 95% cached / 4% uncached / 1% output (my assumption, in line with CoreWeave's "95% cache hit"), the API cost is 0.95 × $0.20 + 0.04 × $2 + 0.01 × $10 ≈ **$0.37/M**. On that basis self-hosting on on-demand B200 ($8.09) roughly breaks even only at about 95% utilization. At Together's $4.65 the break-even utilization is about 55%. Owned GPUs at $1.73 break even at about 20%.
- Kimi's cache-hit price ($0.20/M) sets the API floor for agentic traffic, and it is close to what self-hosted total-token costs reach.

**G. Fixed cost floor (minimum cluster running 24/7, 730 h/month)**

| Cluster | Price per GPU-hour | Monthly cost |
| --- | --- | --- |
| 8× B300 | $5.75 | $33,580 |
| 8× B300 | $10.00 | $58,400 |
| 8× B300 | $17.80 (AWS) | $103,952 |
| 16× B200 | $4.65 | $54,312 |
| 16× B200 | $8.09 | $94,491 |
| 16× B200 | $14.24 (AWS) | $166,323 |
| 16× B200 (Hermes actual) | ≈$9.4 | ≈$109,500 |

Break-even token volumes:
- At $1.54/M (7:2:1 mix): 8× B300 at $10 needs about 37.9B tokens per month; 16× B200 at $8.09 needs about 61.4B.
- At the illustrative cache-heavy $0.37/M: about 158B and 255B tokens per month respectively.
- 16× B200 at the InferenceX 50 tok/s-per-user point produces at most about 268B total tokens per month.

**Overall reading.** Open weights do let a company escape the API's output price ($10/M). But the API's own cache-hit price ($0.20/M) and competing hosts (blended $1.17–$1.54) are already close to self-hosted GPU cost. The saving only appears with high utilization, cheap or owned GPUs, and tuned multi-node serving (Dynamo/SGLang disaggregation, DCP, speculative decoding). A company with modest or bursty traffic pays $34K–$166K per month for the minimum cluster, whatever its volume.

### Gaps
- No GCP per-GPU-hour list prices for B200/B300/GB200 were retrieved.
- No MI355X rental price was found, so the MI355X throughput cannot be costed. **[My arithmetic]** At 668.4 output tok/s per 8-GPU node (8K/1K), an MI355X would need to rent below about $7.8 per GPU-hour to beat the $26/M uncached API output-equivalent.
- No TPU7x price was retrieved.
- The token mix behind InferenceX's AgentX numbers is not published in what I read, so the comparison in F depends on an assumed mix.
- No source gives operations cost (engineering staff, multi-node InfiniBand/EFA networking, model loading time).

## 4. License constraints (Kimi K3.1-Pro License)

### Takeaway
The license is MIT-style with two commercial triggers:
- A **Model-as-a-Service** business whose licensee-plus-affiliates revenue exceeds $20M over any 12 months needs a separate agreement with Moonshot.
- Products with more than **100M MAU or more than $20M monthly revenue** must prominently display "Kimi K3.1-Pro".

Both are waived for **internal use**, defined narrowly as use that makes nothing (including outputs) available to third parties, and for access through Moonshot or its certified partners.

### Cited Findings
- Grants rights to "use, copy, modify, merge, publish, distribute, sublicense, and/or sell… run, deploy, fine-tune… and create derivative works", subject to the conditions below — [LICENSE](https://huggingface.co/moonshotai/Kimi-K3.1-Pro/raw/main/LICENSE)
- Definition of Model as a Service: "giving a third party access to language model inference or fine-tuning (e.g., via API) in a manner that allows such third party to exercise meaningful control over the inputs, parameters, or training data. This does not include (a) end-user products with model capabilities solely embedded within specific features or harnesses, or (b) mere relaying of requests to models hosted by others." — [LICENSE](https://huggingface.co/moonshotai/Kimi-K3.1-Pro/raw/main/LICENSE)
- If a MaaS licensee's aggregate revenue with affiliates "exceeds 20 million US dollars… in total over any consecutive 12 months, the Licensee must enter into a separate agreement with Moonshot AI before using the Software or its derivative works for any commercial purpose." — [LICENSE](https://huggingface.co/moonshotai/Kimi-K3.1-Pro/raw/main/LICENSE)
- More than 100M MAU or more than $20M monthly revenue requires "Kimi K3.1-Pro" to be "prominently displayed on the user interface" — [LICENSE](https://huggingface.co/moonshotai/Kimi-K3.1-Pro/raw/main/LICENSE)
- Exemptions: "(a) internal use… defined as any use that does not make the Software, its outputs, or its underlying capabilities available to third parties; or (b) any use… accessed through Moonshot AI's official products or certified inference partners." — [LICENSE](https://huggingface.co/moonshotai/Kimi-K3.1-Pro/raw/main/LICENSE)
- Commentary: clause 2 sums revenue over 12 months while clause 3 is monthly. "Read literally, a use that provides outputs to third parties such as customers falls outside that definition of internal use." — [braindetox.kr](https://braindetox.kr/en/posts/kimi_k3_1_pro_weights_released.html). There has been no OSI review of the license — [LLMs Blog](https://www.llms.blog/posts/kimi-k3-1-pro-open-weights-license-benchmarks)
- A US House report says Moonshot "was reportedly seeking up to 30 percent of revenue generated from Kimi K3 services offered through major American cloud providers". It cites Reuters (26 Aug 2026), "China's Moonshot in Talks with Microsoft, Amazon, Google over K3 Revenue Sharing" — [House Homeland Security / China Select Committee joint report (PDF)](https://chinaselectcommittee.house.gov/sites/evo-subsites/selectcommitteeontheccp.house.gov/files/evo-media-document/2026.11.16-joint-report-prc-ai-models-signed-final-1.pdf)

### Inferences
- A company self-hosting to power its own product, such as a coding assistant embedded in its app, likely falls under carve-out (a) of the MaaS definition ("solely embedded within specific features or harnesses"). If so, it faces only the display requirement at scale. A company reselling raw API access with revenue over $20M must negotiate, so for an inference provider the self-hosting saving may be partly clawed back by whatever Moonshot charges. The reported 30% figure for K3 suggests the order of magnitude. This reading is not legal advice.
- The "internal use" exemption is narrower than it sounds: any customer-facing output arguably leaves it.

### Gaps
- No public information on the terms or price of the separate MaaS agreement for K3.1 Pro.
- No public list of "certified inference partners" was found.

## 5. Quantized or distilled smaller versions and quality loss

### Takeaway
There is **no official smaller or distilled K3.1 Pro**. Community quantizations get the model down to about 580–710 GB, small enough for one 8× H100 node or a workstation with CPU offload, at low single-user speed and with measurable quality loss. A commercial 2.5-bit build (about 1 TB) shows near-parity on coding agents but is not publicly downloadable.

### Cited Findings
**Community and commercial builds**
- **KarLexAI KLX-IQ1_S, 592.7 GB (about 1.7 bits per weight)**: "loads entirely into 8× H100 80 GB with 131K tokens of context: 19 tokens/s generating". Scores 80.0% on AIME 2025, 91.0% on MATH-500 and 94.0% on IFEval. Mean KL to the full model is 0.106, with larger builds at 647.9 GB (KL 0.084) and 709.9 GB (KL 0.072). It runs on stock llama.cpp — [KarLexAI GGUF](https://huggingface.co/KarLexAI/Kimi-K3.1-Pro-GGUF)
- **Tileward TWX2.5, 1,008.3 GB** (35% smaller than 1,561.3 GB): MMLU 90.5 vs 91.1. SWE-bench Verified 381 vs 383 of 500; DeepSWE 87 vs 89 of 113; Terminal-Bench 2.0 62 vs 60 of 78 (one run each). Memory per card is 128.1 GiB vs 192.5 GiB, and KV capacity is 6.09M vs 2.14M tokens. "Weights are not published here… available on request" — [Tileward model card](https://huggingface.co/Tileward-Inc/Tileward-Kimi-K3.1-Pro-TWX2.5)
- **REAP80 expert-pruned MLX build, 300 GiB**, sized for a 512 GB Mac: keeps 179 of 896 experts with code-weighted calibration. With q4 non-expert weights, perplexity rises 53.7%; with q6, 0.2%. "Expect real degradation versus the full model, especially outside code." In one test the q6 build answered 17 × 23 = 323 (correct answer 391) — [pipenetwork REAP80](https://huggingface.co/pipenetwork/Kimi-K3.1-Pro-REAP80-code-MLX-mxfp4-q4)
- **midagedev IQ1_S, 580 GB**: runs via the "bloomery" runtime on two NVIDIA cards plus 256 GB RAM plus NVMe. Top-1 agreement with Moonshot's served model is 0.877 overall (0.913 on code, 0.840 on English prose). This card describes the base model as "1T parameters, 32B active", which contradicts the 2.8T/104B on the official card, so treat this source's metadata cautiously — [midagedev GGUF](https://huggingface.co/midagedev/Kimi-K3.1-Pro-GGUF)
- **DevQuasar Q2_K, about 1.01 TB**: "No per-level perplexity sweep has been published" — [quantized.uk](https://quantized.uk/quant-hub/kimi-k3-1-pro/)

**Engine-level requantization**
- Ascend runs a ModelSlim W4A8 checkpoint (Eco-Tech/Kimi-K3.1-Pro-w4a8) — [SGLang cookbook](https://docs.sglang.io/cookbook/autoregressive/Moonshotai/Kimi-K3.1-Pro)
- MI325X runs online INT4 requantization of the experts — [vLLM Recipes](https://recipes.vllm.ai/moonshotai/Kimi-K3.1-Pro)
- NVFP4 KV latent plus MXFP4 index keys cut KV memory per token by about 41% with no quality impact stated — [vLLM blog](https://vllm.ai/blog/2026-11-04-kimi-k31-pro)

**Speed of offloaded predecessor builds**
- K3 on a single CPU server ran at 1.26 seconds per token — [Hermes](https://www.hermes-llm.ai/blog/running-kimi-k3-on-gpu.html)

### Inferences
- The low-bit builds make the model *runnable* on cheaper hardware such as one 8× H100 node (**[My arithmetic]** about $30/hr at $3.81/GPU-hr). But 19 tok/s single-stream is not a production serving profile, and the quality numbers are spot checks rather than full-agent evaluations. The one near-lossless compressed build (Tileward) is closed-access.
- Since the released weights are already 4-bit QAT, the "cheap quantized version" route offers less headroom than it did for earlier BF16/FP8 open models.

### Gaps
- No official Moonshot distilled or smaller K3.1 variant found.
- No independent full-benchmark evaluation (e.g. SWE-bench) of the public GGUF builds.
- No KLX-IQ1_S baseline scores from the same harness were in the retrieved text, so the quality loss on AIME and MATH cannot be quantified.

## 6. Production self-hosting reports and security/compliance concerns

### Takeaway
There are concrete reports of **self-hosting K3** (Hermes on 16× B200 for a security engagement; imec benchmarking) and of **cloud providers serving K3 on their own hardware** (DigitalOcean, CoreWeave). The House report also names US companies using Kimi models. Policy pressure is rising: a **20 Nov 2026 US House joint report** urges banning PRC-developed models in federal systems and phasing them out of high-risk critical infrastructure. Australian and Singaporean guidance treats origin as one risk factor and requires artifact scanning and isolation.

### Cited Findings
**Self-hosting and production reports**
- Hermes ran K3 on **2 × 8 B200 (16 GPUs, about 3 TB HBM), vLLM plus a LiteLLM gateway, on servers with no internet access**, at about $150/hour and 200–300 tok/s per conversation, as the main agent in a white-hat security engagement. The motivation was keeping client security logs off third-party services. "You can't inspect 2.8 trillion parameters for hidden behavior", so they used cross-vendor review and a human in the loop — [Hermes LLM Consulting](https://www.hermes-llm.ai/blog/running-kimi-k3-on-gpu.html)
- imec self-hosted K3 on 8× B300 for SWE-bench Pro agentic coding: 86.4% resolved vs 62.5% for Opus 4.8, with a possible training-data contamination caveat, and roughly 8× slower than a Claude Code baseline — [imec](https://aistack.imec-int.com/blog/gpu-self-hosting)
- DigitalOcean serves K3 on its own 8× HGX B300 and 8× MI350X servers using llm-d — [DigitalOcean](https://www.digitalocean.com/blog/serving-kimi-k3-inference-engine)
- CoreWeave offers K3 dedicated inference on GB200/GB300 NVL72 — [CoreWeave](https://www.coreweave.com/blog/get-started-with-kimi-k3-dedicated-inference)
- A conceptual blueprint for serving K3 at scale lists 18 B200 nodes (144 GPUs) at $400,000 per node CAPEX ($7.2M). It is a single-author planning document, not a deployment report — [Doğan PDF](https://musteva.github.io/assets/docs/serving-kimi-k3-at-scale.pdf)

**Companies named in the House report**
- Anysphere built Cursor's Composer 2 on a Moonshot (Kimi K2.5) base model. DoorDash uses Kimi K2.6 "as first-pass code reviewer" and has inventoried Kimi K3. A K2.6 + US-frontier pairing topped DoorDash's internal DashBench — [House joint report PDF](https://chinaselectcommittee.house.gov/sites/evo-subsites/selectcommitteeontheccp.house.gov/files/evo-media-document/2026.11.16-joint-report-prc-ai-models-signed-final-1.pdf)

**US policy**
- The House Homeland Security and China Select Committee joint report (released 20 Nov 2026) recommends:
  - prohibiting PRC-developed models and derivatives in federal information systems and federal contract work, building on the DeepSeek exclusion;
  - a phased prohibition in high-risk critical-infrastructure functions;
  - a NIST/CISA model-provenance standard and AI bill of materials;
  - recurring NIST CAISI evaluation of PRC models.

  It warns: "What begins as cheap to adopt can become costly to depend on." — [House Homeland Security press release](https://homeland.house.gov/2026/11/20/chairmen-garbarino-moolenaar-release-joint-investigative-report-urging-removal-of-prc-open-weight-models-from-federal-systems-high-risk-critical-infrastructure/); [report PDF](https://chinaselectcommittee.house.gov/sites/evo-subsites/selectcommitteeontheccp.house.gov/files/evo-media-document/2026.11.16-joint-report-prc-ai-models-signed-final-1.pdf)
- The same report says US companies' share of OpenRouter tokens going to open-weight models rose from 26% (Sept 2025) to 60% (Aug 2026), mostly PRC models — [report PDF](https://chinaselectcommittee.house.gov/sites/evo-subsites/selectcommitteeontheccp.house.gov/files/evo-media-document/2026.11.16-joint-report-prc-ai-models-signed-final-1.pdf)
- NIST lists a "UK AISI / CAISI Preliminary Assessment of Kimi K3's Cyber Capabilities" (July 2026) — [NIST](https://www.nist.gov/news-events/news/2026/07/uk-aisi-caisi-preliminary-assessment-kimi-k3s-cyber-capabilities)

**Australian and Singaporean guidance**
- Australia (ASD): "Country of origin should be considered as one element of this assessment and not, by itself, as evidence that a model is trustworthy or untrustworthy." It advises verifying provenance, enforcing egress restrictions, and not relying solely on in-model safeguards — [cyber.gov.au](https://www.cyber.gov.au/publication/open-weight-ai-models-selecting-deploying-and-operating-open-weight-ai-models-securely)
- Singapore government: scan model files and loaders (SAST/DAST) before and during use. Open-weight artifacts "may contain security vulnerabilities, malicious modifications or backdoors… even where models are hosted… in Government-controlled or isolated environments" — [Singapore ICT&SS Policy](https://info.standards.tech.gov.sg/ssp/gen-ai/)

### Inferences
- Self-hosting removes the data-exfiltration-to-vendor path, which is the main argument for it in regulated settings such as Hermes's security logs. It does not address weight-level behaviour, and it doesn't help in US federal or critical-infrastructure contexts if the House recommendations become policy.
- I found no evidence of a large US enterprise publicly self-hosting **K3.1 Pro** specifically in production. The reports found are for K3 or earlier Kimi models.

### Gaps
- The content of the UK AISI/CAISI K3 cyber assessment was not retrieved; only its title is confirmed. A search-engine summary claimed K3 "demonstrated capability to autonomously attack vulnerable enterprise systems", but I did not verify it and it should not be used.
- I found no named enterprise policies (e.g. bank or Big Tech bans) specific to Kimi.
- I found no production self-hosting report for K3.1 Pro itself, released less than four weeks before 30 Nov 2026.
