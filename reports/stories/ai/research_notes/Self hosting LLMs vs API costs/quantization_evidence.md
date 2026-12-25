# Quantizing (fine-tuned) open-weight LLMs for production: accuracy retained vs serving cost saved (evidence as of Nov 2026)

Scope: 4B–32B open-weight models (Qwen3 / Qwen3.5 / Qwen3.8, Llama 3.x, Gemma 3) served with vLLM / SGLang / TensorRT-LLM. Every number below has a URL and a date. Cost formula used throughout (same as the sources use): **$ per 1M output tokens = GPU $/hour ÷ (output tokens/sec × 3,600) × 1,000,000.**

Source-quality notes for the writer: Red Hat / Neural Magic and NVIDIA sell quantization tooling or hardware; Spheron sells GPU rental; AIMultiple used community GPTQ checkpoints. The independent academic papers (Liu et al. 2025, the 2026 token-inflation paper, Mekala et al. EMNLP 2025, the Nov 2026 "Twice as Fast, Until It Isn't" review, the clinical study) are the best counterweight and are generally less rosy.

## 1. Large-scale accuracy-retention studies: what drops, by how much, on which tasks

### Takeaway
At 8 bits (FP8 or well-tuned INT8 W8A8) accuracy is essentially unchanged across every large study (≈99–100% recovery, typically <1 point). 4-bit weight-only (AWQ/GPTQ W4A16) and NVFP4 usually keep 95–99%, but losses grow on smaller models, hard multi-step reasoning, code, long inputs (≥64K) and non-English text; 3-bit and below is consistently "risky."

### Cited Findings
**Red Hat / Neural Magic "Give Me BF16 or Give Me Death" (500,000+ evals, Llama 3.1 8B/70B/405B; blog Oct 17 2024, paper ACL 2025)**
- FP8 (W8A8-FP) is "effectively lossless across all model scales"; well-tuned INT8 W8A8 loses 1–3%; INT4 weight-only (W4A16) "is more competitive than expected, rivaling 8-bit quantization." — [ACL 2025 paper](https://aclanthology.org/2025.acl-long.1304.pdf)
- Open LLM Leaderboard v1: 8-bit averages 99.75% recovery, W4A16-INT 99.36%; lowest single task was TruthfulQA at 96.88% for W4A16 on 8B. Leaderboard v2 (harder): ~99% average recovery, every model ≥96%. — [arXiv 2411.02355](https://arxiv.org/html/2411.02355v2)
- Lowest per-task recovery on meaningful tasks: FP8 98.44% (BBH, 70B), INT8 97.8% (MMLU-Pro, 405B), W4A16 ≥98% (IFEval, 8B). Authors conclude "for INT, quantizing activations is harder than quantizing weights." — [arXiv 2411.02355](https://arxiv.org/html/2411.02355v2)
- Real-world tasks (8B row of the paper's table): BF16 Arena-Hard 25.8 / HumanEval 67.3 / RULER 82.8; FP8 26.8 / 67.3 / 82.8; W4A16 24.0 / 67.1 / 81.1. Leaderboard-v2 recovery for 8B W4A16 was 96.1%. — [ACL 2025 paper](https://aclanthology.org/2025.acl-long.1304.pdf)
- Red Hat says the community's bad experiences came from "overly sensitive evaluations, models susceptible to the formatting of the chat template, and insufficient hyperparameter tuning in widely used quantization algorithms"; quantized models were tuned per model/scheme with SmoothQuant, GPTQ and/or round-to-nearest. — [Red Hat Developer, Oct 17 2024](https://developers.redhat.com/articles/2024/10/17/we-ran-over-half-million-evaluations-quantized-llms)
- Red Hat's Sept 2 2026 guide on its NVFP4 releases: 70B–235B models recover ~99% of BF16, ~30B models 97–99%, 7B–14B ~95–98%; "recovery gets better as models get bigger," and MoE models "hold up especially well." It also warns: "Naive quantization, where you round every number down and cross your fingers, does hurt." — [Red Hat Developer, Sep 2 2026](https://developers.redhat.com/articles/2026/09/02/llm-quantization-guide-how-to-do-it--and-how-it-helps)

**Model cards and vendor results**
- Qwen's official FP8 checkpoints use "fine-grained fp8 quantization with block size of 128, and its performance metrics are nearly identical to those of the original model," but the cards (e.g., Qwen3.5-35B-A3B-FP8, Qwen3.5-27B-GPTQ-Int4) reprint the BF16 benchmark table and publish **no BF16-vs-quantized delta**. — [HF Qwen3.5-35B-A3B-FP8](https://huggingface.co/Qwen/Qwen3.5-35B-A3B-FP8); [HF Qwen3.5-27B-GPTQ-Int4](https://huggingface.co/Qwen/Qwen3.5-27B-GPTQ-Int4)
- NVIDIA (Jun 24 2025): DeepSeek-R1-0528 quantized FP8→NVFP4 by PTQ shows "1% or less accuracy degradation" across seven evals; on AIME 2024 NVFP4 was 2% better. NVFP4 uses an E4M3 scale per 16-value micro-block plus an FP32 per-tensor scale. — [NVIDIA Technical Blog](https://developer.nvidia.com/blog/introducing-nvfp4-for-efficient-and-accurate-low-precision-inference/)
- Compiled public deltas for Qwen3-14B (review dated Oct–Nov 2026): Red Hat FP8-dynamic −0.34 MMLU / −1.44 GSM8K; Red Hat GPTQ W4A16 −0.91 MMLU / +3.94 GSM8K; Red Hat NVFP4 −1.63 MMLU / −0.45 GSM8K; Tencent AngelSlim AWQ-INT4 −1.22 MMLU / −4.17 GSM8K. Phi-4: FP8 0.00 MMLU, GPTQ W4A16 −0.43. Across 5 models, "every 8-bit delta is at most 0.77 points" on MMLU; INT4 costs 0.43–1.43 MMLU points and up to ~4 GSM8K points. — [arXiv 2611.04380, "Twice as Fast, Until It Isn't"](https://arxiv.org/html/2611.04380)
- Same review: "Many published accuracy deltas, including every HumanEval delta, lie within benchmark sampling noise" (HumanEval 1 SE ≈ 3.9 points; GSM8K 0.8–1.3; full MMLU 0.34–0.39). No source it surveyed reports standard errors. Two Qwen3-14B groups' BF16 GSM8K baselines differ by 20.77 points purely from harness settings. — [arXiv 2611.04380](https://arxiv.org/html/2611.04380)

**Independent measurements on the target model sizes**
- Qwen3.8-27B on 1× RTX PRO 6000 (Blackwell), vLLM 0.34.0, thinking off, measured Nov 23 2026: none of FP8, NVFP4 (unsloth) or INT4-AWQ lost a statistically significant amount vs BF16. GSM8K 96.1 (BF16) vs 96.2/96.2/96.1; MMLU-Pro subset 71.3 vs 72.0/71.4/71.4; MATH-500 78.4 vs 76.2/76.4/77.0 (largest drops, −2.2/−2.0/−1.4, inside ±2.4–2.8 two-SE bands); IFEval 81.7 vs 81.1/83.5/83.4. Authors warn: "Thinking was off… Long reasoning chains may expose 4-bit error that short answers hide." — [Spheron Research, Nov 24 2026](https://www.spheron.network/research/qwen38-27b-fp8-vs-nvfp4-vs-awq/)
- Qwen3-32B on 1× H100, vLLM 0.17 (Mar 2026): MMLU-Pro BF16 70.2 / FP8 69.6 / GPTQ-Int8 70.3 / GPTQ-Int4 68.6; HumanEval 39.0 / 39.0 / 37.2 / 31.1 (**−8 points at INT4**). Engineering (49.64→43.45) and law (43.05→40.60) were the most INT4-sensitive MMLU-Pro categories; math held (81.87→80.24). INT4 checkpoints were community-made (JunHowie). — [AIMultiple, updated Apr 15 2026](https://aimultiple.com/llm-quantization)
- Qwen3-8B on RTX 5090, TensorRT-LLM (Oct 2026): GSM8K strict 86.66 (BF16) / 86.43 (FP8) / 84.91 (NVFP4); NVFP4's 1.5–2.0-point drop is "a small, consistent drop, not a proven large one." Also flags an open TensorRT-LLM bug producing garbage NVFP4 output on some SM120 cards. — [ComputingForGeeks, Oct 2026](https://computingforgeeks.com/nvfp4-quantization-tensorrt-llm/)

**Reasoning models**
- Liu et al. ("Quantization Hurts Reasoning?", Apr 2025; DeepSeek-R1-Distill 1.5B–70B, QwQ-32B, Qwen3-8B on AIME/MATH-500/GPQA/LiveCodeBench): "lossless quantization can be achieved with W8A8 or W4A16," but "lower bit-widths introduce significant accuracy risks." 4-bit weights cost 2.1% (1.5B) and 0.4% (32B); 3-bit costs >7% (1.5B) and ~3% (32B). W8A8KV8 is <1 point drop for every model/task; W4A4KV4 costs even the 32B model 2.9%. — [arXiv 2504.04823](https://arxiv.org/html/2504.04823)
- Same paper, Qwen3-8B: 4-bit weight-only within 1.5%; 3-bit weights >13% average drop; 8-bit W8A8 "essentially lossless." Model size, model origin and task difficulty are "critical determinants." — [arXiv 2504.04823](https://arxiv.org/html/2504.04823)
- Token-inflation paper (Jun 2026 / EMNLP 2026; Qwen3-4B-Thinking-2507, Phi-4-Reasoning-Plus 14B, Qwen3-30B-A3B-Thinking): at INT4 most cells are negligible-to-small drops, but degradation concentrates on "harder, long-horizon tasks such as AIME25"; "Qwen3-4B suffers a large absolute drop on AIME25 under INT4." — [arXiv 2606.25519](https://arxiv.org/abs/2606.25519); [EMNLP 2026 PDF](https://aclanthology.org/2026.emnlp-main.2059.pdf)
- Earlier Qwen3 quantization study (May 2025, academic, non-chat zero-shot evals): 8-bit near lossless, but at 4 bits "all quantization methods exhibit noticeable performance degradation" (Qwen3-8B MMLU 74.7→69.3); even SmoothQuant W8A8 showed noticeable degradation. Note this study's methods/harness differ from Red Hat's tuned pipelines and conflicts with the 2026 measurements above. — [arXiv 2505.02214](https://arxiv.org/abs/2505.02214)

**Long context, multilingual**
- Mekala et al. (EMNLP 2025; Llama-3.1 8B/70B, Qwen-2.5 7B/32B/72B, inputs ≥64K): 8-bit drops ~0.8% on average; 4-bit methods "lead to substantial losses, especially for tasks involving long-context inputs (drops of up to 59%)," worse for non-English. Qwen-2.5 72B robust under BNB-nf4 while Llama-3.1 70B dropped 32% on the same task. — [ACL Anthology](https://aclanthology.org/2025.emnlp-main.479/)
- Same paper, multilingual: FP8 and GPTQ-int8 range +1.9% to −1.3%; AWQ-int4 −4.7% and BNB-nf4 −8.4% for low-resource languages; BNB-nf4 −14% for high-resource; English −2.1% to −4.6%. — [EMNLP 2025 PDF](https://aclanthology.org/2025.emnlp-main.479.pdf)
- Red Hat RULER test (Llama-3.1 8B/70B, 4K–128K): 99.2% (8B) and 98.6% (70B) average recovery; all formats >99.5% except W4A16 at 128K (85% for 8B, 88% for 70B), where the BF16 baseline itself scores <65. (URL is dated 2024/02/03 but tests Llama 3.1, released July 2024, so the URL date is likely wrong.) — [Red Hat Developer](https://developers.redhat.com/articles/2024/02/03/how-well-do-quantized-models-handle-long-context-tasks)

**Google Gemma QAT, Unsloth dynamic quants**
- Gemma 3 QAT (Apr 18 2025): ~5,000 QAT steps using the BF16 checkpoint's probabilities as targets, reducing the Q4_0 perplexity drop by 54%. Weights: 27B 54 GB→14.1 GB, 12B 24→6.6 GB, 4B 8→2.6 GB. — [Google Developers Blog](https://developers.googleblog.com/en/gemma-3-quantized-aware-trained-state-of-the-art-ai-to-consumer-gpus/)
- Unsloth's own MMLU-5-shot test of Gemma 3 27B: BF16 71.6%, Google QAT Q4 70.64% (17.2 GB), Unsloth dynamic Q4_K_XL from BF16 71.47% (15.64 GB); Q3_K_XL 70.87%, IQ2_XXS 59.20%. Vendor-run benchmark. — [Unsloth on r/LocalLLaMA, Apr 25 2025](https://www.reddit.com/r/LocalLLaMA/comments/1k71mab/unsloth_dynamic_v20_ggufs_llama_4_bug_fixes_kl/); [Unsloth blog](https://unsloth.ai/blog/dynamic-v2)
- Unsloth notes "using text only calibration datasets is not effective for instruct models" and that Wikipedia-calibrated imatrix quants overfit Wikipedia-based KL/perplexity tests. — [Unsloth Dynamic v2.0 blog, Apr 24 2025](https://unsloth.ai/blog/dynamic-v2)

### Inferences
- "Quantize properly" really has a data-backed hierarchy: FP8 ≈ free; well-calibrated W4A16/NVFP4 ≈ 1–2 points on general benchmarks; anything ≤3-bit or naive round-to-nearest is where the horror stories live.
- Code generation, long-horizon reasoning, long (≥64K) inputs, non-English and small (≤8B) models are the consistent weak spots for 4-bit — exactly the profile of legal/medical document work, so 4-bit claims from general benchmarks should not be assumed to transfer.
- Much of the "it's lossless" vs "it's broken" disagreement is evaluation noise and harness differences (2611.04380): a 2-point delta on a 164-question benchmark is not evidence either way.

### Gaps
- No official Qwen (3, 3.5, 3.8) BF16-vs-FP8/AWQ/GPTQ delta table was found; Qwen only asserts "nearly identical."
- No large, standard-error-reported study of 4-bit on Qwen3.5/3.8 *with thinking on*.
- No Gemma 3 QAT downstream-task numbers from Google beyond perplexity (only Unsloth's MMLU check).

## 2. The ContractEval result (Qwen3-8B thinking 0.540 → 0.307 F1): typical or not, and why?

### Takeaway
The drop is real in the paper but is not typical of FP8 elsewhere: it is a single-run, one-model result on an unusually fragile setup (thinking mode + very long contracts + strict span-matching F1), and FP8 without thinking lost far less (0.530→0.491). It fits a broader pattern that quantization error compounds in long reasoning chains, but the magnitude for FP8 is an outlier versus every large FP8 study.

### Cited Findings
- Exact numbers (CUAD contracts, F1): Qwen3-8B BF16 0.530 (non-thinking) / 0.540 (thinking); Qwen3-8B-FP8 0.491 / **0.307**; Qwen3-8B-AWQ 0.475 / **0.187**. So the AWQ thinking drop is larger than FP8's. — [arXiv 2508.03080](https://arxiv.org/html/2508.03080)
- Thinking mode itself is unstable on this task: Qwen3-4B 0.411→0.075 and Qwen3-14B 0.473→0.387 F1 when thinking is turned on (BF16). Authors: thinking "improves output effectiveness, … but simultaneously reduces correctness," likely from over-explaining or including irrelevant clauses. — [arXiv 2508.03080 PDF](https://arxiv.org/pdf/2508.03080v1.pdf)
- In the quantized-thinking rows, Jaccard similarity did not fall (BF16-thinking 0.391 vs FP8-thinking 0.399 vs AWQ-thinking 0.374) and the "no related clause" false rate stayed similar (0.110 / 0.105 / 0.125), while F1 collapsed. TP requires the prediction to "fully cover the labeled span." — [arXiv 2508.03080](https://arxiv.org/html/2508.03080)
- Contracts run 0.6k–301k characters; only models with ≥128k-token context were admitted. — [arXiv 2508.03080](https://arxiv.org/html/2508.03080)
- Authors' conclusion: FP8 "results in a slight performance drop. However, when combined with thinking mode, quantized models exhibited more obvious degradation… its harms to performance are more evident in reasoning models." The paper reports no repeated runs, sampling settings or error bars in the sections retrieved. — [arXiv 2508.03080 PDF](https://arxiv.org/pdf/2508.03080v1.pdf)
- Contrast: Liu et al. measured Qwen3-8B (thinking, math/code/science) with W8A8 "essentially lossless" and 4-bit weight-only within 1.5%. — [arXiv 2504.04823](https://arxiv.org/html/2504.04823)
- Mechanism evidence: quantized reasoning models "often generate longer chains of thought," with "more intermediate steps and greater semantic repetition"; degradation concentrates where "small perturbations can compound over many reasoning steps." — [arXiv 2606.25519](https://arxiv.org/abs/2606.25519)
- Long input amplifies 4-bit damage (up to 59% drops at ≥64K). — [Mekala et al., EMNLP 2025](https://aclanthology.org/2025.emnlp-main.479/)

### Inferences
- Likely explanation (inference, not tested by the authors): three fragility factors stack — long legal inputs, long thinking traces where small numeric errors compound and alter the answer, and an all-or-nothing span metric. Unchanged Jaccard plus collapsed F1 suggests the quantized-thinking model still found roughly the right region but stopped covering the exact span, which a strict F1 punishes heavily.
- The 0.540 baseline is itself the one case where thinking helped; given thinking hurt 4B and 14B, a single-run 8B thinking score is noisy, so part of the gap may be variance.
- Fair framing for the video: ContractEval is a credible warning that **thinking-mode + long-document + quantization must be evaluated on your own task**, not proof that FP8 typically halves accuracy.

### Gaps
- No replication of ContractEval with multiple seeds, a non-thinking FP8 KV cache variant, or a domain-calibrated quant was found.
- The paper does not state sampling temperature, max thinking tokens, or whether thinking traces were truncated at long contexts (not found in retrieved text).

## 3. Quantizing a fine-tuned model: QLoRA, merging, domain calibration, quantization-aware fine-tuning

### Takeaway
Quantizing after fine-tuning works if you merge in BF16 and re-quantize with a calibrated method (GPTQ/AWQ/FP8) using data that looks like your task, or train quantization-aware; naive merging into a 4-bit grid can silently wipe out most of the fine-tune. Domain calibration usually helps but can backfire, so it must be validated per task.

### Cited Findings
- Scale-QLoRA paper (Sept 2026): naive round-to-nearest merging of a LoRA into a native 4-bit (NVFP4/MXFP4) checkpoint "deletes the adaptation, by up to 39 pp." Llama-3.1-8B NVFP4 on Banking77: base 49.2 → fine-tuned 93.7 → naive-merged 55.6 (−37.35 pp); CLINC150 97.6 → 68.4 (−29.30 pp); Qwen3-30B-A3B NVFP4 Banking77 93.9 → 69.5 (−23.28). Merge-aware QAT-LoRA and Scale-QLoRA were lossless (|Δ| ≤ 0.2 pp). — [arXiv 2609.04526](https://arxiv.org/abs/2609.04526)
- QA-LoRA (ICLR 2024): after QLoRA, merged weights are back in FP16; "one can perform post-training quantization (PTQ) upon W′, but this strategy can cause a significant loss in accuracy especially when the bit width is low." QA-LoRA makes adapter and quantized weights merge "without loss of accuracy." — [ICLR 2024 paper](https://proceedings.iclr.cc/paper_files/paper/2024/file/e6c2e85db1f1039177c4495ccd399ac4-Paper-Conference.pdf)
- Practitioner guidance: an adapter trained against dequant(Q(W)) differs from W by the quantization error; for 4-bit deployment, "merge into bf16 first and then quantize the merged model with … GPTQ, AWQ or GGUF… That is a second quantization with its own error, so evaluate after it as well." — [Belgavi.AI Lab](https://aicassindra.com/blogs/quantization/qlora_finetuning_explained.html); see also [Kaitchup, "Don't Merge Your LoRA Adapter Into a 4-bit LLM"](https://kaitchup.substack.com/p/dont-merge-your-lora-adapter-into)
- Calibration-data study (Oct 2025, GPTQ/AWQ 4-bit on LLaMA3-8B, Qwen2.5-7B): subject-matched calibration "boosts mathematical performance by 5.92 percentage points" (MathQA) and code by 7.49 points (CodeQA); returns diminish beyond 64–128 samples; longer sequences help; matching calibration language to deployment language "is crucial." — [arXiv 2510.10618](https://arxiv.org/abs/2510.10618)
- Liu et al.: switching GPTQ calibration from WikiText2 to reasoning data (Numina-Math-1.5) gave +9.8% average accuracy on a reasoning model; calibration domain affects GPTQ but not AWQ and the other methods much, so they recommend AWQ as "more robust to the choice of calibration data." — [arXiv 2504.04823](https://arxiv.org/html/2504.04823)
- Clinical study (Sept 2026, five 7–8B models, GPTQ with WikiText-2 calibration): INT8 "universally safe (maximum degradation −1.9%)"; INT4 is model-dependent: clinically fine-tuned BioMistral-7B lost 19.7% on MedMCQA, "indicating that clinical fine-tuning does not confer compression robustness"; Qwen2.5-7B lost 26.8% on HealthBench emergency-risk; safety refusal dropped 17.8–28.3% for some models. — [arXiv 2609.22216](https://arxiv.org/abs/2609.22216)
- Same study, domain calibration with MedQA samples: BioMistral MedMCQA went from −19.7% to +10.3% and Qwen2.5-7B from −1.7% to +3.0%, but Llama-3.1-8B MedQA worsened from −0.4% to −49.6%, and Med42-8B MedQA collapsed −56.4%. QLoRA recovery showed the same trade-off: "recovery strategies require task-specific validation." — [arXiv 2609.22216](https://arxiv.org/abs/2609.22216)
- Biomedical NLP study (Sept 2025, 12 models incl. domain-tuned 70Bs): quantization cut GPU memory up to 75% "while preserving model performance," but HuatuoGPT-o1-70B and Llama3-Med42-70B "show substantial performance degradation when quantized to 8 bits" in some cases. — [arXiv 2509.04534](https://arxiv.org/html/2509.04534)
- Gemma 3 tech report: QAT checkpoints were produced by fine-tuning ~5,000 steps with the unquantized model's probabilities as targets, with data adapted "to match the pre-training and post-training distributions." — [arXiv 2503.19786](https://arxiv.org/html/2503.19786)
- Token-inflation paper: prompting/decoding tricks gave "inconsistent" fixes, while QAT "is a more promising direction for reducing both accuracy degradation and reasoning-token inflation." — [arXiv 2606.25519](https://arxiv.org/abs/2606.25519)

### Inferences
- The safe pipeline for a fine-tuned model is: fine-tune (LoRA/QLoRA) → merge into BF16 weights → quantize with FP8, or GPTQ/AWQ calibrated on a few hundred samples of your own task in chat-template format → re-run the task eval. For 4-bit native formats, use merge-aware QAT rather than naive merge.
- Domain calibration is a real lever (+6 to +10 points in controlled studies) but the clinical paper shows it can trade one benchmark for another; it is not a guarantee.

### Gaps
- No legal-domain calibration study was found (only math/code/medical).
- No published study quantizing a fine-tuned Qwen3.5/3.8 model and reporting domain-task retention.

## 4. Cost/throughput gains and $/1M tokens; does INT4 fit 27–32B on one cheaper GPU?

### Takeaway
Quantization cuts serving cost by roughly 1.5–3× at full load and up to ~7× when you must meet a per-user latency target, mainly because smaller weights free memory for more concurrent users. The gain depends on load: 4-bit weight-only wins at small batch but can disappear at large batch, where FP8 and NVFP4 (on Blackwell) win. INT4 is what makes a 27–32B model fit on one 24–48 GB card.

### Cited Findings
**Measured $ per 1M tokens (with arithmetic)**
- Qwen3.8-27B, 1× RTX PRO 6000 96 GB at $2.405/h, vLLM, 1,024 in / 512 out, target 20 tok/s/user and first-token p95 <2 s (Nov 23 2026) — [Spheron Research](https://www.spheron.network/research/qwen38-27b-fp8-vs-nvfp4-vs-awq/):
  - BF16 meets target only at 4 users, 101 tok/s → 2.405 ÷ (101 × 3,600) × 10⁶ = **$6.61/M** (source: $6.62).
  - FP8 at 16 users, 553 tok/s → 2.405 ÷ 1,990,800 × 10⁶ = **$1.21/M**.
  - NVFP4 at 16 users, 700 tok/s → 2.405 ÷ 2,520,000 × 10⁶ = **$0.95/M** → 6.62 ÷ 0.95 ≈ **6.9× cheaper than BF16**.
  - INT4-AWQ fails the first-token target at 16 users (p95 2.53 s), so at 4 users / 233 tok/s → **$2.87/M**.
  - Unconstrained peak (128 users): BF16 1,052 tok/s → $0.64/M; FP8 1,567 → $0.43/M; NVFP4 1,876 → 2.405 ÷ 6,753,600 × 10⁶ = **$0.36/M**; AWQ 1,292 → $0.52/M. At peak, NVFP4 is only 0.64 ÷ 0.36 ≈ **1.8× cheaper** than BF16.
  - Single user: BF16 26.5, FP8 45.8, NVFP4 59.5, AWQ 69.4 tok/s.
- Qwen3-32B, 1× H100 SXM at $2.69/h (RunPod), batch size 1 (Mar 2026) — [AIMultiple](https://aimultiple.com/llm-quantization):
  - BF16 26 tok/s → 2.69 ÷ (26 × 3,600) × 10⁶ = **$28.74/M**; FP8 37.9 → $19.74/M; GPTQ-Int4 69.9 → 2.69 ÷ 251,640 × 10⁶ = **$10.69/M** (2.7× cheaper).
  - Memory: weights 61 GB (BF16) / 32 GB (FP8) / 18.1 GB (INT4); KV cache left 4.4 / 33.4 / 47.3 GB; max users at 4K context 4 / 33 / 47 — "a 12x increase in serving capacity from the same GPU."

**Throughput multipliers (vendor and academic)**
- Red Hat (Oct 2024): W8A8 ≈2× smaller and ~1.8× faster in multi-request serving; W4A16 ≈3.5× smaller and ~2.4× faster single-stream. — [Red Hat Developer](https://developers.redhat.com/articles/2024/10/17/we-ran-over-half-million-evaluations-quantized-llms)
- Paper version: for 8B and 70B, W4A16 "reduces cost per query by 2–3× and improves latency by 1.5–2.5×" in synchronous serving; 405B on 4 GPUs instead of 16; W8A8 gives the highest throughput for asynchronous/batch serving. — [arXiv 2411.02355](https://arxiv.org/html/2411.02355)
- Red Hat (Sept 2026): Llama 3 70B on 2× H100, FP16 vs FP8 W8A8, RAG workload ~1,024 in/128 out: input throughput 158 → 474 tok/s (3×), time to first token under load >30,000 ms → ~4,800 ms. — [Red Hat Developer](https://developers.redhat.com/articles/2026/09/02/llm-quantization-guide-how-to-do-it--and-how-it-helps)
- Review of public 9–20B timings (Nov 2026): at batch 1, INT4 is 1.35–2.12× faster (Qwen2.5-14B AWQ 2.00×, GPTQ-Int4 2.12× on A100); on H20 Qwen3-14B FP8 2.06× and AWQ 2.05×; at batch 256 Gemma 3 12B INT4 gains only **1.02×** because large batches are compute-bound and W4A16 still computes in 16-bit. On long prompts FP8 beats AWQ (1.68× vs 1.42×). On Ampere, FP8 runs weight-only. — [arXiv 2611.04380](https://arxiv.org/html/2611.04380)
- Qwen3-8B on RTX 5090, TensorRT-LLM (Oct 2026): weights 15.31 GiB (BF16) / 8.84 (FP8) / 6.02 (NVFP4); KV capacity 78,752 / 232,928 / 265,280 tokens; trtllm-bench output 1,809 / 3,310 / 4,494 tok/s (FP8 1.83×, NVFP4 2.48× BF16). — [ComputingForGeeks](https://computingforgeeks.com/nvfp4-quantization-tensorrt-llm/)
- NVIDIA TensorRT-LLM perf tables (2026): Llama 3.3 70B at 1000/1000 tokens, B200 FP4 on 1 GPU 6,920 tok/s/GPU vs H200 FP8 on 2 GPUs 2,587 tok/s/GPU (mixes hardware generation and format). — [TensorRT-LLM perf overview](https://nvidia.github.io/TensorRT-LLM/latest/developer-guide/perf-overview.html)
- Same-GPU format comparison: Lambda B200, Llama-2-70B, 1 GPU, 128/128: FP8 7,214 vs NVFP4 11,717 tok/s/GPU (1.62×); at 128/4096 no NVFP4 gain (94,886 vs 94,701). — [LambdaLabsML b200-benchmarks](https://github.com/LambdaLabsML/b200-benchmarks)
- Blackwell Ultra peak dense NVFP4 is "up to 15 petaFLOPS—3x that of FP8." — [NVIDIA Technical Blog](https://developer.nvidia.com/blog/3-ways-nvfp4-accelerates-ai-training-and-inference/)
- Hidden cost for reasoning models: Qwen3-4B BBH took 285 s in BF16 vs 292 s at INT4 despite Marlin's 1.2–1.4× per-token speedup, because INT4 makes the model think longer; INT3 AWQ inflated reasoning tokens by 276% on Qwen3-4B. — [arXiv 2606.25519](https://arxiv.org/abs/2606.25519)

**Fitting 27–32B models on one cheaper GPU**
- Gemma 3 27B: BF16 54 GB weights; int4 14.1 GB; with KV at 32K context: BF16 72.7 GB, int4 32.8 GB, SFP8 46.1 GB. — [Gemma 3 Technical Report](https://arxiv.org/html/2503.19786)
- Google: Gemma 3 27B int4 "fits comfortably on a single desktop NVIDIA RTX 3090 (24GB VRAM)." — [Google Developers Blog](https://developers.googleblog.com/en/gemma-3-quantized-aware-trained-state-of-the-art-ai-to-consumer-gpus/)
- A production RAG shoot-out on AWS EKS with vLLM: Gemma-3-27B (~54 GB BF16) and Qwen3-32B (~64 GB BF16) "exceed" an L40S 48 GB; running them required INT4 GPTQ/AWQ (~14 GB / ~16 GB) on g6e.xlarge (1× L40S, ~$1.86/h); L4 24 GB g6.xlarge ~$0.98/h. "Quantization … is not optional but a prerequisite" for mid-tier models. — [hanasobi/systematic-rag (German)](https://github.com/hanasobi/systematic-rag/blob/main/docs/PHASE7_LLM_SHOOTOUT_DE.md)
- Qwen3-32B INT4 weights 18.1 GB on H100 (measured). — [AIMultiple](https://aimultiple.com/llm-quantization)

### Inferences
- Fit arithmetic: on an RTX 5090 (32 GB), a 32B INT4 model (~18 GB weights) leaves ~12–13 GB for KV cache; on an L4 (24 GB), a 27B INT4 model (14.1 GB) leaves <10 GB, which by Gemma's own numbers (32.8 GB total at 32K context) is not enough for one 32K-token request in a 16-bit KV cache. So L4 + 27–32B is "loads, but only short contexts and a few users." L40S 48 GB + INT4 32B is the realistic single-card option.
- Illustrative effect of the L40S option (assumption-based, not measured): an L40S at $1.86/h needs ~517 output tok/s to hit $1/M (1.86 ÷ (517 × 3,600) × 10⁶ ≈ 1.00). No verified L40S throughput figure for a 32B INT4 model was found, so do not quote a measured $/M for L40S.
- For the thesis: the honest headline range is "~2–3× cheaper at full load, up to ~7× under latency targets," not a blanket 4× from "4-bit = 4× smaller."

### Gaps
- No verified, same-stack vLLM throughput for a 27–32B INT4 model on L40S, L4 or RTX 5090 (a GitHub benchmark of Qwen3-32B FP8 vs AWQ vs GPTQ was found but did not name the GPU, so it was excluded).
- No H100-vs-H200 same-model FP8-vs-INT4 cost table at production concurrency for 4B–32B dense models beyond the sources above.

## 5. KV-cache quantization (FP8 KV) for long legal/medical documents

### Takeaway
FP8 KV cache halves KV memory (≈2× more tokens or users) with ≈0–3% accuracy loss in 2026 vLLM tests up to 128K–1M tokens. But it has failed badly when kernels were buggy, and 3-bit KV is risky, so long-document workloads must be re-tested after enabling it.

### Cited Findings
- vLLM (Apr 22 2026): `--kv-cache-dtype fp8` "halves the memory per cached token." With uncalibrated scales (worst case): Llama-3.3-70B recovers 97–98% of baseline AUC at 128K on openai/mrcr; Qwen3-30B-A3B-Instruct ~94% (BF16 model) to ~98% (FP8 model) at 256K; Qwen3.5-27B "fully recovers the aggregated AUC@1M." Reasoning: Qwen3-30B-A3B-Thinking at most 1–2 points loss (lowest 97% on GPQA-Diamond); Qwen3.5-27B ≤0.7 points (lowest 99% on AIME25). — [vLLM Blog](https://vllm.ai/blog/2026-04-22-fp8-kvcache)
- "Done wrong" example from the same post: on Hopper, the FP8 Flash Attention 3 kernel had an accumulation-precision bug; on 128K needle-in-a-haystack, accuracy "dropped from 91% (BF16 baseline) to just 13%" until fixed with two-level accumulation. Kimi-K2.5 on FlashMLA showed a systematic drop with uncalibrated scales; vLLM advises calibrating "if uncalibrated accuracy drops below 95% on your workload." — [vLLM Blog](https://vllm.ai/blog/2026-04-22-fp8-kvcache)
- Throughput: Llama-3.1-8B, 150 requests at concurrency 8 with ~20K in / ~2K out: FP8 KV gives 14.9% more output throughput and 14.8% lower median inter-token latency; gpt-oss-20b only +4.8% because of sliding-window layers. Two-level accumulation adds ~1.6× time to first token at long contexts for head_dim=256 models. — [vLLM Blog](https://vllm.ai/blog/2026-04-22-fp8-kvcache)
- Qwen3.8-27B: FP8 KV had "no measurable effect at 8k and 32k context" (GSM8K 96.1 vs 96.2; needle 100%), but the authors note their needle test was too easy: "treat this as 'no loss found', not 'no loss'." — [Spheron Research](https://www.spheron.network/research/qwen38-27b-fp8-vs-nvfp4-vs-awq/)
- Capacity: Qwen3-8B on RTX 5090 KV capacity rose from 78,752 tokens (BF16 weights+KV) to 232,928 (FP8 weights+KV) and 265,280 (NVFP4 weights, FP8 KV). — [ComputingForGeeks](https://computingforgeeks.com/nvfp4-quantization-tensorrt-llm/)
- NVIDIA NVFP4 KV cache: <1% accuracy loss vs BF16/FP8 on LiveCodeBench, MMLU-Pro, MBPP and RULER 64K. — [NVIDIA Technical Blog](https://developer.nvidia.com/blog/optimizing-inference-for-long-context-and-large-batch-sizes-with-nvfp4-kv-cache/)
- Liu et al.: 4-bit KV cache is lossless on 14B/32B reasoning models even with >10K-token outputs; 3-bit KV costs >5% for small models and >2% for large. — [arXiv 2504.04823](https://arxiv.org/html/2504.04823)
- Red Hat's own long-context paper did not evaluate KV-cache quantization. — [Red Hat Developer](https://developers.redhat.com/articles/2024/02/03/how-well-do-quantized-models-handle-long-context-tasks)

### Inferences
- For 50–150-page contracts or medical records, FP8 KV is the main lever that turns "one long document per GPU" into "several concurrently"; combined with 4-bit or FP8 weights it is where most of the capacity gain comes from.
- Synthetic needle tests saturate at 100%; legal/medical teams need a harder long-document eval (real multi-clause extraction) to detect KV-cache losses.

### Gaps
- No legal- or medical-specific study of FP8 KV cache accuracy was found.

## 6. What "quantizing wrongly" looks like, and how practitioners avoid it

### Takeaway
The failure cases are consistent across sources: too few bits (≤3-bit, or 4-bit on small models doing hard reasoning), naive rounding or generic WikiText calibration for instruct/reasoning models, naive LoRA merges into 4-bit grids, buggy kernels on new hardware, and judging quality by perplexity or easy benchmarks. The fix is a checklist, not a format.

### Cited Findings (failure modes, with magnitudes)
- Naive LoRA merge into NVFP4: −37 pp (Banking77), essentially erasing the fine-tune. — [arXiv 2609.04526](https://arxiv.org/abs/2609.04526)
- FP8 KV kernel bug on Hopper: 128K needle accuracy 91% → 13%. — [vLLM Blog, Apr 2026](https://vllm.ai/blog/2026-04-22-fp8-kvcache)
- Generic (WikiText) calibration with GPTQ on a reasoning model costs ~9.8 points vs reasoning-data calibration. — [arXiv 2504.04823](https://arxiv.org/html/2504.04823)
- 3-bit weights: Qwen3-8B >13% average drop; 4B-class reasoning models' reasoning tokens inflate by 276–292% at INT3. — [arXiv 2504.04823](https://arxiv.org/html/2504.04823); [arXiv 2606.25519](https://arxiv.org/abs/2606.25519)
- Generic-calibrated GPTQ-INT4 on clinical 7–8B models: up to −19.7% MedMCQA, −26.8% HealthBench emergency subset, −28.3% safety refusals. — [arXiv 2609.22216](https://arxiv.org/abs/2609.22216)
- 4-bit on ≥64K inputs: up to −59%; worse outside English. — [EMNLP 2025](https://aclanthology.org/2025.emnlp-main.479/)
- INT4 on code: Qwen3-32B HumanEval −8 points. — [AIMultiple](https://aimultiple.com/llm-quantization)
- NVFP4 garbage-output bug report on some SM120 consumer Blackwell cards: "Run an accuracy check on your own card before trusting any benchmark." — [ComputingForGeeks](https://computingforgeeks.com/nvfp4-quantization-tensorrt-llm/)
- Wrong evaluation as a failure mode: chat-template formatting and "overly sensitive evaluations" explained many community complaints (Red Hat); Unsloth found naive MMLU implementations can score Llama 3.1 8B at 35% instead of ~68%. — [Red Hat Developer](https://developers.redhat.com/articles/2024/10/17/we-ran-over-half-million-evaluations-quantized-llms); [Unsloth blog](https://unsloth.ai/blog/dynamic-v2)

### Cited Findings (what "done right" means, per sources)
- Recommendations from the reasoning study: "8-bit quantization for weights, activation, and KV cache, which is lossless across various LLM sizes and reasoning tasks"; AWQ for weight-only, FlatQuant for 4-bit weight+activation; 4-bit KV acceptable on large models. — [arXiv 2504.04823](https://arxiv.org/html/2504.04823)
- Red Hat: use calibrated GPTQ/AWQ/SmoothQuant (via LLM Compressor), exclude embeddings and LM head, W8A8 is "the production default" on Hopper+, W4A16 when fitting onto one card; "validate your accuracy against real benchmarks." — [Red Hat Developer, Sep 2026](https://developers.redhat.com/articles/2026/09/02/llm-quantization-guide-how-to-do-it--and-how-it-helps)
- Calibration: 64–128 samples, long sequences, in the deployment language and domain, mixed difficulty. — [arXiv 2510.10618](https://arxiv.org/abs/2510.10618)
- Clinical: "INT8 is broadly safe for clinical deployment, while INT4 safety must be assessed per-model and per-task." — [arXiv 2609.22216](https://arxiv.org/abs/2609.22216)
- Reporting checklist: same checkpoint for timing and accuracy, engine flags, GPU, workload shape, same-stack BF16 baseline, harness/chat template/reasoning mode with n and standard errors, calibration data disjoint from eval sets. — [arXiv 2611.04380](https://arxiv.org/html/2611.04380)
- Measure end-to-end tokens, not just tokens/sec, for thinking models (token inflation). — [arXiv 2606.25519](https://arxiv.org/abs/2606.25519)

### Inferences
- A defensible "quantize properly" definition for the video: (1) start at FP8 weights+activations and FP8 KV on Hopper/Blackwell; (2) go to 4-bit (AWQ/GPTQ W4A16, or NVFP4 on Blackwell) only for ≥14B models or when you need to fit a smaller GPU, calibrated on your own task data in chat format; (3) keep thinking-mode, long-document and safety-critical workloads at 8-bit unless your own eval shows 4-bit holds; (4) never go ≤3-bit for production; (5) merge LoRA in BF16 then quantize, or use QAT; (6) re-run your own task eval with multiple seeds and error bars, plus reasoning-token counts.
- The thesis holds with a qualifier: quantization "done right" saves 2–7× on serving with ≈0–2 points lost on most tasks, but the ContractEval, clinical and long-context evidence shows "done right" must include task-specific validation, especially for legal/medical long-document and thinking workloads.

### Gaps
- No public head-to-head of the same fine-tuned legal model across BF16/FP8/AWQ/NVFP4 with domain calibration was found; this is the key experiment the thesis implicitly relies on.
