# Architecture internals: Gemma 4 (26B-A4B and family) vs Qwen4-35B-A3B, from the released files

Research date: 2026-12-13. Provenance tags used throughout:
- **[FILE]** read directly from an official released file (config.json, safetensors headers via HTTP range requests, HF API metadata, tokenizer.json, transformers source).
- **[COMPUTED]** my own arithmetic from [FILE] values (method shown).
- **[REPORT]/[CARD]/[BLOG]** quoted or paraphrased from a technical report, model card or blog.
- **[Q4-NOTES]** reused from the earlier Qwen4 research file `research_notes/Qwen4 launch claims vs reality/model_internals.md` (dated 2026-12-10), which itself read the official Qwen config, index and shard headers.

Method: for Gemma 4 I downloaded `config.json`, the HF API metadata (`?blobs=true`), and the JSON headers of every safetensors shard (first 8 bytes + header only, no weights) for `google/gemma-4-26B-A4B-it`, `-31B-it`, `-12B-it`, `-E4B-it`, `-E2B-it` and `-26B-A4B-it-assistant`. I then summed tensor shapes by component. Each header sum matches HF's own safetensors total (26B-A4B: 25,805,936,206 in both; 31B: 31,273,088,876 in both). Scratch files are in /private/tmp/claude-501/s/781844106458/scratchpad/gemma4_dl/.

Gemma 4 model of closest class: **gemma-4-26B-A4B** (MoE, about 3.8B active, image+text in, 256K context). **gemma-4-31B** (dense) is the family's quality ceiling. Timeline caveat: Gemma 4 launched 2 Apr 2026 ([BLOG](https://blog.google/innovation-and-ai/technology/developers-tools/gemma-4/)) and Qwen4-35B-A3B on 3 Dec 2026 ([Q4-NOTES]). Gemma 4 is therefore about 8 months older.

---

## 1. Side-by-side: Gemma 4 26B-A4B vs Qwen4-35B-A3B (the "open the box" table)

### Takeaway
On paper the two are about the same size: roughly 3.8B active parameters each under HF/Google counting, top-8 routing, and a vision ViT of similar shape. Inside, they are built very differently. Gemma is a "classic" transformer: 30 layers, wider (2816), every layer softmax attention, 5 sliding-window layers (1024 tokens) per 1 global layer, 128 experts plus a dense MLP that is always on. Qwen4 is a hybrid: 40 layers, narrower (2048), 3 of every 4 layers linear attention (Gated DeltaNet), every 4th layer sparse attention with a top-2048-token indexer, 256 experts + 1 shared, and a 20.5B-parameter hashed n-gram lookup table bolted on. Qwen4's total parameter count is 2.2x Gemma's (56.8B vs 25.8B), but per-token compute is about the same.

### Cited Findings

| Field | Gemma 4 26B-A4B-it | Qwen4-35B-A3B | Tag / source |
|---|---|---|---|
| architectures / model_type | `Gemma4ForConditionalGeneration` / `gemma4` (text `gemma4_text`) | `Qwen4MoeForConditionalGeneration` / `qwen4_moe` | [FILE] [G26 config](https://huggingface.co/google/gemma-4-26B-A4B-it/blob/main/config.json); [Q4-NOTES] [Q4 config](https://huggingface.co/Qwen/Qwen4-35B-A3B/blob/main/config.json) |
| transformers_version in config | 5.5.0.dev0 | 5.26.0.dev0 | [FILE] both configs |
| num_hidden_layers | 30 | 40 | [FILE] |
| hidden_size | 2816 | 2048 | [FILE] |
| Layer pattern | 5 × (5 sliding_attention → 1 full_attention); full layers at indices 5, 11, 17, 23, 29, so the last layer is global | 10 × (3 Gated DeltaNet → 1 Qwen Sparse Attention) | [FILE] `layer_types`; [Q4-NOTES] |
| Local/linear attention | Sliding window 1024 tokens; 16 Q heads, 8 KV heads (GQA 2:1), head_dim 256; RoPE theta 10,000 | Gated DeltaNet (linear, constant-size state): 32 V heads, 16 QK heads, head dim 128, conv kernel 4 | [FILE] G26 config; [Q4-NOTES] |
| Global/full attention | 16 Q heads, **2 KV heads (GQA 8:1), head_dim 512**, `attention_k_eq_v: true` (keys reused as values; the global layers have no `v_proj` tensor), p-RoPE (`rope_type: proportional`, `partial_rotary_factor 0.25`, theta 1,000,000) | 16 Q, 2 KV heads, head dim 256, partial rotary 0.25 (64 dims), theta 10,000,000; QSA indexer (4 heads, 1 KV head, dim 128, compress ratio 4, budget 2048 tokens), sigmoid output gate | [FILE] G26 config + header (layer 5 `k_proj` [1024, 2816], no `v_proj`); [Q4-NOTES] |
| MoE | 128 experts, top-8, expert FFN width 704 (`moe_intermediate_size`), **plus a dense GeGLU MLP of width 2112 in every layer** (the card's "1 shared") | 256 experts, 8 routed + 1 shared, expert width 512, shared width 512 | [FILE] G26 config + header (`experts.gate_up_proj` [128, 1408, 2816], `mlp.gate_proj` [2112, 2816]); [CARD] "8 active / 128 total and 1 shared" [G26 card](https://huggingface.co/google/gemma-4-26B-A4B-it); [Q4-NOTES] |
| Router | softmax over all 128 → top-8 → renormalize → multiply by learned `per_expert_scale` | (not re-examined) | [FILE] [transformers modeling_gemma4.py](https://github.com/huggingface/transformers/blob/main/src/transformers/models/gemma4/modeling_gemma4.py) `Gemma4TextRouter` |
| Activation | `gelu_pytorch_tanh` | (SwiGLU-style, not re-examined) | [FILE] |
| vocab_size | 262,144 | 248,320 (padded; 248,077 entries in tokenizer-compat) | [FILE] both configs / tokenizer.json |
| tie_word_embeddings | true (embedding doubles as LM head) | false (separate LM head) | [FILE] |
| Logit soft-capping | `final_logit_softcapping: 30.0` | none listed | [FILE] |
| max_position_embeddings | 262,144 | 1,048,576 | [FILE] |
| Multi-token prediction | Separate "assistant" drafter repo: 4 layers, width 1024, 419.7M params, cross-attends to the target's KV cache | Built-in 1-layer MTP in the main checkpoint (858.6M params) | [FILE] [G26 drafter](https://huggingface.co/google/gemma-4-26B-A4B-it-assistant); [Q4-NOTES] |
| Extra lookup-table params | none in 26B-A4B (`hidden_size_per_layer_input: 0`) | 20,480,458,752-param hashed n-gram table at layer index 1 | [FILE]; [Q4-NOTES] |
| Residual stream | standard (pre+post RMSNorm, QK-norm, per-layer `layer_scalar`) | 4-branch "Gated Residual" (hyper-connection family), 343M params | [FILE] header; [REPORT] "pre- and post-norm, RMSNorm, and QKNorm" [Gemma 4 report](https://arxiv.org/html/2607.02770v2); [Q4-NOTES] |
| Vision encoder | 27 layers, hidden 1152, 16 heads, patch 16, 3×3 pooling, default 280 soft tokens/image (budgets 70/140/280/560/1120); 572,794,416 params incl. projection | 27 layers, hidden 1152, 16 heads, patch 16, spatial merge 2; 446,571,248 params | [FILE]; [Q4-NOTES] |
| Audio | none on 26B-A4B (`audio_config: null`) | none | [FILE] |
| Attention over image tokens | `use_bidirectional_attention: "vision"` | (not stated) | [FILE] |
| License | Apache-2.0 | Apache-2.0 | [FILE] HF API `cardData.license`; [Q4-NOTES] |

Per-component parameter counts, Gemma 4 26B-A4B-it, summed from all safetensors headers [FILE/COMPUTED] ([index](https://huggingface.co/google/gemma-4-26B-A4B-it/blob/main/model.safetensors.index.json)):

| Component | Params |
|---|---|
| Routed experts (30 layers × 128) | 22,837,985,280 |
| Sliding-window attention (25 layers) | 865,088,000 |
| Token embedding (tied, also the LM head) | 738,197,504 |
| Vision encoder + projection | 572,794,416 |
| Dense "shared" MLP (30 layers × width 2112) | 535,265,280 |
| Global attention (5 layers) | 245,109,760 |
| Routers | 10,901,760 |
| Norms / scalars | 594,206 |
| **Total** | **25,805,936,206** (= HF API total) |

For comparison, Qwen4 totals 56,823,261,843 [Q4-NOTES]: routed experts 32.21B, n-gram table 20.48B, DeltaNet 1.01B, MTP 0.86B, embedding 0.51B + LM head 0.51B, vision 0.45B, gated residual 0.34B, attention 0.27B, shared experts 0.13B.

### Inferences
- Visual metaphor: Gemma is a **wide, shallow, all-attention** stack (30 layers × 2816). Qwen4 is a **narrow, deep, mostly-recurrent** stack (40 layers × 2048). In Qwen4, three of every four layers keep a fixed-size memory instead of a growing KV cache.
- Both teams landed on almost the same full-attention KV shape per token (2 KV heads), from opposite directions. Gemma uses 5 global layers × 512-dim heads; Qwen uses 10 full layers × 256-dim heads. See section 4.
- Both use partial rotary embeddings (25%) on their long-range layers. Gemma calls it p-RoPE; Qwen sets `partial_rotary_factor 0.25`.
- Gemma's always-on dense MLP (width 2112, 3× an expert's 704) is a much bigger "shared" path than Qwen's single 512-wide shared expert. Of active FFN compute per token, Gemma puts about 27% into the dense path (535M of ≈1.96B active FFN params). Qwen puts about 11% into its shared expert (126M of ≈1.13B). [COMPUTED from the tables above.]

### Gaps
- The Gemma 4 report does not describe the MoE design (expert count, routing, load balancing). Only the config, weights and transformers code reveal it ([REPORT] text has no expert-count statement; checked by full-text grep of the arXiv HTML).
- I did not check the Qwen4 router implementation (e.g. softmax vs sigmoid, normalization).

---

## 2. The rest of the Gemma 4 family (brief)

### Takeaway
Gemma 4 has five sizes. Each uses a different efficiency trick: Per-Layer Embeddings and cross-layer KV sharing in the phone-class E2B/E4B, an encoder-free "Unified" 12B, the MoE 26B-A4B, and a plain dense 31B. All share the 262K vocabulary, sliding+global attention, and p-RoPE on global layers.

### Cited Findings

| Model | Layers | Hidden | Q / KV heads (sliding; global) | Window | Local:global | Context | Params (HF API) | Special | Tag |
|---|---|---|---|---|---|---|---|---|---|
| E2B | 35 | 1536 | 8 / 1 (global head_dim 512, no K=V) | 512 | 4:1 | 131,072 | 5,123,178,051 | PLE (256-dim per layer); last 20 of 35 layers reuse earlier KV; double-wide MLP on KV-shared layers; 16-layer 768-wide ViT (≈169M); 12-layer Conformer audio (≈307M) | [FILE] [E2B config](https://huggingface.co/google/gemma-4-E2B-it/blob/main/config.json) |
| E4B | 42 | 2560 | 8 / 2 | 512 | 5:1 | 131,072 | 7,996,156,490 | PLE; last 18 of 42 layers share KV; same ViT and audio encoder sizes | [FILE] [E4B config](https://huggingface.co/google/gemma-4-E4B-it/blob/main/config.json) |
| 12B "Unified" | 48 | 3840 | 16 / 8; global 1 KV head ×512, K=V | 1024 | 5:1 | 262,144 | 11,959,730,224 | **No vision or audio encoder**: 48×48×3 pixel patches → linear to 3840; raw 16 kHz audio in 640-sample (40 ms) chunks → a 640×3840 linear | [FILE] [12B config](https://huggingface.co/google/gemma-4-12B-it/blob/main/config.json) + headers (`vision_embedder.patch_dense` [3840, 6912], `embed_audio.embedding_projection` [3840, 640]) |
| 26B-A4B | 30 | 2816 | 16 / 8; global 2 ×512, K=V | 1024 | 5:1 | 262,144 | 25,805,936,206 | MoE 128 experts, top-8 + dense MLP | [FILE] |
| 31B | 60 | 5376 | 32 / 16; global 4 ×512, K=V | 1024 | 5:1 | 262,144 | 31,273,088,876 | Dense, FFN 21,504 | [FILE] [31B config](https://huggingface.co/google/gemma-4-31B-it/blob/main/config.json) |

- Card: E2B is "2.3B effective (5.1B with embeddings)" and E4B "4.5B effective (8B with embeddings)". PLE "gives each decoder layer its own small embedding for every token. These embedding tables are large but are only used for quick lookups". The 12B "eliminates these encoders entirely, projecting raw image patches and audio waveforms directly into the LLM's embedding space through lightweight linear layers". The 26B-A4B is "25.2B" total with "3.8B" active. — [CARD] [G26 card](https://huggingface.co/google/gemma-4-26B-A4B-it)
- Header sums by component [FILE/COMPUTED]. E4B: PLE table `embed_tokens_per_layer` [262144, 10752] = 2,818,572,288 params (10752 = 42 layers × 256), dense MLPs 3.30B, token embedding 0.67B. E2B: PLE table 2,348,810,240, MLPs 1.56B. 12B: vision embedder 49.9M (patch-dense 26.5M + positional table 8.6M + 3840×3840 projection 14.7M), audio projection 2.46M. 31B: MLP 20.81B, sliding attention 6.61B, global attention 1.87B, embedding 1.41B, vision 0.58B.
- Report: "4-to-1 local attention blocks for E2B and 5-to-1 for the rest"; keys reused as values "in the global attention layers (except in E2B and E4B)"; "we share the KV cache with ratios of 20/35 and 18/42 for the E2B and E4B model"; the 12B "replaces the 550M vision encoder by a single large matmul (35M parameters)". The audio encoder was cut "from 680M to 305M". — [REPORT] [arXiv 2607.02770v2](https://arxiv.org/html/2607.02770v2)
- Report Table 1 (millions). E2B: embedder 400 + 2,340, einsums 1,870, drafter 76. E4B: 670 + 2,820, einsums 3,940, drafter 77. 12B: 1,000, einsums 10,890, drafter 400. 26B-A4B: vision 550, embedder 740, einsums 24,500 / **2,800 active**, drafter 430. 31B: vision 550, embedder 1,410, einsums 29,290, drafter 500. — [REPORT]
- The 12B repo was created 2026-05-23, later than the others (2026-03-02/03-11). — [FILE] [HF API list](https://huggingface.co/api/models?author=google&search=gemma-4)

### Inferences
- Gemma 4 E-models and Qwen4 share an idea: **put parameters in lookup tables that cost memory but almost no compute.** Gemma's PLE is a 2.3–2.8B table, indexed by the current token, that feeds every layer. Qwen4's is a 20.5B hashed bigram/trigram table feeding one layer. The Qwen report explicitly cites "Gemma 3n model overview" as prior work [Q4-NOTES]. Gemma applies the trick to the phone models. Qwen applies it to the 35B-class model and scales it about 7–9×.
- The 12B Unified model is the opposite of Qwen's approach to modality. Qwen4 keeps a 446M ViT. Gemma 12B drops encoders entirely.

### Gaps
- Gemma 4 12B release announcement (date and blog) not fetched; the date comes from repo creation time only.

---

## 3. Total vs active parameters (including embeddings)

### Takeaway
Both models come out at ≈3.8B "active" under the same convention: text path, including the embedding/LM-head matrix, excluding vision. Their totals are very different: Gemma 25.8B (51.6 GB BF16) vs Qwen4 56.8B (113.7 GB). Without embeddings, Gemma activates ≈3.08B per token and Qwen4 ≈3.32B.

### Cited Findings
- Gemma 26B-A4B: "Total Parameters 25.2B", "Active Parameters 3.8B". — [CARD] [G26 card](https://huggingface.co/google/gemma-4-26B-A4B-it). The blog: "activating only 3.8 billion of its total parameters during inference". — [BLOG](https://blog.google/innovation-and-ai/technology/developers-tools/gemma-4/)
- Report Table 1 says 26B-A4B "einsums" are 24,500M total / **2,800M active**, while the report text says "3.8B activated". — [REPORT] [arXiv](https://arxiv.org/html/2607.02770v2)
- Qwen4: card "35B with 3B activated, plus 20B n-gram embedding and 2B MTP"; HF blog "~3.8B active"; header-derived ≈3.32B active excl. embedding / ≈3.83B incl. — [Q4-NOTES]

### Inferences
- [COMPUTED] Gemma 26B-A4B active = all non-expert text weights + 8/128 of the routed experts. Experts: 22,837,985,280 × 8/128 = 1,427,374,080. Plus sliding attention 865.1M + global attention 245.1M + dense MLP 535.3M + routers 10.9M + norms 0.6M gives **3,084,333,086 excluding embedding**, and **3,822,530,590 including the 738.2M tied embedding/LM head**. That matches the card's "3.8B". Total minus vision = 25,233,141,790, which matches the card's "25.2B". Einsums total (minus embedding and vision) = 24,494,944,286, which matches Table 1's "24,500M".
- The report's "2,800M active" is ≈0.28B below my 3.08B non-embedding figure. I cannot reconcile it from the weights. It may exclude attention or the dense MLP from "einsums active", or it may be an error. Flag it as a report-internal inconsistency; the "3.8B" figure is the one that reproduces.
- Gemma ratio: 3.8B active / 25.8B total ≈ 15% of weights touched per token. Qwen4: 3.8B / 56.8B ≈ 7%. Excluding Qwen's n-gram table and MTP, it is 3.8B / 35.5B ≈ 11%.
- Embedding cost differs. Gemma pays 738M once (tied, width 2816 × 262K vocab). Qwen pays 2 × 509M = 1.02B (untied input + output). With tying, Gemma's larger vocabulary costs fewer parameters than Qwen's smaller one.

### Gaps
- No official Google statement on how "active" was counted.

---

## 4. Attention design, context length and how it is achieved

### Takeaway
Gemma 4 reaches 256K with interleaved attention: 25 of 30 layers only ever look at the last 1024 tokens; 5 global layers see everything and use p-RoPE (theta 1M, 25% of dims rotated). It uses no linear attention and no sparse attention. Qwen4 claims a native 1M by replacing 30 of 40 layers with linear attention (DeltaNet) and making the other 10 sparse (each query reads only 2048 selected tokens). The difference shows up at long context. Each Gemma global layer still reads its entire KV cache for every generated token. Qwen4's sparse layers read about 2K tokens plus a compressed index.

### Cited Findings
- Gemma: "We conserve a 5:1 ratio of local sliding window to global self-attention (4:1 for the 2.3B model) and use p-RoPE (Barbero et al., 2025) as positional encoding. Combined with KV cache sharing (Shazeer, 2019) and the reuse of keys as values in global layers (Kayyam et al., 2026), these optimizations reduce the global KV cache footprint by up to 37.5%." And: "We encode position with p-RoPE with p=0.25 on global attention layers and with RoPE on local attention layers ... The RoPE frequencies are set to 1M and 10k on global and local attention layers, respectively." — [REPORT] [arXiv](https://arxiv.org/html/2607.02770v2)
- Card: "hybrid attention mechanism that interleaves local sliding window attention with full global attention, ensuring the final layer is always global ... global layers feature unified Keys and Values, and apply Proportional RoPE (p-RoPE)". — [CARD] [G26 card](https://huggingface.co/google/gemma-4-26B-A4B-it)
- Config: `rope_parameters.full_attention = {rope_type: proportional, partial_rotary_factor: 0.25, rope_theta: 1e6}`, `sliding_attention = {rope_type: default, rope_theta: 1e4}`, `max_position_embeddings 262144`. No YaRN or scaling factor is present. — [FILE] [G26 config](https://huggingface.co/google/gemma-4-26B-A4B-it/blob/main/config.json)
- HF reference code: on global layers `value_states = ... if self.v_proj is not None else key_states`. V is the raw `k_proj` output with a scale-free RMSNorm. K gets a learned-scale `k_norm` plus RoPE. Both are passed to `cache.update(...)` as separate tensors. — [FILE] [modeling_gemma4.py](https://github.com/huggingface/transformers/blob/main/src/transformers/models/gemma4/modeling_gemma4.py)
- The Gemma 4 report does **not** describe a long-context training stage or the training sequence length (checked by grep of the full HTML). Gemma 3, by contrast, said it increased the global RoPE base to 1M and followed "a process similar to the positional interpolation of Chen et al. (2023)". — [REPORT] [Gemma 3 report](https://arxiv.org/html/2503.19786v1)
- Gemma long-context results (report): RULER 128k: 31B 96.4, 26B-A4B 89.8, 12B 91.2. MRCR v2 8-needle 128k: 31B 66.4%, 26B-A4B 44.1%. — [REPORT] [arXiv](https://arxiv.org/html/2607.02770v2); [CARD]
- Qwen4: native 1,048,576; `rope_type default`, theta 10M, partial rotary 0.25. QSA indexer pools keys in blocks of 4 and selects top blocks totalling 2,048 tokens. It was added in continued pretraining at 256K. The report shows RULER to 1000K. — [Q4-NOTES]

### Inferences
- Design philosophy: Gemma **bounds memory** (most layers forget beyond 1024 tokens) but keeps exact full attention in its few global layers. Qwen **bounds compute per token** (fixed-size recurrent state in 30 layers, top-2048 selection in 10) and keeps the full KV in its 10 sparse layers so that any token can still be selected.
- Decode bandwidth at long context [COMPUTED]. At 256K, a Gemma 26B-A4B decode step reads all 5 global layers' K/V for every past token: 262,144 × 20,480 B ≈ 5.4 GB per token (BF16, K and V stored separately as in the HF code). Qwen4's sparse layers read only the selected 2048 tokens (2048 × 20,480 B ≈ 42 MB), plus the indexer's compressed keys (262,144/4 × 128 dims × 10 layers × 1 byte FP8 ≈ 84 MB). So at long context Qwen4 should decode much faster per token. This is arithmetic, not a benchmark.
- The "37.5%" saving matches this reading of the code [COMPUTED, my reconstruction]. A global head stores 512 dims of K and 512 of V (1024). If V = un-rotated K, only K (512 dims) plus an un-rotated copy of the 25% p-RoPE-rotated slice (128 dims) is needed: 640/1024 = 62.5%, a 37.5% saving. Google does not spell this out.

### Gaps
- Gemma 4's long-context training recipe and max training sequence length are undisclosed.
- No head-to-head long-context benchmark between the two models in the sources read.

---

## 5. KV-cache memory per token, and long context on a 24 GB GPU

### Takeaway
Per token, in BF16, both models grow by the same ≈20 KiB. For Gemma 26B-A4B the cache is K+V for 5 global layers, plus a fixed 200 MiB for the sliding windows. For Qwen4 it is the 10 sparse-attention layers, plus a fixed ≈31–63 MB DeltaNet state and ≈2 KiB/token more if MTP is on. The 24 GB GPU question comes down to weights, not KV. Gemma 26B-A4B at Q4_0 (16.2 GB) leaves room for its full 256K context. Qwen4's backbone at ~4.8 bits is ≈21–22 GB even with the n-gram table off the GPU, leaving only a few tens of thousands of tokens unless experts are offloaded to CPU. Qwen4's 1M context alone needs 21.5 GB of BF16 KV.

### Cited Findings
- Gemma 26B-A4B config: global layers = 5, `num_global_key_value_heads 2`, `global_head_dim 512`; sliding layers = 25, `num_key_value_heads 8`, `head_dim 256`, `sliding_window 1024`. — [FILE] [G26 config](https://huggingface.co/google/gemma-4-26B-A4B-it/blob/main/config.json)
- Qwen4 config: 10 full-attention layers, 2 KV heads, head dim 256; DeltaNet 30 layers, 32 V heads, key/value head dim 128; indexer 1 KV head, dim 128, compress ratio 4; 1 MTP full-attention layer. — [Q4-NOTES] [Q4 config](https://huggingface.co/Qwen/Qwen4-35B-A3B/blob/main/config.json)
- Report Table 3 (text only, GB, 32k context): 26B-A4B weights bf16 52.0 (7.6 active), Q4_0 16.2 (2.8 active), **int8 KV +0.28**. 31B: 64.0 / 19.2 / **+1.10**. 12B: 24.0 / 7.65 / +0.28. E4B: 9.0 / 2.3 / +0.14. E2B: 4.6 / 0.8 / +0.05. — [REPORT] [arXiv](https://arxiv.org/html/2607.02770v2)
- Blog: "unquantized bfloat16 weights fit efficiently on a single 80GB NVIDIA H100 GPU" and "quantized versions run natively on consumer GPUs". — [BLOG](https://blog.google/innovation-and-ai/technology/developers-tools/gemma-4/)
- Qwen4 on vLLM: GPU weights 39.7 GB (FP8) / 72.7 GB (BF16), plus host RAM 20.5 / 41 GB for the n-gram table. NVFP4 KV cache "about 3.6x smaller than BF16". The ggml-org Q4_K_M GGUF is 32.9 GB, with the n-gram table lazy-loaded from disk. — [Q4-NOTES]

### Inferences (all [COMPUTED]; BF16 = 2 bytes)

**Gemma 4 26B-A4B**
- Global KV per token, K and V stored separately (as the HF reference does): 5 layers × 2 heads × 512 dims × 2 (K,V) × 2 B = **20,480 B (20 KiB)/token**.
  - With the K=V + p-RoPE storage trick (640 instead of 1024 values per head): 5 × 2 × 640 × 2 B = 12,800 B (12.5 KiB)/token.
  - Storing K only: 10,240 B.
- Sliding layers, fixed per sequence once past 1024 tokens: 25 layers × 1024 tokens × 8 heads × 256 × 2 (K,V) × 2 B = 209,715,200 B = **200 MiB**.
- Totals:
  - 32K: 0.88 GB (BF16, separate K/V).
  - 128K: 2.89 GB.
  - 256K (max): 262,144 × 20,480 + 209.7 MB = **5.58 GB** (3.57 GB with the K=V trick; 2.79 GB with int8 KV).
- Cross-check against Google's Table 3 (int8, 32K). Storing only one 512-dim tensor per global head gives 5 × 2 × 512 × 1 B × 32,768 + 25 × 1024 × 4096 B = 0.273 GB, vs the reported **0.28**. The same accounting for 31B gives 1.091 GB vs reported **1.10**. For 12B it gives 0.302 vs 0.28 (8% off). So Google's own memory table appears to assume the global cache holds one tensor (K=V), not two.

**Gemma 4 31B** (for reference): 10 global × 4 heads × 512 × 2 × 2 B = 81,920 B (80 KiB)/token, plus 800 MiB sliding. At 256K: 22.3 GB BF16 (14.3 GB with the K=V trick). This is 4× the 26B-A4B's KV per token.

**Qwen4-35B-A3B**
- Sparse-attention-layer KV: 10 layers × 2 heads × 256 × 2 (K,V) × 2 B = **20,480 B (20 KiB)/token**. Identical to Gemma 26B-A4B's separate-K/V figure.
- Indexer cache: 10 × 1 × 128/4 = 320 values ≈ 320 B/token in FP8.
- MTP layer KV: 1 × 2 × 256 × 2 × 2 B = 2,048 B/token (only if MTP speculative decoding is on).
- DeltaNet recurrent state, fixed per sequence: 30 layers × 32 heads × 128 × 128 = 15,728,640 values = 31.5 MB (BF16) or 62.9 MB (FP32). The conv state is negligible.
- Totals (BF16, attention KV only):
  - 32K: 0.67 GB.
  - 128K: 2.68 GB.
  - 256K: 5.37 GB.
  - **1M: 21.47 GB** (10.7 GB FP8; ≈6 GB NVFP4 using vLLM's "3.6x smaller"). Adding MTP + indexer: 23.96 GB at 1M in BF16.

**What fits on a 24 GB GPU** (assumptions: about 1.5 GB for CUDA context and activations; text only):
- Gemma 26B-A4B Q4_0: 24 − 16.2 (Google's figure) − 1.5 = 6.3 GB free. Minus the 0.21 GB sliding cache, that is ≈ 6.09 GB / 20,480 B ≈ **297K tokens of BF16 KV**. The model's **full 256K context fits** (≈5.6 GB). With int8 KV or the K=V trick there is ample headroom.
- Qwen4 at ~4.85 bits/weight (Q4_K_M-like), n-gram table on disk or in host RAM: the backbone (35.48B incl. vision) + MTP (0.86B) is ≈ 36.34B × 4.85/8 ≈ **22.0 GB** resident (my estimate; the table at IQ4_NL ≈ 11.5 GB is consistent with ggml-org's 32.9 GB file). That leaves ≈0.5 GB, or **≈20K tokens of BF16 KV (≈40K with FP8 KV)**. Dropping the vision projector (≈0.27 GB at 4-bit) helps a little.
  - Long context on 24 GB therefore needs either offloading MoE experts to CPU RAM (experts are ≈32.2B params ≈ 19.5 GB at this bit-width) or a ~2–3-bit quant. Either way it costs speed.
  - Qwen4's headline 1M context needs ≈21.5 GB for BF16 KV alone, which equals the whole card.
- Bottom line for the video: per token of context, the two cost the same. The 24 GB problem for Qwen4 is that its weights take up nearly the whole card, leaving little room for the cache.

### Gaps
- No vendor-published per-token KV figure for either model. Qwen gives none; Google gives only the 32K Table 3. Whether vLLM, llama.cpp or SGLang actually implement Gemma's K=V saving (vs storing K and V separately as the HF reference code does) was not checked.
- My resident-weight estimate for Qwen4 at Q4 is arithmetic, not a measured VRAM reading. Community reports of Qwen4 on RTX 3090/3060 exist but were unverified search snippets [Q4-NOTES].

---

## 6. Download size of the official BF16 weights

### Takeaway
Gemma 4 26B-A4B-it is 51.6 GB, less than half of Qwen4-35B-A3B's 113.7 GB. Even the dense Gemma 31B (62.6 GB) is about 45% smaller than Qwen4, because Qwen4's 20.5B n-gram table alone is ≈41 GB in BF16.

### Cited Findings (sum of all repo file sizes from the HF API, [FILE])

| Repo | Bytes | GB (1e9) | GiB | Params |
|---|---|---|---|---|
| [google/gemma-4-26B-A4B-it](https://huggingface.co/api/models/google/gemma-4-26B-A4B-it?blobs=true) | 51,644,340,088 | 51.64 | 48.10 | 25,805,936,206 BF16 |
| [google/gemma-4-31B-it](https://huggingface.co/api/models/google/gemma-4-31B-it?blobs=true) | 62,578,686,256 | 62.58 | 58.28 | 31,273,088,876 BF16 |
| [google/gemma-4-12B-it](https://huggingface.co/api/models/google/gemma-4-12B-it?blobs=true) | 23,951,764,514 | 23.95 | 22.31 | 11,959,730,224 |
| [google/gemma-4-E4B-it](https://huggingface.co/api/models/google/gemma-4-E4B-it?blobs=true) | 16,024,810,531 | 16.02 | 14.92 | 7,996,156,490 |
| [google/gemma-4-E2B-it](https://huggingface.co/api/models/google/gemma-4-E2B-it?blobs=true) | 10,278,835,678 | 10.28 | 9.57 | 5,123,178,051 |
| [google/gemma-4-26B-A4B-it-assistant](https://huggingface.co/api/models/google/gemma-4-26B-A4B-it-assistant?blobs=true) (MTP drafter) | 871,632,094 | 0.87 | 0.81 | 419,711,236 |
| [google/gemma-4-31B-it-assistant](https://huggingface.co/api/models/google/gemma-4-31B-it-assistant?blobs=true) (MTP drafter) | 971,246,783 | 0.97 | 0.90 | 469,518,596 |
| Qwen/Qwen4-35B-A3B (BF16) | 113,675,734,170 | 113.68 | 105.87 | 56,823,261,843 |
| Qwen/Qwen4-35B-A3B-FP8 | 60,201,793,218 | 60.20 | 56.07 | — |

Qwen rows: [Q4-NOTES] ([Q4 API](https://huggingface.co/api/models/Qwen/Qwen4-35B-A3B?blobs=true)).

- Google's official quantized variants on HF (repo list): QAT Q4_0 GGUF, `qat-q4_0-unquantized`, `qat-w4a16-ct`, and mobile QAT builds. The Qwen org ships only FP8. — [FILE] [HF API list](https://huggingface.co/api/models?author=google&search=gemma-4); [Q4-NOTES]

### Inferences
- "Gemma with speculative decoding" means 51.6 + 0.87 = 52.5 GB. Qwen4's MTP is already inside its 113.7 GB.
- Google trains quantization-aware (QAT) and publishes its own 4-bit checkpoints. Qwen publishes FP8 and leaves 4-bit to ggml-org, Unsloth and the community.

### Gaps
- I did not sum the sizes of Google's QAT GGUF repos.

---

## 7. Tokenizer efficiency (English, Chinese, Hindi, code)

### Takeaway
On the same text, the two tokenizers tie on English. Qwen's is about 16% more efficient on Chinese and about 7% on Python code. Gemma's is far more efficient on Hindi: Qwen needs ≈1.59× as many tokens. This is my own measurement on one parallel text. I found no vendor or third-party published comparison.

### Cited Findings
- Gemma 4: "We use the same tokenizer as Gemini Team (2025) that is, a SentencePiece tokenizer with split digits, preserved whitespace, and byte-level encodings. The vocabulary has 262k entries." — [REPORT] [arXiv](https://arxiv.org/html/2607.02770v2). The `tokenizer.json` loads with vocab size 262,144. — [FILE] [G26 tokenizer.json](https://huggingface.co/google/gemma-4-26B-A4B-it/blob/main/tokenizer.json)
- Qwen4: "Qwen4 uses the same BPE vocabulary as the Qwen3.5 series", loaded through `tiktoken`. A backward-compat `tokenizer-compat/tokenizer.json` is shipped. — [FILE] [Q4 README-tokenizer](https://huggingface.co/Qwen/Qwen4-35B-A3B/blob/main/README-tokenizer.md). I verified that the compat file's vocab and merges are byte-for-byte identical to Qwen3.6's `tokenizer.json` (248,077 entries incl. added tokens). — [FILE/COMPUTED]

Measurement [COMPUTED]:
- Method: HF `tokenizers` 0.23.3 in an isolated venv. I loaded Gemma 4's `tokenizer.json` and Qwen4's `tokenizer-compat/tokenizer.json` and encoded with `add_special_tokens=False`.
- Texts:
  - Natural language: the full Universal Declaration of Human Rights articles 1–30 in English, Simplified Chinese and Hindi, from the UDHR-in-Unicode corpus ([eric-muller/udhr](https://github.com/eric-muller/udhr), `udhr_eng.xml`, `udhr_cmn_hans.xml`, `udhr_hin.xml`; article paragraphs only). These are parallel translations, so they carry the same content.
  - Code: CPython 3.9's `json/encoder.py` (16,072 chars).

| Text | Chars | Gemma 4 tokens | Qwen4 tokens | Chars/token (G / Q) | Gemma ÷ Qwen |
|---|---|---|---|---|---|
| English UDHR | 8,276 | 1,559 | 1,571 | 5.31 / 5.27 | 0.99 |
| Chinese UDHR | 2,202 | 1,496 | 1,252 | 1.47 / 1.76 | **1.19** (Gemma +19.5%) |
| Hindi UDHR | 8,597 | 2,094 | 3,324 | 4.11 / 2.59 | **0.63** (Qwen +59%) |
| Python code | 16,072 | 4,018 | 3,735 | 4.00 / 4.30 | 1.08 (Gemma +7.6%) |
| UDHR Art. 1 only (EN / ZH / HI) | — | 32 / 31 / 45 | 33 / 27 / 70 | — | — |

### Inferences
- Context-window size in practice depends on language. Gemma's 256K tokens hold about as much English as 256K Qwen tokens, about 16% less Chinese, and about 1.6× more Hindi. Qwen4's 1M-token window still wins on raw capacity for every language tested: even for Hindi, 1M Qwen tokens ≈ 630K Gemma tokens, more than Gemma's 256K limit.
- The Hindi gap fits Gemma's emphasis on "140+ languages" and a Gemini-derived vocabulary. Qwen's BPE vocabulary is tuned toward Chinese, English and code.
- Generation cost follows tokens: a Hindi answer from Qwen4 costs ≈1.6× more decode steps than the same answer from Gemma.

### Gaps
- One parallel document per language is a small sample. Legal/declarative register may not represent chat or web text.
- I used Qwen4's backward-compat HF tokenizer, not the official `tiktoken.model` path (which needs `trust_remote_code`). For Hindi, the compat file gave 3,324 tokens vs 3,304 with Qwen3.6's tokenizer, despite identical vocab and merges. The likely cause is a pre-tokenizer/normalizer difference, which I did not resolve. The official tiktoken encoding could differ slightly again.
- No vendor-published tokenizer-efficiency numbers found for either model.

---

## 8. Vision / audio encoders

### Takeaway
For the like-for-like pair, both use a 27-layer, 1152-wide, patch-16 ViT of very similar shape (Gemma ≈573M incl. projection and position table; Qwen4 ≈447M). Neither 26B-A4B nor Qwen4 takes audio. Across the family, Gemma explores modality designs that Qwen4 doesn't: audio Conformers in E2B/E4B and an encoder-free 12B.

### Cited Findings
- Gemma 26B-A4B/31B vision: 27 layers, hidden 1152, intermediate 4304, 16 heads, patch 16, pooling 3×3, `default_output_length 280`; 572,794,416 params (26B header sum). Card says "~550M". — [FILE] [G26 config](https://huggingface.co/google/gemma-4-26B-A4B-it/blob/main/config.json); [CARD]
- Report: vision encoders "support variable aspect ratios ... and incorporate both axial 2D-RoPE with non-causal attention and 2D absolute positional embeddings". Token budgets are 70, 140, 280, 560 and 1120. E2B/E4B use a 150M encoder (768-dim, 16 layers per config). — [REPORT] [arXiv](https://arxiv.org/html/2607.02770v2); [FILE] E4B config
- Gemma audio (E2B/E4B): a 305M encoder, "two downsampling convolution layers and twelve Conformer layers", 40 ms chunks. 12B: raw 16 kHz audio in 40 ms chunks → 640-dim vectors projected directly. — [REPORT]
- Card: 26B-A4B and 31B modalities are "Text, Image" (video via frame sequences); audio only on E2B, E4B, 12B. — [CARD]
- Qwen4 vision: depth 27, hidden 1152, 16 heads, patch 16, spatial merge 2, temporal patch 2; 446,571,248 params; image + video in, text out; identical in shape to Qwen3.6's. — [Q4-NOTES]

### Inferences
- The encoders are near twins in shape (27 × 1152, patch 16). The parameter difference is mostly Gemma's large learned 2D position table (`position_embedding_size 10240`) and projection. The visual front-end is not where the two designs differ.
- Gemma pools 3×3 patches per soft token (one token per 48 px square). Qwen merges 2×2 (one token per 32 px square). At equal resolution, Qwen spends about 2.25× more tokens per image unless budgets are set (geometry only, [COMPUTED]).

### Gaps
- No same-image token-count test was run on the two processors.

---

## 9. Novel tricks and multi-token prediction

### Takeaway
Gemma 4's tricks target memory and on-device cost:
- K=V global attention with p-RoPE
- per-layer embeddings and cross-layer KV sharing (E-models)
- the encoder-free 12B
- QAT checkpoints
- a separate small MTP drafter that reads the target's KV cache

Qwen4's tricks target long context and "free" capacity:
- linear attention, sparse attention
- a 20.5B hashed n-gram table
- gated multi-branch residuals
- built-in MTP

### Cited Findings
- Gemma MTP: "The MTP head generates future tokens sequentially using a separate embedder and a 4-layer Transformer block that cross-attends to the KVs of the main model, thus eliminating the need for MTP prefill and supporting any draft length." Width 1024 for 26B-A4B/31B, "three local and one global attention layers". For E2B/E4B, the full-vocabulary projection is replaced by "a top-k operation on clusters of tokens", reducing it "from d × 262,000 to d × 4096". — [REPORT] [arXiv](https://arxiv.org/html/2607.02770v2)
- Drafter files: `gemma4_assistant`, 4 layers (3 sliding + 1 full), hidden 1024, `num_kv_shared_layers: 4`. The tensors have no k_proj/v_proj; it reuses the target's KV. `pre_projection` [1024, 5632] (5632 = 2 × 2816: token embedding concatenated with the target's last hidden state), `post_projection` [2816, 1024], `num_centroids 2048`, `centroid_intermediate_top_k 32`. 419.7M params, of which 268M are its own 262K×1024 embedding. Repo created 2026-04-23, three weeks after the 2 Apr launch. — [FILE] [drafter config](https://huggingface.co/google/gemma-4-26B-A4B-it-assistant/blob/main/config.json) + header + HF API
- Drafter card: "significant decoding speedups (up to 3x) while guaranteeing the exact same quality as standard generation". — [CARD] [drafter card](https://huggingface.co/google/gemma-4-26B-A4B-it-assistant)
- Report: QAT checkpoints; "to enable stable inference in fp16, we introduce a scalar scale at each block". — [REPORT]
- Qwen4: built-in 1-layer MTP (858.6M), updated 2026-12-07 "to improve generation speed". The architecture report gives mean accepted length 4.07 for 4-step drafting. Other features: n-gram "Per-Layer N-gram Embedding" (20.48B) at layer 2; QSA; Gated Residual (4 branches, rank 256); Muon optimizer. — [Q4-NOTES]

### Inferences
- MTP philosophy: Google ships the drafter as an **optional, separately downloadable add-on** (0.87 GB) that can be skipped or swapped. Qwen ships it **inside the checkpoint** (part of the "2B MTP" in its name-adjacent count). Gemma's drafter uses no extra KV cache because it cross-attends to the main model's KV. Qwen's MTP layer has its own full-attention KV (≈2 KiB/token, section 5).
- The lookup-table idea runs in both families but at very different scale. Gemma E4B's PLE is 2.8B (35% of the model). Qwen4's n-gram table is 20.5B (36% of the model). The fraction is similar, but Qwen applies it at the 35B class where it adds 41 GB to the download.

### Gaps
- No independent speculative-decoding speedup measurements for either model were gathered here.

---

## 10. Training data, distillation and post-training disclosures

### Takeaway
Neither vendor discloses pre-training token counts for these models. Google's Gemma 4 report says pre- and post-training are "similar" to Gemma 3. Gemma 3 explicitly used knowledge distillation (14T tokens for 27B) and post-training via distillation from a large instruction-tuned teacher plus RL (BOND/WARM/WARP). The Gemma 4 report never uses the words "distill" or "teacher" and never names Gemini as a teacher. Its data cutoff is January 2025. Qwen4 has no model-specific report; the cited architecture report covers a different model.

### Cited Findings
- Gemma 4: "2.4 Pre-training. We follow a similar pre-training as Gemma 3. Training data. Our pre-training dataset is a large-scale, diverse collection of data from a wide range of domains and modalities, including web documents, code, images, and audio (for E2B, E4B and 12B), with a cutoff date of January 2025." — [REPORT] [arXiv 2607.02770v2](https://arxiv.org/html/2607.02770v2)
- Gemma 4: "Pre-trained models are turned into instruction-tuned models with a similar post-training approach as in Gemma 3. A significant difference is the addition of a thinking mode." The rest of Section 3 covers data filtering (personal info, unsafe outputs, "mistaken self-identification data", duplicates) and attribution/hedging/refusal data to reduce hallucination. — [REPORT]
- A full-text grep of the Gemma 4 report HTML finds **0** occurrences of "distill" and **0** of "teacher". No token count appears. — [FILE/COMPUTED] (HTML of [arXiv 2607.02770v2](https://arxiv.org/html/2607.02770v2))
- Training hardware: "We train our models with TPUv4 and TP[Uv5...]" (Section 2.7). — [REPORT]
- Gemma 3 (the stated reference recipe): "We follow a similar recipe as in Gemma 2 for pre-training with knowledge distillation ... we train on 14T tokens for Gemma 3 27B, 12T for the 12B version, 4T for the 4B, and 2T tokens for the 1B." Post-training "relies on an improved version of knowledge distillation from a large IT teacher, along with a RL finetuning phase based on improved versions of BOND, WARM, and WARP". — [REPORT] [Gemma 3 report](https://arxiv.org/html/2503.19786v1)
- Gemma 4 blog: "Built from the same world-class research and technology as Gemini 3". No mention of distillation or token counts. — [BLOG](https://blog.google/innovation-and-ai/technology/developers-tools/gemma-4/)
- A secondary blog claims Gemma 4 "relies heavily on knowledge distillation" from a Gemini-family teacher. It cites no primary source; treat it as unverified. — [DZone](https://dzone.com/articles/mastering-gemma-4)
- Qwen4: no Qwen4-35B-A3B tech report. The card cites "On the Design of Qwen3.8-Next Architecture" (arXiv 2608.30320), which covers Qwen3.8-Flash-Next (125B-A6B + 51B n-gram) and gives ablation-scale token counts only. The card discloses only "Pre-training & Post-training". Post-training claims are qualitative ("long-horizon agentic capabilities", "token efficiency"). — [Q4-NOTES]

### Inferences
- "Gemma 4 is distilled from Gemini" is **plausible but not stated** for Gemma 4 itself. The defensible line: Google says Gemma 4 follows Gemma 3's training recipe, and Gemma 3's recipe was distillation. The video should not present Gemini-teacher distillation as a confirmed Gemma 4 fact.
- Transparency: Google publishes a 321+-author report on the actual released models, with architecture, memory tables, an encoder ablation and benchmarks, but withholds data size. Qwen publishes deep architecture ablations, but on a different model. Neither gives token counts.

### Gaps
- Gemma 4 pre-training token budget per size: not disclosed.
- Gemma 4 RL/post-training details beyond "similar to Gemma 3 + thinking mode": not disclosed.
- Gemma 4 data cutoff (Jan 2025) is 15 months before launch. Qwen4's data cutoff is not stated in the sources read.

---

## 11. Design philosophies that differ, and what each buys or costs

### Takeaway
Gemma 4 is optimized to **fit and run cheaply now on ordinary hardware**: small total size, standard attention that every engine supports, Google-made 4-bit QAT, optional drafter, broad multilingual tokenizer, but capped at 256K context. Qwen4 is optimized for **long-context capability per unit of compute**: linear + sparse attention for 1M context, plus a huge off-GPU n-gram memory. The cost is 2.2× the total parameters, a 114 GB download, new engine features, and a 24 GB-GPU fit that depends on offloading.

### Cited Findings
- Gemma: "deployable in environments ranging from high-end phones to laptops and servers"; bf16 "fit efficiently on a single 80GB NVIDIA H100"; transformers support via `pip install -U transformers`. — [CARD] [G26 card](https://huggingface.co/google/gemma-4-26B-A4B-it); [BLOG](https://blog.google/innovation-and-ai/technology/developers-tools/gemma-4/)
- Qwen4: "Built on a hybrid of linear attention and sparse attention ... enabling a native 1,000,000-token context window". vLLM needed an unreleased 0.36.0. llama.cpp needed `qwen4_moe` support and a lazy loader for the table. The tokenizer needs `trust_remote_code`. — [Q4-NOTES]

### Inferences

| Choice | Gemma 4 26B-A4B | Qwen4-35B-A3B | Buys | Costs |
|---|---|---|---|---|
| Long-range layers | 5 global softmax layers, K=V, p-RoPE | 10 sparse-attention layers (top-2048) | Gemma: exact attention, simple kernels, universal engine support. Qwen: bounded per-token compute at 1M | Gemma: each decode step re-reads the whole global KV (≈5.4 GB at 256K). Qwen: needs custom indexer kernels; sparse selection can miss tokens |
| Other layers | 25 sliding-window (1024) layers | 30 Gated DeltaNet linear-attention layers | Both: KV growth limited to the long-range layers | Gemma: local layers can't see past 1024 tokens. Qwen: recurrent state compresses history lossily, and engine support is newer |
| Context | 256K | 1M | Qwen: 4× the window | Qwen: 1M of BF16 KV ≈ 21.5 GB |
| MoE granularity | 128 experts × 704 + dense MLP 2112 | 256 × 512 + shared 512 | Gemma: bigger always-on path (stable, easier routing). Qwen: finer specialization | Gemma: more FFN compute is dense. Qwen: more router complexity |
| "Free" capacity | none in 26B (PLE only in E-models) | 20.5B hashed n-gram table | Qwen: knowledge capacity with ~0 FLOPs | Qwen: +41 GB BF16 download; 20–41 GB host RAM, or disk lazy-load |
| Size on disk | 51.6 GB | 113.7 GB | Gemma: fits one 80 GB GPU in BF16 | Qwen: needs H200-class GPU or FP8 plus host RAM |
| 4-bit path | Google QAT Q4_0 (16.2 GB text weights) | Community GGUF (32.9 GB Q4_K_M incl. table) | Gemma: full 256K context fits on 24 GB | Qwen: ≈20–40K context on 24 GB unless experts are offloaded |
| Tokenizer | 262K SentencePiece (Gemini) | 248K BPE (tiktoken) | Gemma: Hindi ≈1.6× more efficient. Qwen: Chinese ≈16%, code ≈7% more efficient | Tied vs untied embeddings: Gemma 0.74B, Qwen 1.02B |
| MTP | Separate 0.42B drafter, reuses target KV | Built-in 0.86B layer with its own KV | Gemma: optional, no extra KV. Qwen: always shipped, tuned with the model | Gemma: extra repo/config. Qwen: +2 KiB/token KV, larger download |
| Modalities | Image(+video frames); audio on E2B/E4B/12B | Image + video | Gemma: audio and encoder-free options in the family | Qwen: no audio |

- For an explainer, the cleanest "open the box" contrast: **same ≈3.8B active and same ≈20 KiB of KV per token, but Gemma stores 26B parameters and Qwen stores 57B.** Most of the difference is a lookup table and attention machinery aimed at a context window 4× longer.

### Gaps
- No measured head-to-head throughput, quality-at-long-context or VRAM numbers on identical hardware were gathered here. The comparisons above are architectural arithmetic and vendor claims.
