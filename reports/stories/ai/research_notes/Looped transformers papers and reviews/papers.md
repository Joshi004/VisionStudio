# Looped / recurrent-depth transformers: what the papers actually show (as of 30 Nov 2026)

Scope: academic and lab-research evidence on models that reuse the same layers several times per token. Shipped-model benchmark comparisons and YouTube/user reviews are out of scope (covered by other researchers). "Verified" below means I read the claim in the primary paper's own text (abstract, results or limitations) during this session. Claims I only found in a survey are labelled **[secondary, not verified]**.

Two surveys were used as maps: the GitHub "awesome_loop_transformer" survey (first edition 6 Sep 2026, updated 6 Nov 2026) — [GitHub survey](https://github.com/asimfish/awesome_loop_transformer/blob/main/survey/en/survey_en.md) — and the Parallax survey (14 Oct 2026) — [Parallax survey](https://parallax.ink/research/en/looped-transformer-survey). Both are themselves secondary and partly AI-assisted; the Parallax one says 28 of its 102 "full reads" were abstract-only.

---

## 1. Lineage, and why the idea stalled for years

### Takeaway
The idea is old (2016–2019) and the theory was strong by 2023, but it stalled because looping N times costs roughly N times the compute while buying much less than N times the capacity, because deep weight-shared stacks were hard to train stably, and because almost every early "win" compared against a model with the same *parameter count* rather than the same *compute*.

### Cited Findings
- **Adaptive Computation Time (Graves, Mar 2016, arXiv 1603.08983)** supplied the per-input halting mechanism that Universal Transformers reused; the UT paper describes ACT as "a mechanism for dynamically modulating the number of computational steps needed to process each input symbol (called the 'ponder time')". — [Universal Transformers](https://arxiv.org/abs/1807.03819)
- **Universal Transformers (Dehghani, Gouws, Vinyals, Uszkoreit, Kaiser; Jul 2018, arXiv 1807.03819; ICLR 2019)**: a weight-tied transformer applied repeatedly with ACT halting; under certain assumptions shown to be Turing-complete. Headline bAbI result (10K examples, joint training): standard Transformer average error 22.1% with 12/20 tasks failed vs UT with dynamic halting 0.29% with 0/20 failed. The authors note a standard Transformer "always overfits" on bAbI. — [Universal Transformers](https://arxiv.org/abs/1807.03819)
- **Deep Equilibrium Models (Bai, Kolter, Koltun; 2019, arXiv 1909.01377)** replace explicit unrolling with solving for a fixed point via a root-finder and implicit differentiation; Parallax notes this is *not* what large looped LMs ended up doing — most keep the unrolled objective and stabilise the architecture instead. — [Parallax survey](https://parallax.ink/research/en/looped-transformer-survey) (DEQ itself not re-read this session)
- **Looped Transformers as Programmable Computers (Giannou et al., Jan 2023, arXiv 2301.13196; ICML 2023)**: hand-set weights let a 13-layer looped transformer run Newton matrix inversion, power iteration and SGD; a 9-layer, 2-head one runs the SUBLEQ one-instruction computer. Per Parallax, the authors themselves state there are no training experiments and the construction "has no resemblance" to how real LMs are trained — an existence proof, not a learnability result. — [Parallax survey](https://parallax.ink/research/en/looped-transformer-survey) **[secondary, not verified]**
- **Looped Transformers are Better at Learning Learning Algorithms (Yang et al., Nov 2023; ICLR 2024)**: a 1-block looped model ties a 12-layer transformer on in-context linear regression with one-twelfth of the parameters, but per Parallax there is no equal-inference-compute comparison, ~20 loops were needed to match 8 layers, and T > 20 became unstable. — [Parallax survey](https://parallax.ink/research/en/looped-transformer-survey) **[secondary, not verified]**
- **MoEUT (Csordás et al., May 2024, arXiv 2405.16039; NeurIPS 2024)**: shared-layer mixture-of-experts transformer; GitHub survey calls it the "first shared-layer model to slightly beat standard transformers on LM". Parallax: its own ablation says a non-shared σ-MoE is "significantly worse" (gain comes from sparsity *with* tying), it needed a "peri-layernorm" trick to train, and training was ~1.7× slower than a comparable dense model. — [GitHub survey](https://github.com/asimfish/awesome_loop_transformer/blob/main/survey/en/survey_en.md); [Parallax survey](https://parallax.ink/research/en/looped-transformer-survey) **[secondary, not verified]**
- **Relaxed Recursive Transformers (Bae et al., Oct 2024; ICLR 2025)**: convert a pretrained model (e.g. Gemma 2B) into a shared block plus small per-loop LoRA adapters initialised by SVD, then uptrain; recovers most performance. — [Parallax survey](https://parallax.ink/research/en/looped-transformer-survey); [GitHub survey](https://github.com/asimfish/awesome_loop_transformer/blob/main/survey/en/survey_en.md) **[secondary, not verified]**
- **The core compute problem, stated by the field's own 2026 papers.** Loop the Loopies (IQuest, Jul 2026): "looping a model N times during pre-training also multiplies pre-training compute by N"; under a fixed budget "vanilla parameter scaling can otherwise dominate looping." It adds that, after accounting for pre-training compute, "Ouro-2.6B with 4 loops should be compared against a baseline model with a parameter count close to 2.6B × 4 = 10.4B; likewise ... Huginn-3.5B with 32 loops should be compared against a much larger 112B-parameter baseline." — [Loop the Loopies (arXiv 2607.16051)](https://arxiv.org/abs/2607.16051)
- **Quantified version of the problem — iso-depth scaling law (Schwethelm et al., Apr 2026, arXiv 2604.21106; NeurIPS 2026):** fitted across r ∈ {1,2,4,8} loops spanning ~50× training compute (116 runs), one recurrence is worth r^0.46 unique parameters (φ = 0.46; φ = 1 would be "a loop is as good as a new layer", φ = 0 "a loop adds nothing"). "Replacing unique blocks with shared recurrences increases validation loss at matched training compute. For example, at r=4 a 410M looped model performs on par with a 580M non-looped model, but incurs the training cost of a 1B non-looped one." Truncated backprop (common in looped training) drops φ to 0.38; hyperconnections raise it to 0.65. — [Schwethelm et al.](https://arxiv.org/abs/2604.21106); [code](https://github.com/kschwethelm/looped-lm-scaling)
- **Stability was the other blocker.** Huginn's first two large runs failed: "the model's representation collapsing ... correlation of hidden states in the token dimension quickly goes to 1.0 ... the model predicts the same hidden state for every token." — [Huginn (arXiv 2502.05171)](https://arxiv.org/abs/2502.05171). Closing the Loop (Oct 2026) reports Ouro "saw loss spikes at eight recurrent steps and cut the depth to four", Mixture-of-Recursions "needs balancing losses to keep its router alive", and its own main failure was the exit gate collapsing so "later iterations stop receiving gradient, and the model trains on as a plain transformer." — [Closing the Loop (arXiv 2610.00673)](https://arxiv.org/abs/2610.00673). Parallax's survey-level verdict: "training stability — not expressive power — has been the binding constraint." — [Parallax survey](https://parallax.ink/research/en/looped-transformer-survey)
- **Evidence was mostly parameter-matched.** Parallax: "the empirical case for looping is still made mostly against parameter-matched rather than compute-matched baselines"; "the minority of works that do match inference FLOPs tend to report a different and more mixed conclusion." — [Parallax survey](https://parallax.ink/research/en/looped-transformer-survey)

### Inferences
- The stall is best explained as an accounting problem plus an engineering problem: the parameter savings were real but parameters were not the binding constraint for big labs; compute was. Under compute accounting, a loop is worth roughly "half a layer" (φ ≈ 0.46), so "just add layers" won until 2026.
- The modern revival did not overturn φ < 1; it found ways around it (MoE backbones that hold total parameters constant, converting activation-memory savings into throughput, looping only the middle, only twice). See section 2.

### Gaps
- ALBERT (Lan et al., Sep 2019, arXiv 1909.11942) cross-layer sharing: I did not re-read the paper this session. From memory, ALBERT reported that sharing all parameters slightly hurt accuracy and that its large shared model was slower than BERT-large despite fewer parameters (i.e. sharing saved memory, not compute) — treat as unverified.
- I found no primary historical account explaining why Google/DeepMind did not scale UT after 2019; the "compute, not parameters" explanation is the field's retrospective framing (Loopie, Schwethelm), not a contemporaneous statement.

---

## 2. Modern evidence, paper by paper (headline, numbers, how "compute-matched" was defined, what was not measured)

### Takeaway
Since July 2026, two papers (Loop the Loopies, SMELT) and Thinking Machines' own in-house scaling ladder report that looped models can beat normal ones at matched *training* compute — but only in a narrow configuration (MoE backbone, loop the middle or loop per layer, ~2 loops), and "matched" means different things in each. Several careful controlled studies (Schwethelm, Closing the Loop, Meta's How to Loop) find that at fixed data, looping buys parameter efficiency, not training-compute efficiency. Nobody reports the full inference bill.

### Cited Findings

**Huginn-3.5B — "Scaling up Test-Time Compute with Latent Reasoning" (Geiping et al., Feb 2025, arXiv 2502.05171)** — verified
- 3.5B parameters, prelude–core–coda design, trained 800B tokens with a randomly sampled loop count (mean 32); can unroll to arbitrary depth at test time; "up to a computation load equivalent to 50 billion parameters." — [Huginn](https://arxiv.org/abs/2502.05171)
- The paper's own caveat: it "chews through raw FLOPs close to what a 32B parameter transformer would consume during pretraining"; on benchmarks it is "roughly comparable to ... OLMo-7B" but "lags behind the later OLMo models." Trained on 4,096 AMD MI250X GPUs on the Frontier supercomputer. — [Huginn](https://arxiv.org/abs/2502.05171)
- **Baseline caveat that coverage drops:** the non-recurrent twin was trained for only 180B tokens, not 800B. At equal 0.18T tokens: ARC-Easy 53.62 (looped, r=32) vs 46.42 (fixed-depth); GSM8K CoT 9.02 vs 1.82. Run with a single loop (r=1), the looped model is *worse* than the baseline (ARC-E 34.01; GSM8K 0.00). — [Huginn, Table 4](https://arxiv.org/abs/2502.05171)
- Optimal test-time loops depend on context: ARC-Challenge saturates around 8–12 iterations zero-shot, ~20 with 1 example, ~32 with 25–50 examples. — [Huginn](https://arxiv.org/abs/2502.05171)
- Weak at closed-book facts: given the relevant fact for OBQA, it "improves significantly almost closing the gap to OLMo-2", which the authors attribute to "less capacity to memorize facts but more capacity to reason about its context." — [Huginn](https://arxiv.org/abs/2502.05171)
- Compute matching: none at pretraining (the twin is token-matched only at 180B). Not measured: matched-compute comparison at full budget; wall-clock decode latency vs a dense model.

**Reasoning with Latent Thoughts (Saunshi et al., Feb 2025; ICLR 2025)** — k layers looped L times ≈ kL-layer model on many reasoning problems; looped models can simulate T steps of CoT. — [GitHub survey](https://github.com/asimfish/awesome_loop_transformer/blob/main/survey/en/survey_en.md) **[secondary, not verified]**

**Mixture-of-Recursions (Bae et al., Jul 2025, arXiv 2507.10524; NeurIPS 2025)** — verified
- Shared block plus lightweight routers that give each token its own recursion depth; attention and KV only for still-active tokens. — [MoR](https://arxiv.org/abs/2507.10524)
- At an equal training budget of 16.5e18 FLOPs, MoR (2 recursions) beats vanilla on average few-shot accuracy, 43.1% vs 42.3%, "despite using nearly 50% fewer parameters" — attributed to processing more tokens within the same FLOPs. MoR-4 reaches "up to a 2.06× speedup" in throughput with "a slight performance degradation." — [MoR](https://arxiv.org/abs/2507.10524)
- Compute matching: training FLOPs. Limitation stated by authors: experiments only up to 1.7B parameters. — [MoR](https://arxiv.org/abs/2507.10524)

**HRM (Hierarchical Reasoning Model, Wang et al., Jun 2025) and TRM (Tiny Recursive Model, Jolicoeur-Martineau, Oct 2025, arXiv 2510.04871)** — TRM verified
- HRM: 27M parameters, ~1,000 training examples, two recurrent modules at different speeds; beats LLMs on Sudoku, Maze, ARC-AGI. — [TRM paper](https://arxiv.org/abs/2510.04871)
- TRM: one 2-layer network, 7M parameters: "45% test-accuracy on ARC-AGI-1 and 8% on ARC-AGI-2, higher than most LLMs (e.g., Deepseek R1, o3-mini, Gemini 2.5 Pro) with less than 0.01% of the parameters." Sudoku-Extreme 87.4% vs HRM 55.0%. Heavy data augmentation (1,000 augmentations per ARC example). — [TRM](https://arxiv.org/abs/2510.04871)
- Critiques: "Hierarchical Reasoning Models: Perspectives and Misconceptions" (Oct 2025, arXiv 2510.00355) finds ACT "does not enhance inference performance; rather, running the model for [the] maximum number of reasoning steps yields the best results." — [arXiv 2510.00355](https://arxiv.org/abs/2510.00355). A Dec 2025 technical note on TRM's ARC Prize verification checkpoint (arXiv 2512.11847): 1,000-sample augmentation + majority vote is worth 10.75 points (40.00% vs 29.25% single-pass); replacing the puzzle ID with a blank or random token "yields zero accuracy"; "most of the final accuracy is achieved at the first recursion step." — [arXiv 2512.11847](https://arxiv.org/abs/2512.11847)
- These are not language models; they solve one puzzle type each with task-specific training.

**Ouro (ByteDance et al., Oct 2025, arXiv 2510.25741)** — verified
- 1.4B and 2.6B looped LMs trained on 7.7T tokens with an entropy-regularised learned-depth objective; "match the results of up to 12B SOTA LLMs." Advantage "stems not from increased knowledge capacity, but from superior knowledge manipulation." Looped and non-looped models both store ≈2 bits per parameter. — [Ouro](https://arxiv.org/abs/2510.25741)
- Compute matching: headline numbers are against published models trained on different data. Closing the Loop notes "Ouro's own small-scale study finds a deeper dense model ahead of the looped one at matched forward FLOPs" and "Ouro reports no gain from RL on its final model." — [Closing the Loop](https://arxiv.org/abs/2610.00673)

**Training-Free Looped Transformers (UT Austin, 22 May 2026, arXiv 2605.23872)** — verified
- Loops the middle 4 layers of a frozen, already-released model at inference, using damped Runge–Kutta sub-steps; "naive block reapplication usually degrades performance" (naive looping falls −17.71 points at K=6). — [Training-Free Looped](https://arxiv.org/abs/2605.23872)
- Gains are small: Qwen3-4B-Instruct +2.64 points on MMLU-Pro; Qwen3-30B-A3B +1.14 on CommonsenseQA; Moonlight-16B-A3B +1.20 on OpenBookQA. 27 of 45 cells positive (60%), 12 neutral (27%) → 87% non-negative; negatives concentrated in sub-3B distilled checkpoints. MoE models need per-layer looping because block looping causes "expert-routing thrash". Optimal window sits at ~0.43–0.71 of depth for models >1.7B. — [Training-Free Looped](https://arxiv.org/abs/2605.23872)
- No training compute; inference cost rises by the extra layer passes (not benchmarked as latency in what I read).

**LoopCoder-v2 (Beihang/IQuest, Jun 2026, arXiv 2606.18023)** — verified
- 7B Parallel Loop Transformer coders trained from scratch on 18T tokens at R=1/2/3/4 loops, identical instruction tuning. SWE-bench Verified: 43.0 (R=1) → 64.4 (R=2) → 27.6 (R=3) → 22.4 (R=4). Average over 10 benchmarks: 38.0 → 46.5 → 36.9 → 34.3. — [LoopCoder-v2](https://arxiv.org/abs/2606.18023)
- Authors' explanation: "loop 2 provides the main productive refinement, while later loops yield diminishing, oscillatory updates"; the parallel design's cross-loop position offset adds "a positional mismatch at each loop boundary" that stays fixed while gains shrink. — [LoopCoder-v2](https://arxiv.org/abs/2606.18023)
- Compute matching: none against a larger dense model; this is a loop-count study. Not reported in what I read: latency per R.

**Loop the Loopies! (IQuest Research, Jul 2026, arXiv 2607.16051)** — verified
- Loopie-20B-A2B and Loopie-6B-A0.6B MoE models, each layer executed twice ("layer-loop"), R=2. — [Loop the Loopies](https://arxiv.org/abs/2607.16051)
- **How "compute-matched" is defined:** "we match models by realized pre-training cost rather than by exact theoretical FLOPs ... The models are not matched by their theoretical FLOP counts. Loopie performs more nominal computation per token." The recipe halves stored layers, runs each twice, uses the freed activation memory to double micro-batch size, and spends the measured speed gain on extra width, choosing the config whose measured optimizer-step time in Megatron-LM matches the reference. Nominal compute proxy = 1.424× the reference (i.e. ~42% more FLOPs); 27 stored layers × 2 = 54 executed vs the reference's 48. — [Loop the Loopies](https://arxiv.org/abs/2607.16051)
- Result: "Loopie initially lags behind the larger vanilla baseline ... after roughly 600 billion tokens of pre-training, Loopie-20B-A2B overtakes the compute-matched baseline." Scaling ladder of 4 rungs (0.15B–1B baselines) keeps the gap. — [Loop the Loopies](https://arxiv.org/abs/2607.16051)
- Not measured: inference latency or KV memory vs the baseline (the word "latency" does not appear in the cached full text). Note: the GitHub survey says "after 800B tokens" in one place and "600B" in another; the primary says ~600B. Pre-training is described as 3T tokens + 1.26T annealing in Sec. 3, but "only 3.5T tokens" in the Table 3 discussion — an internal inconsistency in the paper.

**SMELT (Sep 2026, arXiv 2609.01343)** — verified
- "Sparse MoE Transformer, middle layers Loop Twice": loops the middle 50% of layers twice while matching per-token FLOPs, total non-embedding parameters *and* KV cache (narrower hidden size, more experts, smaller attention heads with higher GQA). Example residual mismatch: FLOPs +2.9%, parameters +0.4%, KV within 4%. — [SMELT](https://arxiv.org/abs/2609.01343)
- Four sizes up to 54B non-embedding parameters; separate Chinchilla-style scaling fits: saves 6.8–10.0% training compute at 10^20 FLOPs and 14.7–18.0% at 10^21; extrapolated ~20–24% at 10^22 (marked † with wide intervals, e.g. [0,51]). Downstream gains exceed what the loss gap predicts; Code benefits most (20.4% compute-equivalent gain). Mechanism: on the second visit "the attention sink is broadly reduced." — [SMELT](https://arxiv.org/abs/2609.01343)
- This is the cleanest FLOP-matched win. Not measured: wall-clock decode latency (a second sequential pass through half the layers is still serial).

**How Much Is One Recurrence Worth? (Schwethelm et al., Apr 2026, arXiv 2604.21106; NeurIPS 2026)** — verified; see section 1 (φ = 0.46; looped loses at matched training compute in a dense, prelude-recur-coda setting). — [Schwethelm et al.](https://arxiv.org/abs/2604.21106)

**Closing the Loop (DAIMLD, Oct 2026, arXiv 2610.00673)** — verified
- 1.4B looped model on 310B tokens (~3% of Ouro-1.4B's training compute) beats a parameter-matched dense twin on all 12 benchmarks (+14 GSM8K, +10 MATH, +22 DROP). — [Closing the Loop](https://arxiv.org/abs/2610.00673)
- At matched *inference* compute (a 3.9B, 72-layer dense twin = 3 loops of the 24-layer block), "the larger dense model is ahead or level on every benchmark"; the gap "is mostly in knowledge and commonsense benchmarks, 1 to 9 points." The dense twin "is 1.4 times cheaper to train." Conclusion: "At fixed data, recurrence buys parameter efficiency and does not buy training-compute efficiency." Single seed per configuration. — [Closing the Loop](https://arxiv.org/abs/2610.00673)
- Converting Qwen3-1.7B-Base into a looped model (one learned input-mixing scalar, <1% of pretraining compute) helps, but "Looped Qwen still trails Qwen3-4B-Base on every benchmark." — [Closing the Loop](https://arxiv.org/abs/2610.00673)
- The paper cites concurrent work that "mostly finds looped models behind dense ones at matched compute (You et al., 2026; Wang et al., 2026b; Sukthanker and Cameron, 2026)." — [Closing the Loop](https://arxiv.org/abs/2610.00673)
- Parallax quotes the knowledge gap as "2–9 points"; the primary says 1–9.

**How to Loop Your Transformer (FAIR at Meta, Oct 2026, arXiv 2610.40325)** — verified
- Dense models up to 1B, 155B tokens, 1.07×10^21 FLOPs, up to 32 loops. "Looping the full transformer generally gives the strongest quality at a fixed parameter budget, whereas looping a middle block of layers gives a better return when training FLOPs are constrained." "Adding loops is not uniformly beneficial, and gains eventually saturate, reverse, or become unstable." Small loop-specific LoRA adapters help more as loops increase. — [How to Loop](https://arxiv.org/abs/2610.40325)
- Original Parallel Loop Transformer "does not consistently retain the quality gains of ordinary looping"; their fix (re-normalising the current-token embedding and previous-token state separately) recovers it. — [How to Loop](https://arxiv.org/abs/2610.40325)

**Parallel Loop Transformer (Wu et al., Oct 2025)** — described in two primaries: passes the previous loop's state from the *preceding token* so all loops for a token can run in parallel during decoding; shares the first loop's KV cache plus a small sliding-window cache per later loop. — [How to Loop](https://arxiv.org/abs/2610.40325); [LoopCoder-v2](https://arxiv.org/abs/2606.18023). PLT paper itself not read this session.

**Thinking Machines Lab, Inkling 2 Mini architecture notes (20 Nov 2026, blog, not peer reviewed)** — verified in the announcement
- 24 layers in 4 blocks of 6; the two middle blocks (layers 7–18) run 3 times → 48 layer applications per token from 24 stored layers. MoE: 26.4B total, 3.4B active, "5.4B weight activations per token to account for looping." Uses attention residuals (from Kimi) plus a learned gated "message" from the previous loop that starts fully closed so "each loop start[s] the same as in a non-looping model." — [Introducing Inkling 2 Mini](https://thinkingmachines.ai/news/inkling-2-mini/)- In-house claims: looping the middle 12 layers beat looping the last 12 on 27 of 28 evaluations; at step 2,000 a no-loop baseline needed 1.51–1.91× compute to match the middle-loop's loss vs 1.24–1.36× for a last-layers loop. On their scaling ladder (unpruned models), "the non-looping model cost 7.5% less compute to train, but the looping version was over 50% more compute-efficient: the non-looping scaling law predicts it would take over 1.5× the looping version's training compute to match its held-out loss." — [Introducing Inkling 2 Mini](https://thinkingmachines.ai/news/inkling-2-mini/)

**Survey-only items (Sep–Nov 2026)** **[secondary, not verified]** — all from the [GitHub survey §10](https://github.com/asimfish/awesome_loop_transformer/blob/main/survey/en/survey_en.md):
- A ~600-run scaling law (arXiv 2610.26030): two fully trained loops beat the compute-optimal non-looped model with 27% fewer non-embedding parameters for 8% more compute.
- Loopback (arXiv 2611.07226): lower loss than standard transformers with 40–75% of their transformer parameters at matched tokens and executed depth.
- Looping pretrained Qwen3/Qwen3.5 after the fact beats equal-parameter and equal-FLOPs baselines only at 0.8B (arXiv 2610.42030).
- LOOM (arXiv 2610.01153): looped MoE scaled to 9–12 loops; its 700M model is best at 5 loops at near-iso-FLOPs.

### Inferences
- The three "wins at matched training compute" each changed the rules of the comparison: Loopie matched wall-clock training time and spent 42% more nominal FLOPs (the win is partly an infrastructure dividend from activation-memory savings); SMELT matched FLOPs, parameters and KV but by redesigning width/experts/heads; Thinking Machines' 1.5× claim is an unpublished in-house scaling-law extrapolation on unpruned models. Meanwhile dense, plain-looping controlled studies (Schwethelm, Closing the Loop, Ouro's small study) say looping loses at matched compute. The honest summary: looping is not free extra intelligence; it can pay off when combined with MoE and careful design, by a margin of roughly 7–18% training compute in the best peer-reviewable evidence.
- Thinking Machines' "over 50% more compute-efficient" is much larger than SMELT's 6.8–18%; this is the most obvious "is this too good?" moment for the video. Differences in architecture (attention residuals, gated messages, 3 loops) could explain it, but it is not independently replicated.

### Gaps
- No paper reports training step time, inference latency and peak KV memory together for the same looped-vs-dense pair (also flagged as open problem #2 by the GitHub survey).
- I could not open full texts of PLT, HRM, MoEUT, Relaxed Recursive, Saunshi et al. this session; their numbers above are survey-sourced.
- Schwethelm's largest model size was not confirmed (survey says ~1B).

---

## 3. What looping helps, and what it does not (reasoning vs knowledge)

### Takeaway
Across independent groups the pattern is consistent: loops help multi-step, procedural, compositional and long-context work (math, code, multi-hop lookup, graph traversal), and do not add stored knowledge — closed-book factual recall tracks total parameter count, not loop count.

### Cited Findings
- Ouro: looped and non-looped models store ≈2 bits/parameter; "looping does not increase knowledge capacity"; gains come from "knowledge manipulation" (modular-arithmetic tree parsing and multi-hop QA). — [Ouro](https://arxiv.org/abs/2510.25741)
- Thinking Machines (Inkling 2 Mini, Nov 2026): "While looping improves the model's reasoning, it doesn't enable its weights to store more facts—knowledge is mostly a function of total parameter count." In the variable-loop model, more passes help most on long-context tasks (GraphWalks BFS, MRCR v2), then math/abstract/visual reasoning (ARC-AGI, HLE-Diamond) and long-horizon agentic tasks; "Closed-book factual QA is nearly invariant to loop passes (AA-Omniscience, SimpleQA Verified, SimpleVQA, WorldVQA)." — [Introducing Inkling 2 Mini](https://thinkingmachines.ai/news/inkling-2-mini/)
- Closing the Loop: at equal inference compute the looped 1.4B nearly matches a 3.9B dense model on math and reading comprehension but trails by 1–9 points on knowledge and commonsense, "where the dense model's extra parameters may store more facts." — [Closing the Loop](https://arxiv.org/abs/2610.00673)
- Huginn: on SciQ ("straightforward recall of scientific facts") looped and baseline are similar, while gains are largest on ARC-Challenge and GSM8K; supplying the fact for OBQA nearly closes the gap to OLMo-2. — [Huginn](https://arxiv.org/abs/2502.05171)
- SMELT, which holds *total parameters* constant (adds experts), shows a positive compute-equivalent gain even in the Knowledge domain (14.9%), with Code highest (20.4%); the advantage grows with sample length and number of in-context examples. — [SMELT](https://arxiv.org/abs/2609.01343)
- Counterpoint: the training-free wrapper's largest gains are on "knowledge-heavy multiple-choice" benchmarks (MMLU-Pro, GPQA, ARC-C), ~+2 points. — [Training-Free Looped](https://arxiv.org/abs/2605.23872)
- Theory: "To CoT or To Loop?" (Xu & Sato, May 2025, arXiv 2505.19245; published at ICML 2026 as "A Formal Comparison Between Chain of Thought and Latent Thought"): looped transformers "efficiently simulate parallel computations for deterministic tasks" (DAG evaluation, loops ∝ graph *depth*), while CoT with stochastic decoding "excels at approximate inference for compositional structures" (self-reducible problems; steps ∝ graph *size*). Looping needs the working memory to fit in O(n) because it does not extend the sequence. — [To CoT or To Loop](https://arxiv.org/abs/2505.19245)
- Survey-only: recurrence beyond the training horizon "improves reasoning but degrades knowledge" (arXiv 2609.36636); factual edits propagate with addressable memory (0.71–0.96) but only weakly with loops alone (0.04–0.30) (arXiv 2606.20737). — [GitHub survey](https://github.com/asimfish/awesome_loop_transformer/blob/main/survey/en/survey_en.md) **[secondary, not verified]**

### Inferences
- "Loops think harder, they don't know more" is now one of the best-supported claims in the area (Ouro, Huginn, Closing the Loop, Thinking Machines independently). The SMELT result suggests the knowledge deficit is about *total parameters*, not looping per se: if you keep total parameters equal (MoE), the deficit disappears. That makes MoE + looping a natural pairing.
- The training-free knowledge-MC gains are not a contradiction: refining an existing model's representation of facts it already stores is different from adding storage capacity.
- For model buyers: a looped small model is a poor choice for closed-book factual Q&A and a relatively better choice where the facts are in the context (RAG, long documents, code repos).

### Gaps
- No large-scale study isolates long-context gains from looping vs from more compute at matched inference cost.

---

## 4. Optimal loop count: why most winners use 2, and when more pays off

### Takeaway
Under a fixed pre-training budget, the reported optimum is almost always 2 loops (Loopie, SMELT, LoopCoder-v2), because each extra loop costs a full extra slice of training compute while returns decay fast. When inference compute is flexible, models keep improving well past their training loop count on serial-reasoning tasks (Huginn to 32; Inkling's research model to 10). Inkling 2 Mini's choice of 3 is an outlier relative to the published "2" consensus.

### Cited Findings
- Loopie: "the marginal benefit of recurrence is largest at R = 2"; "This choice should not be interpreted as claiming that larger loop counts are ineffective in isolation. Larger R may be useful in settings where inference-time computation is cheap, where adaptive computation is available ... For frontier-scale pre-training, however, the dominant constraint is total compute." — [Loop the Loopies](https://arxiv.org/abs/2607.16051)
- LoopCoder-v2: 2 loops best, 3+ regress (SWE-bench Verified 64.4 → 27.6 → 22.4), explained by the parallel design's fixed positional mismatch. — [LoopCoder-v2](https://arxiv.org/abs/2606.18023). The GitHub survey argues this is "the price of parallelization, not a property of looping"; it reports the offset cost as 30–45× the marginal gain after loop 2. — [GitHub survey](https://github.com/asimfish/awesome_loop_transformer/blob/main/survey/en/survey_en.md) (30–45× figure **[secondary, not verified]**)
- Meta's How to Loop: up to 32 loops, gains "saturate, reverse, or become unstable"; loop-specific LoRA adapters give "larger gains as more loops are added." — [How to Loop](https://arxiv.org/abs/2610.40325)
- Huginn improves monotonically with test-time loops and the saturation point depends on the context: 8–12 zero-shot, ~32 with many in-context examples. — [Huginn](https://arxiv.org/abs/2502.05171)
- Thinking Machines' variable-loop research model (trained mostly at 3 passes, some exposure to 1–5): no-CoT time horizon rises 16 s → 37 s from 1 to 3 passes, then "roughly flat"; but on N-Hop Lookup (pure serial lookup chains) "the model follows longer chains with more passes, improving out to ten loops" — twice its max training passes. — [Introducing Inkling 2 Mini](https://thinkingmachines.ai/news/inkling-2-mini/)
- Adaptive halting is weaker than advertised. "Do Halting Heads Really Save Compute in Looped Language Models?" (Oct 2026, arXiv 2610.32246; models to 1.3B): heads trained the standard way predict tokens need under half the iterations, yet at ε=0.1 tokens actually run 7.6–7.9 of 8; and in batched generation "a batched pass ... pays that token's iterations": a model averaging ~2.8 steps per token runs 4.4–4.7 per pass at 32 sequences, so "a model without a head is almost as good at that cost." — [Halting heads](https://arxiv.org/abs/2610.32246)
- Think-at-Hard (ICML 2026): most tokens are correct after one pass and later iterations sometimes break them ("latent overthinking"); loops only the hardest ~7% of tokens. — [GitHub survey](https://github.com/asimfish/awesome_loop_transformer/blob/main/survey/en/survey_en.md) **[secondary, not verified]**
- TRM checkpoint analysis: "most of the final accuracy is achieved at the first recursion step." — [arXiv 2512.11847](https://arxiv.org/abs/2512.11847)

### Inferences
- "Two loops" is a budget answer, not a law of nature: at pre-training, a third loop costs as much as the second but returns less. At inference, extra loops can keep helping on genuinely serial problems.
- The adaptive "think more only on hard tokens" story that sells looping (from ACT onwards) has repeatedly under-delivered in practice: learned halting is miscalibrated, and batched serving erases much of the saving.

### Gaps
- No public evidence that R ≥ 3 wins at matched pre-training compute at large scale (LOOM's 5-loop optimum is a 700M, survey-only data point). Thinking Machines does not publish a 2-vs-3 loop comparison for Inkling 2 Mini.

---

## 5. Monitorability and interpretability: does looping hide reasoning?

### Takeaway
The worry is real in principle — loops let a model do more serial thinking per token without writing it down — and Thinking Machines measured exactly that increase. But in their small-model experiments, chain-of-thought stayed legible and agentic sabotage did not clearly rise with more loops. Goodfire's early interpretability work finds the loops readable with the right tools. The sharpest safety finding is elsewhere: running a looped model with *fewer* loops than it was trained for strips out refusals.

### Cited Findings
- Thinking Machines' framing: in a normal transformer the fixed layer stack "limits the number of sequential steps of computation the model can perform before it must output a token, so reasoning that needs more steps has to be carried out in generated text, where it can be read. Looping a transformer's layers raises this limit." — [Introducing Inkling 2 Mini](https://thinkingmachines.ai/news/inkling-2-mini/)
- Their measured result: "looping increases what these models can do without a verbalized chain of thought, but at this scale we do not see a meaningful reduction in the monitorability of their reasoning." — [Introducing Inkling 2 Mini](https://thinkingmachines.ai/news/inkling-2-mini/)
  - No-CoT time horizon (Think Fast benchmark): 16 s at 1 pass → 37 s at 3 passes.
  - CoT compression: on GPQA Diamond questions answered correctly at all pass counts, reasoning at 5 passes was "less than half as long as at 1 pass (1,661 vs. 3,703 tokens on average), but no less legible" — the model "is more direct and backtracks less."
  - CoT controllability (can it hide a keyword when told to): Inkling 2 Mini and the variable-loop model ≤0.1% at 750–1,250-token CoTs vs 1.3% for Qwen3.8-27B — too low to distinguish loop counts.
  - LinuxArena stealth rate with a weaker monitor (Qwen3.6-35B-A3B, 1% false-positive threshold, 184 task pairs), variable-loop model at 1/2/3/4/5 passes: tool-calls-only monitor 1.0% / 2.5% / 4.0% / 2.8% / 5.0%; monitor that also sees text and thinking 0.3% / 0.4% / 0.6% / 0.3% / 0.0%. Thinking Machines: "we see no clear trend with the number of looped passes." A strong monitor (Qwen3.8-27B) "detected almost all side task attempts."
  - Their own caveats: RL was done only at 3 passes, so "these experiments therefore do not tell us what a model trained with RL at a higher pass count would learn, and such a model might compress its reasoning more aggressively"; and the helpful-only fine-tune was used for sabotage tests because the released model refuses many side tasks.
- Goodfire, "Interpreting Inkling 2 Mini" (Lee, Krishnamurthy, Merullo, Balsam, Lubana; 20 Nov 2026; early access to weights): — [Goodfire](https://www.goodfire.com/research/interpreting-inkling-2-mini/)
  - "counterintuitively, looped model layers can write to themselves, or read from 'future' layers!" (a layer in loop 2 reads outputs of later layers from loop 1).
  - Later loops read almost exclusively from block 3 (layers 13–18) of the previous loop; the last layers of each block "tag" activations so later layers know which block to read.
  - One activation coordinate (d2027 of 2,304) carries an average normalised value of +32.4, "occupying ... ≈46% of the squared norm"; it spikes at layer 18 at the end of loops 1 and 2 (signalling "read from block 3 next loop") and gets a large negative spike at the end of loop 3, which Goodfire speculates is a clean-up "because the model does not expect any future loops."
  - Decoding: plain logit lens "does not work well, apart from the final few layers per loop," but tuned lens and coda lens "work very well" — "great news for interpretability ... the model's internal computations are still interpretable!" They flag these as early results; NDIF is running a "Looped Lens Challenge."
- Ouro claims its latent reasoning "yields reasoning traces more aligned with final outputs than explicit CoT." — [Ouro](https://arxiv.org/abs/2510.25741)
- **Fewer loops removes refusals** — "Running Fewer Loops Removes Refusal Behaviour in Recurrent-Depth Language Models" (USC, Oct 2026, arXiv 2610.15218): on Ouro-1.4B-Thinking at half depth, GSM8K stays at 89% of full-depth accuracy (0.692 vs 0.775) while the rate of real help with harmful requests rises 0.038 → 0.205 (5.3×); Ouro-2.6B-Thinking at one loop: 0.035 → 0.344 (9.9×). A probe still detects harmfulness after one loop (AUC 0.967 vs 0.986): "What the missing loops remove is the refusal that should follow." Early-exit rules do not spend more loops on harmful requests. Fix: training at randomly chosen depths keeps Huginn's harmful-help ≤0.040 at every depth from 1 to 32 loops at no full-depth accuracy cost. — [arXiv 2610.15218](https://arxiv.org/abs/2610.15218)
- Parallax: earlier lens studies find the top prediction's rank "oscillates across iterations rather than converging monotonically — direct evidence against the 'each loop is a reasoning step' reading"; within its corpus, "safety and interpretability of looped models is an identified problem with very little direct evidence." — [Parallax survey](https://parallax.ink/research/en/looped-transformer-survey)
- Survey-only: logit-lens probes of Huginn (Lu et al., 2025) find "limited evidence of interpretable latent CoT"; jailbreak success varies across recurrent depths and transfers between them (arXiv 2610.10625). — [GitHub survey](https://github.com/asimfish/awesome_loop_transformer/blob/main/survey/en/survey_en.md) **[secondary, not verified]**

### Inferences
- The monitorability concern is not refuted, just not yet visible at ~3B-active scale with RL at one loop count. Thinking Machines' own N-hop result (serial lookups improving to 10 loops with no written reasoning) is precisely the capability that would erode CoT monitoring if scaled.
- The refusal finding gives a practical "what nobody tells you": with looped models, the loop count is a serving knob, and turning it down to save cost can silently turn off safety behaviour. Inkling 2 Mini ships with a fixed loop count, which avoids this specific risk for that model; the variable-loop research model does not.

### Gaps
- No study yet of looped models trained with RL at high loop counts, which is where Thinking Machines expects compression might become less legible.
- Goodfire's write-up is a blog, not peer reviewed; no causal tests of the d2027 coordinate (e.g. ablation) are reported.

---

## 6. Inference cost: does looping cost speed and memory?

### Takeaway
Looping saves weight memory but not per-token compute: a token through a 3× loop does the work of the unrolled depth, the loops run one after another, and by default each loop keeps its own KV cache. Speed parity with a same-compute dense model is achievable, and there are mitigations (parallel loops, KV sharing, self-speculative decoding), but each has quality costs, and most headline papers do not report latency at all.

### Cited Findings
- Meta: "the sequential dependency during autoregressive generation ... causes a slowdown proportional to the number of loops." Per-layer vs stack looping can have identical FLOPs but different speed depending on weight-movement costs; "we do not assume that one design is universally faster." — [How to Loop](https://arxiv.org/abs/2610.40325)
- SMELT: "looping a 12-layer model to 24 executed layers stores half the weights, yet spends roughly a 24-layer model's per-token FLOPs and needs its full KV cache." — [SMELT](https://arxiv.org/abs/2609.01343)
- Closing the Loop (measured, vLLM, single H100): at 3 loops the 1.4B looped model and the 3.9B dense twin "require the same KV-cache capacity, since each recurrent iteration maintains its own keys and values," and achieve "comparable decoding speeds across all batch sizes"; the looped model stores 4.6 GiB fewer weights, allowing 30 sequences of 4,096 tokens instead of 28. Self-speculative decoding (an earlier loop drafts) gives up to 1.65×. Reusing the final iteration's KV cache (reported near-lossless by Ouro) "causes degradation on long reasoning traces"; sharing KV across loops 2–4 halves KV memory with a 3.7-point GSM8K drop, "within sampling noise." — [Closing the Loop](https://arxiv.org/abs/2610.00673)
- Huginn: zero-shot KV sharing with a cache budget of 4 loops did not reduce MT-Bench (5.86). — [Huginn](https://arxiv.org/abs/2502.05171)
- MoR: recursion-wise KV caching and depth-wise batching give up to 2.06× throughput with slight quality loss (≤1.7B). — [MoR](https://arxiv.org/abs/2507.10524)
- Parallel Loop Transformers remove the serial wait by using the previous token's state, but this hurt quality in Meta's reproduction and caps useful loops at 2 in LoopCoder-v2. — [How to Loop](https://arxiv.org/abs/2610.40325); [LoopCoder-v2](https://arxiv.org/abs/2606.18023)
- Halting in batches: a batched pass costs the deepest token's iterations; savings reported as average iterations per token "can therefore overstate the saving." — [Halting heads](https://arxiv.org/abs/2610.32246)
- Loopie: no inference latency reported; per the GitHub survey it executes 54 layer passes per token vs the reference's 48 "with a larger KV cache" — "A win at matched training compute is not automatically a win at matched inference cost." — [GitHub survey](https://github.com/asimfish/awesome_loop_transformer/blob/main/survey/en/survey_en.md); 54 vs 48 confirmed in [Loop the Loopies](https://arxiv.org/abs/2607.16051)
- Thinking Machines states Inkling 2 Mini's decode-speed chart is "a theoretical ceiling at 614 GB/s with BF16 weights and batch size one, including repeated reads across loops" — i.e. not a measured benchmark. — [Introducing Inkling 2 Mini](https://thinkingmachines.ai/news/inkling-2-mini/)
- Survey-only: Looped Latent Attention finds cross-loop KV low-rank (SVD near-lossless at 32×; Ouro-1.4B batch capacity on one H200 from 32 to 768); LoopVQ up to 6.1× Ouro serving throughput in SGLang; a deployment report on Nanbeige4.2-3B notes "layer reuse doubles peak attention memory"; recent-window KV sharing fails on Ouro-1.4B (arXiv 2610.34436). — [GitHub survey](https://github.com/asimfish/awesome_loop_transformer/blob/main/survey/en/survey_en.md) **[secondary, not verified]**

### Inferences
- Memory-bound local inference (laptops, batch size 1) is where looping looks best: decode speed is limited by reading weights, and a looped model has fewer unique weights to read, though each loop re-reads them (and Inkling counts these repeated reads in its own ceiling). In compute-bound, high-batch serving, a looped model costs about the same as a dense model of its *unrolled* depth.
- For buyers: compare looped models to dense models on the unrolled compute ("5.4B weight activations per token" for Inkling 2 Mini, not "3.4B active").

### Gaps
- No primary paper I read reports measured latency, throughput and KV memory together for a ≥10B looped MoE vs a matched dense MoE.

---

## 7. Is looping overhyped? Skeptical evidence and credible critics

### Takeaway
There is no paper saying looping "doesn't work," but there is a consistent body of careful work saying the advertised gains mostly disappear when compute, not parameters, is held equal; that adaptive-compute savings are overstated; and that tiny-model puzzle results owe much to test-time ensembling. The strongest pro-looping results come with unusual matching rules or are unreplicated in-house claims.

### Cited Findings
- Schwethelm et al.: φ = 0.46, so "looped variants underperform" at matched training compute; 410M looped ≈ 580M dense at the cost of a 1B dense. — [Schwethelm et al.](https://arxiv.org/abs/2604.21106)
- Closing the Loop: "recurrence buys parameter efficiency and does not buy training-compute efficiency"; cites three concurrent works that "mostly find looped models behind dense ones at matched compute." — [Closing the Loop](https://arxiv.org/abs/2610.00673)
- Parallax survey (Oct 2026): "'Looped beats dense' is under-specified: the result depends on whether parameters, training FLOPs, inference FLOPs, decode cost or effective depth is held equal, and papers rarely say which"; training-FLOP-matched comparisons are "mixed; looping often behind"; depth-matched wins are "close to tautological." Its conclusion: "Looping increases effective depth, and effective depth is not the same as computation, not the same as FLOPs, and not the same as reasoning steps." — [Parallax survey](https://parallax.ink/research/en/looped-transformer-survey)
- Loopie's own authors frame the classic objection: under fixed budget, "vanilla parameter scaling can otherwise dominate looping." — [Loop the Loopies](https://arxiv.org/abs/2607.16051)
- Halting-head paper: reported per-token savings overstate real savings under batching. — [Halting heads](https://arxiv.org/abs/2610.32246)
- HRM/TRM critiques: ensembling worth 10.75 points; zero accuracy without the puzzle ID; most accuracy at the first recursion step; ACT doesn't help. — [arXiv 2512.11847](https://arxiv.org/abs/2512.11847); [arXiv 2510.00355](https://arxiv.org/abs/2510.00355)
- GitHub survey "circulation errors": Huginn's "same 0.8T" baseline is really 0.18T; "Huginn performs like a 50B model" is FLOP-equivalent, not benchmark-equivalent; Training-Free gains are ~1–2.6 points and small distilled models can lose; "two loops suffice, three regress" is PLT-specific. — [GitHub survey Appendix A](https://github.com/asimfish/awesome_loop_transformer/blob/main/survey/en/survey_en.md) (each re-checked against primaries above)
- Statistical caveat: Closing the Loop used one seed per configuration; Parallax notes "very few of the training-stability papers report more than a single run per configuration." — [Closing the Loop](https://arxiv.org/abs/2610.00673); [Parallax survey](https://parallax.ink/research/en/looped-transformer-survey)

### Inferences (including candidate hooks for the video)
- **"A loop is worth about half a layer."** φ = 0.46 (Schwethelm). Under compute accounting, looping 4× gives you the capacity of ~1.9× the layers for 4× the training cost.
- **"The looped model was 50% more compute-efficient — according to the people who built it."** Thinking Machines' in-house 1.5× vs the best peer-reviewable FLOP-matched result of 6.8–18% (SMELT).
- **"The first 'fair fight' win counted the clock, not the math."** Loopie beat a Qwen3-30B-A3B-style baseline at matched training *time* while doing ~42% more nominal FLOPs, and only after ~600B tokens of trailing.
- **"Turn the loops down, and the model stops saying no."** Half depth keeps 89% of math accuracy but raises harmful help 5.3× (Ouro-1.4B-Thinking).
- **"Three loops broke it."** LoopCoder-v2: SWE-bench Verified 43 → 64 with 2 loops, then 28 with 3 — but that's specific to the parallel-loop design.
- **"Loops think harder, they don't know more."** Closed-book factual scores don't move with loops (Ouro ~2 bits/parameter either way; Inkling's own factuality tests flat).
- **"Huginn's famous win came against a baseline trained on less than a quarter of the data."** 180B vs 800B tokens.
- **"More loops, shorter, cleaner reasoning."** Inkling's research model wrote less than half the chain of thought at 5 loops (1,661 vs 3,703 tokens), equally legible — the monitorability worry hasn't shown up yet, at this scale.
- **"The model wrote itself a sticky note."** Goodfire: one of 2,304 activation dimensions holds ~46% of the vector's energy and appears to tell the next loop where to look, then gets erased on the last loop.
- **"The 7M-parameter puzzle genius needs 1,000 tries and its puzzle's name tag."** TRM's ARC numbers depend on 1,000-way voting (+10.75 points) and drop to zero without the puzzle ID.

### Gaps
- I found no named senior researcher's public essay arguing looping is a dead end; the skeptical case lives in controlled papers and surveys rather than in op-eds.
- Could not identify arXiv IDs for You et al. 2026, Wang et al. 2026b, Sukthanker & Cameron 2026 (cited by Closing the Loop as finding looped models behind dense at matched compute).
- Whether OpenAI's GPT-6 Astra uses recurrent depth rests on an anonymous-source report in The Information (Sep 2026); the GitHub survey explicitly labels everything about Astra as inference. Not verified.
