# Qwen4 keeps the name, grows the model

Qwen4-35B-A3B is a real upgrade over Qwen3.6-35B-A3B for agentic and coding work. But the launch was framed so that nobody could check the gain over that predecessor, and a large part of the gain appears to come from thinking roughly twice as long. Alibaba's launch chart compared the new model with Qwen3.8-27B, Qwen3.8-Flash-Next and "Inkling2 Mini". It never compared it with Qwen3.6-35B-A3B, and only 2 of the predecessor's roughly 50 published benchmarks carried over. Inside, the model is the same 40-layer, 256-expert backbone as Qwen3.6, with routed experts of **exactly 32,212,254,720 parameters in both**. Qwen added four pieces to that backbone: a **20.48B-parameter hashed n-gram lookup table**, a sparse-attention indexer, a gated residual stream and a 1M position limit. As a result the checkpoint holds **56.82B parameters against 35.95B**, and the BF16 download is **113.7 GB against 71.9 GB**, all under the same "35B-A3B" name. Independent data from Artificial Analysis (AA) confirms large agentic jumps over Qwen3.6: Terminal-Bench 4.1 went from 0.0% to 21.2%, and AutomationBench from 5.2% to 57.9%. The model also has the best score in its size class (25). But AA ranks it **last of 16 for verbosity**, at about 205k output tokens per task, and it trails the smaller dense Qwen3.8-27B on hard reasoning and medical long-context tests. Users are split along predictable lines. English-language coders report fewer thinking loops and better prose. Non-English users have documented foreign-language fragments in **5–36% of answers, against close to 0% on Qwen3.6**. The first week also brought a run of tooling breakage. All of this rests on a record that is **one week old**. Reddit and X could not be read for this research, nobody has run the two models side by side on the same hardware, and nobody independent has tested the 1M-token context at full length.

## Alibaba benchmarked against everything except the model it replaces

### Launch timing and the exact words

The weights went up before the announcement. The Hugging Face repo was created at **2026-12-03 02:45 UTC** ([HF API](https://huggingface.co/api/models/Qwen/Qwen4-35B-A3B)). Early coverage therefore called it an unannounced "stealth" drop ([The New Stack](https://thenewstack.io/alibaba-qwen4-open-weights/), seen only as a search summary). The official @Alibaba_Qwen X post has a status ID that decodes to **2026-12-04 02:06 UTC**, which was the evening of Dec 3 in US Pacific time ([X @Alibaba_Qwen](https://x.com/Alibaba_Qwen/status/2128672205282435077)). The Hugging Face partner blog and the press coverage are both dated Dec 4 ([HF blog](https://huggingface.co/blog/qwen4); [VentureBeat](https://venturebeat.com/technology/qwen4-35b-a3b-stuns-a-small-fast-cheap-apache-2-0-open-weights-model-that-can-run-locally-on-standard-laptops)). The model card itself says only "December 2026". On Dec 7 the card added a note that the Multi-Token Prediction (MTP) module had been updated "to improve generation speed; the main model weights remain unchanged" ([HF model card](https://huggingface.co/Qwen/Qwen4-35B-A3B)). The "Dec 3 vs Dec 4" disagreement between sources comes from time zones and from the gap between repo creation and announcement. It is not a real dispute.

The official claims fall into four groups. The X post, readable only as a truncated search title because X returned HTTP 402, reads: **"A native multimodal MoE model (35B total, 3B activated), 1M-token native context. Outperforms dense Qwen3.8-27B, and matches Qwen3.8-Flash-Next at ~1/3 the size. Enhanced age…"** ([X @Alibaba_Qwen](https://x.com/Alibaba_Qwen/status/2128672205282435077), wording corroborated by [VentureBeat](https://venturebeat.com/technology/qwen4-35b-a3b-stuns-a-small-fast-cheap-apache-2-0-open-weights-model-that-can-run-locally-on-standard-laptops)). The @QwenDevs post adds: "Only 3B active parameters with native multimodality, **you can run it on a single GPU when quantized**". It names no GPU, VRAM amount, quantization level or context length ([X @QwenDevs](https://x.com/QwenDevs/status/2128676358192857276)). The model card's three highlights are as follows ([HF model card](https://huggingface.co/Qwen/Qwen4-35B-A3B)).

- **Architecture efficiency.** The hybrid of linear and sparse attention delivers "faster inference and a drastically reduced cache footprint, enabling a native 1,000,000-token context window". N-gram embeddings improve quality "**without extra compute or accelerator memory overhead**".
- **Agentic ability.** "Significantly enhanced long-horizon agentic capabilities".
- **Token efficiency.** "**thinking is markedly more concise across all effort levels**".

The card also recommends that users integrate the model "via APIs" before it describes self-hosting.

### The single launch chart: 12 benchmarks, four bars, no predecessor

The official card has one benchmark chart, published only as an image. The values below were read off that image by eye and checked against press transcriptions where those existed. They matched ([score.png](https://qianwen-res.oss-cn-beijing.aliyuncs.com/qwen4-35ba3b/score.png), embedded in the [HF model card](https://huggingface.co/Qwen/Qwen4-35B-A3B)).

| Benchmark | Qwen4-35B-A3B | Qwen3.8-Flash-Next | Qwen3.8-27B | Inkling2 Mini |
|---|---|---|---|---|
| DeepSWE v1.1 | **61.8** | 58.7 | 42.2 | 48.2 |
| Terminal Bench 4.1 (AA-sourced) | 21.2 | **24.2** | 5.6 | 5.6 |
| FrontierCode-AA 2.0 (AA-sourced) | 16.1 | **27.1** | 14.9 | 15.1 |
| NL2Repo | **51.7** | 48.1 | 42.3 | 41.8 |
| Work360 (Qwen-internal) | 42.9 | **43.7** | 37.1 | 30.4 |
| APEX Agents v1.1 (Mercor leaderboard) | 59.0 | **61.0** | 47.5 | 50.9 |
| AA-Briefcase v1.1 Elo (AA-sourced) | 1486 | **1567** | 1391 | 1263 |
| AutomationBench-AA (AA-sourced) | **57.9** | 55.9 | 48.2 | 41.8 |
| HealthBench Professional | **47.4** | 34.8 | 29.8 | 45.7 |
| GPQA | 86.9 | **91.7** | 89.2 | 86.9 |
| Chartography | 27.8 | 24.6 | 27.8 | 22.1 |
| VideoIndex | **52.9** | 51.4 | 51.9 | 44.0 |

The chart broadly supports the two headline claims, with qualifications the X post leaves out. Against Qwen3.8-27B, Qwen4 wins 10 benchmarks, ties Chartography and **loses GPQA (86.9 vs 89.2)**. Against Flash-Next the split is **6 wins and 6 losses**. The widest gaps run against Qwen4: **FrontierCode-AA 16.1 vs 27.1** and GPQA 86.9 vs 91.7. On GPQA, Qwen4 ties for last of the four models. VentureBeat reported the same 6–6 split ([VentureBeat](https://venturebeat.com/technology/qwen4-35b-a3b-stuns-a-small-fast-cheap-apache-2-0-open-weights-model-that-can-run-locally-on-standard-laptops)). So "matches" is a fair word for a 6–6 split, as long as you do not ask which six it loses. Four of the twelve rows are Artificial Analysis measurements and one comes from Mercor's leaderboard, according to the chart's own footnotes. Work360 is Qwen's own internal benchmark ([HF model card](https://huggingface.co/Qwen/Qwen4-35B-A3B)).

**One conflict needs flagging.** A third-party reprint of Alibaba's table gives Qwen4's APEX Agents score as **53.9**, while the official image reads **59.0** ([turiloop](https://turiloop.com/blog/qwen4-35b-a3b-local-vram-vs-api) vs [score.png](https://qianwen-res.oss-cn-beijing.aliyuncs.com/qwen4-35ba3b/score.png)). Because the image was read by eye, this cell should be checked again before it appears on screen.

The "~1/3 the size" claim can be reconciled, though only through a source Alibaba did not cite. VentureBeat gave Flash-Next's size inconsistently, as "176B" in its text and "125B MoE" in a footnote ([VentureBeat](https://venturebeat.com/technology/qwen4-35b-a3b-stuns-a-small-fast-cheap-apache-2-0-open-weights-model-that-can-run-locally-on-standard-laptops)). The architecture report describes Flash-Next as "125B total parameters, 6B activated per token, and an additional 51B parameters of n-gram embedding tables" ([arXiv 2608.30320](https://arxiv.org/abs/2608.30320)). So 125B and 176B are the same model counted with and without its lookup table. *By this report's own arithmetic*, Qwen4 is about 0.28× Flash-Next on backbone size (35B/125B) and about 0.32× on total size (56.8B/176B). The "~1/3" holds as long as the same convention is used on both sides.

### What the launch left out

The most consequential omission is the predecessor itself. The Qwen3.6-35B-A3B card had a table of roughly 50 rows across five models. That table included its own predecessor, Qwen3.5-35B-A3B, along with Gemma 4 and, for vision, Claude Sonnet 4.5. It also showed the cases where Qwen3.6 lost: the dense Qwen3.5-27B beat it on SWE-bench Verified (75.0 vs 73.4), SWE-bench Pro, TAU3, MCP-Atlas, HLE and others ([Qwen3.6 card](https://huggingface.co/Qwen/Qwen3.6-35B-A3B)). The Qwen4 card drops the following benchmarks that Qwen3.6 had reported:

- the SWE-bench family
- MMLU-Pro, MMLU-Redux and SuperGPQA
- LiveCodeBench v6
- the HMMT and AIME26 maths sets
- every one of the roughly 22 vision benchmarks, including MMMU, MathVista and VideoMME

**Only GPQA and NL2Repo appear on both cards** ([Qwen3.6 card](https://huggingface.co/Qwen/Qwen3.6-35B-A3B); [Qwen4 card](https://huggingface.co/Qwen/Qwen4-35B-A3B)). On those two, GPQA moved from **86.0 to 86.9 (+0.9)**. NL2Repo jumped from **29.4 to 51.7**, but neither card states the harness used for Qwen's own models, so that jump may not be a like-for-like comparison. Terminal-Bench cannot be compared at all, because Qwen3.6 reported version 2.0 (51.5) and Qwen4 reported version 4.1 (21.2).

The other omissions follow the same pattern:

- **No long-context evidence.** The chart has no long-context or retrieval benchmark, despite the "native 1,000,000-token context" headline.
- **No hardware or VRAM requirement.** The card gives neither ([HF model card](https://huggingface.co/Qwen/Qwen4-35B-A3B)).
- **No baseline for the token-efficiency claim.** The card never says what "markedly more concise" is measured against.
- **No training disclosures.** The card gives no training-token count, no data mix and no post-training recipe. Its citation points to an August 2026 report on the Qwen3.8-Next *architecture* ([arXiv 2608.30320](https://arxiv.org/abs/2608.30320)), which describes a different and larger model. The card itself says "Since the release of Qwen3.8-Flash-Next, the community has embraced the Qwen4 architecture" ([HF model card](https://huggingface.co/Qwen/Qwen4-35B-A3B)). In other words, the "Qwen4 architecture" first shipped about three months earlier under a 3.8 version number.

### The press, not Alibaba, invented "runs on a laptop"

No official text found makes a laptop claim. VentureBeat's headline did: "**…open weights model that can run locally on standard laptops**". Its body specified "a standard 24 GB Apple MacBook Air or MacBook Pro… or a mid-range Windows laptop with 32 GB of memory", based on community quantizations of about 18–25 GB ([VentureBeat](https://venturebeat.com/technology/qwen4-35b-a3b-stuns-a-small-fast-cheap-apache-2-0-open-weights-model-that-can-run-locally-on-standard-laptops)). Wccftech went further: "**Run Comfortably On Everyday Laptops**". It described only the wins against Flash-Next, not the six losses ([Wccftech](https://wccftech.com/alibaba-qwen4-35b-a3b-llm-1m-context-run-everyday-laptops/)). Other headlines, known only from search titles, include "can run on a 24 GB Mac" ([mlq.ai](https://mlq.ai/news/alibaba-releases-open-qwen4-35b-a3b-model-that-can-run-on-a-24-gb-mac/)) and "Packs a 1M-Token Window Into One GPU" ([AlphaSignal](https://alphasignal.ai/news/alibaba-s-qwen4-35b-a3b-packs-a-1m-token-window-into-one-gpu)). A Catalan outlet's URL slug confused the active parameters with the total size: "3,000 million parameters and a single GPU" ([modernetdigital.cat](https://www.modernetdigital.cat/en/tech/qwen4-35b-a3b-3000-millions-parameters-one-gpu/20261205162823064997.html)). Credit where due: **VentureBeat was also the only outlet found that reported the 56.82B on-disk count, the verbosity ranking and the 6–6 split**. None of the coverage mentioned Qwen3.6-35B-A3B. The Qwen3.6 launch was amplified the same way. The Decoder's headline said it "leads Google's Gemma 4 across agentic coding benchmarks" and that it "leads every coding benchmark listed". That was true only against Gemma, because Qwen's own Qwen3.5-27B scored higher on SWE-bench Verified ([The Decoder](https://the-decoder.com/alibabas-open-model-qwen3-6-leads-googles-gemma-4-across-agentic-coding-benchmarks/)).

On the wider family, Qwen4-Max (Nov 17, API-only, 2.4T total and 71B active parameters) is the flagship ([Alibaba Cloud blog](https://www.alibabacloud.com/blog/alibaba-cloud-brings-qwen4-max-to-the-enterprise-an-ai-colleague-that-plans-builds-and-delivers-finished-work_603786)). The 35B card says only that "the Qwen4 open model series is now on its way". As of the research date, **only two Qwen4 repos exist in the Qwen org**: the 35B-A3B in BF16 and in FP8 ([HF API search](https://huggingface.co/api/models?author=Qwen&search=Qwen4)). Pages giving release dates for a "Qwen4-27B" or "Flash" model cite no official source ([stealthmodels.com](https://stealthmodels.com/qwen-4); [betterclaw.io](https://www.betterclaw.io/blog/qwen-4-vs-qwen-3-8)). That matters because a widely discussed user complaint, covered below, rests on a 27B dense model "promised" by Alibaba, and no such promise could be found.

## The backbone is identical; the new parts sit outside the name

### Four additions on an unchanged backbone

The two models' official `config.json` files and safetensors headers show the same backbone ([Qwen4 config](https://huggingface.co/Qwen/Qwen4-35B-A3B/blob/main/config.json); [Qwen3.6 config](https://huggingface.co/Qwen/Qwen3.6-35B-A3B/blob/main/config.json)). Both have:

- 40 layers with a hidden size of 2048
- 256 experts, with 8 routed plus 1 shared per token
- the same 3:1 layout of Gated DeltaNet and attention layers
- the same 248,320-token vocabulary
- the same 27-layer vision encoder

The table below sums the tensor shapes from every official shard header. The totals match Hugging Face's own figures exactly ([Qwen4 weight index](https://huggingface.co/Qwen/Qwen4-35B-A3B/blob/main/model.safetensors.index.json); [Qwen4 API](https://huggingface.co/api/models/Qwen/Qwen4-35B-A3B?blobs=true); [Qwen3.6 API](https://huggingface.co/api/models/Qwen/Qwen3.6-35B-A3B?blobs=true)).

| Component | Qwen3.6-35B-A3B | Qwen4-35B-A3B |
|---|---|---|
| Routed experts | 32,212,254,720 | 32,212,254,720 (identical) |
| **N-gram embedding table** | 0 | **20,480,458,752** |
| Gated DeltaNet (linear attention) | 1,011,553,920 | 1,011,553,920 |
| MTP module | 844,640,768 | 858,624,768 |
| Token embedding + LM head | 1,017,118,720 | 1,017,118,720 |
| Vision encoder | 446,571,248 | 446,571,248 |
| Gated residual | 0 | 343,023,616 |
| Attention projections, shared experts, routers | 419,517,440 | 419,517,440 |
| Sparse-attention indexer + n-gram projections | 0 | 34,138,659 |
| **Total** | **35,951,822,704** | **56,823,261,843** |

The four additions are:

- **A hashed n-gram table** at decoder layer index 1, which the card calls "layer 2".
- **"Qwen Sparse Attention"** in every fourth layer. An indexer selects the top 2,048 tokens, following DeepSeek Sparse Attention (DSA).
- **A four-branch "Gated Residual" stream**, which is a variant of hyper-connections.
- **A max_position_embeddings value of 1,048,576**, up from 262,144.

Matching tensor shapes do not prove matching weights. The tensors were not hashed, and nothing states whether Qwen4 was trained from scratch or continued from Qwen3.6.

### 35B, 57B, 3B or 3.8B: the counting conventions reconciled

Each of the figures in circulation is correct under some counting convention. The card itself discloses the extra parts in fine print: "**35B with 3B activated, plus 20B n-gram embedding and 2B MTP**" ([HF model card](https://huggingface.co/Qwen/Qwen4-35B-A3B)). From the shard sums, the backbone excluding vision is 35.04B, which gives the "35B". Adding the vision encoder brings it to 35.48B. Adding the 20.48B table and the 0.86B MTP layer gives **56.82B**, which is the "57B" badge Hugging Face displays. The Hugging Face blog's "**~3.8B active**" counts the token-embedding matrix, while the card's "3B activated" leaves it out ([HF blog](https://huggingface.co/blog/qwen4)). Counted the same way for both models, active parameters per token rise only about 0.38B: from about 2.95B to 3.32B without embeddings, or from 3.45B to 3.83B with them. Most of that increase comes from the gated residual. The "2B MTP" figure probably includes the embedding and LM head that the MTP layer shares: 0.86 + 0.51 + 0.51 ≈ 1.88B. That matches the 3.76 GB BF16 MTP sidecar file in ggml-org's GGUF repo ([ggml-org GGUF](https://huggingface.co/ggml-org/Qwen4-35B-A3B-GGUF)). This explanation is a reconstruction from the notes and is not stated by Qwen. **The upshot: the name accurately describes compute, but understates storage by about 58%.**

### What the n-gram table is, and where its cost actually lands

The table holds **16 hash heads**: 8 for bigrams and 8 for trigrams, each with about 10M rows of 128-dimensional vectors. Each token reads 16 rows, and the layer "combines the 16 embeddings, gates them into each residual stream, and applies a short convolution" ([HF blog](https://huggingface.co/blog/qwen4)). The card's "N-gram Embedding: 10,000,000" therefore means rows per hash head, not 10 million distinct n-grams ([Qwen4 config](https://huggingface.co/Qwen/Qwen4-35B-A3B/blob/main/config.json)). The lookup addresses depend only on the input tokens, so the table can sit in host RAM or on disk and be prefetched while the first layer computes ([arXiv 2608.30320 HTML](https://arxiv.org/html/2608.30320v1)).

The technique is published prior art, not a Qwen invention. The architecture report cites:

- "Conditional memory via scalable lookup" (Cheng et al., 2026)
- N-Grammer
- Over-Tokenized Transformer
- Gemma 3n's per-layer embeddings

([arXiv 2608.30320 HTML](https://arxiv.org/html/2608.30320v1)). Identifying the Cheng et al. paper as **DeepSeek's "Engram"** comes from the researcher's own knowledge, not from a fetched source. It is supported by vLLM naming its offload flag `--engram-config` ([vLLM recipe](https://recipes.vllm.ai/Qwen/Qwen4-35B-A3B)). The same report found that enlarging the n-gram vocabulary keeps lowering training loss, but that downstream accuracy stops improving (saturates).

The card says the table adds no "extra compute or accelerator memory overhead". That is **true for compute and conditionally true for GPU memory**. The cost moves to host RAM, disk and download size. vLLM offloads the table to host RAM by default, which needs **20.5 GB (FP8) or 41 GB (BF16) of system memory** on top of **39.7 GB or 72.7 GB of GPU-resident weights** ([vLLM recipe](https://recipes.vllm.ai/Qwen/Qwen4-35B-A3B)). llama.cpp lazy-loads the table from disk by default ([ggml-org GGUF](https://huggingface.co/ggml-org/Qwen4-35B-A3B-GGUF)). The sources disagree on whether that default actually works. Search snippets of community posts describe about 21.4 GB of the table ending up resident in RAM until Unsloth's flags were applied. This was not verified by a direct fetch ([Unsloth docs](https://unsloth.ai/docs/models/qwen4); [lilting.ch](https://lilting.ch/en/articles/qwen4-35b-a3b-evo-x2-m1max-test)). Where the table lives barely affects speed. One HN user measured "**79t/s with the table on disk and 81t/s with the table in ram**" ([HN 50755448](https://news.ycombinator.com/item?id=50755448)).

### Context, vision, thinking, license and files

**Context.** The only change related to positions is the limit itself, which rose from 262,144 to 1,048,576. RoPE settings are identical in both models (theta 10M, default type), so Qwen4's 1M does not come from YaRN or any other RoPE scaling. Qwen3.6 could already reach **1,010,000 tokens** with YaRN, at a stated risk to quality on short texts ([Qwen3.6 card](https://huggingface.co/Qwen/Qwen3.6-35B-A3B)). Qwen attributes the new "native" 1M to the sparse-attention hybrid. Yet the architecture report says sparse attention was introduced during continued pretraining at **256K**, then evaluated up to 1M ([arXiv 2608.30320 HTML](https://arxiv.org/html/2608.30320v1)). Qwen has never stated the longest sequence length used to train Qwen4-35B-A3B. AA lists the usable window as **984k** tokens ([AA](https://artificialanalysis.ai/models/qwen4-35b-a3b)).

**Vision.** Multimodality is not new. Both models take text, image and video input, produce text output, and use a vision encoder of exactly the same size (446,571,248 parameters) ([Qwen4 card](https://huggingface.co/Qwen/Qwen4-35B-A3B); [Qwen3.6 card](https://huggingface.co/Qwen/Qwen3.6-35B-A3B)). The X post's word "native multimodal" applied equally to Qwen3.6.

**Thinking.** Here the change is real.

- **Controls.** Qwen3.6 had a simple on/off switch, `enable_thinking`. Qwen4 has graded `reasoning_effort` levels (xhigh, high, low, off). The default is high, with `preserve_thinking` switched on.
- **Recommended reasoning budget.** The card recommends up to **262,144 reasoning tokens plus 131,072 answer tokens**. Qwen3.6's card recommended 32,768 tokens, or 81,920 for competition problems.
- **The card's own warning.** Lowering effort "can also lead to insufficient analysis, more failures, and repeated retries".

([Qwen4 card](https://huggingface.co/Qwen/Qwen4-35B-A3B); [Qwen3.6 card](https://huggingface.co/Qwen/Qwen3.6-35B-A3B)). Even the official docs disagree on how to switch thinking off: the card says `off` and the vLLM recipe says `none` ([vLLM recipe](https://recipes.vllm.ai/Qwen/Qwen4-35B-A3B)).

**License.** Both models are Apache 2.0 ([Qwen4 API](https://huggingface.co/api/models/Qwen/Qwen4-35B-A3B?blobs=true); [Qwen3.6 API](https://huggingface.co/api/models/Qwen/Qwen3.6-35B-A3B?blobs=true)). Both are open-weight rather than OSI open-source, because the training data is withheld ([VentureBeat](https://venturebeat.com/technology/qwen4-35b-a3b-stuns-a-small-fast-cheap-apache-2-0-open-weights-model-that-can-run-locally-on-standard-laptops)).

**Files.** The official repo sizes ([Qwen4 API](https://huggingface.co/api/models/Qwen/Qwen4-35B-A3B?blobs=true); [Qwen4-FP8 API](https://huggingface.co/api/models/Qwen/Qwen4-35B-A3B-FP8?blobs=true); [Qwen3.6 API](https://huggingface.co/api/models/Qwen/Qwen3.6-35B-A3B?blobs=true); [Qwen3.6-FP8 API](https://huggingface.co/api/models/Qwen/Qwen3.6-35B-A3B-FP8?blobs=true)) and the default packaged sizes elsewhere ([Ollama qwen4](https://ollama.com/library/qwen4); [Ollama qwen3.6](https://ollama.com/library/qwen3.6); [LM Studio](https://lmstudio.ai/models/qwen/qwen4-35b-a3b)) are:

| Distribution | Qwen3.6-35B-A3B | Qwen4-35B-A3B |
|---|---|---|
| Official BF16 repo | 71.93 GB | **113.68 GB** |
| Official FP8 repo | 37.49 GB | **60.20 GB** |
| Ollama default tag (q4_K_M) | 23 GB | **36–37 GB** |
| LM Studio minimum memory | n/a | 22 GB |

The ggml-org GGUF files are 32.9 GB for Q4_K_M and 27.9 GB even for Q2_K ([ggml-org GGUF](https://huggingface.co/ggml-org/Qwen4-35B-A3B-GGUF)). The Qwen org publishes official quantizations only in FP8 for both models.

**Hardware.** Qwen states no requirement. Hugging Face's reference setups are one H200 for BF16 and one H100 80GB for FP8 ([HF blog](https://huggingface.co/blog/qwen4)). The Qwen3.6 card's own serving examples used 8-way tensor parallelism ([Qwen3.6 card](https://huggingface.co/Qwen/Qwen3.6-35B-A3B)).

### "Day-0 support" meant nightly builds

Hugging Face announced "day-0 support across transformers, llama.cpp, Llama App, vLLM, SGLang, MLX" ([HF blog](https://huggingface.co/blog/qwen4)). In practice the paths that worked on launch day were not stable releases:

- **vLLM** required version 0.36.0, "not released yet", via a nightly wheel or a dedicated `qwen4` Docker image ([vLLM recipe](https://recipes.vllm.ai/Qwen/Qwen4-35B-A3B)).
- **Transformers.** The config was written by transformers 5.26.0.dev0, a development build ([Qwen4 config](https://huggingface.co/Qwen/Qwen4-35B-A3B/blob/main/config.json)).
- **Tokenizer.** It needs `tiktoken` and `trust_remote_code=True`. The card warns that its token IDs "can be different" from those of the backward-compatible Jinja template ([Qwen4 tokenizer README](https://huggingface.co/Qwen/Qwen4-35B-A3B/blob/main/README-tokenizer.md)).
- **llama.cpp** needed a build that includes PR #33626 ([ggml-org GGUF](https://huggingface.co/ggml-org/Qwen4-35B-A3B-GGUF)).
- **MLX.** mlx-lm support was still "on its way" ([HF blog](https://huggingface.co/blog/qwen4)).

Qwen3.6 had run on released versions: vllm>=0.19.0, sglang>=0.5.10 and a standard tokenizer ([Qwen3.6 card](https://huggingface.co/Qwen/Qwen3.6-35B-A3B)).

## Independent tests confirm agentic gains, bought with extra tokens

### Artificial Analysis: big jumps on agent tasks, flat elsewhere

Artificial Analysis is the only independent source that has scored all three relevant models on the same benchmarks. The table below uses the live pages as fetched on 2026-12-10 ([AA Qwen4](https://artificialanalysis.ai/models/qwen4-35b-a3b); [AA Qwen3.6](https://artificialanalysis.ai/models/qwen3-6-35b-a3b); [AA Qwen3.8-27B](https://artificialanalysis.ai/models/qwen3-8-27b)).

| AA metric | Qwen3.6-35B-A3B | Qwen3.8-27B (Xhigh) | Qwen4-35B-A3B |
|---|---|---|---|
| Intelligence Index v5.0.2 | N/A (deprecated) | 20 | **25** (#1 of 17 in class) |
| Terminal-Bench 4.1 | 0.0% | 5.6% | **21.2%** |
| AutomationBench-AA | 5.2% | 48.2% | **57.9%** |
| AA-Briefcase v1.1 (Elo) | 717 | 1391 | **1485** |
| GDP.pdf | 6.6% | 16.4% | 15.6% |
| HLE-Diamond | 6.9% | **15.3%** | 11.1% |
| MMMU-Pro | 75% | 76% | 76% |
| MLCR-AA (medical long context) | 5.0% | **22.8%** | 5.6% |
| AA-LCR v1.1 (long context) | 71.7% | 82.0% | not run |
| Output tokens per index task | N/A | 110k | **205k** (#16 of 16) |
| Output speed | 104 tok/s | 66 tok/s | 150 tok/s |
| Time to first answer token | 32.17 s | 118.14 s | 25.28 s |
| Alibaba API price, in/out per 1M tokens | $0.38 / $2.25 | $0.50 / $3.00 | **$0.06 / $0.36** |
| Cost per index task | N/A | $3.53 | $0.55 |

Against its true predecessor, the gain is concentrated in agentic work. **Terminal-Bench 4.1 went from 0% to 21.2%, AutomationBench from 5.2% to 57.9%, and AA-Briefcase Elo roughly doubled.** Knowledge and vision barely moved: MMMU-Pro went from 75% to 76%. Medical long-context reasoning also stayed flat, at 5.0% to 5.6%. The dense Qwen3.8-27B still beats Qwen4 on HLE-Diamond and MLCR-AA. Because AA has no Intelligence Index score for Qwen3.6, **no independent source gives a single overall number for the 3.6-to-4 jump**. On AA's overall index, Qwen4 (25) also sits below Flash-Next (28) ([AA](https://artificialanalysis.ai/models/qwen4-35b-a3b)). The rows where Alibaba's chart and AA agree exactly (Terminal-Bench 4.1 at 21.2 and FrontierCode-AA at 16.1) are **the same AA measurements cited twice. They agree because they share a source, not because anyone reproduced them.** Nobody independent has rerun DeepSWE, NL2Repo, HealthBench, VideoIndex or Chartography.

AA's launch-day post called the model "**the most intelligent model under 150B parameters**" and, in the same post, "**notably slow per task and very verbose**". It said the full index run used 175 million output tokens, "almost twice the usual amount" ([Trending Topics](https://www.trendingtopics.eu/qwen4-35b-alibaba-open-weight-artificial-analysis-en/), quoting the [AA X post](https://x.com/ArtificialAnlys/status/2128682939198374000), which itself returned HTTP 402). AA's class assignment has shifted between snapshots. On launch day the model sat in the 40B–150B class, taking 14.3 min per task against a 5.3 min median. By Dec 10 it sat in the 4B–40B class, taking 22.8 min against a 16.1 min median. The likely reason is the 35B vs 57B counting question.

### The "more concise thinking" claim fails in absolute terms

The official claim that "thinking is markedly more concise across all effort levels" does not survive independent measurement in absolute terms. Qwen4 uses **about 205k output tokens per AA task, against a class median of 86k and 110k for Qwen3.8-27B at its highest effort setting** ([AA](https://artificialanalysis.ai/models/qwen4-35b-a3b)). Qwen3.8-27B's own effort ladder shows that score rises with tokens on this index: 80.2k tokens scores 16, 88.4k scores 18, and 110k scores 20 ([AA Qwen3.8-27B](https://artificialanalysis.ai/models/qwen3-8-27b)). Qwen4 gains 5 points (+25%) over the 27B model while spending about 86% more tokens. That points to extra thinking as a major driver, but does not prove it. Other sources show the same pattern:

- **Agent Arena:** 67.2K output tokens per session-task, against a median of 41.7K ([Arena](https://arena.ai/leaderboard/agent/models/qwen4-35b-a3b-i3mi)).
- **AkitaOnRails's benchmark:** about 204k tokens against 98k for Qwen3.8 on hard tasks, doubling average wall time from 9.1 to 18.7 min ([AkitaOnRails](https://akitaonrails.com/en/2026/12/04/llm-open-source-benchmark-qwen-4-35b-the-new-champion/)).
- **Community reports:** 13,000–29,000 reasoning tokens before writing code on hard problems, enough that a 16K cap silently cuts off the reasoning ([pasqualepillitteri.it](https://pasqualepillitteri.it/en/news/39173/qwen4-35b-a3b-local-speed-vram-pc-mac)).

To be fair to Alibaba: the claim may be relative to earlier Qwen models. AA publishes no token count for Qwen3.6 on the current index, and **no one has run an equal-token-budget comparison**, so the direct 3.6-vs-4 efficiency question remains open.

The cheap per-task cost comes from pricing, not efficiency. **Alibaba lists Qwen4 at about one-sixth of Qwen3.6's API price** ($0.06/$0.36 against $0.38/$2.25 per 1M tokens) ([AA Qwen4](https://artificialanalysis.ai/models/qwen4-35b-a3b); [AA Qwen3.6](https://artificialanalysis.ai/models/qwen3-6-35b-a3b)). That hides the verbosity in cost charts but not in waiting time.

### Arena places it mid-table

On Arena's Agent leaderboard, Qwen4-35B-A3B scores **1,087 ± 21, rank #44 of 75**, from 7,807 sessions as of Dec 9. Its sub-scores and gaps are:

- Bash Reliability: #56
- Praise vs Complaint: #47
- distance below the Pareto frontier: 42 points, up from 10 in a Dec 4 snapshot

([Arena](https://arena.ai/leaderboard/agent/models/qwen4-35b-a3b-i3mi); the earlier snapshot is from a search result). It sits just below Qwen3.8-Max. A search snippet places it **#54 of 150** on Code Arena WebDev (React), date unconfirmed ([Arena WebDev](https://arena.ai/leaderboard/code/webdev/react/models/qwen4-35b-a3b-i3mi)). Arena has no ranks for Qwen3.6-35B-A3B to compare against. AA's "best in class" result therefore does not carry over to real-user agent sessions, where the model is mid-pack.

No results exist yet on Aider Polyglot, Epoch AI, Vals.ai, Scale SEAL or EQ-Bench, and there is no independent SWE-bench run. The LiveBench figures that do circulate come from aggregators and contradict each other: **61.1 vs 75.8**, neither checked on livebench.ai ([eesel](https://www.eesel.ai/blog/qwen-4-35b-a3b-review); [llmrun.dev](https://llmrun.dev/model/qwen-qwen4-35b-a3b/benchmarks)).

### The 1M window loads, but nobody independent has shown it works

**No independent RULER, MRCR, NoLiMa or Fiction.LiveBench result at 1M exists.** Unsloth's RULER-style check of its quantized builds stopped at **128K**, where it scored 0.98–1.00 ([Unsloth docs](https://unsloth.ai/docs/models/qwen4), via search summary). The full-length evidence consists of single, self-reported community runs ([pasqualepillitteri.it](https://pasqualepillitteri.it/en/news/39173/qwen4-35b-a3b-local-speed-vram-pc-mac)):

- An **Nvidia Spark at 1M context took 22 min 49 s to produce its first token**.
- An **RTX 3090 with 128 GB of RAM took 31.6 min to read a 983K prompt**.
- Two 32 GB Radeon R9700 cards read a 950K prompt in about 2 minutes and found **118 of 120 planted codes**, though with only 2–3 documents per length.

Turiloop puts the practical interactive context on 16–24 GB cards at **48K–64K** ([turiloop](https://turiloop.com/blog/qwen4-35b-a3b-local-vram-vs-api)). So the 1M window can be loaded, but it is not interactive on consumer hardware, and its quality at full length is unverified. AA's one long-context reasoning score for Qwen4 (MLCR-AA 5.6% against 22.8% for Qwen3.8-27B) is a warning sign, though it covers a narrow medical domain.

### Local speed matches a 3B-active MoE, but no one has run the two models side by side

Published throughput figures conflict, mostly because each uses a different setup:

- **~330 tok/s** for a single request on one H200 with vLLM (with ~260 on SGLang and **+22% from MTP on an Apple M5**) ([HF blog](https://huggingface.co/blog/qwen4)).
- **219 tok/s** on Alibaba Cloud ([VentureBeat](https://venturebeat.com/technology/qwen4-35b-a3b-stuns-a-small-fast-cheap-apache-2-0-open-weights-model-that-can-run-locally-on-standard-laptops)).
- **150 tok/s** as AA's five-day rolling average ([AA](https://artificialanalysis.ai/models/qwen4-35b-a3b)).
- **191 tok/s** on a Radeon AI PRO R9700. This comes from a search summary and was not verified ([AMD blog](https://www.amd.com/en/blogs/2026/run-qwen4-35b-a3b-on-amd-ryzen-ai-max-agentic-and-pcs-radeon-gpus.html)).

Locally, a Q4_K_M build reached **~158 tok/s on an RTX 4090, against 49.8 for Qwen3.8-27B on the same card**. The same source measured only ~21 tok/s with Ollama's default settings ([computingforgeeks](https://computingforgeeks.com/run-qwen4-35b-a3b-locally/), via search summary). Other reported local speeds:

| Setup | Reported speed | Source |
|---|---|---|
| RTX 5090 (Unsloth) | ~175 tok/s | [Unsloth docs](https://unsloth.ai/docs/models/qwen4) |
| M5 Max MacBook Pro (Unsloth) | 91 tok/s | [Unsloth docs](https://unsloth.ai/docs/models/qwen4) |
| RTX 4070 Ti Super 16 GB, CPU offload of experts | 78.77 tok/s | [turiloop](https://turiloop.com/blog/qwen4-35b-a3b-local-vram-vs-api) |
| CPU only | 11–15 tok/s | [theforloops](https://theforloops.com/posts/qwen4-35b-a3b-local-agent-loop-test), via search summary |

**No reviewer has run Qwen4 and Qwen3.6 side by side on the same hardware and quantization.** CanIRun.dev only estimates the two at about equal speed ([canitrun.dev](https://canitrun.dev/models/compare/qwen4-35b-a3b-vs-qwen3.6-35b/)). OpenRouter's live comparison showed Qwen3.6 at 48 tok/s and Qwen4 at 61 tok/s, but an earlier snapshot of the same page showed Qwen3.6 at 94, so those figures are not stable ([OpenRouter compare](https://openrouter.ai/compare/qwen/qwen3.6-35b-a3b/qwen/qwen4-35b-a3b)). A Towards AI post is titled "Qwen4 is finally open: slower than Qwen3.6, better on my coding test". Only the title was seen ([Towards AI](https://pub.towardsai.net/qwen4-is-finally-open-slower-than-qwen3-6-better-on-my-coding-test-4d6bba1d3fc2)).

## English coders feel a lift; other languages feel a regression

### Users split by workload and language

The biggest readable discussion was the Hacker News launch thread: **1,033 points and 254 comments** ([HN 50755448](https://news.ycombinator.com/item?id=50755448)). The Hugging Face community tab drew about 147 discussions in six days ([HF discussions](https://huggingface.co/Qwen/Qwen4-35B-A3B/discussions)). About 70% of the HN thread and one of three pages of HF discussions were read, so sentiment counts are approximate.

**The positive side** is concrete and often framed against Qwen3.6:

- "**none of the loopy behaviour its predecessor showed**", from a user who called Qwen3.6 "good, but it chases its own tail".
- "it writes much better than Qwen3.6/3.8".
- "That's a 25% improvement on 3.8 27B and you're getting that in an MoE".

All three are from the HN thread ([HN 50755448](https://news.ycombinator.com/item?id=50755448)). One independent benchmark blogger reported a mean of **99.9 (16 of 18 tests perfect)**, against 98.4 for Flash-Next, but did not test Qwen3.6 ([AkitaOnRails](https://akitaonrails.com/en/2026/12/04/llm-open-source-benchmark-qwen-4-35b-the-new-champion/)). Another blog called it the "first useful local model on my RTX3060 12 GB VRAM" ([jeena.net](https://jeena.net/qwen4-35b-a3b)).

**The negative side** has three strands:

- **Comparisons with the dense Qwen3.8-27B rather than with Qwen3.6.** HF discussion #113, "A very bad model after waiting." (27 replies), called it "a worse model than Qwen3.8 27B". Visible replies split roughly 6 agreeing, 12 pushing back and 3 neutral ([HF #113](https://huggingface.co/Qwen/Qwen4-35B-A3B/discussions/113)). The thread's opening post also complained that Qwen4 "did not arrive as a 27B dense model **as promised**". As noted above, no such official promise could be found.
- **Prompt adherence.** One HN user said it was "not even close" to Flash-Next on complex tasks.
- **Disappointment.** Another wrote, "I was hoping for more" ([HN 50755448](https://news.ycombinator.com/item?id=50755448)).

### The best-documented regression is language mixing

The strongest quantified "worse than Qwen3.6" evidence is GitHub issue **QwenLM/Qwen4 #15** ([GitHub #15](https://github.com/QwenLM/Qwen4/issues/15)). It was still open with 54 comments, labeled only `enhancement`, with no substantive reply from maintainers visible. The issue author found Chinese characters in **31 of 609 German RAG answers with thinking off (5%) and 65 of 609 with thinking on (11%)**, while "**Qwen3.6-35B-A3B gives 0 of 336 on the same prompts**". The problem persisted across MLX and vLLM, across quantizations from 4-bit to FP8, and through changes to the template, temperature and system prompt. One commenter noted that greedy decoding still produces the fragments, so the foreign token is the model's top choice at those positions. That points at the weights, not at quantization or tooling. Commenters reported similar Qwen4-vs-Qwen3.6 rates in other languages:

| Language | Qwen4 | Qwen3.6 |
|---|---|---|
| Turkish | 22.1% | 1.8% |
| Thai | 36 of 170 | 6 of 170 |
| Russian | 25 of 60 | 2 of 60 |
| Hungarian | 3 of 24 | 0 of 24 |
| Greek | 20–32% of short answers | not given |

About 17 of 19 visible commenters confirmed the problem; one user on Ollama Q8 did not see it. The issue author says they cannot switch from Qwen3.6 for German tax and legal work. The same pattern appeared in community testing elsewhere. A German user on an M4 Max got an **invented legal provision in 3 of 3 attempts** ([pasqualepillitteri.it](https://pasqualepillitteri.it/en/news/39173/qwen4-35b-a3b-local-speed-vram-pc-mac)). An r/LocalLLM thread about the word "Taiwan" being replaced with "China", with refusals, reached HN (14 points). The Reddit thread itself could not be opened ([Reddit](https://old.reddit.com/r/LocalLLM/comments/1ydsck5/qwen_4_having_the_literal_word_taiwan_be_replaced/); [HN Algolia](https://hn.algolia.com/api/v1/search?query=Qwen4&tags=story&numericFilters=created_at_i>1764633600)).

### A rough first week of bugs and tooling breakage

Model-level and template bugs cluster around thinking mode. Reported problems on Qwen's GitHub tracker ([QwenLM/Qwen4 issues](https://github.com/QwenLM/Qwen4/issues)) include:

- #23: the FP8 model gets stuck repeating tool-call intentions inside its thinking.
- #16: it keeps polling a background job instead of ending its turn.
- #21: a destructive tool call after an ambiguous non-approval.
- #17: system-prompt formatting is lost in multi-turn chats with thinking off.

Reported problems on the HF community tab ([HF discussions](https://huggingface.co/Qwen/Qwen4-35B-A3B/discussions)) include:

- #132: endless thinking loops (14 reactions).
- #136: `enable_thinking=false` does not stop reasoning.
- #145: the thinking block loses track of the conversation at 23k tokens.

Separately, sending `reasoning_effort: "off"` on its own to the current Jinja template returns an HTTP 500 error ([AkitaOnRails](https://akitaonrails.com/en/2026/12/04/llm-open-source-benchmark-qwen-4-35b-the-new-champion/)).

On the tooling side, the evidence is weaker. According to an aggregator digest dated Dec 8 that was not independently verified, a llama.cpp update (b13042/b13029-mix) "**broke Qwen4-35B-A3B in both Ollama (MLX Metal) and Unsloth (GGUF inference)**". The digest advises pinning to b13019-mix ([agents-radar digest](https://github.com/kouweizhu/agents-radar/issues/1296)). The same digest lists an open, high-severity Ollama bug in which the KV cache is invalidated when the `think` parameter changes mid-conversation ([Ollama #20253](https://github.com/ollama/ollama/issues/20253)). Many week-one "it's garbage" reports probably mix real model behavior with broken builds. So how good the model feels in week one depends partly on the state of the tooling.

### Adoption signals point to curiosity, not mass switching

Official channels still favor the predecessor by a wide margin. The comparison below uses a rolling 30-day window, which Qwen4 has filled for only about six days, so it is not apples to apples.

| Signal (fetched 2026-12-10) | Qwen3.6-35B-A3B | Qwen4-35B-A3B |
|---|---|---|
| Official HF repo, downloads in the last 30 days | 3,139,562 | 214,555 |
| HF likes | 3.23k | 7.74k |
| HF quantizations in model tree | 1,053 | 1,245 |
| Ollama library downloads (all tags) | 8.1M | 907.2K |
| LM Studio downloads | not gathered | 107.9K |

([HF Qwen3.6](https://huggingface.co/Qwen/Qwen3.6-35B-A3B); [HF Qwen4](https://huggingface.co/Qwen/Qwen4-35B-A3B); [Ollama qwen3.6](https://ollama.com/library/qwen3.6); [Ollama qwen4](https://ollama.com/library/qwen4); [LM Studio](https://lmstudio.ai/models/qwen/qwen4-35b-a3b)). The fact that Qwen4 already has **more quantizations in six days than Qwen3.6 has in total** shows strong interest from tinkerers. Neither model appears in OpenRouter's weekly top 10, which bottoms out at about 3.5T tokens, so there is no evidence yet of hosted-API switching ([OpenRouter rankings](https://openrouter.ai/rankings)).

The "millions of downloads" headlines measure something else. **unsloth/Qwen4-35B-A3B-GGUF shows 22,053,345 downloads**, about 100× the official repo ([HF Unsloth](https://huggingface.co/unsloth/Qwen4-35B-A3B-GGUF)). One abliterated (uncensored) fork, at **325,826, out-downloads the official repo** ([HF orcarouter](https://huggingface.co/orcarouter/Qwen4-35B-A3B-abliterated-GGUF)). A Dec 9 tally counted modified copies at about 17.9M downloads across 430 repos. The same tally notes that Hugging Face counts every GGUF file fetch, including HEAD requests, which makes the figure "an order of magnitude of interest, not an estimate of users" ([pasqualepillitteri.it](https://pasqualepillitteri.it/en/news/40922/qwen4-35b-uncensored-17-million-downloads)). Uncensored forks drove part of that demand. The AtomicChat fork's maker says stock Qwen4 refused 74 of 81 clearly harmful English prompts, but that is the modifier's own claim and was seen only in a search summary ([AIML API blog](https://aimlapi.com/blog/qwen-4-uncensored)). Cybernews's figure of "more than 10 million" uncensored downloads also comes from a search snippet, because the page returned 403 ([Cybernews](https://cybernews.com/security/qwen4-35b-sparks-uncensored-ai-boom-millions-downloads/)).

The qualitative evidence suggests people are staying where they were for four reasons:

- **Non-English quality**, because of the language-mixing regression.
- **Preference for the dense Qwen3.8-27B.** One HN user wrote, "I think 3.8 27B is probably the better choice" ([HN 50755448](https://news.ycombinator.com/item?id=50755448)).
- **Memory.** The Ollama default build is 36–37 GB against 23 GB, which matters on 24–32 GB machines.
- **Waiting for other sizes.** HF discussions "27B when?" and a Qwen4-9B request drew 10 reactions each ([HF discussions](https://huggingface.co/Qwen/Qwen4-35B-A3B/discussions)).

## What the record cannot yet support

Several items circulate with numbers that disagree, or that rest on sources too weak to put on screen without a caveat. The table collects them.

| Item | Conflict or weakness | Sources |
|---|---|---|
| Release date | Repo created Dec 3 02:45 UTC; X post Dec 4 02:06 UTC (Dec 3 in US time) | [HF API](https://huggingface.co/api/models/Qwen/Qwen4-35B-A3B); [X](https://x.com/Alibaba_Qwen/status/2128672205282435077) |
| Active parameters | Card "3B" vs HF blog "~3.8B". This is a counting convention, not a factual dispute | [Card](https://huggingface.co/Qwen/Qwen4-35B-A3B); [HF blog](https://huggingface.co/blog/qwen4) |
| APEX Agents score | Official image read as 59.0; third-party reprint shows 53.9 | [score.png](https://qianwen-res.oss-cn-beijing.aliyuncs.com/qwen4-35ba3b/score.png); [turiloop](https://turiloop.com/blog/qwen4-35b-a3b-local-vram-vs-api) |
| Context window | Card 1,048,576; AA lists 984k; training length undisclosed | [Card](https://huggingface.co/Qwen/Qwen4-35B-A3B); [AA](https://artificialanalysis.ai/models/qwen4-35b-a3b) |
| Throughput | 330 (HF, H200) / 219 (VentureBeat) / 150 (AA) / 191 (AMD, unverified) tok/s | [HF blog](https://huggingface.co/blog/qwen4); [VentureBeat](https://venturebeat.com/technology/qwen4-35b-a3b-stuns-a-small-fast-cheap-apache-2-0-open-weights-model-that-can-run-locally-on-standard-laptops); [AA](https://artificialanalysis.ai/models/qwen4-35b-a3b); [AMD](https://www.amd.com/en/blogs/2026/run-qwen4-35b-a3b-on-amd-ryzen-ai-max-agentic-and-pcs-radeon-gpus.html) |
| AA size class and time per task | Launch day: 40B–150B class, 14.3 vs 5.3 min median; Dec 10: 4B–40B class, 22.8 vs 16.1 min | [Trending Topics](https://www.trendingtopics.eu/qwen4-35b-alibaba-open-weight-artificial-analysis-en/); [AA](https://artificialanalysis.ai/models/qwen4-35b-a3b) |
| Qwen3.6 GPQA | Official card 86.0 vs AA GPQA Diamond 84.1 | [Qwen3.6 card](https://huggingface.co/Qwen/Qwen3.6-35B-A3B); [AA Qwen3.6](https://artificialanalysis.ai/models/qwen3-6-35b-a3b) |
| Turning thinking off | Card says `off`; vLLM recipe says `none` | [Card](https://huggingface.co/Qwen/Qwen4-35B-A3B); [vLLM](https://recipes.vllm.ai/Qwen/Qwen4-35B-A3B) |
| n-gram table in llama.cpp | Lazy-loaded from disk per ggml-org; ~21.4 GB resident in RAM per community snippets | [ggml-org](https://huggingface.co/ggml-org/Qwen4-35B-A3B-GGUF); [lilting.ch](https://lilting.ch/en/articles/qwen4-35b-a3b-evo-x2-m1max-test) |
| OpenRouter speed, Qwen3.6 | 48 tok/s on Dec 10 vs 94 tok/s in an earlier snapshot | [OpenRouter compare](https://openrouter.ai/compare/qwen/qwen3.6-35b-a3b/qwen/qwen4-35b-a3b) |
| LiveBench | 61.1 vs 75.8 from two aggregators; neither verified on livebench.ai | [eesel](https://www.eesel.ai/blog/qwen-4-35b-a3b-review); [llmrun.dev](https://llmrun.dev/model/qwen-qwen4-35b-a3b/benchmarks) |
| Qwen4-Max cost cut | Alibaba 58% vs VentureBeat 62% | [Alibaba Cloud](https://www.alibabacloud.com/blog/alibaba-cloud-brings-qwen4-max-to-the-enterprise-an-ai-colleague-that-plans-builds-and-delivers-finished-work_603786); [VentureBeat](https://venturebeat.com/technology/alibabas-qwen4-max-cuts-ai-task-costs-but-benchmarks-show-an-uneven-challenge-to-frontier-rivals) |
| Qwen3.6 release date | Apr 14 (Epoch), Apr 15 (HF repo created), Apr 16 (AA), Apr 17 (Alibaba Cloud blog) | [Epoch](https://epoch.ai/models/qwen-3-6-35b-a3b); [HF API](https://huggingface.co/api/models/Qwen/Qwen3.6-35B-A3B); [AA](https://artificialanalysis.ai/models/qwen3-6-35b-a3b); [Alibaba Cloud](https://www.alibabacloud.com/blog/qwen3-6-35b-a3b-agentic-coding-power-now-open-to-all_603043) |
| "27B dense as promised" | User claim; no official promise found; only two Qwen4 repos exist | [HF #113](https://huggingface.co/Qwen/Qwen4-35B-A3B/discussions/113); [HF API](https://huggingface.co/api/models?author=Qwen&search=Qwen4) |

**Low-reliability items.** The following were seen only as search snippets or through aggregators: the Cybernews uncensored-download figures, AtomicChat's refusal count, the computingforgeeks 4090 numbers, AMD's 191 tok/s, the vLLM #71659 and SGLang #55182 support status, and the agents-radar llama.cpp regression digest. Several sites rank highly for "Qwen4 benchmarks" while mixing vendor numbers, AA numbers and figures with no stated origin: Respan, BenchLM, llm-stats, siliconreport, agentspulse, and GPTunneL, whose headline asks "Rivals Claude Opus 4.8?" ([Respan](https://www.respan.ai/models/compare/qwen3-6-35b-a3b-vs-qwen4-35b-a3b); [GPTunneL](https://www.gptunnel.ru/en/blog/qwen4-35b-a3b)). None of them should be cited as independent verification. The "Inkling2 Mini" model on Alibaba's chart has no maker identified in any official source. The identification of the n-gram paper as DeepSeek's Engram rests on the researcher's own knowledge.

**Data gaps.** Several gaps limit what this research can say:

- **Reddit, including r/LocalLLaMA, could not be accessed at all.** It is probably the largest venue for local-model reaction and needs a manual check (top posts of the past week, query "Qwen4").
- **X/Twitter returned HTTP 402**, so the full launch-post text, engagement numbers and developer reactions are missing.
- The qwen.ai blog pages render client-side and returned only their titles.
- Only about 70% of the HN thread and one-third of the HF discussions were read.

On substance, these do not exist yet:

- a same-hardware, same-quantization comparison of Qwen4 and Qwen3.6
- an independent long-context evaluation above 128K
- an AA Intelligence Index score or token count for Qwen3.6 on the current index version
- an equal-token-budget test
- any independent rerun of DeepSWE, NL2Repo, HealthBench or VideoIndex
- any disclosure of training tokens, data, or whether training started from Qwen3.6's weights

The model is about one week old. Leaderboards are still moving, and the Arena gap to the Pareto frontier grew from 10 to 42 points in five days. Download and retention figures will mean more in 2–4 weeks.

## Conclusion

On every axis the name "35B-A3B" describes, Qwen4 is the same model as Qwen3.6: routed experts identical to the parameter, active compute up only about 0.38B. On the axes the name leaves out, it is a much larger model: 21B more stored parameters, a 58% bigger download, more memory needed in host RAM or on disk, and a recommended reasoning budget eight times larger (262,144 vs 32,768 tokens). That makes it a good case study in how model naming has drifted. "Active" and "total" were once enough to describe an MoE model. A third category, offloadable lookup memory, now sits outside both, and the launch counted it only in the fine print. The comparison choices follow the same logic. By benchmarking against a dense 27B and a larger Flash-Next instead of its own predecessor, Alibaba told a story of a model punching above its size. The direct comparison, which shows modest knowledge gains, agentic gains that depend heavily on long thinking, and a new multilingual regression, never appeared on the card.

The evidence supports a precise answer on whether users feel the upgrade: **it depends on who is asking and how they measure**. English-language coding and agent users on capable hardware get real improvements: far better terminal and automation scores, fewer thinking loops, better prose and cheaper API calls. They pay in time per task. Non-English users get a measurable regression that reproduces in the weights. Users with tight memory get a heavier download for the same "35B" label. The open question that matters most is how much of the agentic jump survives at an equal token budget. If a large share of the jump comes from extra thinking, then Qwen4's main advance over Qwen3.6 is a cheaper per-token price paired with longer default reasoning, not a better model per token. No source has measured this yet, and it should be the first test anyone runs.
