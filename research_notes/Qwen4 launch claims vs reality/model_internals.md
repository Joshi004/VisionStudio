# Model internals: Qwen4-35B-A3B vs Qwen3.6-35B-A3B (what is actually in the weights)

Research date: 2026-12-10. Primary sources are the official `Qwen/` Hugging Face repos: model cards, `config.json`, the HF API metadata, and the safetensors headers. Both models come only from the official org. A HF API search for author=Qwen returns `Qwen4-35B-A3B` and `Qwen4-35B-A3B-FP8` (both created 2026-12-03 ~02:45 UTC), and `Qwen3.6-35B-A3B` and `Qwen3.6-35B-A3B-FP8`. No unofficial mirrors were used for any number below.

Method note: per-component parameter counts below were computed by reading the JSON headers of every official safetensors shard (33 shards for Qwen4 BF16, all shards for Qwen3.6 BF16) through HTTP range requests, then summing tensor shapes by name. This is not hands-on model testing: it reads only the tensor metadata the official repo publishes. The sums match HF's own safetensors totals to the parameter (Qwen4: 56,823,261,843; Qwen3.6: 35,951,822,704).

Source URLs used throughout:
- Q4 card: https://huggingface.co/Qwen/Qwen4-35B-A3B
- Q4 config: https://huggingface.co/Qwen/Qwen4-35B-A3B/blob/main/config.json
- Q4 tokenizer README: https://huggingface.co/Qwen/Qwen4-35B-A3B/blob/main/README-tokenizer.md
- Q4 API metadata (param totals, file sizes): https://huggingface.co/api/models/Qwen/Qwen4-35B-A3B?blobs=true
- Q4 weight index: https://huggingface.co/Qwen/Qwen4-35B-A3B/blob/main/model.safetensors.index.json
- Q4 FP8: https://huggingface.co/Qwen/Qwen4-35B-A3B-FP8 (config: https://huggingface.co/Qwen/Qwen4-35B-A3B-FP8/blob/main/config.json; API: https://huggingface.co/api/models/Qwen/Qwen4-35B-A3B-FP8?blobs=true)
- Q3.6 card: https://huggingface.co/Qwen/Qwen3.6-35B-A3B
- Q3.6 config: https://huggingface.co/Qwen/Qwen3.6-35B-A3B/blob/main/config.json
- Q3.6 API metadata: https://huggingface.co/api/models/Qwen/Qwen3.6-35B-A3B?blobs=true
- Q3.6 FP8 API: https://huggingface.co/api/models/Qwen/Qwen3.6-35B-A3B-FP8?blobs=true
- Tech report (Qwen3.8-Next architecture): https://arxiv.org/abs/2608.30320 (HTML full text: https://arxiv.org/html/2608.30320v1)
- HF blog "Welcome Qwen 4" (Dec 4, 2026): https://huggingface.co/blog/qwen4
- vLLM recipe: https://recipes.vllm.ai/Qwen/Qwen4-35B-A3B
- ggml-org GGUF: https://huggingface.co/ggml-org/Qwen4-35B-A3B-GGUF

---

## 1. Architecture side by side (config.json + model cards)

### Takeaway
The two models have the same 40-layer, 2048-wide, 256-expert (8 routed + 1 shared) MoE backbone, the same 3:1 Gated DeltaNet / attention layout, the same 248,320-token vocabulary and the same vision encoder. The routed-expert weights are exactly the same size (32,212,254,720 params) in both. Qwen4 adds four things: (a) a 20.48B-param n-gram embedding table at decoder layer index 1 (the "layer 2" in the card); (b) "Qwen Sparse Attention", an indexer that picks top-2048 tokens, replacing plain gated full attention in every 4th layer; (c) a 4-branch "Gated Residual" stream; (d) native max_position_embeddings of 1,048,576 instead of 262,144.

### Cited Findings

Side-by-side table (config.json `text_config` unless noted):

| Field | Qwen3.6-35B-A3B | Qwen4-35B-A3B | Source |
|---|---|---|---|
| architectures / model_type | `Qwen3_5MoeForConditionalGeneration` / `qwen3_5_moe` | `Qwen4MoeForConditionalGeneration` / `qwen4_moe` | Q3.6 config; Q4 config |
| transformers_version in config | 4.57.1 | 5.26.0.dev0 (a dev build) | Q3.6 config; Q4 config |
| num_hidden_layers | 40 | 40 | both configs |
| hidden_size | 2048 | 2048 | both configs |
| layer_types | 3x linear_attention + 1x full_attention, repeated 10x (`full_attention_interval: 4`) | identical pattern | both configs |
| Linear attn (Gated DeltaNet) | 32 V heads, 16 QK heads, head dim 128, conv kernel 4 | identical | both configs; cards |
| Full-attn layers | "Gated Attention": 16 Q, 2 KV heads, head dim 256, RoPE dim 64 (`attn_output_gate: true`) | "Qwen Sparse Attention": 16 Q, 2 KV, head dim 256, RoPE dim 64, plus indexer (`indexer_n_heads 4`, `indexer_kv_heads 1`, `indexer_head_dim 128`, `indexer_compress_ratio 4`, `indexer_budget 2048`), `output_gate_type: sigmoid` | Q3.6 card; Q4 card; Q4 config |
| num_experts / per token | 256 / 8 routed + 1 shared | 256 / 8 routed + 1 shared | both configs and cards |
| moe_intermediate_size / shared_expert_intermediate_size | 512 / 512 | 512 / 512 | both configs |
| vocab_size | 248,320 (padded) | 248,320 (padded) | both configs |
| tie_word_embeddings | false | false | both configs |
| max_position_embeddings | 262,144 | 1,048,576 | both configs |
| rope_parameters | default, rope_theta 10,000,000, partial_rotary 0.25, mrope_section [11,11,10] | identical (default, theta 10,000,000) | both configs |
| MTP | 1 layer | 1 layer (`mtp.hybrid: true`, full_attention) | both configs |
| N-gram embedding | none | `ngram_size 3`, `ngram_vocab_size_base 10,000,000`, `heads_per_ngram 8`, `split_ngram_parts 128`, `ple_embed_dim 2048`, `ple_layer_ids [2]`, `ple_conv_kernel_size 4`, `make_ngram_vocab_size_divisible_by 512` | Q4 config |
| Gated residual | none | `hc_count 4`, `hc_lowrank 256` (card: "Gated Residual: Number of Branches: 4, Bottleneck Rank: 256") | Q4 config; Q4 card |
| Vision encoder | depth 27, hidden 1152, 16 heads, patch 16, spatial merge 2, temporal patch 2, out 2048 | identical numbers (`model_type qwen4_moe_vision`) | both configs |

- Qwen4 card "Hidden Layout: 10 × (3 × (Gated DeltaNet → MoE) → 1 × (Qwen Sparse Attention → MoE))". Qwen3.6 card: "10 × (3 × (Gated DeltaNet → MoE) → 1 × (Gated Attention → MoE))". Q4 card: "Qwen Sparse Attention ... Budget: 512 blocks or 2048 tokens". — [Q4 card](https://huggingface.co/Qwen/Qwen4-35B-A3B); [Q3.6 card](https://huggingface.co/Qwen/Qwen3.6-35B-A3B)

Per-component parameter counts, summed from the official safetensors headers ([Q4 index](https://huggingface.co/Qwen/Qwen4-35B-A3B/blob/main/model.safetensors.index.json); Q3.6 index at https://huggingface.co/Qwen/Qwen3.6-35B-A3B/blob/main/model.safetensors.index.json):

| Component | Qwen3.6 | Qwen4 |
|---|---|---|
| Routed experts (40 layers x 256) | 32,212,254,720 | 32,212,254,720 (identical) |
| **N-gram embedding table** | 0 | **20,480,458,752** |
| Gated DeltaNet (linear attn) | 1,011,553,920 | 1,011,553,920 |
| MTP module | 844,640,768 | 858,624,768 |
| Token embedding | 508,559,360 | 508,559,360 |
| LM head | 508,559,360 | 508,559,360 |
| Vision encoder | 446,571,248 | 446,571,248 |
| Gated residual ("hyper_connection") | 0 | 343,023,616 |
| Full / sparse attention projections | 272,634,880 | 272,634,880 |
| Shared experts | 125,911,040 | 125,911,040 |
| N-gram layer projections/conv/norms (non-table) | 0 | 21,028,899 |
| Routers | 20,971,520 | 20,971,520 |
| QSA indexer | 0 | 13,109,760 |
| **Total** | **35,951,822,704** | **56,823,261,843** |

- HF API reports Qwen4 safetensors total 56,823,261,843 params (BF16 56,823,261,808 + 35 I64 index tensors). Qwen3.6 total is 35,951,822,704 (all BF16). — [Q4 API](https://huggingface.co/api/models/Qwen/Qwen4-35B-A3B?blobs=true); [Q3.6 API](https://huggingface.co/api/models/Qwen/Qwen3.6-35B-A3B?blobs=true)
- Tokenizer: "Qwen4 uses the same BPE vocabulary as the Qwen3.5 series", but it ships a new reference tokenizer / "Chat Encoding" implementation (`encoding_qwen4.py`, `tokenization_qwen4.py`, `tiktoken.model`). It needs `tiktoken` and `trust_remote_code=True`. A Jinja chat template is shipped in `tokenizer-compat/` "for backward compatibility only". The card warns that "although it produces the same formatted text, the resulting token IDs can be different, since the reference implementation distinguishes control tokens from regular tokens at the ID level". In the new encoding, a literal `<think>` typed by the user "is treated as ordinary text instead of a protocol delimiter". — [Q4 tokenizer README](https://huggingface.co/Qwen/Qwen4-35B-A3B/blob/main/README-tokenizer.md); [Q4 card](https://huggingface.co/Qwen/Qwen4-35B-A3B)
- Qwen3.6 ships a standard `tokenizer.json` / `vocab.json` / `merges.txt` and a `chat_template.jinja`, with no custom code. — [Q3.6 API file list](https://huggingface.co/api/models/Qwen/Qwen3.6-35B-A3B?blobs=true)

### Inferences
- Qwen4's routed experts, linear attention, attention projections, shared experts, routers, embeddings, LM head and vision encoder have exactly the same tensor sizes as Qwen3.6. The "new architecture" is the Qwen3.6 backbone plus four bolt-ons: n-gram table, sparse-attention indexer, gated residual, and a 1M position limit. Identical shapes do not mean identical weights. Qwen4 is described as separately pre-trained (see section 8).
- On every axis the marketing name "35B-A3B" describes, the two models are the same size. The real differences sit in components the name does not show.

### Gaps
- I did not hash the tensors, so I can't say whether any Qwen4 weights (for example the vision encoder) were reused from Qwen3.6.
- The config does not say whether the Qwen4 indexer's top-k is per KV head or shared. The card says only "MQA with 4 Query Heads and 1 Shared Key Head".

---

## 2. The n-gram embedding table, and why HF shows ~57B total / ~3.8B active

### Takeaway
The table is a hashed bigram/trigram embedding lookup (16 hash heads: 8 for bigrams, 8 for trigrams, each with ~10M rows of 128-dim vectors). It is injected once, at decoder layer index 1 (card: "layer 2"), and holds 20.48B parameters. Lookups are determined by the input tokens alone, so the table can sit in host RAM or on disk and be prefetched. The tech report cites as prior work DeepSeek's Engram paper ("Conditional memory via scalable lookup"), N-Grammer, Over-Tokenized Transformer, Gemma 3n per-layer embeddings, and "Scaling embeddings outperforms scaling experts". The ~57B total is the arithmetic sum: 35.48B backbone with vision + 20.48B n-gram table + 0.86B MTP. The ~3.8B "active" figure counts the token-embedding matrix. Counted the same way, Qwen3.6 is ~3.45B active.

### Cited Findings
- Card: "Number of Parameters: 35B with 3B activated, plus 20B n-gram embedding and 2B MTP"; "N-gram Embedding: 10,000,000 (bigrams/trigrams at layer 2)"; and "Combined with n-gram embeddings, the architecture improves model quality without extra compute or accelerator memory overhead." — [Q4 card](https://huggingface.co/Qwen/Qwen4-35B-A3B)
- Tensor layout: 128 shards `model.language_model.layers.1.ple.ple_embedding.ngram_embedding.shard_{0..127}.weight`, each of shape [1,250,028, 128]. That is 160,003,584 rows x 128 = 20,480,458,752 params. Supporting tensors: `ngram_heads_offsets` [16], `ngram_heads_vocab_sizes` [16], `layer_multipliers` [3], `key_proj` [8192, 2048], `value_proj` [2048, 2048], `conv1d` [8192, 1, 4], and norms. — [Q4 weight index](https://huggingface.co/Qwen/Qwen4-35B-A3B/blob/main/model.safetensors.index.json) and shard headers
- Config: `ngram_size 3`, `heads_per_ngram 8`, `ngram_vocab_size_base 10000000`, `ple_embed_dim 2048`, `split_ngram_parts 128`, `ple_layer_ids [2]`. — [Q4 config](https://huggingface.co/Qwen/Qwen4-35B-A3B/blob/main/config.json)
- HF blog: the "Per-Layer N-gram Embedding (PLE)" is "~20.5B" params and sits in the second decoder layer. "Each token reads 16 rows: eight lookups encode the last two tokens, and eight encode the last three". The layer "combines the 16 embeddings, gates them into each residual stream, and applies a short convolution". HF gives "~35B main parameters and ~3.8B active parameters per token ... (~56B total)". — [HF blog](https://huggingface.co/blog/qwen4)
- Tech report: n-gram embeddings use "multi-head hashing for embedding lookup", injected "through contextual gating". There is a single layer at Layer 2, "allowing host-memory prefetching to overlap with the computation of the first layer" (§2.3.1). Deterministic addressing "enables host-memory offloading and asynchronous prefetching" (§2.3). Scaling the n-gram vocabulary from 20V to 200V (V = Qwen3.5 base vocab) lowers loss monotonically, but downstream accuracy saturates (§2.3.2, Table 9). — [arXiv 2608.30320 HTML](https://arxiv.org/html/2608.30320v1)
- Tech report abstract: the flagship of that architecture, Qwen3.8-Flash-Next, is "125B total parameters, 6B activated per token, and an additional 51B parameters of n-gram embedding tables held off the accelerator". It is the same "plus n-gram" counting convention as the Qwen4 card. — [arXiv 2608.30320](https://arxiv.org/abs/2608.30320)
- Prior work cited in the report's references: Cheng et al. (2026) "Conditional memory via scalable lookup: a new axis of sparsity for large language models" (ACL 2026); Roy et al. (2022) "N-Grammer: augmenting transformers with latent n-grams"; Huang et al. (2025) "Over-tokenized transformer: vocabulary is generally worth scaling" (ICML 2025); Google DeepMind (2025) "Gemma 3n model overview"; Liu et al. (2026) "Scaling embeddings outperforms scaling experts in language models". — [arXiv 2608.30320 HTML](https://arxiv.org/html/2608.30320v1)
- vLLM's Qwen4 recipe passes the table's offload setting through a flag named `--engram-config '{"cpu_offload":true,...}'` (Ascend example). It states that the "N-gram embedding" table "is offloaded to host RAM by default". — [vLLM recipe](https://recipes.vllm.ai/Qwen/Qwen4-35B-A3B)
- Host memory needed for the table: "20.5 GB (FP8) or 41 GB (BF16)". GPU-resident weights: "39.7 GB (FP8) or 72.7 GB (BF16)". — [vLLM recipe](https://recipes.vllm.ai/Qwen/Qwen4-35B-A3B)
- llama.cpp (ggml-org GGUF card): "PLE n-gram table is lazy-loaded from disk under the default `--lazy-mode auto`, so it is not resident in RAM". The 20B table is quantized to IQ4_NL. — [ggml-org GGUF](https://huggingface.co/ggml-org/Qwen4-35B-A3B-GGUF)
- Conflict on llama.cpp behavior: one third-party tester reportedly saw ~21.4 GB of anonymous RSS in llama-server with default settings, meaning the table was pulled into RAM. Unsloth's flags (`--load-mode mmap --lazy-mode on -ot per_layer_token_embd=CPU`) fixed it. This comes from search-result snippets of community posts and was not verified by direct fetch. — search results incl. [Unsloth docs](https://unsloth.ai/docs/models/qwen4), [insiderllm](https://insiderllm.com/guides/qwen-4-35b-a3b-rtx-3090-3060/), [lilting.ch](https://lilting.ch/en/articles/qwen4-35b-a3b-evo-x2-m1max-test)
- The FP8 checkpoint explicitly converts the n-gram table to FP8: `quantization_config.modules_to_convert: ["ple.ple_embedding.ngram_embedding"]`, with block size [128,128]. — [Q4 FP8 config](https://huggingface.co/Qwen/Qwen4-35B-A3B-FP8/blob/main/config.json)

How the totals reconcile (computed from the header sums in section 1):
- Backbone without vision: 35,037,607,075 (~35.0B, the card's "35B"). Backbone with vision: 35,484,178,323.
- 35.48B + n-gram table 20.48B + MTP 0.86B = 56.82B, which is the HF "57B" badge (HF API total 56,823,261,843). The HF blog rounds this to "~56B".
- Active per token, text only (8/256 of routed experts + shared experts + all attention, DeltaNet, routers, gated residual, indexer, n-gram projections, LM head; excludes token-embedding matrix, MTP, vision): Qwen4 ≈ 3.32B; Qwen3.6 ≈ 2.95B.
- The same figure plus the full token-embedding matrix (0.509B): Qwen4 ≈ 3.83B (matches HF blog "~3.8B active"); Qwen3.6 ≈ 3.45B.
- The n-gram table adds only 16 rows x 128 = 2,048 looked-up values per token (negligible), but its 20.48B params still have to be stored somewhere.

### Inferences
- The "35B / 3B" marketing figure counts the Qwen3.6-sized backbone and leaves out the n-gram table and the MTP drafter. The card does disclose both ("plus 20B n-gram embedding and 2B MTP"). So the "35B" name hides real storage cost: the download is 57B params, not 35B. It is not hidden compute: per-token FLOPs rise only about 0.38B over Qwen3.6, mostly from the gated residual (0.34B).
- "~3.8B active" (HF blog) vs "3B activated" (card) is a counting-convention difference (whether the token-embedding table and new gated-residual/indexer params are counted). It is not a contradiction about the model. Even under the card's own convention, Qwen4 is ~0.38B more active than Qwen3.6.
- "2B MTP" vs 0.86B measured: the MTP layer itself is 858,624,768 params, and config `mtp_use_dedicated_embeddings: false` means it borrows the main embedding/LM head. 0.86B + 0.51B embed + 0.51B head ≈ 1.88B. That matches ggml-org's standalone "MTP BF16 3.76 GB" sidecar (3.76 GB / 2 bytes ≈ 1.88B). So "2B MTP" most likely counts the shared embedding and LM head. This is my reconstruction, not stated by Qwen.
- Per-head table size: 160,003,584 rows / 16 heads ≈ 10,000,224 rows per head. That is consistent with `ngram_vocab_size_base 10,000,000` rounded so it divides by 512 (8 heads per n-gram order x 2 orders = 16 heads; 16 x 128-dim = 2048 = `ple_embed_dim`). The card's "N-gram Embedding: 10,000,000" therefore means rows per hash head, not total n-grams. Exact per-head sizes are stored in `ngram_heads_vocab_sizes`, which I did not read (tensor values, not headers).
- Is this a known technique? Yes. It is the hashed n-gram "conditional memory" line of work. The report's own citation, "Conditional memory via scalable lookup" (Cheng et al., 2026), is the DeepSeek Engram paper (identification from my own knowledge; I did not fetch that paper). vLLM naming its flag `--engram-config` supports the link. The "PLE"/per-layer-embedding naming (config `ple_*`, HF blog "Per-Layer N-gram Embedding") echoes Gemma 3n's per-layer embeddings, also cited. So the n-gram table builds on published work (Engram-style hashed n-gram memory, Gemma-3n-style offloadable embeddings) and is not a Qwen invention.
- The card's "without extra compute or accelerator memory overhead" holds only if the table really stays in host RAM or on disk. It still costs about 20.5 GB (FP8) to 41 GB (BF16) of system RAM in vLLM. With some llama.cpp builds or flags it can end up resident.

### Gaps
- The exact hash function, and how the bigram/trigram heads are combined, are in §2.3 of the report, which my fetch did not fully extract.
- I found no official statement of prefetch latency or PCIe bandwidth needs for host-RAM offload.
- A search snippet claimed the Qwen3.8-Flash-Next card lists "20,000,000 (bigrams/trigrams at layer 2)". Not verified.

---

## 3. Context window: native 1,048,576 vs 262,144 (+ YaRN to ~1.01M)

### Takeaway
In the configs, the only position-related change is `max_position_embeddings` going from 262,144 to 1,048,576. RoPE settings are identical (theta 10M, `rope_type: default`), so Qwen4's 1M is not a YaRN or RoPE-base change. Qwen attributes it to the sparse-attention + linear-attention hybrid, which cuts the KV cache and attention cost in the 10 full-attention layers. The tech report says QSA was added in continued pretraining at 256K sequence length and evaluated up to 1M. Qwen has not published the actual training length behind the "native" 1M for Qwen4.

### Cited Findings
- Qwen3.6: "Context Length: 262,144 natively and extensible up to 1,010,000 tokens". YaRN is enabled by changing `rope_parameters` to `rope_type: yarn`, `factor: 4.0`, `original_max_position_embeddings: 262144` (`--max-model-len 1010000`). The card notes that open-source frameworks implement static YaRN, "potentially impacting performance on shorter texts". — [Q3.6 card](https://huggingface.co/Qwen/Qwen3.6-35B-A3B)
- Qwen4: "Context Length: 1,048,576 natively". Highlight: "Built on a hybrid of linear attention and sparse attention, the Qwen4 architecture delivers outstanding efficiency in long-sequence scenarios — with faster inference and a drastically reduced cache footprint, enabling a native 1,000,000-token context window." — [Q4 card](https://huggingface.co/Qwen/Qwen4-35B-A3B)
- Configs: Q3.6 `max_position_embeddings 262144`, Q4 `1048576`. Both have `rope_theta 10000000`, `rope_type default`, `partial_rotary_factor 0.25`. — [Q3.6 config](https://huggingface.co/Qwen/Qwen3.6-35B-A3B/blob/main/config.json); [Q4 config](https://huggingface.co/Qwen/Qwen4-35B-A3B/blob/main/config.json)
- QSA mechanism: a lightweight MQA indexer (4 query heads, 1 shared key head) average-pools keys into blocks of r=4 tokens, scores blocks, and selects top-K blocks totalling 2,048 tokens. It "follows the sparse-attention route of DSA" (DeepSeek Sparse Attention) with micro-block compression, cutting indexer cost from O(n²) to O(n²/r). It was introduced in continued pretraining at a 256K sequence length, in two stages (dense distillation of the indexer, then sparse training). The report shows RULER up to 1000K and MRCR at 1M, and kernel-level attention speedups at 1M context of 7.6x (prefill) and 4.9x (decode). — [arXiv 2608.30320 HTML](https://arxiv.org/html/2608.30320v1)
- HF blog: the indexer "groups tokens in fours and averages their keys", selects up to 512 groups, so attention reads up to 2,048 selected tokens plus at most three more from the last unfinished group. — [HF blog](https://huggingface.co/blog/qwen4)
- vLLM: `--max-model-len auto` uses the full 1,048,576 window "when KV cache allows", otherwise it lowers the limit. NVFP4 KV cache is "about 3.6x smaller than BF16 K/V" and "uses quantization-aware training". — [vLLM recipe](https://recipes.vllm.ai/Qwen/Qwen4-35B-A3B)
- Qwen4's recommended output budget: up to 262,144 reasoning tokens + 131,072 final-response tokens "within the 1M context length". Qwen3.6 recommended 32,768 tokens for most queries and 81,920 for competition problems. — [Q4 card](https://huggingface.co/Qwen/Qwen4-35B-A3B); [Q3.6 card](https://huggingface.co/Qwen/Qwen3.6-35B-A3B)

### Inferences
- Qwen3.6 already had 30 of 40 layers on linear attention (Gated DeltaNet, constant-size state), so its KV cache already grew with only 10 layers. Qwen4 keeps the full KV cache in those 10 layers. Sparse attention bounds the compute per query (2,048 selected tokens), not cache size. The "reduced cache footprint" claim likely also depends on the QAT'd NVFP4 KV cache and the fp8 indexer cache. This is an inference; Qwen gives no KV-cache GB comparison.
- The report says QSA was trained at 256K yet the Qwen4 card claims "native" 1M with no YaRN. Either Qwen4 trained further at longer lengths, or "native" means it extrapolates without RoPE scaling. Qwen does not say which; the video should present "native 1M" as Qwen's claim, not a verified training length.

### Gaps
- No Qwen4-specific KV-cache memory figures (GB at 1M) from Qwen.
- No statement of the longest sequence length used in Qwen4-35B-A3B training.
- No published long-context benchmark comparison between Qwen3.6+YaRN at 1M and Qwen4 native at 1M in the sources read.

---

## 4. Modalities

### Takeaway
Both models are natively multimodal (image + video + text in, text out) and share an identically-sized 27-layer vision encoder (446,571,248 params). Qwen3.6 has no separate VL variant in the official Qwen org. Multimodality is not new in Qwen4.

### Cited Findings
- Both repos are tagged `image-text-to-text` and described as "Causal Language Model with Vision Encoder". — [Q4 API](https://huggingface.co/api/models/Qwen/Qwen4-35B-A3B?blobs=true); [Q3.6 API](https://huggingface.co/api/models/Qwen/Qwen3.6-35B-A3B?blobs=true); [Q4 card](https://huggingface.co/Qwen/Qwen4-35B-A3B); [Q3.6 card](https://huggingface.co/Qwen/Qwen3.6-35B-A3B)
- Both cards show image (`image_url`) and video (`video_url`) API examples. Qwen3.6's benchmark tables include MMMU and VideoMME. — [Q3.6 card](https://huggingface.co/Qwen/Qwen3.6-35B-A3B); [Q4 card](https://huggingface.co/Qwen/Qwen4-35B-A3B)
- Both vision configs: depth 27, hidden 1152, intermediate 4304, 16 heads, patch 16, spatial_merge 2, temporal_patch 2, out_hidden 2048. Same image/video token IDs (248056/248057). — both configs
- Qwen3.6 serving docs include a `--language-model-only` vLLM flag to skip the vision encoder. The Qwen4 config has `language_model_only: false`. — [Q3.6 card](https://huggingface.co/Qwen/Qwen3.6-35B-A3B); [Q4 config](https://huggingface.co/Qwen/Qwen4-35B-A3B/blob/main/config.json)
- HF API search of the Qwen org for "Qwen3.6-35B" returns only `Qwen3.6-35B-A3B` and `Qwen3.6-35B-A3B-FP8`, with no separate VL repo. — https://huggingface.co/api/models?author=Qwen&search=Qwen3.6-35B
- Qwen4 long-video guidance: set `longest_edge` to 469,762,048 ("224k video tokens") for hour-scale video. Default video sampling is fps=2. — [Q4 card](https://huggingface.co/Qwen/Qwen4-35B-A3B); [HF blog](https://huggingface.co/blog/qwen4)
- HF blog text calls the pipeline "any-to-any", but the code uses `image-text-to-text`. Outputs are text only. — [HF blog](https://huggingface.co/blog/qwen4)

### Inferences
- A video claim like "Qwen4 now sees images and video" would be misleading: Qwen3.6-35B-A3B already did, with a same-shaped encoder.

### Gaps
- Whether the vision encoder weights changed between versions (not hashed).

---

## 5. Thinking / reasoning mode

### Takeaway
Qwen3.6 has a boolean `enable_thinking` (default on), no `/think` `/nothink` soft switch, and an opt-in `preserve_thinking`. Qwen4 replaces this with graded `reasoning_effort` levels (`xhigh`/`high`/`low`/`off`, default `high`) and turns `preserve_thinking` on by default. Recommended thinking-mode presence_penalty dropped from 1.5 to 0.0.

### Cited Findings
- Qwen3.6: "operate in thinking mode by default, generating thinking content ... `<think>\n...</think>\n\n`". It is disabled with `chat_template_kwargs: {"enable_thinking": False}`. "Qwen3.6 does not officially support the soft switch of Qwen3, i.e., `/think` and `/nothink`." `preserve_thinking` is a "new option". By default "only the thinking blocks generated in handling the latest user message is retained". — [Q3.6 card](https://huggingface.co/Qwen/Qwen3.6-35B-A3B)
- Qwen4: "By default, Qwen4 operates in thinking mode `reasoning_effort="high"` and `preserve_thinking` enabled." Levels: `xhigh` ("complex tasks where quality matters most"), `high` (default), `low`, `off`. "`enable_thinking=False` is equivalent to `reasoning_effort="off"`". "the model may judge a task simple enough to answer directly without thinking, even at non-`off` reasoning effort levels." — [Q4 card](https://huggingface.co/Qwen/Qwen4-35B-A3B)
- The Qwen4 chat encoding inserts a system line "Reasoning effort is set to high." (shown in the token dump). — [Q4 tokenizer README](https://huggingface.co/Qwen/Qwen4-35B-A3B/blob/main/README-tokenizer.md)
- Conflict: the vLLM recipe says clients set `reasoning_effort` to "`none` to disable thinking", while the Qwen card says `off`. — [vLLM recipe](https://recipes.vllm.ai/Qwen/Qwen4-35B-A3B) vs [Q4 card](https://huggingface.co/Qwen/Qwen4-35B-A3B)
- Sampling, Qwen3.6: thinking general T=1.0, top_p=0.95, top_k=20, min_p=0, presence_penalty=1.5. Thinking precise coding T=0.6, top_p=0.95, top_k=20, presence_penalty=0.0. Non-thinking T=0.7, top_p=0.80, top_k=20, presence_penalty=1.5. — [Q3.6 card](https://huggingface.co/Qwen/Qwen3.6-35B-A3B)
- Sampling, Qwen4: thinking T=1.0, top_p=0.95, top_k=20, min_p=0.0, presence_penalty=0.0, repetition_penalty=1.0. Non-thinking T=0.7, top_p=0.80, top_k=20, min_p=0.0, presence_penalty=1.5. — [Q4 card](https://huggingface.co/Qwen/Qwen4-35B-A3B)
- `generation_config.json` is byte-identical in substance for both (T=1.0, top_k=20, top_p=0.95, eos [248046, 248044]). — https://huggingface.co/Qwen/Qwen4-35B-A3B/blob/main/generation_config.json ; https://huggingface.co/Qwen/Qwen3.6-35B-A3B/blob/main/generation_config.json
- Qwen4 marketing claim: "thinking is markedly more concise across all effort levels, with the levels now clearly better separated". — [Q4 card](https://huggingface.co/Qwen/Qwen4-35B-A3B)
- Reasoning parser changed from `qwen3` (Qwen3.6 vLLM/SGLang) to `qwen4`, and the tool parser from `qwen3_coder` to `qwen4`. — [Q3.6 card](https://huggingface.co/Qwen/Qwen3.6-35B-A3B); [vLLM recipe](https://recipes.vllm.ai/Qwen/Qwen4-35B-A3B)

### Inferences
- Both default to thinking on. The real changes are graded effort control and history-preserving thinking by default, both of which raise default context and token usage in multi-turn use. Qwen4's card itself warns that lower effort "does not always reduce overall task completion time".

### Gaps
- No published token-count data in the sources read to back the "more concise thinking" claim against Qwen3.6.

---

## 6. License, file sizes, quantizations, hardware

### Takeaway
Both are Apache-2.0. The official Qwen4 BF16 repo is 113.7 GB (105.9 GiB) and FP8 is 60.2 GB (56.1 GiB), versus 71.9 GB / 37.5 GB for Qwen3.6, so the reported 114 GB / 60 GB is confirmed. Official Qwen-org quants are FP8 only for both; GGUF and MLX come from ggml-org / mlx-community / Unsloth (HF-partnered or third-party, not `Qwen/`). Qwen's own card gives no hardware requirements. vLLM's recipe says one H200 or Blackwell GPU, or one H100 for FP8, plus 20.5–41 GB of host RAM for the n-gram table. "Runs on laptops" comes from third parties using aggressive GGUF quants and disk-backed tables, not from Qwen.

### Cited Findings
- License: `apache-2.0` on both repos (LICENSE file present in both). — [Q4 API](https://huggingface.co/api/models/Qwen/Qwen4-35B-A3B?blobs=true); [Q3.6 API](https://huggingface.co/api/models/Qwen/Qwen3.6-35B-A3B?blobs=true)
- Repo sizes (sum of all file sizes, HF API):

| Repo | Bytes | GB (1e9) | GiB | Param dtypes |
|---|---|---|---|---|
| Qwen/Qwen4-35B-A3B (BF16) | 113,675,734,170 | 113.68 | 105.87 | BF16 56.82B + 35 I64 |
| Qwen/Qwen4-35B-A3B-FP8 | 60,201,793,218 | 60.20 | 56.07 | F8_E4M3 53.50B + BF16 3.33B |
| Qwen/Qwen3.6-35B-A3B (BF16) | 71,926,859,142 | 71.93 | 66.99 | BF16 35.95B |
| Qwen/Qwen3.6-35B-A3B-FP8 | 37,493,008,985 | 37.49 | ~34.9 | F8_E4M3 34.45B + BF16 1.50B |

  — [Q4 API](https://huggingface.co/api/models/Qwen/Qwen4-35B-A3B?blobs=true); [Q4 FP8 API](https://huggingface.co/api/models/Qwen/Qwen4-35B-A3B-FP8?blobs=true); [Q3.6 API](https://huggingface.co/api/models/Qwen/Qwen3.6-35B-A3B?blobs=true); [Q3.6 FP8 API](https://huggingface.co/api/models/Qwen/Qwen3.6-35B-A3B-FP8?blobs=true)
- The weight-only `total_size` in the Qwen4 BF16 index is 113,646,523,896 bytes. — [Q4 index](https://huggingface.co/Qwen/Qwen4-35B-A3B/blob/main/model.safetensors.index.json)
- Qwen4 FP8 is block-wise FP8 (128x128, dynamic activations), and the n-gram table is explicitly converted to FP8. — [Q4 FP8 config](https://huggingface.co/Qwen/Qwen4-35B-A3B-FP8/blob/main/config.json)
- Odd detail: the `tiktoken.model` file differs in size between the BF16 repo (4,827,458 bytes) and the FP8 repo (4,579,414 bytes), though both claim the same vocabulary. Unexplained. — [Q4 API](https://huggingface.co/api/models/Qwen/Qwen4-35B-A3B?blobs=true); [Q4 FP8 API](https://huggingface.co/api/models/Qwen/Qwen4-35B-A3B-FP8?blobs=true)
- HF blog lists "official checkpoints: BF16, FP8, oMLX, and GGUF". GGUF in the ggml-org repo: Q4_K_M, Q6_K, Q8_0. MLX: oQ4e and a 4-bit text-only mlx-community variant. — [HF blog](https://huggingface.co/blog/qwen4)
- ggml-org GGUF sizes: Q2_K "27.9 GB"; Q4_K_M "32.9 GB" (+ MTP Q4_0 1.09 GB); Q8_0 "49 GB" (+ MTP Q8_0 2.01 GB); MTP BF16 3.76 GB; a Q8_0 mmproj for vision. The page itself lists "56B params". — [ggml-org GGUF](https://huggingface.co/ggml-org/Qwen4-35B-A3B-GGUF)
- The Qwen4 card does not give hardware requirements; it links to third-party VRAM-calculator Spaces and says "we recommend using Qwen4-35B-A3B via APIs". — [Q4 card](https://huggingface.co/Qwen/Qwen4-35B-A3B)
- Qwen3.6 card serving examples use `--tp-size 8` / `--tensor-parallel-size 8` and give no VRAM figure. — [Q3.6 card](https://huggingface.co/Qwen/Qwen3.6-35B-A3B)
- vLLM recipe: one NVIDIA GPU (H200 or datacenter Blackwell), one AMD MI350X/MI355X, and other options. "H100 and DGX Spark (GB10) fit the FP8 checkpoint." GPU weights 39.7 GB (FP8) / 72.7 GB (BF16) + host RAM 20.5 GB (FP8) / 41 GB (BF16) for the n-gram table. — [vLLM recipe](https://recipes.vllm.ai/Qwen/Qwen4-35B-A3B)
- HF blog deployment examples: BF16 on one H200 141GB (vLLM/SGLang); FP8 on one H100 80GB (SageMaker ml.p5.4xlarge). Throughput on H200 with vLLM is ~330 tok/s single request and ~2,660 tok/s at 64 concurrent. User comments (unverified) report ~60 tok/s with Unsloth UD-IQ3_S on an RTX 3060 12GB. — [HF blog](https://huggingface.co/blog/qwen4)
- Third-party "laptop/consumer" claims (search-snippet level, not verified by fetch): "127 tok/s on an RTX 3090, and It Runs on a 3060" ([insiderllm](https://insiderllm.com/guides/qwen-4-35b-a3b-rtx-3090-3060/)); Q4_K_M running on a 32 GB Mac thanks to the disk-lazy table; "even IQ1_S is ~20 GiB because the n-gram embedding table refuses to shrink" (attributed in search snippets to community guides); a Towards AI post titled "Qwen4 is finally open: slower than Qwen3.6, better on my coding test" ([Towards AI](https://pub.towardsai.net/qwen4-is-finally-open-slower-than-qwen3-6-better-on-my-coding-test-4d6bba1d3fc2)). HF blog title: "Cutting-edge intelligence on-device". — [HF blog](https://huggingface.co/blog/qwen4)

### Inferences
- "35B" in the name understates storage. The BF16 download is ~58% larger than Qwen3.6's (113.7 vs 71.9 GB), and FP8 is ~61% larger (60.2 vs 37.5 GB), almost entirely because of the n-gram table.
- Laptop/consumer viability depends on GGUF quantization plus keeping the 20B table on disk. That is a llama.cpp engineering choice, not an official Qwen hardware statement. Qwen's own guidance is datacenter-class GPUs or the API.

### Gaps
- No official AWQ/GPTQ/Int4 quant from the `Qwen/` org found (HF org search shows only BF16 and FP8 for Qwen4).
- No official Qwen minimum-RAM/VRAM statement.

---

## 7. Tooling support at launch

### Takeaway
HF's blog claims "day-0 support across transformers, llama.cpp, Llama App, vLLM, SGLang, MLX". The details are less clean: vLLM support needed an unreleased version (0.36.0 nightly or a dedicated `qwen4` Docker image), the config was written by a transformers dev build (5.26.0.dev0), the tokenizer needs `trust_remote_code`, llama.cpp support depends on a specific PR, and mlx-lm support was "on its way". Qwen3.6, by contrast, ran on released versions (vllm>=0.19.0, sglang>=0.5.10) with a standard tokenizer.

### Cited Findings
- HF blog: "day-0 support across transformers, llama.cpp, Llama App, vLLM, SGLang, MLX". MLX is partial: "mlx-lm support for the language model is on its way to the official repository", while oMLX is available now. vLLM and SGLang have dedicated `qwen4` Docker images. — [HF blog](https://huggingface.co/blog/qwen4)
- vLLM: minimum version 0.36.0, "not released yet". Install a nightly wheel or use `vllm/vllm-openai:qwen4`. — [vLLM recipe](https://recipes.vllm.ai/Qwen/Qwen4-35B-A3B)
- llama.cpp: "Requires a llama.cpp build with `qwen4_moe` support" (links PR #33626). The n-gram table is lazy-loaded from disk by default (`--lazy-mode auto`). — [ggml-org GGUF](https://huggingface.co/ggml-org/Qwen4-35B-A3B-GGUF)
- llama.cpp MTP: `--spec-type draft-mtp --spec-draft-n-max 3`, reported +22% generation speed on Apple M5 with Q4. — [HF blog](https://huggingface.co/blog/qwen4)
- Q4 config `transformers_version: 5.26.0.dev0`; Q3.6 config `4.57.1`. — [Q4 config](https://huggingface.co/Qwen/Qwen4-35B-A3B/blob/main/config.json); [Q3.6 config](https://huggingface.co/Qwen/Qwen3.6-35B-A3B/blob/main/config.json)
- The Q4 card names SGLang, vLLM and TokenSpeed for serving, and llama.cpp, ollama, unsloth, mlx-vlm and LiteRT-LM for local use. The Q4 tokenizer requires `tiktoken` + `trust_remote_code=True`. — [Q4 card](https://huggingface.co/Qwen/Qwen4-35B-A3B)
- Qwen3.6: "`sglang>=0.5.10` is recommended", "`vllm>=0.19.0` is recommended", and the "latest `transformers`" is required; KTransformers is also listed. — [Q3.6 card](https://huggingface.co/Qwen/Qwen3.6-35B-A3B)
- Post-launch change: "Update (2026/12/07): The Multi-Token Prediction (MTP) module has been updated to improve generation speed; the main model weights remain unchanged". The repos were last modified 2026-12-08. — [Q4 card](https://huggingface.co/Qwen/Qwen4-35B-A3B); [Q4 API](https://huggingface.co/api/models/Qwen/Qwen4-35B-A3B?blobs=true)
- Conflicting third-party reports exist on whether default llama.cpp keeps the n-gram table off-RAM (see section 2). — search snippets: [Unsloth](https://unsloth.ai/docs/models/qwen4), [lilting.ch](https://lilting.ch/en/articles/qwen4-35b-a3b-evo-x2-m1max-test)

### Inferences
- "Day-0 support" was true in the sense that working paths existed on launch day (nightly/Docker builds, PR builds, remote-code tokenizer). It was not true in the sense of `pip install` of stable releases. The n-gram table specifically needed new engine features (vLLM host-RAM offload, the llama.cpp lazy loader).

### Gaps
- The exact merge date and release tag of llama.cpp PR #33626, and of the transformers release containing `qwen4_moe`, were not checked.
- Whether SGLang's day-one support included host-RAM offload of the n-gram table (SGLang cookbook not fetched).

---

## 8. Technical report, training data, post-training disclosures

### Takeaway
There is no Qwen4-35B-A3B-specific technical report. The card's citation points to the architecture report "On the Design of Qwen3.8-Next Architecture: Evaluation, Efficiency, and Training Stability" (arXiv 2608.30320, submitted 31 Aug 2026, 36 Qwen authors). It covers a different, larger model (Qwen3.8-Flash-Next, 125B-A6B + 51B n-gram) and gives ablation-scale token counts, not Qwen4's. The Qwen4 card discloses no training tokens or data mix, only "Pre-training & Post-training". Qwen3.6 also had no tech report, only a blog post.

### Cited Findings
- Q4 card citation: `@techreport{qwen2026design, title = {On the Design of {Qwen3.8-Next} Architecture: Evaluation, Efficiency, and Training Stability}, institution = {Alibaba Group}, month = {August}, year = {2026}}`, with no URL in the card. "Training Stage: Pre-training & Post-training." — [Q4 card](https://huggingface.co/Qwen/Qwen4-35B-A3B)
- The report on arXiv: 2608.30320, v1 submitted 31 August 2026, 36 authors (Zihan Qiu ... Dayiheng Liu). — [arXiv](https://arxiv.org/abs/2608.30320)
- Report abstract: Qwen3.8-Flash-Next (125B total, 6B active, +51B n-gram) beats its 397B-A17B predecessor on 8 of 14 pre-training benchmarks and trails on the rest by ≤2.6 points, "using 1/3 the activated parameters, 1/3 the training tokens, and roughly 1/9 the training FLOPs". It also covers the Gated Residual and the Muon optimizer (makes batch-size warmup unnecessary, improves stability). — [arXiv](https://arxiv.org/abs/2608.30320)
- Report token counts are only for ablations: 25B-A3B ablation with 400B tokens @4K then 80B @32K; residual ablation 560B tokens; QSA CPT stage ~200B tokens; batch-size/LR experiments at 4T and 419B (one sentence says "44T", probably a typo vs the caption's 4T). — [arXiv HTML](https://arxiv.org/html/2608.30320v1)
- Gated Residual: four RMS-normalized residual branches, read through an elementwise sigmoid gate; "belongs to the HC [hyper-connections] family"; drops the H_res mixing operator. Table 5: mHC (dynamic) loss 1.594 / avg 54.47 vs GR 1.590 / 54.66. — [arXiv HTML](https://arxiv.org/html/2608.30320v1)
- MTP in the report: four-step speculative decoding gives mean accepted length 4.07 with QSA vs 4.06 with full attention (Table 4). — [arXiv HTML](https://arxiv.org/html/2608.30320v1)
- Q4 card framing: "Since the release of Qwen3.8-Flash-Next, the community has embraced the Qwen4 architecture ..."; "Building on the same architecture and training techniques [as Qwen4-Max], the Qwen4 open model series is now on its way". It links the Qwen4-Max blog (https://qwen.ai/blog?id=qwen4-max), whose body could not be fetched (only the headline "Qwen4-Max：新同事，已就位" was returned). — [Q4 card](https://huggingface.co/Qwen/Qwen4-35B-A3B)
- Qwen3.6: no tech report linked. Blog at https://qwen.ai/blog?id=qwen3.6-35b-a3b. The citation is the blog title "Agentic Coding Power, Now Open to All" (April 2026); the repo was created 2026-04-15. It is described as "the first open-weight variant of Qwen3.6", following "the February release of the Qwen3.5 series". — [Q3.6 card](https://huggingface.co/Qwen/Qwen3.6-35B-A3B); [Q3.6 API](https://huggingface.co/api/models/Qwen/Qwen3.6-35B-A3B?blobs=true)
- Qwen4's post-training claims are qualitative only: "Significantly enhanced long-horizon agentic capabilities", "Improved token efficiency". Benchmarks are an image (score.png), partly cited from Artificial Analysis and the Mercor leaderboard, plus an in-house "Work360" benchmark. — [Q4 card](https://huggingface.co/Qwen/Qwen4-35B-A3B)

### Inferences
- The architecture behind Qwen4-35B-A3B is publicly documented (via the Qwen3.8-Next report). How this specific model was trained (tokens, data, RL recipe) is not. Any "trained on X trillion tokens" claim for Qwen4-35B-A3B in marketing or press should be treated as unsourced unless it cites something newer than what I found.
- The card itself names Qwen3.8-Flash-Next as the architecture's first public outing (August 2026). So "Qwen4 architecture" is a rebrand of an architecture shipped ~3 months earlier under a 3.8 version number.

### Gaps
- No pre-training token count, data mix, or RL/post-training details for Qwen4-35B-A3B in any source read.
- The Qwen4-Max blog body could not be retrieved (likely a JavaScript-rendered page), so any disclosures there are unverified.
- Whether the Qwen4-35B-A3B pre-training started from Qwen3.6 weights (continued pretraining) or from scratch is not stated anywhere I found.
