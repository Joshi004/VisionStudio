# Post-training and fine-tuning "done properly": an evidence-backed playbook for turning a 1B–32B open-weight model into a domain specialist

Research date: 30 Nov 2026. Each finding carries its publication date. **VENDOR** = published by a company that sells fine-tuning, training infrastructure, models or hosting (possible marketing bias). **SAME-DIST** = the test set came from the same source/pipeline as the training data, which flatters the fine-tuned model. **LLM-JUDGE** = scores come from another model, not ground truth. Items marked "(also in finetune_accuracy_evidence.md)" were found by a parallel researcher and are repeated here only where they support a playbook step.

---

## 1. Data: how many examples, quality vs quantity, expert-labeled vs synthetic

### Takeaway
For narrow tasks (classification, extraction, fixed-format output) the biggest jump comes from the first ~100–1,000 examples and gains usually flatten in the low thousands; for reasoning-style SFT, ~800–1,000 carefully chosen examples worked at 32B but *broke* a 1.5B model. Curation (diversity, difficulty, correct answers only) beats raw volume, and labels from a strong LLM are usable but slightly worse on precision than expert labels.

### Cited Findings
**Learning curves (how many examples)**
- Jul 2024: Llama-3-8B-Instruct + LoRA on e-commerce attribute extraction: 200 samples raised accuracy from 70% to 88%; "the majority of accuracy gains are achieved by 1,000 samples"; performance plateaued at ~6,500 samples. Caveat: ground-truth labels were produced by GPT-4 (then corrected for common mistakes). — [Crafting Efficient Fine-Tuning Strategies, arXiv 2407.13906](https://arxiv.org/abs/2407.13906)
- 2025: LoRA-tuned Llama-3.1-8B matched a second human annotator on prostate MRI/pathology report extraction (90.0% exact match) with "≤ 100 training reports and a single desktop-grade GPU". — [PMC12749435](https://pmc.ncbi.nlm.nih.gov/articles/PMC12749435/) (also in finetune_accuracy_evidence.md)
- Feb 2024: across text-classification tasks, fine-tuned smaller models needed on average 10–500 labeled samples to beat zero-shot general LLMs, 100–2,000 to beat few-shot prompting, and sometimes "up to 5000" to beat instruction-tuned models. — [arXiv 2402.12819](https://arxiv.org/abs/2402.12819) (also in finetune_accuracy_evidence.md)
- 2025 (Google): MedGemma 27B's RL fine-tune on long electronic health records used just 42 training patient records and lifted EHRQA from 86.3% to 93.6% (Gemini 2.5 Pro: 95.4%). Records are synthetic. — [MedGemma report, arXiv 2507.05201](https://arxiv.org/html/2507.05201) (also in finetune_accuracy_evidence.md)
- Dec 2025 (AWS docs, VENDOR): Bedrock's reinforcement fine-tuning guidance says "Begin with 100-200 examples, validate reward function correctness, and scale gradually"; if baseline rewards are ~0%, do SFT first; if >95%, RFT "might be unnecessary". — [Amazon Bedrock RFT docs](https://docs.aws.amazon.com/bedrock/latest/userguide/reinforcement-fine-tuning.html)
- Jun 2026 (code-compliance paper, academic): only 664 training pairs (68 test) of regulation text → code skeleton were enough for a 7B SFT+GRPO model to beat few-shot frontier models (details in §4). — [P4IR, arXiv 2606.22402](https://arxiv.org/abs/2606.22402)

**Quality beats quantity ("less is more")**
- May 2023 (Meta, foundational, pre-2024): LIMA — LLaMA-65B fine-tuned on 1,000 curated prompt/response pairs (~750K tokens), no RLHF. Human raters judged it equal or better than GPT-4 in 43% of cases, and it beat a 65B Alpaca model trained on 52,000 examples. Ablations: "scaling up input diversity and output quality have measurable positive effects, while scaling up quantity alone might not." — [LIMA, arXiv 2305.11206](https://arxiv.org/html/2305.11206)
- Feb 2025: LIMO — Qwen2.5-32B-Instruct SFT on 817 curated reasoning examples went from 16.5% → 63.3% on AIME24 and 79.4% → 95.6% on MATH500, beating the same base trained on 100K+ examples (NuminaMath 100k: 6.5% AIME24; OpenThoughts 114k: 50.2%). — [LIMO, arXiv 2502.03387](https://arxiv.org/abs/2502.03387)
- Jan 2025: s1 — 1,000 examples selected from a 59K pool by "difficulty, diversity, and quality"; s1-32B (Qwen2.5-32B-Instruct) exceeded o1-preview on competition math "by up to 27%". — [s1, arXiv 2501.19393](https://arxiv.org/abs/2501.19393)
- **Counter-evidence (small models)**, 23 Apr 2026 (independent replication blog, not peer-reviewed, used LoRA r=64 rather than full fine-tuning): the same LIMO (817) and s1K (1,000) datasets *destroyed* Qwen2.5-1.5B-Instruct: MATH500 49.4% → 26.4% / 27.8%; GSM8K 72.5% → 49.8% / 47.4%. "The model learns format, loses knowledge." Author's conclusion: reasoning-focused SFT on small datasets "is not safe for models below approximately 7B parameters". — [Tate Hertel, When Less is Less](https://tatehertel.com/research/limo)
- Jun 2024 (counter-evidence): fine-tuning Mistral/Llama-2 on 200, 500 and 1,000 QA pairs inside a RAG pipeline made answers *worse* than the untuned base on most datasets; on Qasper, going from 500 to 1,000 samples dropped Mixtral accuracy 4.04 → 3.28. GPT-4 (untuned) beat every fine-tune. — [Fine-Tuning or Fine-Failing?, arXiv 2406.11201](https://arxiv.org/abs/2406.11201)
- Mar 2025: Fin-R1 (finance, 7B) built 60,091 chain-of-thought examples by distilling DeepSeek-R1 and discarding outputs that a judge model (Qwen2.5-72B) found wrong; Unilaw-R1 (legal, 7B, Oct 2025) kept ~17K samples after "Answer Check" that drops "any response generated by DeepSeek-R1 that diverges from the ground truth". — [Fin-R1, arXiv 2503.16252](https://arxiv.org/html/2503.16252v2); [Unilaw-R1, arXiv 2510.10072](https://arxiv.org/abs/2510.10072)
- 2025 (ACL, Microsoft MediPhi): SFT on the full 2.5M synthetic clinical instructions gave 41.9 avg on CLUE+; filtering to the top-quality 800K gave 43.0 — less data, better score. — [MediPhi, ACL 2025](https://aclanthology.org/2025.acl-long.950.pdf)

**Expert/human vs synthetic/LLM labels**
- 2024 (NLP+CSS workshop, 14 social-science classification tasks, password-protected data to limit contamination): BERT fine-tuned on 1,000 human labels scored median accuracy 0.92 / F1 0.62 vs 0.87 / 0.59 with 1,000 GPT-4 labels; GPT-4-label models had higher recall (0.74 vs 0.54) but much lower precision (0.50 vs 0.71). Authors: LLM labels perform "comparably" and suit recall-oriented tasks. — [Knowledge Distillation in Automated Annotation, ACL Anthology](https://aclanthology.org/2024.nlpcss-1.9.pdf)
- 17 Apr 2026 (Snowflake, VENDOR): a fully synthetic set of 19,939 doctor–patient dialogues generated by Qwen3-235B-A22B was enough to RL-train a 1.7B SOAP-note model that matched/exceeded the 235B model (details §4). — [Snowflake engineering blog](https://www.snowflake.com/en/blog/engineering/reinforcement-learning-ai-feedback-small-models/)
- 2025 (EMNLP Findings): LexPam used GPT-4o to extract legal-calculation QA pairs from case documents, then "LLM-then-human filtering" (humans review flagged and a sample of approved items). — [LexPam, arXiv 2504.02590](http://arxiv.org/abs/2504.02590)

### Inferences
- A defensible line for the video: "Hundreds to a few thousand *checked* examples of your real documents is the range where published gains appear; past that, cleaning labels matters more than adding rows."
- Synthetic data from a big open model is a legitimate route for privacy-restricted domains (medical), but published synthetic-data successes are often evaluated on synthetic test sets too (see §6).
- Below ~7B, aggressive SFT on long reasoning traces is risky; for small models, prefer short-format SFT or RL with verifiable rewards (§4).

### Gaps
- No controlled published learning curve (100 / 500 / 1K / 10K) on *legal contract* or *loan-file* extraction with a 2026 Qwen model was found.
- No study directly comparing expert-lawyer or physician labels vs frontier-LLM labels at multiple dataset sizes for a generative extraction task was found.
- Predibase / OpenPipe / Anyscale data-volume findings were not re-verified in this round (see finetune_accuracy_evidence.md for OpenPipe "few hundred examples" claims).

---

## 2. Distillation from a strong teacher: how close do students get, and which teachers are legally usable?

### Takeaway
Distilling a large reasoning teacher into a 7B–32B student is the cheapest proven way to transfer capability: DeepSeek-R1's 32B student beat o1-mini on most math/code benchmarks, and Qwen3 found distillation beat RL at one-tenth the GPU hours. Anthropic forbids using Claude outputs "to train competing AI models"; open-weight teachers under Apache 2.0 / MIT (Qwen3.5-397B, DeepSeek-R1, GLM) permit it, with attribution-style conditions for Kimi K2, Llama and Gemma.

### Cited Findings
**How close students get**
- Jan 2025 (DeepSeek): SFT-only distillation of DeepSeek-R1 (671B MoE) into Qwen/Llama students (~800K samples): R1-Distill-Qwen-32B scored AIME24 72.6, MATH-500 94.3, GPQA 62.1, LiveCodeBench 57.2 vs o1-mini 63.6 / 90.0 / 60.0 / 53.8; R1-Distill-Qwen-7B scored 55.5 AIME24 vs GPT-4o-0513's 9.3. — [DeepSeek-R1, arXiv 2501.12948](https://arxiv.org/abs/2501.12948v1); [model card](https://huggingface.co/deepseek-ai/DeepSeek-R1-Distill-Qwen-32B)
- Same paper: large-scale RL directly on Qwen-32B-Base (>10K steps) reached only AIME24 47.0 vs 72.6 for the distilled 32B. "Distilling more powerful models into smaller ones yields excellent results, whereas smaller models relying on large-scale RL … require enormous computational power and may not even achieve the performance of distillation." — [arXiv 2501.12948](https://arxiv.org/abs/2501.12948v1)
- May 2025 (Alibaba Qwen3 report): small Qwen3 models (0.6B–14B, 30B-A3B) were built by "strong-to-weak distillation" from Qwen3-32B/235B, needing "only 1/10 of the GPU hours" of the full four-stage pipeline. Head-to-head from the same 8B checkpoint: on-policy distillation AIME24 74.4 / AIME25 65.5 at 1,800 GPU-hours vs RL 67.6 / 55.5 at 17,920 GPU-hours. — [Qwen3 Technical Report, arXiv 2505.09388](https://arxiv.org/html/2505.09388.pdf)
- 27 Oct 2025 (Thinking Machines, VENDOR of the Tinker training API): replicated this; on-policy distillation took a Qwen3-8B student from 60% to 70% AIME24 in ~150 steps (~77K prompts), estimated 9–30× cheaper than extrapolated off-policy SFT (~2M prompts); LoRA rank 32 trailed full fine-tuning by 13% after SFT but only 6% after on-policy distillation. — [On-Policy Distillation, Thinking Machines](https://thinkingmachines.ai/blog/on-policy-distillation/)
- Domain examples: Fin-R1 7B (DeepSeek-R1-distilled data + GRPO) scored FinQA 76.0 and ConvFinQA 85.0 vs DeepSeek-R1's 71.0 / 82.0, though its 5-benchmark average was 75.2 vs R1's 78.2 (Mar 2025) — [Fin-R1, arXiv 2503.16252](https://arxiv.org/pdf/2503.16252v2.pdf). Unilaw-R1 7B averaged 53.2 on legal benchmarks vs teacher DeepSeek-R1 61.4 and R1-Distill-Qwen-32B 54.9 (Oct 2025) — [Unilaw-R1, arXiv 2510.10072](https://arxiv.org/abs/2510.10072).
- Aug 2024: GPT-4-taught Phi-3-medium (14B) reached 93.73 on TAT-QA vs teacher GPT-4 93.00 after filtering out wrong teacher outputs. — [arXiv 2408.12337](https://arxiv.org/abs/2408.12337) (also in finetune_accuracy_evidence.md)

**Terms and licenses (verified 30 Nov 2026 unless noted)**
- Anthropic Commercial Terms, D.4 (live page, checked today): "Customer may not and must not attempt to (a) access the Services to build a competing product or service, including to train competing AI models or resell the Services except as expressly approved by Anthropic; (b) reverse engineer or duplicate the Services…". Same terms: Customer "owns its Outputs". No carve-out for internal-only models. — [Anthropic Commercial Terms](https://www.anthropic.com/legal/commercial-terms)
- OpenAI Services Agreement (effective 1 Jan 2026; quoted by the parallel researcher, not re-fetched here): bans using Output "to develop artificial intelligence models that compete with OpenAI's products and services" except a "Permitted Exception" for models "primarily intended to categorize, classify, or organize data (e.g., embeddings or classifiers), if these models are not distributed or made commercially available to third parties". — [OpenAI Services Agreement](https://openai.com/policies/services-agreement/)
- Qwen3.5-397B-A17B: Apache License 2.0 ("Copyright 2026 Alibaba Cloud") — perpetual, royalty-free right to "prepare Derivative Works"; conditions are license copy, change notices, attribution. No output-use restriction. — [HF LICENSE](https://huggingface.co/Qwen/Qwen3.5-397B-A17B/blob/main/LICENSE)
- DeepSeek-R1: MIT License (only the copyright notice must be kept). — [HF LICENSE](https://huggingface.co/deepseek-ai/DeepSeek-R1/raw/main/LICENSE)
- GLM-4.5/4.6: "released under the MIT open-source license and can be used commercially and for secondary development" (Hugging Face docs); GLM-4.6 model card front-matter declares `license: mit`. — [HF Transformers docs](https://huggingface.co/docs/transformers/model_doc/glm4_moe); [license mirror of GLM-4.6 card](https://whatmodel.sh/licenses/zai-org--GLM-4.6.txt)
- Kimi K2: "Modified MIT" — only extra condition: products with >100M monthly active users or >$20M monthly revenue must "prominently display 'Kimi K2'" in the UI. — [HF LICENSE](https://huggingface.co/moonshotai/Kimi-K2-Instruct/raw/main/LICENSE)
- Llama 3.1 Community License (Jul 2024): outputs may be used "to create, train, fine tune, or otherwise improve an AI model", but a distributed model must have "Llama" at the start of its name; "Built with Llama" attribution; 700M-MAU cap. (Llama 2's license had banned improving non-Llama LLMs.) — [Open Weight Licenses summary of Llama 3.1](https://openweightlicenses.com/license/llama3-1); [distil.md](https://distil.md/distillation-license)
- Gemma Terms of Use (last modified 1 Apr 2026, per secondary source): a model trained by transferring Gemma's "weights, parameters, operations or Output … including distillation methods" is a "Model Derivative" that inherits Gemma's terms; the same source says Gemma 4 is Apache 2.0. — [distil.md, rechecked 2 Nov 2026](https://distil.md/distillation-license)
- Feb 2026: Anthropic accused DeepSeek, Moonshot and MiniMax of ~16M exchanges via ~24,000 fraudulent accounts to distill Claude, while also calling distillation "a widely used and legitimate training method". — [Anthropic](https://www.anthropic.com/news/detecting-and-preventing-distillation-attacks) (also in finetune_accuracy_evidence.md)

### Inferences
- The clean, legally low-risk recipe: use an Apache/MIT open-weight teacher (Qwen3.5-397B, DeepSeek-R1/V3.x, GLM) run on your own or rented GPUs to generate and filter training data, then fine-tune a 7B–32B student. This avoids the Anthropic D.4 question entirely.
- Using Claude outputs to train an internal extraction model is a gray area under D.4; OpenAI's carve-out is explicit only for non-distributed *classifiers/organizers*. Not legal advice.
- Students reliably approach the teacher on the trained task and sometimes beat it on narrow sub-benchmarks (Fin-R1 on FinQA), but rarely on a broad average.

### Gaps
- Did not re-verify the OpenAI agreement text today or Gemma's primary Terms page.
- No published head-to-head of "Claude-distilled vs Qwen3.5-397B-distilled" student on the same domain task.
- Kimi K2.x / GLM-5 / later DeepSeek license texts were not checked individually; the Kimi-K2-Instruct and GLM-4.6 files are the ones verified.

---

## 3. SFT method: LoRA vs full fine-tuning

### Takeaway
For typical post-training dataset sizes (thousands to ~100K examples) LoRA applied to *all* layers matches full fine-tuning, and for RL even rank-1 LoRA matches; LoRA falls behind only with very large datasets (continued pretraining, millions of samples) or very large batch sizes. LoRA also forgets less, but it does not eliminate forgetting.

### Cited Findings
- 29 Sep 2025 (Thinking Machines, VENDOR of LoRA-based Tinker API): "For supervised fine-tuning on small-to-medium-sized instruction-tuning and reasoning datasets, LoRA performs the same as full fine-tuning"; "LoRA performs equivalently to FullFT for reinforcement learning even with small ranks" (tested on Llama-3.1-8B MATH/GSM and Qwen3-8B-base DeepMath, ranks 1–512). Underperforms when datasets "exceed LoRA capacity" and "is less tolerant of large batch sizes". Optimal LoRA learning rate ≈10× the full-FT rate. — [LoRA Without Regret](https://thinkingmachines.ai/blog/lora/)
- Same post: attention-only LoRA "significantly underperforms" MLP-only LoRA even at matched parameter count (attention r=256 ≈0.25B params underperforms MLP r=128 ≈0.24B), for both dense Llama-3.1-8B and MoE Qwen3-30B-A3B; apply LoRA to all layers, especially MLP/MoE. — [LoRA Without Regret](https://thinkingmachines.ai/blog/lora/)
- Same post, why RL needs so little capacity: ~10,000 problems × 32 samples ≈ 320,000 bits of reward information, while rank-1 LoRA on Llama-3.1-8B already has ~3M parameters. — [LoRA Without Regret](https://thinkingmachines.ai/blog/lora/)
- May 2024 (Columbia/Databricks, TMLR): "LoRA Learns Less and Forgets Less" — on Llama-2-7B, code instruction-tuning HumanEval at epoch 4: LoRA r=16 0.358, r=64 0.417, r=256 0.498 vs full FT 0.497; in continued pretraining (20B tokens) the gap never closed (best LoRA 0.224 vs full 0.263). LoRA forgot less: code IFT forgetting score 0.509 (LoRA r=64) vs 0.414 (full FT). Full fine-tuning learns weight changes of rank "10-100× greater than typical LoRA configurations". Recommends α=2r for high ranks. — [arXiv 2405.09673](https://arxiv.org/abs/2405.09673)
- 27 Oct 2025 (Thinking Machines): on an internal-documents assistant built from Qwen3-8B, LoRA "learns less (knowledge) and still forgets its original post-training behaviors" — LoRA alone did not preserve IF-eval. — [On-Policy Distillation](https://thinkingmachines.ai/blog/on-policy-distillation/)
- Aug 2025 (ContractEval) quantization interaction: Qwen3-8B (thinking) F1 0.540 dropped to 0.307 in FP8 thinking mode on CUAD contract extraction — a reminder to evaluate the *quantized, fine-tuned* artifact you will actually serve. — [ContractEval, arXiv 2508.03080](https://arxiv.org/abs/2508.03080) (also in finetune_accuracy_evidence.md)

### Inferences
- For a legal/medical/finance task with ≤100K examples, LoRA (all layers, higher rank, ~10× learning rate) is the "done properly" default; full fine-tuning is only worth its cost for large continued-pretraining corpora.
- LoRA adapters also enable serving many task-specific adapters on one base model, which helps cost (serving economics covered by other researchers).

### Gaps
- Biderman et al. and Thinking Machines tested math/code, not legal or clinical extraction; no domain-specific LoRA-vs-full comparison on a 2026 model was found.

---

## 4. Reinforcement fine-tuning (GRPO / RLVR / RFT) and preference tuning (DPO)

### Takeaway
2025–2026 results repeatedly show SFT-then-RL lifting small models past frontier APIs on narrow, gradable tasks: a 7B beat few-shot Claude Opus/Sonnet 4.5 and GPT-5.2 on building-code formalization; a 1.7B matched a 235B model on SOAP notes; a 14B matched GPT-OSS-120B on cardiology QA; RL added a further 2–16 points over SFT in Salesforce, Fin-R1 and legal papers. RL needs a reliable grader; DPO helps on judgment-type tasks but not on simple classification.

### Cited Findings
**Small RL-tuned models vs frontier/larger models**
- Jun 2026 (NUS, academic): P4IR — Mistral-7B-Instruct-v0.3, SFT then GRPO on 664 Singapore regulation→code-skeleton pairs; GRPO cut tree edit distance by up to 23.8% and token Levenshtein distance by 38.6% vs SFT alone. On the 68-item test set, the 7B (zero-shot) beat Claude Opus 4.5, Claude Sonnet 4.5, GPT-5.2, Qwen-3-Max and GLM-4.7 given 1–2 retrieved examples (RAG few-shot) on every metric: tree edit distance 20.49 vs Sonnet 4.5 27.81 (1-shot) and GPT-5.2 28.29; Jaccard distance 0.708 vs ~0.87–0.96 for all frontier models. Caveats from the authors: metrics measure similarity to reference skeletons, not functional correctness; train and test share regulation sources; false-positive reduction from GRPO was statistically significant but small (Cohen's d = 0.127). — [arXiv 2606.22402](https://arxiv.org/abs/2606.22402)
- 17 Apr 2026 (Snowflake, VENDOR, LLM-JUDGE, synthetic data): Qwen3-1.7B trained with GRPO (reward = 1 point JSON-format check + 4 points from a frozen 8B judge) on 19,939 synthetic dialogues "matched or exceeded" Qwen3-235B-A22B on every SOAP section over 4,028 held-out samples; JSON compliance 99.98%. Snowflake: "We do not claim these scores represent ground-truth clinical quality." No numeric table published in the post. — [Snowflake](https://www.snowflake.com/en/blog/engineering/reinforcement-learning-ai-feedback-small-models/)
- Jun 2026 (academic): rubric-reward GRPO on Qwen3-14B raised accuracy on a held-out 500-item heart subset of HealthBench from 0.362 to 0.502 (F1 0.532 → 0.668), vs GPT-OSS-120B 0.508 / 0.674 (within the 95% CI); Kimi-K2 (~1T) still led at 0.570. Trained and served on one workstation GPU. — [arXiv 2606.05174](https://arxiv.org/html/2606.05174)
- Nov 2025 (EMNLP Findings): LexPam — 1.5B (DeepSeek-R1-Distill-Qwen-1.5B) with two-stage GRPO on Chinese legal compensation calculations averaged 60.65% vs GPT-4o-mini 56.93% and R1-Distill-1.5B 18.78%; full DeepSeek-R1 still 73.42%. — [LexPam, arXiv 2504.02590](http://arxiv.org/abs/2504.02590)
- Mar 2025 / May 2025 (Predibase, VENDOR): Qwen2.5-Coder-32B with SFT warm-up + GRPO + curriculum for PyTorch→Triton kernels reported ~3× the correctness of OpenAI o1 and DeepSeek-R1 and >4× Claude 3.7 Sonnet on KernelBench's 250 tasks (correctness verified by running code). Predibase notes "baking in a limited supervised fine-tuning warm-up step … before starting GRPO improves performance". — [Rubrik/Predibase blog, 19 May 2025](https://www.rubrik.com/blog/ai/25/introducing-reinforcement-fine-tuning-on-predibase); [model card](https://huggingface.co/predibase/Predibase-T2T-32B-RFT)
- 21 Apr 2026 (FlexAI, VENDOR, customer LegML): 32B legal model "Hugo" with SFT + GRPO, trained 14 days on H100s for ~€22,500, served on one H200 at $3.15/hour; claimed +10% factual precision over an unnamed "leading frontier model"; two legal experts reviewed outputs. No benchmark data published. — [FlexAI blog](https://flex.ai/blog/fine-tuning-32b-legal-llm-outperformed-frontier-model-lower-cost)

**RL on top of SFT: how much it adds**
- Dec 2025 (Salesforce at AWS re:Invent session AIM3327; secondary Chinese-language session summary, not a primary Salesforce source): GPT-OSS-20B judge model "TaxEval" (~13M queries/month). Instruction-following / task-completion F1: GPT-4 baseline 88% / 83%; base 20B 64% / 79%; SFT 93% / 93%; RFT only 95% / 79%; SFT + RFT 97% / 95%, at "less than 10% of GPT-4's cost". — [re:Invent 2025 AIM3327 summary](https://readybuilderone.github.io/reinvent-2025-sessions/AIM3327/summary.html)
- Mar 2025: Fin-R1-SFT averaged 71.9 → Fin-R1 (SFT+GRPO) 75.2 across five finance benchmarks. — [Fin-R1, arXiv 2503.16252](https://arxiv.org/pdf/2503.16252v2.pdf)
- Oct 2025: Unilaw-R1 7B: SFT only 48.0 avg, RL only 50.4, SFT+RL (+iterative inference) 53.2. — [Unilaw-R1, arXiv 2510.10072](https://arxiv.org/abs/2510.10072)
- Dec 2025 (AWS, VENDOR): Bedrock RFT claims "66% accuracy gains on average over base models" (initially Nova 2 Lite; docs now list gpt-oss-20B and Qwen3-32B). The baseline is the *untuned* model, and no per-task breakdown is published. — [AWS What's New, 3 Dec 2025](https://aws.amazon.com/about-aws/whats-new/2025/12/bedrock-reinforcement-fine-tuning-66-base-models/); [Bedrock docs](https://docs.aws.amazon.com/bedrock/latest/userguide/reinforcement-fine-tuning.html)

**OpenAI RFT customer results (proprietary o4-mini, not open models; VENDOR)**
- 8 May 2025: Accordance AI +39% accuracy on tax analysis; Ambience Healthcare +12 points over physician baselines on ICD-10 coding (gold-panel set); Harvey +20% F1 on legal citation extraction, "matching GPT-4o in accuracy while achieving faster inference"; SafetyKit F1 86% → 90%; Thomson Reuters listed with no number. — [VentureBeat](https://venturebeat.com/business/you-can-now-fine-tune-your-enterprises-own-version-of-openais-o4-mini-reasoning-model-with-reinforcement-learning)
- Jul 2026 (OpenAI talk on Agent RFT): Ambience mapping diagnoses to ~70,000 billing codes gained 5 F1 points and 18% lower latency; speaker notes many cases are ambiguous even for experts. — [InfoQ presentation](https://www.infoq.com/presentations/rft-openai-model/)

**DPO / preference optimization**
- 2025 (JMIR / arXiv 2409.12741): Llama3-8B and Mistral-7B, clinical tasks. Clinical reasoning accuracy: base 7% / 22% → SFT 28% / 33% → +DPO 36% / 40%. Provider-triage F1 0.58 → 0.74 (Llama) with DPO. Text classification: SFT took F1 0.63 → 0.98 and DPO added nothing (0.95). DPO cost ~2–3× SFT compute. Authors: "SFT alone is sufficient for simple tasks". — [PMC12457693](https://pmc.ncbi.nlm.nih.gov/articles/PMC12457693/)
- Jan 2025 (legal QA): non-hallucinated statute rate for Qwen2-7B: base 7.5% → SFT 24.2% → SFT+DPO 24.7% → SFT+HIPO (iterative hard-sample DPO) 27.4%; GLM4-9B reached 38.4% with HIPO vs GPT-4o 16.0%. GPT-4o still led on legal-claim truthfulness (9.30 vs 9.18). — [arXiv 2501.06521](https://arxiv.org/abs/2501.06521)

**Where RL can hurt**
- Nov 2026 (KMed-31B report): "improving one kind of task can lower performance on another"; cites rubric-RL on Qwen3-32B raising HealthBench Hard 9.46 → 33.17 while lowering MedXpertQA Text 22.41 → 17.55; also notes rubric rewards "can also be exploited". — [KMed-31B, arXiv 2611.28719](https://arxiv.org/abs/2611.28719)

### Inferences
- The "done properly" sequence in 2025–26 papers is consistent: (1) SFT warm-up / distillation so the model can produce valid outputs, (2) GRPO with a programmatic reward (format + correctness against reference) or a rubric/LLM judge, (3) evaluate on held-out real data. AWS's own guidance (SFT first if rewards ≈ 0) and Predibase's warm-up finding match.
- RL is best where answers can be checked (calculations, extraction fields, codes, citations). For open-ended legal advice or clinical narrative, rewards depend on judges that can be gamed.
- DPO is a cheap add-on for judgment tasks (triage, reasoning, hallucination reduction), not for fixed-label classification.

### Gaps
- No peer-reviewed study of an RL-tuned open model vs Claude Sonnet 4.5/GPT-5 on *contract review* or *loan underwriting* documents.
- Snowflake and FlexAI published no numeric tables; the Salesforce numbers come from a third-party session summary.
- Did not find Med-R1 / medical-VLM RL papers with frontier comparisons in this round.

---

## 5. Right-sizing: can a tuned 1–8B match a much larger model on a narrow task?

### Takeaway
Yes, repeatedly, on narrow tasks: tuned 0.8B–8B models hit 95%+ F1 on structured extraction, a 1.5B legal model beat GPT-4o-mini, and a 1.7B matched a 235B. But the evidence also shows a floor: below ~7B, reasoning-heavy SFT can collapse, and broad-knowledge tasks still favor larger models.

### Cited Findings
- Jun 2026: merchant-info extraction from financial transaction strings — LoRA Llama-3.1-8B 96.95% F1, Qwen3.5-4B 96.60%, Qwen3.5-0.8B 94.75%; untuned versions trailed by 20.8–92.1 F1 points. — [How Small Can You Go?, arXiv 2606.08051](https://arxiv.org/abs/2606.08051) (also in finetune_accuracy_evidence.md)
- Apr 2026: RL-tuned Qwen3-1.7B matched/exceeded Qwen3-235B-A22B (140× larger) on SOAP notes (VENDOR, LLM-JUDGE). — [Snowflake](https://www.snowflake.com/en/blog/engineering/reinforcement-learning-ai-feedback-small-models/)
- 2025: 1.5B LexPam 60.65% vs GPT-4o-mini 56.93% and close to R1-Distill-32B 62.42% on legal calculations. — [arXiv 2504.02590](http://arxiv.org/abs/2504.02590)
- Oct 2025: Unilaw-R1 7B (53.2) ≈ R1-Distill-Qwen-32B (54.9) on legal benchmarks. — [arXiv 2510.10072](https://arxiv.org/abs/2510.10072)
- Mar 2025: Fin-R1 7B beat Qwen2.5-32B-Instruct (73.8 avg) and R1-Distill-Qwen-32B (72.4) with 75.2. — [arXiv 2503.16252](https://arxiv.org/pdf/2503.16252v2.pdf)
- Jan 2025: R1-Distill-Qwen-14B (69.7 AIME24) beat QwQ-32B-Preview (50.0) on every metric. — [arXiv 2501.12948](https://arxiv.org/abs/2501.12948v1)
- May 2023 (Google): a 770M T5 with "distilling step-by-step" beat few-shot 540B PaLM on ANLI using 80% of the data. — [ACL Findings 2023](https://aclanthology.org/2023.findings-acl.507/) (also in finetune_accuracy_evidence.md)
- Limits: 1.5B model collapsed under reasoning SFT (MATH500 49.4% → 26.4%) — [Hertel 2026](https://tatehertel.com/research/limo); Fino1-8B averaged 50.77 vs Fino1-14B 60.25 and GPT-4o 61.01 on financial reasoning — [Fino1, arXiv 2502.08127](https://arxiv.org/html/2502.08127v2) (also in finetune_accuracy_evidence.md).

### Inferences
- Right-sizing rule implied by the evidence: extraction/classification → try 1–8B first; multi-step domain reasoning (finance QA, legal analysis) → 14–32B is where tuned models tie frontier APIs; anything needing broad world knowledge → keep a frontier fallback (§8).

### Gaps
- No study found that sweeps model size (1B/4B/8B/14B/32B) under the *same* fine-tuning recipe on a legal or medical document task to locate the "smallest model that matches Sonnet".

---

## 6. Evaluation done properly

### Takeaway
Most "small model beats GPT" headlines use a test set drawn from the same pipeline as the training data and a frontier baseline given a weak prompt. A proper evaluation uses held-out *real* documents (ideally from a later time period or a different source), a frontier baseline with the best few-shot/RAG prompt you can build, the quantized artifact you will serve, and regression tests for general skills.

### Cited Findings
- Apr 2024 (Predibase LoRA Land, VENDOR): GPT-4 was queried with "zero or single-shot, completion-style prompts", and many tasks are scored by ROUGE; this baseline design favors fine-tunes that learned the output format. — [arXiv 2405.00732](https://arxiv.org/abs/2405.00732) (also in finetune_accuracy_evidence.md)
- Jun 2026 (P4IR) — an example of a stronger baseline: frontier models got RAG-retrieved 1- and 2-shot examples from the training set. Notably, adding a second example *worsened* Claude Opus 4.5's tree edit distance (33.18 → 36.47), showing few-shot is not automatically "strong". — [arXiv 2606.22402](https://arxiv.org/abs/2606.22402)
- Jul 2024 / ICLR 2025 ("Training on the Test Task"): model rankings and even "emergence" claims change once each compared model is fine-tuned on the same task-relevant data; the fix is "to fine-tune each model under comparison on the same task-relevant data prior to evaluation". — [arXiv 2407.07890](https://arxiv.org/html/2407.07890v3)
- Oct 2024: public-benchmark contamination inflated some models' TruthfulQA scores "by as much as 16 percentage points" vs a statistically matched private "retro-holdout" set. — [Benchmark Inflation, arXiv 2410.09247](https://arxiv.org/abs/2410.09247)
- SAME-DIST examples: Extract-0's test tasks come from its synthetic generator — [arXiv 2509.22906](https://arxiv.org/abs/2509.22906); TorchSight's main benchmark is synthetic (95.0%) but an external 500-sample set gave 93.8% — [arXiv 2605.20368](https://arxiv.org/pdf/2605.20368); MedSlice dropped 0.92 → 0.85 F1 on external notes — [JAMIA Open](https://academic.oup.com/jamiaopen/article-pdf/9/1/ooaf179/66416215/ooaf179.pdf) (all also in finetune_accuracy_evidence.md).
- Jul 2024: in the e-commerce extraction study the authors kept a *second* test set because choosing sample sizes/hyperparameters on the first "allows the models to over-fit the testing set". — [arXiv 2407.13906](https://arxiv.org/abs/2407.13906)
- Apr 2026: Snowflake explicitly warns its LLM-judge scores are "subjective and model-dependent; a different judge could yield different absolute numbers". — [Snowflake](https://www.snowflake.com/en/blog/engineering/reinforcement-learning-ai-feedback-small-models/)
- 2025: Fin-R1 evaluated on only 1,000 sampled items per benchmark and used an LLM judge for answer matching. — [arXiv 2503.16252](https://arxiv.org/html/2503.16252v2)
- Business-weighted metrics: AWS RFT docs advise watching for "training rewards increase while validation rewards decrease" (overfitting). — [Bedrock docs](https://docs.aws.amazon.com/bedrock/latest/userguide/reinforcement-fine-tuning.html)

### Inferences
- A five-point evaluation checklist for the video: (1) test on real documents the model never saw, preferably newer than training data; (2) compare against the best-prompted frontier model (few-shot + retrieval), not zero-shot; (3) report per-category/rare-class results, not just averages; (4) evaluate the quantized model actually served; (5) run regression tests on general instruction-following (IF-eval or an in-house set) to catch forgetting.
- Almost no published study meets all five, which is itself a story point.

### Gaps
- No published study found that compares a fine-tuned open model against a *fine-tuned* frontier model (OpenAI SFT/RFT) on the same domain documents.

---

## 7. Failure modes when done badly, and the practices that prevent them

### Takeaway
The documented failure modes are catastrophic forgetting (instruction-following dropping from 85% to 45%), OOD collapse after SFT (navigation accuracy 80.8% → 1.3%), small-model collapse on reasoning data, domain fine-tunes that underperform their own base on unseen cases, and cross-task trade-offs. Each has a measured mitigation: RL/on-policy data, mixing in general data, LoRA, a re-distillation phase, and external held-out tests.

### Cited Findings
**Catastrophic forgetting**
- Oct 2025 (Thinking Machines): fine-tuning Qwen3-8B on 100% internal documents raised internal-QA knowledge 18% → 43% but cut IF-eval 85% → 45%; a 70/30 doc/chat mix gave 36% / 79%; adding an on-policy distillation phase (teacher = original Qwen3-8B) restored IF-eval to 83% while knowledge rose to 41%. "No weighting … maintains the original performance on IF-eval." — [On-Policy Distillation](https://thinkingmachines.ai/blog/on-policy-distillation/)
- May 2024: LoRA forgets less than full FT and less than weight decay/dropout regularization (code IFT forgetting score 0.509 LoRA r=64 vs 0.414 full FT). — [arXiv 2405.09673](https://arxiv.org/abs/2405.09673)
- Sep 2025 / ICLR 2026 ("RL's Razor"): forgetting correlates with KL divergence from the base model (R² = 0.96); on-policy RL finds solutions closer to the base and forgets less than SFT at matched new-task performance. — [RLHF Book summary of Shenfeld et al.](https://rlhfbook.com/c/15-regularization); paper: [arXiv 2509.04259](https://arxiv.org/abs/2509.04259)
- 2025 ("Retaining by Doing", Chen et al.): RL achieved comparable or higher target gains while "forgetting substantially less than SFT". — [RLHF Book](https://rlhfbook.com/c/15-regularization); [arXiv 2510.18874](https://arxiv.org/abs/2510.18874)

**Out-of-distribution collapse**
- Jan 2025 ("SFT Memorizes, RL Generalizes", Chu et al., Google DeepMind/HKU/Berkeley; numbers via secondary summaries): on rule-shifted test variants, RL improved OOD per-step accuracy on V-IRL language navigation 80.8% → 91.8% while SFT collapsed it to 1.3%; GeneralPoints 11.5% → 15.0% (RL) vs 3.4% (SFT). The authors still found SFT "crucial prior to RL to stabilize model outputs". — [RLHF Book](https://rlhfbook.com/c/15-regularization); [JHU seminar slides](https://self-supervised.cs.jhu.edu/fa2025/files/presentations/RL-generalize-Sep23.pdf)
- Aug 2024: on NEJM/JAMA cases outside training data, OpenBioLLM-8B scored 18% on JAMA vs 57% for its own base Llama-3-8B-Instruct — biomedical fine-tunes "mostly perform inferior to their general-purpose counterparts". — [arXiv 2408.13833](https://arxiv.org/abs/2408.13833) (also in finetune_accuracy_evidence.md)

**Overfitting / small-data and small-model collapse**
- Apr 2026: 1.5B model fine-tuned on 817–1,000 reasoning traces lost 20+ points on MATH500 and GSM8K while training loss converged normally. — [Hertel](https://tatehertel.com/research/limo)
- Jun 2024: more fine-tuning data (500 → 1,000) lowered RAG answer accuracy for Mixtral. — [arXiv 2406.11201](https://arxiv.org/abs/2406.11201)
- Jun 2026 (P4IR): GRPO helped most from SFT checkpoints at 8–10 epochs; under-trained (4–6 epochs) and over-trained SFT starts benefited less — SFT maturity matters before RL. — [arXiv 2606.22402](https://arxiv.org/abs/2606.22402)

**Cross-task trade-offs and reward hacking**
- Nov 2026: rubric RL on Qwen3-32B: HealthBench Hard 9.46 → 33.17 but MedXpertQA 22.41 → 17.55; Gemma-4-31B fine-tuned on consultations improved HealthBench but lowered MedXpertQA and JAMA accuracy "even with medical multiple-choice examples mixed in"; KMed-31B's fix was one specialist per task type merged via multi-teacher on-policy distillation, staying within 0.26 points of base on multiple-choice while leading HealthBench Hard. — [KMed-31B, arXiv 2611.28719](https://arxiv.org/abs/2611.28719)

**Benchmark leakage**
- Oct 2024: up to 16-point inflation from contamination on a public benchmark. — [arXiv 2410.09247](https://arxiv.org/abs/2410.09247)
- Nov 2025: in a study of 23 small models (270M–4B), corrupted (contaminated) instruction-tuning data degraded behavior, and larger models were more likely to learn semantic corruptions ("capability curse"). — [arXiv 2511.06763](https://arxiv.org/abs/2511.06763)

### Inferences
| Failure mode | Measured prevention |
|---|---|
| Forgetting general skills | LoRA; mix ≥30% general/chat data; add an on-policy distillation or RL phase; track KL to base |
| OOD collapse | RL after a short SFT warm-up; test on an external dataset |
| Small-data / small-model collapse | Avoid long reasoning-trace SFT below ~7B; early stopping on a validation set |
| Cross-task interference | Train per-task specialists/adapters, or merge with multi-teacher distillation |
| Leakage / inflated scores | Private, time-split held-out sets; second untouched test set |

### Gaps
- No longitudinal study of a production fine-tune drifting as document formats change (also flagged by the parallel researcher).

---

## 8. Routing and cascades: tuned small model for easy cases, frontier API for hard ones

### Takeaway
Routing/cascade studies report 35–98% cost cuts at ~95–100% of frontier quality, but the gains depend on the router having in-distribution training data (RouteLLM routers trained only on chat data were near-random on MMLU). For a document-processing company, a confidence-thresholded cascade (fine-tuned small model first, frontier only on low-confidence items) is the "done properly" hybrid.

### Cited Findings
- Jul 2024 (LMSYS/Berkeley/Anyscale): RouteLLM between GPT-4 Turbo and Mixtral 8x7B: cost reductions of "over 85% on MT Bench, 45% on MMLU, and 35% on GSM8K" vs GPT-4-only, while keeping 95% of GPT-4 performance. With LLM-judge-augmented data, 95% quality needed only 14% GPT-4 calls on MT Bench. But "on MMLU … all routers perform poorly at a near-random level when trained only on the Arena dataset"; adding ~1,500 in-domain golden labels (<2% of data) fixed it (54% GPT-4 calls). — [LMSYS RouteLLM blog](https://www.lmsys.org/blog/2024-07-01-routellm/); [arXiv 2406.18665](https://arxiv.org/abs/2406.18665)
- May 2023 (Stanford, pre-2024): FrugalGPT cascade matched GPT-4 at 98.3% lower cost on HEADLINES (financial news classification), 73.3% on OVERRULING (legal) and 59.2% on COQA; on HEADLINES at one-fifth the budget it cut cost 80% with 1.5% higher accuracy. Prices are 2023 API prices. — [FrugalGPT, arXiv 2305.05176](https://arxiv.org/abs/2305.05176)
- Sep 2025: BARGAIN cascade (cheap model first, statistically guaranteed accuracy target vs GPT-4o/Claude Sonnet as "oracle") reduced cost "on average, by up to 86% more than state-of-the-art" cascades across 8 real datasets. — [arXiv 2509.02896](https://arxiv.org/pdf/2509.02896v2.pdf)
- NeurIPS 2025: GATEKEEPER fine-tunes the small model to be confident when right and uncertain when wrong, improving deferral to the large model across classification, language-modeling and vision-language tasks (no single headline cost figure). — [GATEKEEPER, NeurIPS 2025](https://proceedings.neurips.cc/paper_files/paper/2025/file/1c23f6ce43a7db43dfe31f26ceabfbfe-Paper-Conference.pdf)
- Nov 2024: Thomson Reuters' CoCounsel routes tasks across OpenAI, Google and Anthropic models by workflow (summarization, long context, tax/compliance). — [VentureBeat](https://venturebeat.com/business/thomson-reuters-cocounsel-redefines-legal-ai-with-openais-o1-mini-model)
- Counterpoint (2024, VENDOR): Checkr found combining its fine-tuned Llama with GPT-4 gave "no gain" on its classification task. — [Rubrik/Predibase](https://www.rubrik.com/blog/ai/24/how-checkr-streamlines-background-checks-with-fine-tuned-small-language) (also in finetune_accuracy_evidence.md)

### Inferences
- If a tuned 8–32B model handles, say, 80–90% of documents above a calibrated confidence threshold, API spend drops roughly in proportion, while the hard tail keeps frontier quality. The threshold must be set on held-out real data (BARGAIN-style guarantees) and re-checked when documents drift.
- Routers trained on generic chat data do not transfer to domain documents; a few hundred to ~1,500 in-domain labeled examples are needed (RouteLLM's MMLU result).

### Gaps
- No published cascade study pairs a *fine-tuned* open model with Claude Sonnet 4.5 / GPT-5 on legal, medical or loan documents with 2026 prices.

---

## 9. Putting it together: the evidence-backed recipe (synthesis of §1–8)

### Takeaway
"Done properly" = pick a narrow, gradable task → build a strong frontier baseline and a real held-out test set → collect/curate ~200–5,000 examples (teacher-generated from an Apache/MIT open model and filtered for correctness, or expert-labeled) → LoRA SFT on all layers → GRPO/RFT with a programmatic reward (or DPO for judgment tasks) → regression-check and re-distill if general skills drop → quantize and re-evaluate → deploy behind a confidence cascade to the frontier API.

### Cited Findings
- Step "SFT then RL" is the common structure in P4IR ([arXiv 2606.22402](https://arxiv.org/abs/2606.22402)), Fin-R1 ([arXiv 2503.16252](https://arxiv.org/html/2503.16252v2)), Unilaw-R1 ([arXiv 2510.10072](https://arxiv.org/abs/2510.10072)), Predibase T2T ([Rubrik/Predibase](https://www.rubrik.com/blog/ai/25/introducing-reinforcement-fine-tuning-on-predibase)), and Salesforce TaxEval ([AIM3327 summary](https://readybuilderone.github.io/reinvent-2025-sessions/AIM3327/summary.html)); SFT+RL beat either alone in Unilaw-R1 (53.2 vs 48.0 / 50.4) and TaxEval (97/95 vs 93/93 and 95/79).
- Distill-before-RL for small models: [DeepSeek-R1](https://arxiv.org/abs/2501.12948v1) (72.6 vs 47.0 AIME24), [Qwen3](https://arxiv.org/html/2505.09388.pdf) (74.4 at 1,800 GPU-h vs 67.6 at 17,920).
- LoRA defaults: [LoRA Without Regret](https://thinkingmachines.ai/blog/lora/); [LoRA Learns Less and Forgets Less](https://arxiv.org/abs/2405.09673).
- Forgetting repair: [On-Policy Distillation](https://thinkingmachines.ai/blog/on-policy-distillation/) (IF-eval 45% → 83% recovery path).
- Indicative cost of one domain run: Extract-0 7B total training $196 ([arXiv 2509.22906](https://arxiv.org/abs/2509.22906)); FlexAI/LegML 32B ~€22,500 over 14 days (VENDOR, [FlexAI](https://flex.ai/blog/fine-tuning-32b-legal-llm-outperformed-frontier-model-lower-cost)).

### Inferences
- The evidence supports the series thesis in a qualified form: an *untuned* Qwen3 is documented to under-perform frontier APIs on full-contract and financial-filing extraction (ContractEval, FinTagging in the parallel notes), while *properly tuned* 1.5B–32B models match or beat frontier models on narrow, checkable tasks. The qualification: almost every win is on a narrow task, with a test set close to the training data, and often against a modest frontier prompt.
- The most persuasive single on-camera example for "beats a well-prompted frontier model" in 2026 is P4IR (7B vs few-shot RAG-prompted Claude Opus/Sonnet 4.5 and GPT-5.2), with the honest caveat that it measures structural similarity, not legal correctness.

### Gaps
- No single public study executes the full recipe (including quantization and a cascade) on a legal/medical/finance document task with a 2026 frontier baseline; the playbook is assembled from separate studies.
