# Shipped looped / recurrent-depth language models: official claims vs independent checks (as of 30 Nov 2026)

Research date: 30 November 2026. Inkling 2 Mini is covered in depth in `Qwen vs Inkling small model showdown/inkling_official.md` (27 Nov 2026); only new facts about it are added here. Labels used throughout: **[LAB]** = maker's own claim; **[IND]** = independent measurement or reporting; **[INF]** = my inference. YouTube, Reddit/HN opinion and academic theory are out of scope.

---

## 1. SenseNova-Loop-9B (SenseTime): claims vs Qwen3.8-27B, loop ablation, why 2 loops, speed cost

### Takeaway
SenseTime claims a ~9B model "competitive with Qwen3.8-27B", but that rests on three hand-picked benchmarks (it loses one, ties one, and wins one by 0.3 points). Its own ablation shows 3–4 loops score higher, yet it ships 2 "to balance inference efficiency" and publishes no speed numbers. The only independent test (InferenceKey, of the October Preview) found it works on a 20 GB card but runs at 2–3 tokens/s on the reference code. Switching the loop off doubled speed and broke the answers.

### Cited Findings
**Dates and identity**
- [LAB] HF card news: "2026-10-31: We release SenseNova-Loop-9B-Preview"; "2026-11-17: We release SenseNova-Loop-9B"; "2026-11-18: Added download links for the AWQ and GGUF weights." — [HF model card](https://huggingface.co/sensenova/SenseNova-Loop-9B)
- [LAB] SenseTime press release is dated "2026/11/17", although its URL contains "20261118". — [SenseTime news](https://www.sensetime.com/en/news/sensenova-loop-9b-release-20261118-1435)
- [IND] InferenceKey's review ("SenseNova-Loop-9B: a looped 9B fits a 20 GB card, and pays in speed") was published Nov 9, 2026 and tested the **Preview** checkpoint [sensenova/SenseNova-Loop-9B-Preview](https://huggingface.co/sensenova/SenseNova-Loop-9B-Preview) (revision 9937e91c, last modified 2026-11-02), not the Nov 17 release. Source: InferenceKey review, cached copy supplied by the coordinator (no public URL recorded in the cache).

**Architecture [LAB]**
- "By repeatedly executing shared middle layers, it extends 32 physical decoder layers into 56 layer executions." Looped range "[4, 28) / 2, with shared weights". "Inputs first pass through layers 0–3, then through the same block of layers 4–27 twice, and finally through layers 28–31 and the output head... B(B(h))." — [HF model card](https://huggingface.co/sensenova/SenseNova-Loop-9B)
- "Approximately 9B total parameters; approximately 14.6B inference-equivalent parameters". Hybrid attention: "Each group of four layers contains three linear-attention layers followed by one full-attention layer." Two-stream mHC with Sinkhorn normalisation, 20 iterations. Context "512K tokens". "BF16 backbone; FP32 mHC routing parameters". — [HF model card](https://huggingface.co/sensenova/SenseNova-Loop-9B)
- [IND] InferenceKey's credits say the Preview's config uses `model_type` `qwen3_5_text` and a `qwen3_5_vision` tower, i.e. "the Qwen3.5 text backbone ... and vision tower the model is built on." — InferenceKey review "SenseNova-Loop-9B: a looped 9B fits a 20 GB card, and pays in speed" (Nov 9, 2026; cached copy). The SenseTime launch post does not mention Qwen3.5 as the base. — [SenseTime news](https://www.sensetime.com/en/news/sensenova-loop-9b-release-20261118-1435)

**Headline claims vs Qwen3.8-27B [LAB]**
- "In agentic and data analysis evaluations, the model is competitive with Qwen3.8-27B: it scores 41.36 versus 44.60 on NL2Repo and 65.31 versus 65.01 on AIDABench." — [HF model card](https://huggingface.co/sensenova/SenseNova-Loop-9B)
- "Compared with Qwen3.8-27B, the release matches its 36.67 on AutomationBench and scores 65.31 versus 65.01 on AIDABench. On NL2Repo, it scores 41.36 versus 44.60." — [HF model card](https://huggingface.co/sensenova/SenseNova-Loop-9B)
- Press release goes further: "making it possible for chips with limited GPU memory to deliver performance comparable to leading 27B-class models" and "With approximately 9B parameters, the official release delivers performance on par with Qwen3.8-27B." — [SenseTime news](https://www.sensetime.com/en/news/sensenova-loop-9b-release-20261118-1435)
- Preview to release: "AutomationBench rises from 14.33 to 36.67, Terminal-Bench 2.1 from 40.45 to 59.55, and GAIA from 37.86 to 69.90." — [HF model card](https://huggingface.co/sensenova/SenseNova-Loop-9B)
- HF evaluation badge: Terminal-Bench 2.1 "59.55 — Ranked #2 in the < 12B size range". — [HF model card](https://huggingface.co/sensenova/SenseNova-Loop-9B)
- The Preview card's Terminal-Bench 2.1 row (as reproduced by InferenceKey) listed SenseNova Preview 40.45, Qwen3.5 9B 29.20, Qwen3.5 27B 47.19, **Nanbeige 4.2-3B 49.44**, IQuest-Coder 40B-Loop 17.98. So in SenseTime's own Preview table, a 3B looped rival beat it. — InferenceKey review (Nov 9, 2026; cached copy)

**Loop ablation (1–4 loops) and why 2 loops [LAB]**
- "Using the original 9B model with a standard single forward pass (Loop 1) as the baseline, we vary the number of loops while holding the training data and other settings constant... the best results at three or four loops. AIDABench-QA and Workbuddy-office peak at three loops, improving by 6.42% and 16.93% relative to the baseline; LiveCodeBench V6 and AIDABench data visualization peak at four loops, improving by 8.10% and 8.55%." — [HF model card](https://huggingface.co/sensenova/SenseNova-Loop-9B)
- "To balance inference efficiency, both the Preview and the release use two loops by default. ... moving from two to four loops improves LiveCodeBench V6 by 1.04 percentage points and AIDABench data visualization by 1.35 percentage points." — [HF model card](https://huggingface.co/sensenova/SenseNova-Loop-9B)
- Plans: "We will continue exploring deeper computation and Dynamic Loop architectures that adapt the number of loops to each input" and "plan to apply the Loop architecture to larger models in the future." — [HF model card](https://huggingface.co/sensenova/SenseNova-Loop-9B)
- No tokens/s, latency or throughput figure appears anywhere on the card or the press release (checked both pages). — [HF model card](https://huggingface.co/sensenova/SenseNova-Loop-9B), [SenseTime news](https://www.sensetime.com/en/news/sensenova-loop-9b-release-20261118-1435)

**Memory claims [LAB]**
- "With 4-bit weights and an 8-bit KV cache, multimodal inference at a 256K context length requires approximately 15 GiB of GPU memory." Table: 64K ~10 GiB (8-bit KV) / ~9 GiB (4-bit KV); 256K ~15 / ~12 GiB. 4-bit weights "approximately 4.9 GB". — [HF model card](https://huggingface.co/sensenova/SenseNova-Loop-9B)
- Press release headline wording: "deployment GPU memory requirements as low as under 10GB". — [SenseTime news](https://www.sensetime.com/en/news/sensenova-loop-9b-release-20261118-1435)

**Small print on deployment [LAB]**
- The LightLLM example is a "Four-GPU deployment example" with `--tp 4`; the vLLM BF16 example uses `--tensor-parallel-size 4`. SGLang and vLLM support require checking out unmerged pull requests (#47281 and #64832). "The release engine versions and configurations will be updated with the model." — [HF model card](https://huggingface.co/sensenova/SenseNova-Loop-9B)
- **Contradiction between SenseTime's two pages:** the HF card says vLLM PR #64832 "supports the published AWQ checkpoint" and shows a single-GPU AWQ serve command; the press release says the same PR "currently supports only unquantized text inference and does not support the AWQ 4-bit low-memory configuration described above." — [HF model card](https://huggingface.co/sensenova/SenseNova-Loop-9B) vs [SenseTime news](https://www.sensetime.com/en/news/sensenova-loop-9b-release-20261118-1435)
- "SenseNova-Loop supports MTP speculative decoding. DSpark and DFlash2 draft model training instructions are available in SenseSpec; available release draft weights and launch settings will be updated with the model." — [HF model card](https://huggingface.co/sensenova/SenseNova-Loop-9B)
- Known limitations: "may misunderstand or miss requirements when given many complex tool definitions or multiple constraints"; "Performance can be inconsistent on coding and general agent tasks"; complex 3D websites "require user feedback and two to three rounds of refinement." Showcases were made "through 1–4 rounds of user interaction". — [HF model card](https://huggingface.co/sensenova/SenseNova-Loop-9B), [SenseTime news](https://www.sensetime.com/en/news/sensenova-loop-9b-release-20261118-1435)

**Independent test (InferenceKey, Preview, Nov 9, 2026) [IND]** — all from the cached InferenceKey review
- Ran uncompressed (bf16) on a real 20 GB RTX 4000 Ada and a 48 GB A40, one request at a time. Correct answers on a word problem, chart reading and a tool call on both cards.
- Speed on the authors' Transformers code: word problem 101 s at 3.0 tokens/s (A40) and 138 s at 2.25 tokens/s (RTX 4000 Ada); chart answer 157 s / 204 s. The bottleneck was CPU kernel launches ("one CPU core sat at 100% while the GPU was busy only 38 to 53%"). "Every word runs 56 layers, so every word pays for 56 layers' worth of handing out work."
- On the unmerged SGLang PR #47281 on the same A40: 9.1–9.2 tokens/s; the word problem took 33.6 s instead of 101 s, with identical text.
- **Loop ablation:** 1 pass (32 layer runs) raised speed from ~2.3 to 4.7 tokens/s, but answers broke: drifted into Chinese, repeated a word, misread 3,350 as 3,530 and gave wrong totals. 3 passes (untrained) "still wrote fluent text, about a third slower than with two passes" (story: 2.47 tokens/s at 2 passes vs 1.68 at 3 passes).
- Memory: 17.5 GiB once loaded in bf16; a 20 GB card handled a 3,046-token prompt but ran out of memory at ~6,000 tokens. "each pass keeps its own notes on the prompt" (per-loop cache), so "long prompts, not the weights, decide between 20 and 24 GB."
- MTP was listed "Available" on the Preview card, but InferenceKey "could not run it" on any single-GPU engine; LightLLM documents it only with `--tp 4`.
- Stock llama.cpp, Ollama, LM Studio and vLLM could not load the Preview (llama.cpp issue #31571 open).

### Inferences
- [INF] "Competitive with / on par with Qwen3.8-27B" is supported by three benchmarks: one loss (NL2Repo −3.24), one tie (AutomationBench), one 0.30-point win (AIDABench). None is a widely used general benchmark, and no Qwen3.8-27B comparison is given for Terminal-Bench 2.1 or GAIA.
- [INF] The ablation gains are reported as *relative* percentages vs a "Loop 1" baseline. The 2-to-4-loop gains are about 1 percentage point, so SenseTime's own data say the extra loops cost more compute for little gain. That is the real reason for shipping 2 loops.
- [INF] "Under 10GB" needs 4-bit weights **and** a quantised KV cache at 64K context. The BF16 release needs ~17.5 GiB just to load (per InferenceKey on the Preview, same architecture).
- [INF] SenseTime's deployment examples use 4 GPUs for a 9B model, which suggests the serving stack is not yet single-GPU-friendly at full precision.
- [INF] InferenceKey's speed numbers are for the Preview. The architecture is unchanged in the release (32/56 layers, [4,28) × 2), so the loop cost should carry over, but nobody has re-tested the release.

### Gaps
- No independent benchmark scores (Artificial Analysis, Vals, LMArena) found for the Nov 17 release.
- No SenseTime-published tokens/s figure at 1, 2, 3 or 4 loops.
- Which model "the original 9B model" (Loop 1 baseline) is was not stated. It may be a Qwen3.5-9B-based non-looped model (unconfirmed).
- The model that ranks #1 above it in HF's "< 12B" Terminal-Bench 2.1 badge was not checked.

---

## 2. Nanbeige4.2-3B (Nanbeige LLM Lab, BOSS Zhipin / Kanzhun): architecture, the "~75% token efficiency" claim, rivals, AA claim

### Takeaway
It is a whole-stack loop: 22 physical layers run twice (44 effective), with separate KV caches per pass. The "~75% token efficiency" line is about **pre-training data efficiency** and is worded ambiguously between the English and Chinese versions; it is not a claim about shorter answers. The headline wins are against the older Qwen3.5 and Gemma4 generation and lean on in-house scaffolds and an in-house recruiting benchmark. The "top spot on Artificial Analysis's small-model leaderboard" is undated and unscored, and I could not verify it. Notably, the same lab's later 33B flagship is **not** looped.

### Cited Findings
**Dates and maker**
- [LAB] Report: "Nanbeige LLM Lab, Boss Zhipin"; contact "nanbeige@kanzhun.com"; arXiv 2607.22083, HF lists the paper as "Published Jul 27". — [HF model card](https://huggingface.co/Nanbeige/Nanbeige4.2-3B), [arXiv](https://arxiv.org/html/2607.22083)
- [IND] Aggregator Tiny Analysis lists "released 2026-07-21". — [Tiny Analysis](https://tinyanalysis.com/models/nanbeige4.2-3b)

**Architecture**
- [LAB] "After the hidden states pass through the Transformer layers from bottom to top, they are fed through the same layer stack for an additional pass." Pretrained "from scratch on 28T tokens". — [arXiv 2607.22083](https://arxiv.org/html/2607.22083)
- [IND] Third-party runtime code: "`num_loops = 2`: the same 22 physical layers run twice with **shared weights** and **separate KV slots** (44 effective depth). Mid-loop `model.norm`..." Weights "~8 GB BF16". — [rlx-nanbeige README](https://github.com/MIT-RLX/rlx-models/blob/main/crates/rlx-nanbeige/README.md); same description in [ik_llama.cpp PR #2590](https://github.com/ikawrakow/ik_llama.cpp/pull/2590)
- [LAB] Card table: Total Params 4B, Non-embedding 3B. — [HF model card](https://huggingface.co/Nanbeige/Nanbeige4.2-3B). [IND] Aggregator: 4.2B total, hidden size 3072, 48 attention heads / 8 KV heads, 262,144 context. — [ai-opensource.com](https://ai-opensource.com/zh/models/nanbeige-4-2-3b/)
- [LAB] "From-scratch" beat "upcycling": "the from-scratch approach performs significantly better". — [arXiv](https://arxiv.org/html/2607.22083)
- [LAB] KV cache: "Although the sharing configuration reduces the KV-cache by half, its performance gains are consistently lower than those of the full, non-sharing loop configuration. We therefore retain the full loop in Nanbeige4.2-3B to prioritize model performance." — [arXiv](https://arxiv.org/html/2607.22083)
- [LAB] The card's `modeling_nanbeige.py` "also includes our latest architectural improvements, including LoopSplit, mHC with depth attention, and concatenated n-gram embeddings. These features have been incorporated into Nanbeige4.5, whose training is underway for release later in 2026." — [HF model card](https://huggingface.co/Nanbeige/Nanbeige4.2-3B)

**The "~75% token efficiency" claim**
- [LAB, English] "A two-pass configuration provides the most favorable trade-off in our experiments: relative to a standard Transformer, it retains approximately 75% of the token efficiency and provides a significant capacity gain. Increasing the number of passes provides only marginal additional improvement, but substantially slows training and makes optimization less stable." — [arXiv 2607.22083](https://arxiv.org/html/2607.22083)
- [LAB, Chinese community post, Aug 1, 2026] "相比同规模的标准Transformer，它具有约75%的token efficiency（训练相同token数的loss水平）收益" (roughly: "compared with a standard Transformer of the same size, it has about a 75% token-efficiency (loss level at the same number of training tokens) gain"). — [BAAI Hub repost of the lab's WeChat article](https://hub.baai.ac.cn/view/56807)

**Claims vs Qwen3.5-9B / Gemma4-12B [LAB]** (all evaluations "in thinking mode with `preserve_thinking=true`") — [HF model card](https://huggingface.co/Nanbeige/Nanbeige4.2-3B)
- "Nanbeige4.2-3B outperforms larger models such as Qwen3.5-9B and Gemma4-12B." Selected rows (Nanbeige / Qwen3.5-9B / Gemma4-12B): SWE-Bench Verified 63.6 / 53.1 / 44.2; SWE-Bench Pro 46.9 / 33.8 / 21.9; Terminal-Bench 2.0 44.1 / 29.2 / 21.1; GPQA-Diamond 87.4 / 81.7 / 78.8; HMMT-Feb-2026 82.8 / 69.6 / 51.5; GDPval rubrics 74.3 / 61.9 / 68.5; MCP-Atlas 57.8 / 47.4 / 30.5.
- **Rows it loses to Gemma4-12B on its own card:** SciCode 35.6 vs 38.2; IF-Bench 54.6 vs **73.5**; Recruit-Bench 63.3 vs 69.4. LiveCodeBench-V6 is nearly tied (72.5 vs 72.0); AA-LCR 58.7 vs Qwen3.5-9B 58.0.
- Footnotes: "Office and co-work tasks such as GDPval, Office-QA-Pro, and Agent-IF-Oneday are evaluated with our in-house scaffold"; "Recruit-Bench is our in-house benchmark covering enterprise hiring scenarios (B2C) and job-seeking scenarios for candidates (C2B)."
- OpenClaw table: GDPval 68.8 vs Qwen3.5-9B 38.0, Agent-IF-Oneday 58.9 vs 32.1. Note that GDPval is **74.3** in the main table and **68.8** in the OpenClaw table (different scaffolds).
- **Internal inconsistency:** HF "Evaluation results" badge shows HMMT Feb 2026 = **82.1**, while the card's table says **82.8**.
- Limitations section is generic boilerplate ("may still generate unexpected or inappropriate outputs"), with no capability limitations listed.

**Artificial Analysis claim**
- [LAB] "🎉 Nanbeige4.2-3B has taken the top spot in Artificial Analysis's latest leaderboard for small models." No date, score or link. — [HF model card](https://huggingface.co/Nanbeige/Nanbeige4.2-3B)
- [IND] Artificial Analysis's model list (read ~30 Nov 2026) shows "Nanbeige4.1-3B · Feb 2026" with Intelligence "—", and Nanbeige4.3-33B at 20. I found no Nanbeige4.2-3B entry with an Intelligence Index v5 score. — [AA models/releases](https://artificialanalysis.ai/models/releases)
- [IND] AA Intelligence Index v5 was released 27 Oct 2026 and dropped GDPval-AA, SciCode, AA-LCR and HLE. "Scores do not compare across versions." — [Benchmark Almanac](https://www.benchmarkalmanac.com/benchmarks/artificial-analysis-intelligence-index/)
- [IND] Aggregator Tiny Analysis ranks it "#1 of 28 tiny models" on its own Small LM Index (68.6) but warns: "Vendor-reported scores, unusually high for its size; treat with care until independently reproduced." — [Tiny Analysis](https://tinyanalysis.com/models/nanbeige4.2-3b)
- [IND] Auralis Lab Bench: "29 published scores across 2 builds, as reported by their publishers. Not measured here." — [Auralis Lab Bench](https://bench.auralis-lab.com/models/nanbeige-nanbeige4-2-3b/)

**Runtime small print [LAB]**
- SGLang, vLLM, llama.cpp and Ollama all require Nanbeige's own forked branches (`nbg42` / `nanbeige42`); "the bundled `llama-server` [in LM Studio] does not support `nanbeige` yet". — [HF model card](https://huggingface.co/Nanbeige/Nanbeige4.2-3B)

**The same lab's next model is not looped**
- [LAB] Nanbeige4.3-33B (published 24 Oct 2026): "The answer is no: Nanbeige4.3-33B is not a Looped Transformer model. Based on our experiments, the Looped Transformer architecture offers a better quality–compute trade-off at smaller model sizes. Our upcoming small models, such as Nanbeige4.3-3B and Nanbeige4.5-3B will use the Looped Transformer architecture". — [HF discussion #4](https://huggingface.co/Nanbeige/Nanbeige4.3-33B/discussions/4)
- [IND] Its config is `LlamaForCausalLM`, 52 layers, 33.1B parameters. — [NVIDIA NeMo AutoModel docs](https://docs.nvidia.com/nemo/automodel/model-coverage/large-language-models/nanbeige/Nanbeige4.3-33B); release date and "all of the scores above are self-reported" — [On The Wire, 27 Oct 2026](https://onthewire.ai/article/nanbeige4-3-33b-the-full-benchmark-table-including-the-three-rows-it-loses)
- [IND] On AA's Intelligence Index v5, non-looped Nanbeige4.3-33B scores 20.4, just above looped Inkling 2 Mini at 20.1 (read 29 Nov 2026). — [Benchmark Almanac](https://www.benchmarkalmanac.com/benchmarks/artificial-analysis-intelligence-index/)

### Inferences
- [INF] The English and Chinese wordings of "75% token efficiency" point in opposite directions. The English ("retains approximately 75%") reads as the looped model being only 75% as data-efficient as a standard Transformer. The Chinese ("约75%的…收益", "a ~75% gain") reads as a benefit. The parenthesis defines it as pre-training loss at equal training tokens either way. It says nothing about inference output tokens. The video should not present it as "uses 75% fewer tokens".
- [INF] Nanbeige compares against Qwen3.5 and Gemma4. By July 2026 these were the latest small models it chose to pick; by November, Qwen3.8 exists. The card is not wrong, but it is dated.
- [INF] Not sharing KV across passes means the KV cache is roughly double that of an equivalent non-looped 22-layer model (the lab says sharing "reduces the KV-cache by half"). This is a hidden memory cost for long contexts.
- [INF] A recruiting company's own "Recruit-Bench" is the kind of row the video can flag as "home-field" (and it is one where the model loses).
- [INF] The lab's own statement that looping "offers a better quality–compute trade-off at smaller model sizes", and its choice of a plain dense 33B flagship, is a strong "what the launch post doesn't say" point: one of the leading looped-model labs does not loop its big model.

### Gaps
- I could not find the Artificial Analysis page or date behind the "top spot ... small models" claim, or which index version it refers to. It may predate Index v5 (27 Oct 2026); unconfirmed.
- No independent speed measurement (tokens/s) for Nanbeige4.2-3B at 1 vs 2 loops.
- No independent reproduction of any benchmark found.

---

## 3. IQuest Research: Loopie-20B-A2B, Loopie-6B-A0.6B, IQuest-Coder-V1-40B-Loop, LoopCoder-v2

### Takeaway
IQuest (with Beihang University on LoopCoder) has shipped the most looped checkpoints, all with 2 loops. Loopie is a "preview" tuned for math and science, hosted on an individual researcher's Hugging Face account, and benchmarked mostly on older or saturated tests. Its own table contradicts the 6B model's "outperforms all open-source models below 4B" line. LoopCoder-v2's paper is the clearest public evidence that **more loops can make a model worse**: SWE-bench Verified drops from 64.4 at 2 loops to 22.4 at 4.

### Cited Findings
**Loopie (arXiv 2607.16051, HF "Published Jul 17" 2026)**
- [LAB] "Welcome to the Loopie series, the most powerful open-sourced Looped Transformer to date, trained by IQuest Research." Two models: "`Loopie-20B-A2B-preview` — ... 20B total parameter with 2B activation MoE model, with the preview version primarily optimized for mathematical and scientific reasoning" and "`Loopie-6B-A0.6B-preview` — a highly competitive small model that outperforms all open-source models below 4B dense parameters while offering faster inference." — [HF Loopie-20B-A2B-preview](https://huggingface.co/zitian-gao/Loopie-20B-A2B-preview)
- [LAB] Architecture: "Loopie largely follows the Qwen3-MoE architecture." It uses "layer-loop, in which each layer is applied recurrently before the computation moves to the next layer": Layer 1 → Layer 1 → Layer 2 → Layer 2..., unlike the "model-loop" of Ouro and Huginn. "each trained with two loop steps". — [arXiv 2607.16051](https://arxiv.org/html/2607.16051)
- [IND] Third-party reading: 27 layers, hidden 2304; "Loopie-20B-A2B executes 27×2=54 block passes per token versus 48 for the reference"; "'Compute-matched' means matched measured step time; Loopie's nominal FLOPs are 42% higher. Fair for training cost, not for inference cost". — [awesome_loop_transformer report](https://github.com/asimfish/awesome_loop_transformer/blob/main/reports/en/05_loop_the_loopies.md)
- [LAB] "we match models by realized pre-training cost rather than by exact theoretical FLOPs... The models are not matched by their theoretical FLOP counts. Loopie performs more nominal computation per token, but the additional work is offset by the higher realized efficiency." "The measured efficiency gain comes solely from the reduced stored depth, which lowers activation memory and enables us to double the per-device microb[atch]". — [arXiv](https://arxiv.org/html/2607.16051)
- [IND] Independent Chinese reviewer's evidence grading of the "beats a 30B-A3B controlled baseline" claim: "发布方报告 ... 但只有单条曲线，无 seed、误差条或原始日志" ("publisher-reported ... but only a single curve, no seeds, error bars or raw logs"). — [ricardokevins review](https://ricardokevins.github.io/notes/paper-reviews/loopie-looped-moe-compute-matched-scaling.html)
- [LAB] Why only 2 loops: "We therefore choose R=2 ... the smallest nontrivial recurrent setting ... For frontier-scale pre-training, however, the dominant constraint is total compute." — [arXiv](https://arxiv.org/html/2607.16051)
- [LAB] Loopie-20B-A2B table (vs Qwen3 30B-A3B Thinking): pre-training tokens 3.5T vs 36T; MMLU 81.28 vs 85.83; HumanEval 89.02 vs 96.95; MBPP+ 83.07 vs 98.68; IFEval 84.72 vs 85.58; AIME 24 92.09 vs 90.10; AIME 25 83.75 vs 83.75; AMC 94.21 vs 96.73. — [HF card](https://huggingface.co/zitian-gao/Loopie-20B-A2B-preview)
- [LAB] **Contradiction in its own 6B table:** vs Ouro 2.6B Thinking, Loopie-6B-A0.6B scores lower on MMLU (78.36 vs 82.70), MMLU-Redux (81.35 vs 86.28), MBPP (76.65 vs 95.69), HumanEval (84.15 vs 95.12), HumanEval+ (79.88 vs 89.02), GSM8K (93.63 vs 96.13). It wins clearly on AIME 24 (80.42 vs 62.50) and AIME 25 (70.83 vs 51.67). — [HF card](https://huggingface.co/zitian-gao/Loopie-20B-A2B-preview)
- [LAB] Running it requires the authors' own forks: `pip install https://github.com/zitian-gao/transformers` and `pip install https://github.com/zitian-gao/vllm`. HF: "This model isn't deployed by any Inference Provider." Model size shown as "21B params". — [HF card](https://huggingface.co/zitian-gao/Loopie-20B-A2B-preview)

**IQuest-Coder-V1-40B-Loop**
- [LAB] Family table: "IQuest-Coder-V1-40B-Loop-Instruct | 40B | 80 (2 iterations) | 5120 | 40/8 | 128K", plus a Loop-Thinking variant. "Loop variants use recurrent transformer design with shared parameters across two iterations." The card carries a section titled "Clarification: Regarding the Performance of IQuest-Coder-V1". — [HF IQuest-Coder-V1-40B-Loop-Instruct](https://huggingface.co/IQuestLab/IQuest-Coder-V1-40B-Loop-Instruct)
- [LAB] Config: "Loop 1: Standard attention, stores K1, V1; Loop 2+: Mixed attention with gated combination of global (K1,V1) and local (K2,V2) KV"; `loop_num` default 2, `loop_window_size` 64. — [configuration_iquestloopcoder.py](https://huggingface.co/IQuestLab/IQuest-Coder-V1-40B-Loop-Instruct/blob/ba16e1de25e16fcd1287552d7aca6deffd00392d/configuration_iquestloopcoder.py)
- [Rival lab] SenseTime's Preview card listed IQuest-Coder 40B-Loop at 17.98 on Terminal-Bench 2.1 (vs SenseNova Preview 40.45). — InferenceKey review (Nov 9, 2026; cached copy)

**LoopCoder-v2 (arXiv 2606.18023, Beihang University + IQuest Research et al.)**
- [LAB] "LoopCoder-v2 is a 7B instruction-tuned code model based on the Parallel Loop Transformer (PLT)... The released checkpoint is the two-loop PLT variant (`plt_num_loops=2`)." 14 shared layers, trained "from scratch on 18T tokens". — [HF LoopCoder-V2](https://huggingface.co/Multilingual-Multimodal-NLP/LoopCoder-V2)
- [LAB] Loop-count table (SWE-bench Verified / Multi-SWE / Avg.): 1 loop 43.0 / 14.0 / 38.0; **2 loops 64.4 / 31.0 / 46.5**; 3 loops 27.6 / 11.0 / 36.9; 4 loops 22.4 / 9.3 / 34.3. "PLT loop-count scaling is non-monotonic ... three or more loops regress on many tasks." — [HF LoopCoder-V2](https://huggingface.co/Multilingual-Multimodal-NLP/LoopCoder-V2)
- [LAB] Abstract: "sequential looping increases latency and KV-cache memory with the loop count." — [arXiv 2606.18023](https://arxiv.org/html/2606.18023)
- [LAB] Intended use is framed as research: "especially useful for studying how looped latent computation changes model behavior under fixed parameter count." vLLM requires a fork (`yxing-bj/vllm`). — [HF LoopCoder-V2](https://huggingface.co/Multilingual-Multimodal-NLP/LoopCoder-V2)

### Inferences
- [INF] Loopie's headline "most powerful open-sourced Looped Transformer" was written in July 2026, before Inkling 2 Mini (Nov 20), SenseNova-Loop-9B (Nov 17) and NVIDIA Dory (Oct 16). It is stale by 30 Nov.
- [INF] Loopie is benchmarked against Qwen3 30B-A3B (a 2025 model) on older or saturated tests (MMLU, HumanEval, GSM8K) with no agentic or SWE benchmarks. It loses most non-math rows despite the "frontier-level reasoning" framing. Its real win is data efficiency (3.5T vs 36T pre-training tokens), which is a lab claim.
- [INF] "Faster inference" for the 6B model has no number behind it. A layer-loop doubles layer executions per token, so any speed advantage would come from the MoE's small active size, not from the loop.
- [INF] All IQuest models are effectively research checkpoints: forked runtimes, no inference provider, "preview" labels.

### Gaps
- I did not find a "vllm-loopie" package or repo by that name. The card points to a `zitian-gao/vllm` fork instead.
- Release date of IQuest-Coder-V1-40B-Loop, and the content of its "Clarification: Regarding the Performance" section, were not retrieved.
- Stored-layer count for Loopie-6B-A0.6B was not found.
- No independent benchmarks for any IQuest looped model found.

---

## 4. Ouro (ByteDance Seed) and Huginn-3.5B: products or research checkpoints?

### Takeaway
Both are research checkpoints from 2025, not products. Ouro (1.4B and 2.6B, 4 loops over the whole stack) is explicitly "intended for research purposes only". Huginn (3.5B, 8 real layers, ~32 loops) is an academic model. They are the ancestors that 2026's shipped models compare against.

### Cited Findings
- [LAB] Ouro: "⚠️ IMPORTANT: This model is intended for research purposes only. It is provided as-is without warranties for production use." 24 layers, 4 recurrent steps, 7.7T training tokens, "Context Length 4K (training), extendable to 64K"; `total_ut_steps` configurable; "vLLM does not currently support the adaptive exit feature". — [HF ByteDance/Ouro-1.4B](https://huggingface.co/ByteDance/Ouro-1.4B)
- [LAB] Collection: Ouro-1.4B, Ouro-1.4B-Thinking, Ouro-2.6B, Ouro-2.6B-Thinking; collection "updated Oct 29, 2025". — [HF Ouro collection](https://huggingface.co/collections/ByteDance/ouro)
- [LAB] Paper (Oct 29, 2025): "Ouro 1.4B and 2.6B models enjoy superior performance that match the results of up to 12B SOTA LLMs"; "this advantage stems not from increased knowledge capacity, but from superior knowledge manipulation capabilities." — [HF paper page 2510.25741](https://huggingface.co/papers/2510.25741)
- [IND/secondary] Huginn (Feb 2025; ELLIS Institute Tübingen, Max-Planck, University of Maryland, Lawrence Livermore): trained on 800B tokens. — [MarkTechPost](https://www.marktechpost.com/2025/02/12/meet-huginn-3-5b-a-new-ai-reasoning-model-with-scalable-latent-computation/)
- [IND/secondary] Huginn-0125 "has eight real layers: two at the start..., four in the middle that loop, and two at the end"; "trained to loop 32 times on average"; "At 32 loops, its eight layers do the work of 132"; easy ARC: "49% with 4 loops and 70% with 32." — [Neuralese Wiki, updated 8 Oct 2026](https://neuralese.wiki/recurrent-depth/)
- [LAB-rival] Loopie's paper calls Ouro and Huginn "model-loop" designs and uses Ouro 1.4B/2.6B Thinking as comparison columns. — [arXiv 2607.16051](https://arxiv.org/html/2607.16051)

### Inferences
- [INF] For a general audience: Huginn (2025) proved the idea at scale, Ouro (2025) showed small models punching up, and 2026 is the first year of production-labelled looped models (Inkling 2 Mini, SenseNova-Loop-9B, Dory, Nanbeige4.2).

### Gaps
- Ouro-2.6B layer count not retrieved. Huginn's own HF card was not fetched directly; Huginn facts come from secondary sources.

---

## 5. OpenAI GPT-6 Astra (and GPT-6.1 Sol): reported vs confirmed

### Takeaway
**Confirmed:** Astra launched 3 Sep 2026, and OpenAI's system card says its chain-of-thought monitorability **decreased**, its no-CoT capabilities "greatly expanded", and its CoT controllability rose. The card names no architecture and says the controllability change is "not differentially due to any architectural changes". **Reported, not confirmed:** that Astra uses "recurrent depth" (The Information, 1 Sep, one anonymous source). OpenAI's chief scientist neither confirmed nor denied looping, saying only that computation depth is "within a factor of two of GPT-4". The closest thing to documentary evidence is a deleted Microsoft Azure line saying GPT-6.1 Sol uses "two inference passes instead of three".

### Cited Findings
**The report**
- [IND, press] The Information, by Amir Efrati, Stephanie Palazzolo and Rocket Drew: "OpenAI Technique in 'Astra' Model Sparks Security Concerns". — [The Information](https://www.theinformation.com/articles/secret-technique-behind-openais-astra-model-sparks-security-concerns)
- [IND, press, quoted] "An innovative technique that improved the model's performance also means that the model, and others like it, will reveal less of their 'thinking,' making them harder to monitor ..., according to a person with knowledge of Astra's development." "The new technique OpenAI is using, known as recurrent depth or looped transformer, allows an AI model to improve its answers by processing the same text multiple times." — quoted in [Zvi Mowshowitz, "Astra Is Hard to Monitor"](https://thezvi.substack.com/p/astra-is-hard-to-monitor)
- [IND] Timeline and evidence status: The Information reported on Sep 1, citing one anonymous source; Astra launched Sep 3; "Neither the card nor OpenAI's launch material names recurrent depth, looped Transformers or another shared-layer architecture." — [Kingy AI, updated Sep 3, 2026](https://kingy.ai/blog/recurrent-depth-openai-astra/)
- [IND] The technical claims "rest on a single unnamed person"; the July 2025 joint CoT-monitorability statement by OpenAI, Anthropic and Google DeepMind researchers (Korbak et al.) cited the Geiping (Huginn) paper and "recommended that developers document any decision to adopt such an architecture." — [flyingpenguin](https://www.flyingpenguin.com/openai-astra-secret-technique-actually-a-decade-old/)

**OpenAI's official statements**
- [LAB] Jakub Pachocki (X post, verbatim as quoted): "I want to prevent a race into unmonitorability kicked off by confused reporting. The depth of the computation graph for our present frontier models, including Astra, is within a factor of two of GPT-4. ... I do think it is fragile and unfortunately trending in a negative direction, for reasons not contingent on architecture changes that I will write about soon." — quoted in [Zvi Mowshowitz](https://thezvi.substack.com/p/astra-is-hard-to-monitor) and [Model Republic, Oct 16, 2026](https://www.modelrepublic.org/articles/are-astra-and-gpt-6-1-sol-less-monitorable)
- [Conflicting secondary] AI Weekly says Fortune quoted Pachocki as saying OpenAI "limited the extent to which the looped Transformer architecture is used" in Astra. — [AI Weekly, Sep 4–5, 2026](https://aiweekly.co/alerts/openais-astra-uses-recurrent-depth-alarming-safety-experts). This wording does **not** appear in the verbatim post quoted by Zvi and Model Republic, and Model Republic says "OpenAI itself did not confirm or deny whether Astra used recurrent depth." — [Model Republic](https://www.modelrepublic.org/articles/are-astra-and-gpt-6-1-sol-less-monitorable)

**System card (dated 2026-09-03) [LAB]** — [GPT-6 Astra System Card](https://deploymentsafety.openai.com/gpt-6-astra/gpt-6-astra.pdf)
- "GPT-6 Astra's monitorability has decreased relative to GPT-5.6 Sol... GPT-6 Astra is more capable of controlling its own CoT than GPT-5.6 Sol, and less likely to include incriminating information in its CoT."
- "When we prevent the model from reasoning, we observe the set of tasks Astra is able to accomplish without the use of CoT is greatly expanded compared to prior models... See similar discussion in UK AISI evaluations, suggesting the no-CoT time horizon may have increased by about an order of magnitude." "Note we do not currently have plans to make reasoning=None available."
- "We are fairly confident that there are no significant direct CoT grading pressures. We are also quite confident that changes in CoT controllability are not differentially due to any architectural changes."
- "We have not seen evidence of steganographic CoT reasoning".
- "Astra represents a significant increase in cybersecurity capabilities compared to GPT-5.6 Sol: it is both significantly more token efficient and more capable... we believe that Astra meets the Critical cybersecurity threshold."
- [IND, via system card] UK AISI: Astra's no-CoT math time horizon was 30.9 minutes vs 3.6 for GPT-5.6 Sol; it followed reasoning-trace constraints in 93% of samples vs 48% for Sol; AISI "cautioned that its testing was time-limited". — [Kingy AI](https://kingy.ai/blog/recurrent-depth-openai-astra/)

**GPT-6.1 Sol / Azure text**
- [IND, press] The Information (Oct 13) reported text left on a Microsoft Azure page: "GPT-6.1-Sol uses the same base model weights as GPT-6 Sol with two inference passes instead of three. It is optimized for a more efficient serving profile. Detailed architecture information is not provided for customer-facing publication." Microsoft later deleted the paragraph. — [Model Republic](https://www.modelrepublic.org/articles/are-astra-and-gpt-6-1-sol-less-monitorable)

**Anthropic and Google DeepMind**
- [IND, press] "The Information subsequently reported that Anthropic and Google DeepMind were also discussing the technique." — [ET EnterpriseAI](https://enterpriseai.economictimes.indiatimes.com/news/industry/openais-upcoming-astra-model-may-use-opaque-recurrence-raising-ai-safety-concerns-report/133732962); AI Weekly says "TechCrunch confirms Anthropic and Google DeepMind are already evaluating the same recurrent depth technique" — [AI Weekly](https://aiweekly.co/alerts/openais-astra-uses-recurrent-depth-alarming-safety-experts) (I did not see the TechCrunch article itself).
- [IND] Jessica Lessin's notes of a Sep 24 interview with DeepMind's Koray Kavukcuoglu: "I pushed him on this especially with new techniques like looped transformers and he went into the chain of thought work". — [Jessica Lessin on X (nitter mirror)](https://nitter.jaydenha.uk/Jessicalessin/status/2102930493666898012)

**Current standing**
- [IND] Artificial Analysis Intelligence Index (read ~30 Nov 2026): GPT-6.2 Astra Max 62, second only to Claude Fable 5.2 Max (65), tied with Gemini 4 Neon Xhigh (62). — [AA leaderboard](https://artificialanalysis.ai/leaderboards/models)

### Inferences
- [INF] Pachocki's "within a factor of two of GPT-4" limits the depth of the computation graph. It is consistent with 2–3 passes over a block, so it neither confirms nor rules out looping.
- [INF] The Azure "two inference passes instead of three" wording matches the language of looped models (Inkling: "three passes"; SenseNova: "two loops"). It is the strongest circumstantial clue, but it is unofficial, deleted, and about Sol, not Astra.
- [INF] Story angle: the open-weights labs (Thinking Machines, SenseTime, NVIDIA) publish loop counts and monitorability tests; the frontier labs that may use the technique publish neither.

### Gaps
- The full text of The Information's Sep 1 and Oct 13 articles is paywalled; I relied on quotes in secondary sources.
- Pachocki's promised follow-up ("An Alien Mind", per Zvi) was not read directly.
- The original Fortune and TechCrunch articles were not retrieved.

---

## 6. Other looped models in 2026, suspected users, and labs that said they won't use it

### Takeaway
One more major shipped looped model: **NVIDIA's Dory 1.0 4B** (16 Oct 2026), with 1–4 selectable loops and a default of 2. Its own table shows knowledge does not improve with loops. **Gemini 4 Argon** is suspected (huge no-CoT gains), but Google's model card calls it a standard sparse-MoE transformer. I found **no lab publicly saying it will not use looping**. The nearest is Nanbeige saying looping pays off mainly at small sizes and shipping a non-looped 33B. I found no looped model from Meta, Mistral, DeepSeek, Kimi or Qwen.

### Cited Findings
**NVIDIA Dory 1.0 4B [LAB]** — [HF Dory1.0-4B-NVFP4](https://huggingface.co/nvidia/NVIDIA-Nemotron-Labs-Dory1.0-4B-NVFP4)
- "Release Date: October 16, 2026"; "Looped (latent-recurrent) normalized-GPT with interleaved sliding-window attention (SWA) and full-attention layers"; licence "OpenMDW License Agreement, version 1.1"; "ready for commercial or non-commercial use."
- "the Input and Output blocks have 8 layers each, while the Recurrent block has 20 layers"; "the input is reinjected into every loop."
- "Elastic Inference Compute: A single checkpoint serves different inference compute budgets"; "Token Efficiency: With looping, the model needs fewer generated tokens to solve a task."
- "Standard looping shares parameters across loops but still stores a separate KV cache for each one, so memory grows with every added loop. Dory supports last-loop KV caching... no KV-cache overhead relative to an equivalent non-looped model".
- Pre-trained on 6T tokens, "using NVFP4 for the first ~4.5T tokens and BF16 for the remainder". — [HF Dory MXFP8 README](https://huggingface.co/nvidia/NVIDIA-Nemotron-Labs-Dory1.0-4B-MXFP8/blame/main/README.md)
- Benchmarks at 1 / 2 / 4 loops (vs Qwen3.5-4B): SWE-bench Verified 50.3 / 59.5 / 61.8 (54.7); GPQA Diamond 69.19 / 72.41 / 72.16 (**77.71**); HLE 8.25 / 10.89 / 10.43 (11.31); IFBench 74.29 / 77.94 / 79 (53.83); AA-LCR 63 / 71 / 73 (64.7); **AA-Omniscience accuracy 10.03 / 10.08 / 10.03** (15.02). "Accuracy numbers measured by NVIDIA under a consistent harness".
- Transformers docs: "contributed to Hugging Face Transformers on 2026-11-19"; "The released checkpoints default to 2. Try 1 for lower compute per token or 4 for higher accuracy. More loops can shorten responses, so measure end-to-end latency." — [transformers dory.md](https://github.com/huggingface/transformers/blob/main/docs/source/en/model_doc/dory.md)
- [IND] Independent study on Dory (Westover & Kuhn, 12 Nov 2026): "Looping boosts no-CoT reasoning much more than it boosts general capabilities"; "Dory has near-zero CoT controllability ... at every loop count we ran"; when trained against CoT monitors, a fully recurrent variant "learns to obfuscate its reasoning more quickly and completely." — [LessWrong / Alignment Forum](https://www.lesswrong.com/posts/uxsDuWWHNTpKrsF6P/looping-a-transformer-increases-no-cot-capabilities-more)
- Dory 1.0 4B is also a comparison column on Thinking Machines' website model card for Inkling 2 Mini (see the existing Inkling notes).

**Gemini 4 Argon (suspected, not confirmed)**
- [LAB] Model card: "Gemini 4 Argon is a large scale sparse mixture-of-experts (MoE) ... transformer-based model". — [DeepMind model card](https://deepmind.google/models/model-cards/gemini-4-argon/)
- [LAB] Safety report (October 2026): "Argon's no-CoT capabilities are sufficiently strong that we do not seem to get significant CoT uplift on LinuxArena"; "Argon sustains accurate computation at greater serial depths without CoT than prior Gemini models"; it "seems to benefit much less from filler tokens than other models, such as Gemini 3.1 Pro ... We are unsure what causes this difference." — [Gemini 4 Argon Safety & Security Report](https://deepmind-media.storage.googleapis.com/gemini/gemini_4_safety_report.pdf)
- [IND] "GPT-6 Astra, GPT-6.1 Sol and Gemini 4 Argon all had quite noticeably higher NCRI than the NCRI vs mini-ECI trend would predict... These models are rumored to be looped transformers." — [LessWrong](https://www.lesswrong.com/posts/uxsDuWWHNTpKrsF6P/looping-a-transformer-increases-no-cot-capabilities-more)
- [IND, blog] "Although no lab has officially confirmed it, Astra and, more recently, Gemini 4 Argon are suspected to be recurrent depth models." Neel Nanda's NCRI scores for Anthropic's Fable 5.1 "were also similar to those of non-looped transformer models, hinting that Anthropic has yet to build recurrent depth into its models". — [Ali Tunçgenç blog, Oct 17, 2026](https://alituncgenc.com/en/posts/looped-transformers-recurrent-depth-models/)

**Labs stating they won't use it**
- [IND] Search synthesis and the sources above found no public statement from Anthropic or Google DeepMind ruling it out; Kavukcuoglu discussed it without rejecting it. — [Jessica Lessin on X](https://nitter.jaydenha.uk/Jessicalessin/status/2102930493666898012)
- [LAB] Nanbeige: looping "offers a better quality–compute trade-off at smaller model sizes"; 33B flagship not looped. — [HF discussion](https://huggingface.co/Nanbeige/Nanbeige4.3-33B/discussions/4)

### Inferences
- [INF] Dory's flat AA-Omniscience score across 1, 2 and 4 loops independently backs Thinking Machines' admission that looping "doesn't enable its weights to store more facts". This is a cross-lab pattern the video can state plainly: loops help reasoning, not memory.
- [INF] Dory at 2 loops executes 8 + 20×2 + 8 = 56 layers from 36 stored (my arithmetic from the card's block sizes).
- [INF] The pattern across labs: the big closed labs are suspected (via no-CoT behaviour) but silent; the open-weights labs are explicit.

### Gaps
- No search coverage of Meta, Mistral, DeepSeek, Kimi or Qwen looped releases turned up anything. "None found" is a weak negative (limited search budget).
- Neel Nanda's NCRI dataset was not checked directly.

---

## 7. Independent scoreboards and measured speed cost; new Inkling 2 Mini facts

### Takeaway
Only Inkling 2 Mini has a full independent score: **20.1 on Artificial Analysis**, tied with Qwen3.8-27B and just below the non-looped Nanbeige4.3-33B (20.4). AA's independent finding contradicts the "fewer tokens" impression: Inkling 2 Mini uses **~38% more output tokens** than Qwen3.8-27B for the same score. It is still much cheaper and faster per task because each token is cheap. AA's cost and speed numbers also changed between its launch article and the live leaderboard. I found no AA score for SenseNova-Loop-9B, Nanbeige4.2-3B (under Index v5), Loopie or Dory. The only independent tokens/s measurement across loop counts is InferenceKey's SenseNova Preview test.

### Cited Findings
**Artificial Analysis on Inkling 2 Mini (Nov 20, 2026) [IND]** — [AA article](https://artificialanalysis.ai/articles/inkling-2-mini)
- "Inkling 2 Mini matches Qwen3.8 27B (xhigh) and Nanbeige4.3-33B on the Intelligence Index with ~5x and ~6x fewer active parameters, respectively."
- "Inkling 2 Mini uses ~38% more output tokens than Qwen3.8 27B for the same Intelligence Index score, but ~2.8x less compute." "It averages ~152K output tokens per Intelligence Index task vs. ~110K for Qwen3.8 27B and ~158K for Nanbeige4.3-33B."
- "It costs $0.59 and takes 9.0 minutes per Intelligence Index task vs. $3.53 and 38.2 minutes for Qwen3.8 27B." Cost uses Thinking Machines' first-party pricing.
- "The 5.4B active parameter count includes three passes through its looped layers; it uses **3.1B unique weights per text token**". (Thinking Machines' own figure is "3.4B active", per the existing Inkling notes.)
- "GPT-6 Luna (max) scores 28 for $0.15 per task." (A closed model that is cheaper per task and scores higher.)

**AA live leaderboard (read ~30 Nov 2026) [IND]** — [AA leaderboard](https://artificialanalysis.ai/leaderboards/models)
- Nanbeige4.3-33B 20 (no cost/time listed); Inkling 2 Mini 20, $0.59, **15.6 min/task**, first answer token 26.61 s; Qwen3.8 27B Xhigh 20, $3.53, **28.8 min/task**, 119.37 s; Beam 1.0 18.
- The index is now "v5.0.2" with Terminal-Bench 4.1; "All evaluations are conducted independently by Artificial Analysis." — [AA Intelligence Index page](https://artificialanalysis.ai/evaluations/artificial-analysis-intelligence-index)
- Benchmark Almanac (read Nov 29, 2026): Nanbeige4.3-33B 20.4 (#50), Inkling 2 Mini 20.1 (#52 of all entries); lab-quoted 20.1 = leaderboard 20.1 ("Same"). — [Benchmark Almanac](https://www.benchmarkalmanac.com/benchmarks/artificial-analysis-intelligence-index/)

**Other independent measurements**
- [IND] SenseNova-Loop-9B Preview tokens/s at 1 / 2 / 3 loops: see section 1 (≈4.5–4.7 / ≈2.3–2.5 / ≈1.7 tokens/s on the Transformers path, A40). — InferenceKey review (Nov 9, 2026; cached copy)
- [IND] Hugging Face evaluation badges are self-submitted by the model maker (they show the maker's own numbers, e.g. SenseNova TB2.1 59.55; Nanbeige HMMT 82.1 vs its own table's 82.8). — [SenseNova HF](https://huggingface.co/sensenova/SenseNova-Loop-9B), [Nanbeige HF](https://huggingface.co/Nanbeige/Nanbeige4.2-3B)

### Inferences
- [INF] For the video: "fewer tokens" is true within Inkling's own family (5 passes vs 1 pass) but false against its main rival on AA's suite, where it writes ~38% more. The saving comes from cheaper tokens (fewer active parameters), not fewer tokens.
- [INF] AA's per-task time for Inkling 2 Mini changed from 9.0 min (launch article) to 15.6 min (live leaderboard), and Qwen3.8 27B's from 38.2 to 28.8. The "~4x faster" headline is now nearer ~1.8x on the live board. Likely causes are the index update to v5.0.2 or changes in the provider or endpoint (unconfirmed). Quote the live number and date it.
- [INF] The 3.1B (AA) vs 3.4B (Thinking Machines) "unique/active" gap probably reflects the vision encoder or other non-text weights. AA says "per text token". Unconfirmed.

### Gaps
- Vals.ai, LMArena and OpenRouter rankings for looped models were **not checked** (budget). The report writer should treat these as unverified.
- No independent tokens/s for Inkling 2 Mini at different loop counts (it ships with fixed 3 passes), for Nanbeige at 1 vs 2, or for Dory at 1/2/4.
- I did not check whether AA has evaluated Dory 1.0 4B or SenseNova-Loop-9B under different names.

---

## 8. Comparison table (stored vs executed layers, loops, params, headline claim, independent check)

### Takeaway
Almost every shipped looped model settled on **2 loops**. Inkling 2 Mini (3), Ouro (4) and Huginn (~32) are the exceptions. Every lab that published a loop sweep reported diminishing returns, and LoopCoder-v2 reported outright regression beyond 2. Independent checks exist for only two of the models: Inkling 2 Mini (Artificial Analysis) and SenseNova-Loop-9B Preview (InferenceKey).

### Cited Findings
| Model | Maker | Date | Stored layers | Executed per token | Loops | Which layers loop | Params total / active | Headline claim [LAB] | Independent check |
|---|---|---|---|---|---|---|---|---|---|
| Inkling 2 Mini | Thinking Machines Lab | 20 Nov 2026 | 24 | 48 | 3 | Middle 12 (blocks 2–3) | 26.4B / 3.4B (5.4B "weight activations") | Leads <100B open models on DeepSWE, Vals Index | AA 20.1, ties Qwen3.8-27B; ~38% more output tokens; ~6x cheaper per task ([AA](https://artificialanalysis.ai/articles/inkling-2-mini)) |
| SenseNova-Loop-9B | SenseTime | Preview 31 Oct; release 17 Nov 2026 | 32 | 56 | 2 | Layers 4–27 (24 layers) | ~9B dense ("~14.6B inference-equivalent") | "Competitive with Qwen3.8-27B" ([HF](https://huggingface.co/sensenova/SenseNova-Loop-9B)) | InferenceKey (Preview): correct answers; 2–3 tok/s reference, 9.2 tok/s SGLang PR; 1 loop breaks output. No AA score found |
| Nanbeige4.2-3B | Nanbeige LLM Lab (BOSS Zhipin) | Jul 2026 (paper 27 Jul) | 22 | 44 | 2 | Whole stack | 4B (4.2B) / 3B non-embedding, dense | Beats Qwen3.5-9B, Gemma4-12B; "top spot" AA small models ([HF](https://huggingface.co/Nanbeige/Nanbeige4.2-3B)) | AA claim not verified; aggregators flag scores as vendor-reported ([Tiny Analysis](https://tinyanalysis.com/models/nanbeige4.2-3b)) |
| Loopie-20B-A2B-preview | IQuest Research | 17 Jul 2026 | 27 (third-party reading) | 54 | 2 | Every layer, twice in place ("layer-loop") | 20B (HF: 21B) / 2B MoE | "Most powerful open-sourced Looped Transformer to date" ([HF](https://huggingface.co/zitian-gao/Loopie-20B-A2B-preview)) | None found; reviewer notes single curve, no seeds ([review](https://ricardokevins.github.io/notes/paper-reviews/loopie-looped-moe-compute-matched-scaling.html)) |
| Loopie-6B-A0.6B-preview | IQuest Research | Jul 2026 | not found | not found | 2 | Layer-loop | 6B / 0.6B MoE | "Outperforms all open-source models below 4B dense" | Own table shows Ouro 2.6B ahead on MMLU, MBPP, HumanEval |
| IQuest-Coder-V1-40B-Loop | IQuest (IQuestLab) | not found | 80 | 160 | 2 | Whole stack; loop 2 uses gated global + 64-token window attention | 40B dense | Capacity vs footprint trade-off ([HF](https://huggingface.co/IQuestLab/IQuest-Coder-V1-40B-Loop-Instruct)) | Rival SenseTime table: TB2.1 17.98 |
| LoopCoder-v2 | Beihang Univ. + IQuest Research | Jun 2026 (arXiv 2606.18023) | 14 | 28 | 2 | Whole stack (parallel loop) | ~7B dense | 2 loops: SWE-bench Verified 43.0→64.4 ([HF](https://huggingface.co/Multilingual-Multimodal-NLP/LoopCoder-V2)) | None; own data: 3–4 loops regress |
| Dory 1.0 4B | NVIDIA | 16 Oct 2026 | 36 (8+20+8) | 56 at 2 loops (my arithmetic) | 1–4, default 2 | Middle 20 | 4B dense | Elastic compute, fewer tokens ([HF](https://huggingface.co/nvidia/NVIDIA-Nemotron-Labs-Dory1.0-4B-NVFP4)) | LessWrong study: looping lifts no-CoT reasoning more than general ability ([LW](https://www.lesswrong.com/posts/uxsDuWWHNTpKrsF6P/looping-a-transformer-increases-no-cot-capabilities-more)) |
| Ouro 1.4B / 2.6B | ByteDance Seed | Oct 2025 | 24 (1.4B) | 96 (1.4B, my arithmetic) | 4 (adjustable) | Whole stack | 1.4B / 2.6B dense | Match up to 12B models ([paper](https://huggingface.co/papers/2510.25741)) | "Research purposes only" |
| Huginn-0125 (3.5B) | Tübingen / UMD / LLNL | Feb 2025 | 8 (2+4+2) | ~132 at 32 loops | ~32 avg (variable) | Middle 4 | 3.5B dense | Test-time scaling in latent space | Research checkpoint ([wiki](https://neuralese.wiki/recurrent-depth/)) |
| GPT-6 Astra | OpenAI | 3 Sep 2026 | undisclosed | undisclosed | reported "constrained" | undisclosed | undisclosed | Monitorability decreased (system card) | Recurrent depth reported by The Information, unconfirmed |
| GPT-6.1 Sol | OpenAI | ~Oct 2026 | undisclosed | undisclosed | deleted Azure text: "two inference passes instead of three" | undisclosed | undisclosed | — | Azure text deleted ([Model Republic](https://www.modelrepublic.org/articles/are-astra-and-gpt-6-1-sol-less-monitorable)) |
| Gemini 4 Argon | Google DeepMind | Oct 2026 | undisclosed | undisclosed | none stated | — | sparse MoE | Model card: standard MoE transformer | Suspected from no-CoT behaviour only |

### Inferences
- [INF] 2 loops is the industry's settled number for shipped open models. Inkling 2 Mini is the outlier at 3, and Thinking Machines itself saw "diminishing returns after 3 passes".
- [INF] Two ways to loop: the "middle block" design (Inkling, SenseNova, Dory, Huginn: keep the first and last layers single-pass) and the "whole stack" or "every layer" design (Nanbeige, Ouro, IQuest/Loopie).
- [INF] Hidden costs that recur across launch posts: per-loop KV cache (Nanbeige chose not to share it; SenseNova per InferenceKey; Dory offers an opt-out), forked or unmerged runtimes (SenseNova, Nanbeige, Loopie, LoopCoder), and speed claims that are theoretical (Inkling) or absent (SenseNova, Loopie).

### Gaps
- Ouro-2.6B, Loopie-6B layer counts and the IQuest-Coder-Loop release date are missing. Executed-layer counts marked "my arithmetic" are inferred from stored layers × loops.
