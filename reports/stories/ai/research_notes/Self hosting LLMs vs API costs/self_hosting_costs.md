# Self-hosting open-weight LLMs (~4B and ~27–32B) on rented GPUs: hardware, throughput, $/1M tokens and hidden costs (as of late Nov 2026)

Scope note: prices below are list prices read by the cited source on the stated date (mostly 25–29 Nov 2026). Older numbers are flagged with their date. All arithmetic is mine unless the line says the source did it. Formula used throughout:

`$ per 1M tokens = (GPU $/hour × number of GPUs) ÷ (tokens/sec × 3,600 × utilization) × 1,000,000`

---

## 1. Hourly rental prices (on-demand, reserved, spot) and the spread

### Takeaway
On-demand, one H100 costs anywhere from about $2.27/hr (Vast.ai marketplace median) to $12.29/hr (Azure), roughly a 5.4× spread. In this snapshot the four hyperscalers' on-demand rates ran about 1.5–2.8× the main neocloud rates ($3.99–$4.89). Committing to one to three years roughly halves the hyperscaler rates. Smaller cards that can serve a 4B model rent for well under $1.50/hr (L4 $0.10–$0.85, RTX 4090 $0.34–$0.89, L40S $0.57–$1.95).

### Cited Findings

**H100 80GB, on-demand, per GPU-hour (read 25 Nov 2026)** — [100xFounder](https://100xfounder.com/gpu-rental-price-per-hour/)
- Vast.ai marketplace: $2.27 (median; floor $1.73)
- RunPod Community Cloud: from $2.69
- Together AI GPU Clusters: $3.99
- RunPod Secure Cloud: $4.39
- Nebius: $4.50
- Lambda: $4.59 (8-GPU instance), $4.89 (1-GPU instance)
- CoreWeave: $6.16 ($49.24 per 8-GPU instance)
- AWS p5.48xlarge: $6.88 ($55.04 per 8-GPU instance). The single-GPU p5.4xlarge is also $6.88.
- Oracle: $10.00, plus an NVIDIA AI Enterprise licence of $2.50 per GPU-hour
- Google Cloud a3-highgpu-8g (us-central1): $11.06 ($88.49 per 8-GPU machine)
- Azure ND96isr H100 v5 (East US): $12.29 ($98.32 per 8-GPU VM)
- **Conflict on RunPod Secure H100:** 100xFounder read $4.39 on 25 Nov. [joulemath](https://joulemath.com/gpu/rent-vs-buy-h100/) read $3.99 from RunPod's page "Updated November 9, 2026." [ecorpit](https://ecorpit.com/ai-inference-platforms-modal-baseten-runpod-replicate-2026/) read $3.99 on 22 Oct 2026, and [TokenWatt](https://www.tokenwatt.io/qwen3-30b-a3b-inference-benchmark.html) used $3.99 in Oct 2026. The price likely rose in late November. [AIGPUCost](https://aigpucost.com/gpus/) lists $2.69 as the "RunPod Secure" price, which looks stale or mislabeled.
- **Index views:** [gpucompare.com](https://gpucompare.com/price-index) (checked 29 Nov 2026) gives a median of $4.39 for H100 SXM5 across 69 offers and 24 providers, $5.35 for H200 (52 offers), and $8.99 for B200 (24 offers). The index does not separate on-demand, spot and reserved prices.

**H200 141GB, on-demand per GPU-hour (25 Nov 2026)** — [100xFounder](https://100xfounder.com/gpu-rental-price-per-hour/)
- Vast.ai from $5.18 (median $5.75)
- RunPod Secure $5.29 (Community from $3.59)
- Nebius $5.40
- Together $5.99
- CoreWeave $6.30
- AWS p5e/p5en $7.91
- Oracle $10.00
- GCP $10.60
- Azure $10.60

**B200 180GB, on-demand per GPU-hour (25 Nov 2026)** — [100xFounder](https://100xfounder.com/gpu-rental-price-per-hour/)
- Vast.ai from $7.50
- Lambda $7.69–$7.99
- RunPod $7.99
- Nebius $8.50
- CoreWeave $8.60
- Together $9.29
- Oracle $14.00
- AWS p6-b200 $14.24
- GCP has no on-demand B200. It sells the machine through Flex-start at $8.05 per GPU, through Spot at $5.45, or on commitments.

**Reserved, committed and spot H100 rates (25 Nov 2026)** — [100xFounder](https://100xfounder.com/gpu-rental-price-per-hour/)
- Azure: about $7.87 (1-year reservation) and about $5.40 (3-year); Spot $2.27.
- GCP: $7.67 (1-year commitment) and $4.86 (3-year); Spot $6.59; DWS Flex-start $4.79.
- AWS Capacity Blocks: $5.97.
- CoreWeave: "up to 60%" off for committed usage; spot $2.46.
- Lambda clusters (2 weeks to 1 year): $6.16 (16 GPUs) to $5.54 (256 GPUs).
- Nebius: preemptible from $0.79 (dynamic).
- Together: reserved down to $3.45; preemptible $1.99.
- Together's own page gives H100 GPU Clusters at $2.00 preemptible, $3.99 on-demand, $3.69 reserved for 3–30 days and $3.45 for 31–90 days. H200 is $3.00 / $5.99 / $4.99 / $4.15. B200 is $4.65 / $9.29 / $8.69 / $7.99. — [Together AI pricing](https://www.together.ai/pricing)

**A100 80GB, L40S, L4, RTX 4090 and RTX 5090**
- RunPod Community / Secure Cloud, per hour, page "Updated November 26, 2026" — [RunPod pricing](https://www.runpod.io/pricing), [RunPod GPU models](https://www.runpod.io/gpu-models):
  - A100 PCIe 80GB $1.19 / $2.09
  - A100 SXM 80GB $1.39 / $2.19
  - L40S 48GB $0.79 / $1.09
  - L4 24GB $0.44 / $0.69
  - RTX 4090 24GB $0.34 / $0.89
  - RTX 5090 32GB $0.69 / $1.39
- Vast.ai cheapest live on-demand listings (29 Nov 2026) — [ComputeTick Vast.ai page](https://computetick.com/provider/vast):
  - A100 PCIe 80GB $1.07, L40S $0.57, L4 $0.10.
  - RTX 5090 $0.21, but the same page logs RTX 5090 moving between $0.40 and $0.47 on 28 Nov, so $0.21 is a one-off outlier listing.
- Serverless and managed per-hour equivalents for the same cards (see Section 6):
  - Modal: A100 80GB $0.000694/s ≈ $2.50/hr; L40S $0.000542/s ≈ $1.95/hr; L4 $0.000222/s ≈ $0.80/hr — [Modal pricing](https://modal.com/pricing)
  - Baseten: A100 $4.00/hr; L4 $0.85/hr — [Baseten pricing](https://www.baseten.co/pricing/)

### Inferences
- Realistic planning prices for an H100 that a company would run production on (not a marketplace listing): $3.99–$4.89/hr at a neocloud, $5.40–$7.87/hr on a committed hyperscaler contract, and $6.88–$12.29/hr on-demand at a hyperscaler.
- The H200 costs only about $1/hr more than the H100 at most neoclouds. It has 141 GB of memory against 80 GB, which matters a lot for long-context KV cache (see Section 2).
- Hyperscaler on-demand machines come as 8-GPU bundles. The only cited single-GPU hyperscaler H100 is AWS p5.4xlarge at $6.88. A small model needing one GPU is therefore much cheaper at neoclouds.

### Gaps
- I did not find a fresh, sourced November 2026 table of hyperscaler prices for A100 80GB, L40S, or L4 (for example AWS g6/g6e, GCP g2/a2, Azure NC A100). The analyst should pull these directly from the AWS, GCP and Azure pricing pages.
- I found no published Hyperbolic price in the November 2026 sources.

---

## 2. VRAM needs (weights + KV cache) and GPUs per replica

### Takeaway
A 4B model fits on any 24 GB card, even with a 128K context. A dense 32B model in BF16 (~64 GB of weights) leaves almost no KV-cache room on an 80 GB H100. In practice it needs FP8 on one H100, or two GPUs or an H200 for real concurrency at long context. For 32K–128K legal documents, the KV cache, not the weights, decides how many GPUs you need. The Qwen3-30B-A3B mixture-of-experts model is the cheapest "30B-class" option because its KV cache is about a third of Qwen3-32B's per token.

### Cited Findings
- **Qwen3-32B config:** 64 layers, 8 KV heads, head_dim 128, BF16, `max_position_embeddings` 40,960 — [HF config.json](https://huggingface.co/Qwen/Qwen3-32B/raw/main/config.json). Vultr says it has 31.2B non-embedding parameters and a native 32,768-token context, extendable to 131,072 with YaRN — [Vultr Qwen3 32B](https://docs.vultr.com/models/alibaba-qwen-3/qwen3-32b).
- **Qwen3-30B-A3B config:** MoE with 48 layers, 4 KV heads, head_dim 128, 128 experts with 8 active per token — [HF config.json](https://huggingface.co/Qwen/Qwen3-30B-A3B/raw/main/config.json). It has 30.5B total and 3.3B active parameters — [neural-nova HF card](https://huggingface.co/neural-nova/Qwen3-30B-A3B-optimized).
- **Qwen3-4B config:** 36 layers, 8 KV heads, head_dim 128 — [HF config.json](https://huggingface.co/Qwen/Qwen3-4B/raw/main/config.json). It has a native 32,768-token context, 131,072 with YaRN — [Vultr Qwen3 4B](https://docs.vultr.com/models/alibaba-qwen-3/qwen3-4b).
- **Qwen3-32B measured model size on H100 (vLLM 0.17):** BF16 61 GB, FP8 32 GB, GPTQ-Int8 32.7 GB, GPTQ-Int4 18.1 GB — [AIMultiple](https://aimultiple.com/llm-quantization).
- **Qwen3-30B-A3B at 4-bit (Q4_K_M/AWQ):** 17.28 GiB of weights; 18.59 GiB total at 8K context and 20.84 GiB at 32K on an L40S (calculator estimate) — [LLMVRAMCalc](https://llmvramcalc.com/run/qwen3-30b-a3b-2507-on-l40s-48gb).
- **Gemma 3 27B:**
  - Weights are 54.0 GB in BF16, 27.0 GB in FP8 and 15.1 GB in INT4.
  - KV cache per request is 1.11 / 3.12 / 11.2 GB at 8K / 32K / 128K with a 16-bit cache, and 0.55 / 1.56 / 5.59 GB with an 8-bit cache. This comes from the config: 62 layers, 16 KV heads × 128, 52 of them sliding-window layers with a 1,024-token window.
  - Source: [Netray](https://netray.co/on-prem-ai/models/gemma-3-27b-it).
- **Real deployment of MedGemma 27B (Gemma 3 based), FP8, on Modal (22 Jul 2026)** — [fedme.dev](https://fedme.dev/blog/serving-medgemma-27b-on-modal-vllm):
  - It fits a 48 GB L40S, but only with the context capped at 8K.
  - A full 131K sequence needs about 13.7 GiB of KV cache. The L40S had about 9 GiB left; the H100 has about 35 GiB, enough for about three full-length requests at once.
  - Moving to the H100 raised the warm-hour cost from about $1.95 to $3.95. In the author's words: "the GPU is for the context, not the weights."
- **KV-cache pressure in practice (L4):** Qwen3-4B FP8 on vLLM on an L4 (AWS g6.4xlarge), running an agentic workload of about 22.8K tokens of context per session, hit a KV-cache cliff. At 14 concurrent sessions, p99 time to first token (TTFT) jumped from 2.6 s to 38.9 s. The safe operating point for a 2 s p99 target was 6 sessions — [kvbench docs](https://ksmotiv8.github.io/kvbenchdocs/kvcache/concurrency/).

### Inferences (my arithmetic)
KV cache per token = 2 (K and V) × layers × KV heads × head_dim × bytes per element. A BF16 cache uses 2 bytes per element and an FP8 cache uses 1.

| Model | KV per token (BF16) | One 32K sequence (BF16 / FP8 KV) | One 128K sequence (BF16 / FP8 KV) |
| --- | --- | --- | --- |
| Qwen3-4B | 2×36×8×128×2 = 147,456 B (144 KiB) | 4.5 GiB / 2.25 GiB | 18 GiB / 9 GiB |
| Qwen3-30B-A3B | 2×48×4×128×2 = 98,304 B (96 KiB) | 3 GiB / 1.5 GiB | 12 GiB / 6 GiB |
| Qwen3-32B | 2×64×8×128×2 = 262,144 B (256 KiB) | 8 GiB / 4 GiB | 32 GiB / 16 GiB |
| Gemma 3 27B | (hybrid sliding-window; per Netray) | 3.12 GB / 1.56 GB | 11.2 GB / 5.59 GB |

(The 32K column uses 32,768 tokens and the 128K column uses 131,072. Qwen3 needs YaRN beyond 32K.)

Weight sizes are approximately parameters × bytes. Qwen3-4B is about 8 GB in BF16, about 4 GB in FP8 and about 2–2.5 GB in INT4. For the 30B-class sizes, see the cited figures above.

**Rough GPUs per replica.** This assumes about 90% of VRAM is usable and a few GB go to runtime overhead.
- **Qwen3-4B:**
  - One L4 or RTX 4090 (24 GB) runs BF16 weights plus several 32K sessions.
  - One 128K sequence needs 8 GB of weights plus 18 GiB of BF16 KV. That is too much for 24 GB, so it requires FP8 KV (4 GB + 9 GiB, which fits) or an L40S.
  - Any H100 is massive overkill memory-wise, but it is used for throughput.
- **Qwen3-32B in BF16 on one H100:** 80 × 0.9 ≈ 72 GB usable, minus 61–64 GB of weights, leaves about 8–10 GB of KV. That is about one 32K sequence, so it is not viable for multi-user long-document work. Realistic options are 2× H100 (tensor parallel), one H200, or FP8.
- **Qwen3-32B in FP8 on one H100:** about 72 − 32 = 40 GB for KV.
  - With BF16 KV: about 5 concurrent 32K documents, or about 1 at 128K.
  - With FP8 KV: about 10 at 32K, or about 2.5 at 128K.
  - On an H200 (141 GB): about 95 GB of KV, so about 6 sequences at 128K with FP8 KV.
- **Qwen3-30B-A3B in FP8 on one H100:** about 72 − 31 = 41 GB for KV. That is about 13 concurrent 32K documents or about 3 at 128K with BF16 KV, and roughly double with FP8 KV.
- **Qwen3-32B or Gemma 3 27B on an L40S (48 GB):** works in FP8 or INT4, but only at short contexts or low concurrency, as the MedGemma case shows.

### Gaps
- I found no published measurement of maximum concurrent 128K-token requests for Qwen3-32B on an H100 or H200 under vLLM or SGLang. The figures above are arithmetic estimates.
- Later Qwen versions exist (for example llamaperf mentions a "Qwen3.6-35B-A3B" run, Nov 2026 — [llamaperf](https://llamaperf.com/model/qwen3)), but I did not retrieve their configs or serving benchmarks.

---

## 3. Measured throughput (vLLM / SGLang / TensorRT-LLM), prefill vs decode

### Takeaway
On one H100:
- **Qwen3-32B (dense):** about 1,100–2,060 output tokens/s at maximum batching (2,350–4,280 total tokens/s). FP8 plus TensorRT-LLM is about 1.8× vLLM BF16.
- **Qwen3-30B-A3B (MoE), FP8:** about 3,760 output tokens/s while meeting a 50 ms per-token latency target.
- **Qwen3-4B:** about 2,900 tokens/s at 100 concurrent requests on an H100. On a B200 it peaks near 23,700 output (77,900 total) tokens/s.
- **Single-stream (batch-1) speeds** are only 26–70 tokens/s for a 32B model. Batching is what makes self-hosting economical.
- **Input (prefill) is far cheaper than output (decode).** With 32K-token prompts, the same H100 processes about 4,000 tokens/s of mostly input.

### Cited Findings

**Qwen3-32B, 1× H100 SXM, GPUStack performance lab.** Engines: vLLM 0.11.0, SGLang 0.5.5.post1, TensorRT-LLM 1.2.0rc1. ShareGPT, 1,000 prompts fired at once. Source: [GPUStack](https://docs.gpustack.ai/2.3/performance-lab/qwen3-32b/h100/).
- Default BF16 results:
  - vLLM: 1,131.55 output tok/s, 2,352.82 total tok/s
  - SGLang: 814.03 output, 1,690.84 total
  - TensorRT-LLM: 1,280.04 output, 2,659.50 total
- TensorRT-LLM with FP8 + chunked prefill: 2,060.40 output tok/s, 4,284.68 total tok/s (+82% over the vLLM baseline). FP8 alone added +50.6%.
- Synthetic random workloads, baseline → optimized total tok/s:
  - Short (128 in / 4 out): 4,005.62 → 6,826.33
  - Medium (2,000 in / 100 out): 3,195.30 → 5,901.95
  - Long (4,000 in / 200 out): 2,148.69 → 4,929.16
  - Very long (32,000 in / 100 out): 2,771.81 → 4,068.16. Here output was only 9.93 tok/s, so the work is almost all prefill.
- **Caveat:** these are maximum-throughput runs, not latency-constrained ones. The vLLM baseline had a mean TTFT of 78 s because all requests were queued at once.

**Older Qwen3-32B result (May 2025, vLLM 0.8.5, 1× H100 NVL 95 GB, max-num-seqs 32, ShareGPT)** — [vLLM GitHub issue #17788](https://github.com/vllm-project/vllm/issues/17788)
- BF16: 653.61 output / 1,362.23 total tok/s.
- FP8: 879.25 output / 1,829.67 total tok/s.

**Batch-1 decode, Qwen3-32B, H100 SXM, vLLM 0.17 (RunPod, $2.69/hr)** — [AIMultiple](https://aimultiple.com/llm-quantization)
- BF16 26 tok/s, FP8 37.9, GPTQ-Int8 43.3, GPTQ-Int4 69.9 tok/s.
- Int4 lost under 2 points on MMLU-Pro but 8 points on HumanEval.

**Qwen3-30B-A3B FP8, 1× GPU, latency-constrained** — [TokenWatt](https://www.tokenwatt.io/qwen3-30b-a3b-inference-benchmark.html), updated 13 Oct 2026. Chat workload: median 1,024 input / 256 output tokens. Target: p99 TTFT ≤ 2 s and p99 TPOT (time per output token) ≤ 50 ms.
- H100 SXM, vLLM 0.31.0, full mode: 8.92 req/s, 3,764 output tok/s.
- H100 SXM, SGLang 0.5.21: 3,814 output tok/s.
- H100 quick mode: 4,515–4,526 output tok/s.
- H200 (quick): 5,430 output tok/s.
- With a tighter 30 ms TPOT target: H100 vLLM gives 2,749 output tok/s (full mode).
- TokenWatt says to plan with full-mode numbers (15–20% lower than quick mode).
- Kernel tuning made no measurable difference. Decode memory-bandwidth utilization was 56%, and board power was 0.62 kW — [TokenWatt kernel report](https://www.tokenwatt.io/reports/h100-qwen3-30b-a3b-moe-kernel-tuning.html).

**Qwen3-4B**
- H100, vLLM 0.17, FP8 weights + FP8 KV, max_num_seqs 64, 4K max length: 2,266 tok/s at 50 concurrent requests and 2,891 tok/s at 100 concurrent requests (0% errors). Ollama on the same GPU was about 0.2–1.5 tok/s with 39% errors at concurrency 100 — [MDPI Applied Sciences paper](https://mdpi-res.com/d_attachment/applsci/applsci-16-05435/article_deploy/applsci-16-05435.pdf).
- B200, vLLM (Vultr): peak 77,892 total / 23,702 output tok/s at 128 concurrent requests. At 1 request: 444 output tok/s, 18 ms TTFT. The source is a search-result excerpt of [Vultr Qwen3 4B](https://docs.vultr.com/models/alibaba-qwen-3/qwen3-4b); the page's interactive tables did not render when I fetched it.
- L4, vLLM, AWQ, 8K in / 2K out: 57.4 output tok/s at 1 request and 175 tok/s at 4 concurrent requests. Only concurrency 1 and 4 were tested — [m.recipes](https://m.recipes/hardware/l4-24gb-x1?quant=AWQ&task=all).

**Gemma 3 27B**
- Netray estimates (modeled, not measured) for FP8 with 20 concurrent users at 16K context: about 49 tok/s per user on an H100 SXM and about 30 on an A100 80GB — [Netray](https://netray.co/on-prem-ai/models/gemma-3-27b-it).
- llama.cpp single stream on an H100 (Jul 2025, old): prompt processing 2,313–2,577 tok/s (pp512); generation 52–57 tok/s — [Reddit r/LocalLLaMA](https://www.reddit.com/r/LocalLLaMA/comments/1m55rrt/how_fast_is_gemma_3_27b_on_an_h100_how_many/).
- 2× RTX 3090, vLLM, ≤4K context: 1,153 tok/s at batch 64 and 1,485 tok/s at batch 256 — [GitHub yhavinga](https://github.com/yhavinga/vllm-gemma-int8-kv-rtx3090).

**Prefill vs decode mechanics**
- Prefill is compute-bound and cheap per token. Decode is limited by memory bandwidth (all weights are read per step), so a lightly loaded GPU "runs small, inefficient batches all of the time" — [POFE cost per million](https://pofe.ai/learn/economics/cost-per-million-tokens/), [POFE utilization](https://pofe.ai/learn/economics/utilization-and-batching-economics/).
- In POFE's model of an 8B model on an 80 GB GPU at $2.50/hr, cost per 1M output tokens is:
  - $3.47 at 200 tok/s (batch 2)
  - $0.69 at 1,000 tok/s
  - $0.35 at 2,000 tok/s
  - $0.24 at 2,920 tok/s (batch 116, 40 ms latency target)
  - Source: [POFE utilization](https://pofe.ai/learn/economics/utilization-and-batching-economics/)

### Inferences
- For the Vultr B200 Qwen3-4B peak, input throughput is about 77,892 − 23,702 = 54,190 tok/s, so input tokens make up about 70% of the processed volume. Mixed workloads hide a lot of "free" prefill inside the output number.
- Dense Qwen3-32B and MoE Qwen3-30B-A3B differ about 2–3× in output throughput on the same H100. Choosing the MoE variant is a bigger cost lever than the choice of engine.
- The legal-document scenario (32K in, short out) is prefill-dominated. Throughput is about 4,000 total tok/s per H100 for Qwen3-32B FP8 with TensorRT-LLM (GPUStack "very long prompt").

### Gaps
- I did not find published latency-constrained (SLO) benchmarks for Qwen3-32B dense or Gemma 3 27B on H100, A100 or L40S from vLLM, SGLang, NVIDIA, Baseten or Modal blogs. The best dense-32B numbers above are maximum-throughput runs.
- No L40S or A100 serving benchmark under real concurrency surfaced for Qwen3-4B or Qwen3-30B-A3B. The L40S figures are estimates or single-stream.
- I did not retrieve SemiAnalysis InferenceMAX or Artificial Analysis data for these specific models.

---

## 4. Converting $/hour into $/1M tokens, and why utilization dominates

### Takeaway
At full load, a well-batched H100 serving Qwen3-30B-A3B costs about $0.29 per 1M output tokens. Dense Qwen3-32B costs about $0.36–$1.08 depending on engine and precision. At 10% utilization those costs rise tenfold, to about $2.95 and $3.60–$10.80. Low load also forces small, inefficient batches. Spiky traffic means a fleet sized for peak sits mostly idle, so real utilization is often 20–60%, not 90%.

### Cited Findings
- The formula `cost per 1M = GPU $/h ÷ (tok/s × 3,600 / 1e6) ÷ utilization` is given with this example: $2.50/hr and 5,000 tok/s cost $0.139/M at full load, $0.278 at 50%, and $1.39 at 10% — [Nadir](https://getnadir.com/blog/self-hosted-llm-vs-api-break-even-hybrid-routing/).
- TokenWatt's own arithmetic for Qwen3-30B-A3B FP8 on an H100 (RunPod, $3.99/hr) is $0.294 per 1M output tokens at 3,764 tok/s. At the 30 ms TPOT target it is $0.403 — [TokenWatt](https://www.tokenwatt.io/qwen3-30b-a3b-inference-benchmark.html).
- Measure "utilization" as useful serving seconds ÷ paid seconds, not nvidia-smi GPU utilization. Measure either active-window throughput × utilization, or tokens over the full paid interval, but never both — [flatkey.ai](https://flatkey.ai/blog/self-hosted-llm-cost-per-million-tokens); [POFE](https://pofe.ai/learn/economics/cost-per-million-tokens/).
- **flatkey's illustrative calculation:**
  - Inputs: $4.07/hr, 900 output tok/s, 55% utilization, 98% success rate, 92% acceptance rate.
  - Result: 900 × 3,600 × 0.55 × 0.98 × 0.92 = 1,606,176 accepted tokens/hr, so $2.53/M.
  - Source: [flatkey.ai](https://flatkey.ai/blog/self-hosted-llm-cost-per-million-tokens)
- **Break-even utilization** u* = h × 10⁶ / (3,600 × R × p). At $2.50/hr and R = 2,920 tok/s:
  - Matching an API at $0.40/M output needs 59% average utilization around the clock.
  - $1/M needs 24%.
  - $2/M needs 12%.
  - $0.20/M cannot be matched at any utilization (119%).
  - This counts GPU cost only, "before any engineering or redundancy cost" — [POFE utilization](https://pofe.ai/learn/economics/utilization-and-batching-economics/).
- **Why low utilization kills it — POFE's simulated week:**
  - Setup: peak-to-average traffic ratio 3.16 and 75% headroom, so a static fleet can average at most 0.75 / 3.16 = 23.7% utilization.
  - A static reserved fleet of 13 GPUs at $1.90/hr costs $4,150/week, or $0.762/M output. 76% of the bill pays for idle capacity. The serving work alone would cost $0.181/M.
  - Autoscaling on-demand (10-minute cold start) cuts GPU-hours from 2,184 to 875 and cost to $0.402/M. A reserved base plus on-demand burst costs $0.365/M.
  - Source: [POFE utilization](https://pofe.ai/learn/economics/utilization-and-batching-economics/)
- **Claim that "most production LLM inference teams operate at 40–65% GPU utilization"** — [Spheron](https://www.spheron.network/blog/llm-inference-on-premise-vs-cloud/). This is a vendor blog and the figure is unsourced.

### Inferences — worked calculations (my arithmetic)

**A. Qwen3-30B-A3B FP8, 1× H100, 3,764 output tok/s within the 50 ms SLO (TokenWatt full mode)**
- Tokens per fully used hour: 3,764 × 3,600 = 13,550,400 output tokens.

| H100 $/hr | 100% | 90% | 50% | 10% |
| --- | --- | --- | --- | --- |
| $2.69 (RunPod Community) | $0.199 | $0.221 | $0.397 | $1.99 |
| $3.99 (RunPod Secure, Oct–Nov) | $0.294 | $0.327 | $0.589 | $2.94 |
| $4.59 (Lambda 8×) | $0.339 | $0.376 | $0.677 | $3.39 |
| $6.88 (AWS on-demand) | $0.508 | $0.564 | $1.02 | $5.08 |
| $12.29 (Azure on-demand) | $0.907 | $1.01 | $1.81 | $9.07 |

Example check: $3.99 ÷ 13.5504M × 1M = $0.2945, and ÷ 0.10 = $2.945.

These are per **output** token. The workload carried about 4 input tokens per output token (1,024 / 256). Counted per total token (≈ 3,764 × 5 = 18,820 tok/s), the $3.99 row at 100% is about $0.059 per 1M total tokens. That is only an approximation, because medians are not means.

**B. Qwen3-32B dense, 1× H100 (GPUStack ShareGPT, maximum throughput, no latency target)**

| Configuration | Output tok/s | Output tokens per hour | $/1M output at $2.69 | at $4.39 | at $6.88 |
| --- | --- | --- | --- | --- | --- |
| vLLM BF16 baseline | 1,131.55 | 4,073,580 | $0.660 | $1.078 | $1.689 |
| TensorRT-LLM FP8 + chunked prefill | 2,060.40 | 7,417,440 | $0.363 | $0.592 | $0.928 |

- At 10% utilization, multiply by 10. For example, TensorRT-LLM FP8 at $4.39 becomes $5.92 per 1M output tokens.
- Per total token (4,284.68 tok/s → 15,424,848 per hour) at $4.39: $0.285/M.

**C. Legal-document shape: Qwen3-32B FP8, TensorRT-LLM, 32,000 in / 100 out, 4,068.16 total tok/s (GPUStack)**
- Requests per hour: 4,068.16 ÷ 32,100 tokens per request = 0.1267 req/s, or about 456 requests/hr.
- At $4.39/hr: about $0.0096 per 32K-token document at full load, or $0.30 per 1M (mostly input) tokens. At 10% utilization: about $0.096 per document.

**D. Qwen3-4B**
- H100 FP8, 2,891 tok/s (MDPI, 100 concurrent requests): 10,407,600 tokens/hr. That is $0.258/M at $2.69/hr, or $0.422/M at $4.39.
- L4 AWQ, 175 tok/s (only 4 concurrent requests tested): 630,000 tokens/hr. At $0.69/hr (RunPod Secure) that is $1.10/M. This number is undersaturated; a properly batched L4 would be cheaper.
- B200, 23,702 output tok/s (Vultr): 85,327,200 output tokens/hr. At $7.99 (RunPod) that is $0.094/M output, or about $0.028 per 1M total tokens (77,892 tok/s).

**E. Batch-1 (no concurrency), Qwen3-32B FP8 on an H100 at $2.69/hr**
- 37.9 tok/s × 3,600 = 136,440 tokens/hr, so $19.72/M. That is about 50× worse than the batched figure. This is what a single-user internal tool effectively pays.

**F. Monthly capacity of one H100 running Qwen3-30B-A3B at its SLO, 24/7**
- 13.55M output tokens/hr × 730 hr ≈ 9.9 billion output tokens/month, for about $2,913/month at $3.99/hr.

### Gaps
- API comparison prices are another researcher's scope. Use u* = h × 10⁶ / (3,600 × R × p) with their prices.
- I found no published real-world production utilization dataset (as opposed to vendor claims) for enterprise LLM fleets.

---

## 5. Hidden and operational costs, and published total-cost-of-ownership estimates

### Takeaway
GPU-hours are often less than half the bill for a small deployment. A minimal production setup is two always-on H100 replicas for uptime (about $6,400/month at $4.39/hr) plus half an engineer (about $6,250–$8,300/month). That totals about $13K–$15K/month before monitoring, storage or compliance. To beat an API, it has to serve billions of tokens a month.

### Cited Findings
- **Salaries (US):**
  - Levels.fyi Machine Learning Ops Engineer: median total compensation $160,000; 25th/75th percentile $130,000 / $216,875; 90th percentile $308,000. Only 39 reports, updated 25 Nov 2026 — [Levels.fyi](https://www.levels.fyi/t/software-engineer/title/machine-learning-ops-engineer.md).
  - Glassdoor ML Infrastructure Engineer: median total pay $169K; range $131K–$218K. Only 14 reports — [Glassdoor](https://www.glassdoor.com/Salaries/machine-learning-infrastructure-engineer-salary-SRCH_KO0,40.htm).
  - Posted base pay (5 Oct 2026): ML infrastructure $160,360–$345,040; MLOps $127,500–$350,000 — [Second Talent](https://www.secondtalent.com/occupations/ml-infrastructure-engineer-vs-mlops-engineer-key-differences/).
  - Senior MLOps total compensation is $200K–$280K, citing KORE1 2026 — [MentorCruise](https://mentorcruise.com/salary/mlops-engineer/).
- **Staff in total cost of ownership:** a 0.5 FTE infrastructure engineer at fully loaded cost runs $75,000–$100,000/yr. Spheron says this is the largest 3-year line item for an 8× H100 server ($225K–$300K, against $350K–$450K for hardware) — [Spheron](https://www.spheron.network/blog/llm-inference-on-premise-vs-cloud/).
- **Redundancy and minimum replicas:**
  - Together's dedicated inference bills per ready replica, so "a deployment running three replicas bills three times." `minReplicas` "sets the floor for a deployment's cost." One H100 replica at $5.49/hr costs about $3,950 per 30-day month — [Together docs](https://docs.together.ai/docs/dedicated-endpoints/pricing).
  - POFE's autoscaled policy assumes a floor of two GPUs (`max(2, …)`) — [POFE](https://pofe.ai/learn/economics/utilization-and-batching-economics/).
- **Cold starts and autoscaling:**
  - Modal keeps containers alive 60 s after the last input by default, and bills for load time and that idle window — [Modal pricing](https://modal.com/pricing).
  - Default scale-down delays: Baseten 900 s, RunPod 5 s, Fireworks 1 hour — [RunPod serverless guide](https://www.runpod.io/articles/guides/top-serverless-gpu-clouds); [Fireworks pricing](https://fireworks.ai/pricing).
  - MedGemma 27B FP8 on Modal reached 21-second cold starts with vLLM sleep mode — [fedme.dev](https://fedme.dev/blog/serving-medgemma-27b-on-modal-vllm).
  - Large models typically keep one replica warm, "which turns serverless into an always-on bill." Cold start is "mostly your handler loading models into GPU memory" — [ecorpit](https://ecorpit.com/ai-inference-platforms-modal-baseten-runpod-replicate-2026/).
- **Surcharges, storage and egress:**
  - Modal charges CPU and memory separately (about $0.89/hr for 8 cores and 64 GiB), $0.09/GiB-month for volumes, and $0.04/GiB egress beyond 1 TiB on Starter. RunPod Pods have no egress fees. Text egress is trivial: about 2.4 GB/month for 2 million requests — [ecorpit](https://ecorpit.com/ai-inference-platforms-modal-baseten-runpod-replicate-2026/); [Modal pricing](https://modal.com/pricing).
  - Oracle adds an NVIDIA AI Enterprise licence of $2.50 per GPU-hour on H100/H200 and $3.50 on B200 — [100xFounder](https://100xfounder.com/gpu-rental-price-per-hour/).
  - Region pinning costs extra: Modal EU ×1.15, Fireworks region-restricted ×1.5 — [ecorpit](https://ecorpit.com/ai-inference-platforms-modal-baseten-runpod-replicate-2026/); [Fireworks](https://fireworks.ai/pricing).
- **Compliance:**
  - Modal: SOC 2 on all plans; HIPAA only on Enterprise.
  - Baseten: SOC 2 Type II and HIPAA.
  - RunPod: ISO 27001:2022, SOC 2 Type II and SOC 3, with HIPAA/GDPR programs.
  - Replicate: names no audit report.
  - Advice: collect SOC 2, ISO 27001, HIPAA BAA and DPA documents before signing.
  - Source: [ecorpit](https://ecorpit.com/ai-inference-platforms-modal-baseten-runpod-replicate-2026/)
- **Quality and failure overhead:** count timeouts, OOMs, 5xx errors and failed schema outputs in the denominator (flatkey's 98% success × 92% acceptance example) — [flatkey.ai](https://flatkey.ai/blog/self-hosted-llm-cost-per-million-tokens).
- **On-prem 8× H100 TCO, 3 years** — [Spheron](https://www.spheron.network/blog/llm-inference-on-premise-vs-cloud/):
  - Hardware: $350K–$450K
  - Power (~10 kW at $0.12/kWh): about $31.5K–$32.1K
  - Cooling: about $9.5K
  - Colocation: $36K–$72K
  - Networking: $30K
  - Storage: $15K–$24K
  - Staff (0.5 FTE): $225K–$300K
  - Maintenance: $15K–$30K
  - Total: about $712K–$948K (about $237K–$316K/yr)

### Inferences (my arithmetic)
- **Two-replica floor:** 2 × $4.39 × 730 hr = $6,409/month (RunPod Secure H100), or 2 × $6.88 × 730 = $10,045/month (AWS). With 0.5 FTE at $75K–$100K/yr ($6,250–$8,333/month), the minimal fixed cost is about $12.7K–$14.7K/month at a neocloud.
- **Fully loaded $/1M at low volume:** suppose that $12.7K/month stack serves Qwen3-30B-A3B traffic of 1 billion output tokens/month. That is about 5% of the 2 × 9.9B capacity. The cost is $12.7 per 1M output tokens. At 10B tokens/month it is $1.27. At 19.8B (both replicas saturated, but then there is no redundancy headroom) it is about $0.64.
- **Spheron's annual on-prem TCO converted per GPU-hour:** $236,650 ÷ (8 × 8,760) = $3.38 and $315,910 ÷ 70,080 = $4.51 per GPU-hour at 100% use. That is no cheaper than renting from a neocloud once staff is included.
- I did not source a "fully loaded" multiplier for salary (benefits, taxes, overhead). A common rule of thumb is 1.25–1.4× base, but treat that as unsourced.

### Gaps
- I found no source quantifying the cost of model upgrades (re-quantization, re-evaluation and re-benchmarking when Qwen ships a new version). It is engineering time inside the FTE estimate.
- I found no published figure for monitoring/observability tooling costs specific to LLM serving.
- The SOC 2 audit cost for a company self-hosting (as opposed to buying from a certified vendor) was not found.

---

## 6. Middle-ground options: serverless GPU, dedicated endpoints, and buying GPUs

### Takeaway
Serverless platforms let you pay only while a GPU is awake. An H100 costs $3.95/hr on Modal and up to $6.50/hr on Baseten, so you trade a 0–60% premium over raw neocloud rates for scale-to-zero. Managed dedicated endpoints cost $5.49/hr per H100 (Together) to $8.00/hr (Fireworks). Buying an H100 costs about $1.36/GPU-hour over 4 years at 24/7 use (before staff). It beats renting only above roughly 30–58% sustained utilization, depending on which rental price you compare against.

### Cited Findings
- **Serverless GPU hourly prices:**
  - Modal (per second): H100 $0.001097/s ($3.95/hr), H200 $0.001261/s ($4.54/hr), B200 $0.001736/s ($6.25/hr), A100 80GB $2.50/hr, L40S $1.95/hr, L4 $0.80/hr. Scales to zero after a 60 s default — [Modal pricing](https://modal.com/pricing).
  - Baseten (per minute): H100 $6.50/hr, H100 MIG 40GB $3.75, A100 $4.00, B200 $9.98, L4 $0.85 — [Baseten pricing](https://www.baseten.co/pricing/).
  - Replicate (per second): H100 $5.49/hr, L40S $3.51, A100 80GB $5.04. Private models are billed for setup and idle time — [ecorpit](https://ecorpit.com/ai-inference-platforms-modal-baseten-runpod-replicate-2026/).
  - RunPod Serverless flex H100: conflicting figures. ecorpit cites $4.79 from RunPod's page dated 8 Oct 2026 — [ecorpit](https://ecorpit.com/ai-inference-platforms-modal-baseten-runpod-replicate-2026/). RunPod's own guide, updated 24 Nov 2026, says $5.89/hr — [RunPod guide](https://www.runpod.io/articles/guides/top-serverless-gpu-clouds). L4-class $0.69–$0.75; L40S-class $1.75.
- **Dedicated endpoints:**
  - Together Dedicated Model Inference: H100 $5.49/hr, H200 $5.99, B200 $9.29, B300 $11.49 on-demand; reserved via sales. Billed per minute per ready replica, with no billing during cold start — [Together pricing](https://www.together.ai/pricing); [Together docs](https://docs.together.ai/docs/dedicated-endpoints/pricing).
  - Fireworks on-demand: H100 and H200 $8.00/hr, B200 $13.00, billed per GPU-second. Startup time is free. Deployments go idle and scale to zero after 1 hour by default. Reservations are typically for one year — [Fireworks pricing](https://fireworks.ai/pricing).
  - Together's H100 rate versus Fireworks' gives $3,952.80 against $5,760 for a month — [Devshot](https://devshot.co/blog/fireworks-ai-pricing).
- **Worked comparison from ecorpit:** Llama 3.3 70B on two H100s serving 2 million requests a month costs $3,927–$9,490/month on dedicated GPUs, against $2,288 on Together's per-token API — [ecorpit](https://ecorpit.com/ai-inference-platforms-modal-baseten-runpod-replicate-2026/).
- **Buying GPUs:**
  - An 8× H100 SXM server is listed at $289,000 (13 Oct 2026). Mercatus gives a range of $250,000–$320,000 and Gatewell $295,000–$320,000.
  - Owning one H100 costs $1.36 per GPU-hour at 24/7 over 4 years with no resale: hardware $1.03, colocation $0.27 (CBRE $196.25/kW-month), power $0.06. That excludes financing, networking, staff and downtime.
  - Buying beats renting only above 58% busy versus Vast ($2.34), 51% versus RunPod Community ($2.69), 34% versus RunPod Secure ($3.99), and 30% versus Lambda 8× ($4.59).
  - Per used hour, owning costs $5.44 at 25% busy, $2.72 at 50% and $1.81 at 75%.
  - Source: [joulemath](https://joulemath.com/gpu/rent-vs-buy-h100/) (12 Nov 2026)
- **Depreciation:** an H100 keeps 30–70% of its value over 3 years. For a 100-GPU fleet, that single assumption swings 3-year TCO by $1.7M ($4.0M to $5.7M) — [Mercatus](https://www.mercatus-ai.com/blog/100-h100-cluster-tco). An 8-GPU H100 HGX baseboard costs $140K–$180K, and the residual value could drop to 20–30% — [ClusterBid](https://clusterbid.com/blog/buying-vs-renting-gpu-servers-2026-3-year-tco-analysis).
- **Spheron's comparison:** at Spheron's 13 Apr 2026 rate ($2.90/hr), on-demand cloud was cheaper than on-prem (including staff) even at 100% utilization. Against AWS on-demand rates, on-prem breaks even at about 50–83% utilization — [Spheron](https://www.spheron.network/blog/llm-inference-on-premise-vs-cloud/). This is a vendor blog, and the rate is from April 2026.

### Inferences
- **Serverless vs a rented pod for a spiky workload:**
  - A pod at $4.39/hr running 24/7 costs $3,205/month (730 hr).
  - Modal at $3.95/hr only while awake is cheaper whenever the GPU is awake less than about 81% of the month ($3,205 ÷ $3.95 ÷ 730). That is before Modal's CPU and memory surcharge of about $0.89/hr.
  - So for traffic that is busy under about 60–70% of the time, serverless usually wins if cold starts (tens of seconds for a 27B–32B model) are acceptable.
- **Dedicated endpoints as a price ladder:** Together ($5.49) is about 25% above its own raw GPU-cluster rate ($3.99) and about 38% above it versus RunPod Secure at $3.99. The premium buys managed serving. Plug the same throughput numbers from Section 4 into these prices. For example, Qwen3-30B-A3B on Together DMI at $5.49 and 3,764 tok/s gives $5.49 ÷ 13.5504 = $0.405 per 1M output tokens at full load.
- **Ownership:** it only pays for steady, high-utilization (above ~50%) inference or batch pipelines. It also carries obsolescence risk now that B200/B300 are widely rentable.

### Gaps
- Exact Baseten, Fireworks or Together throughput numbers for these specific models on their dedicated hardware were not found.
- Reserved and committed prices for Together DMI, Fireworks and RunPod are "contact sales" and unpublished.
- I did not retrieve a November 2026 street price for a single PCIe H100, L40S or RTX 5090 purchase for small on-prem builds.
