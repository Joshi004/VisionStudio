# Untuned open models lose, properly tuned ones win

Swapping Claude for an untuned open model rarely pays. A properly post-trained, right-sized and quantized open model, by contrast, has repeatedly cut the cost of a narrow domain task by **50% to 98%** while matching or beating frontier-API accuracy. The strongest proof comes from five named cases in which the company first watched the untuned open model lose to the frontier API, then won after tuning. **Exowatt's fine-tuned Qwen3-14B rose from 0.415 to 0.975 macro-F1 against Claude Opus 4.7's 0.625, at $0.60 instead of $29.26 per 1,000 answers.** EvenUp's tuned Qwen beat its frontier baseline by 6% on legal billing extraction at half the cost per case. Kinetic Systems, Zeta Global and Cursor show the same lose-then-win arc.

The Part 1 setup holds just as firmly. A rented H100 has to stay **about 54% busy around the clock** just to match the median API vendor selling the same untuned model. Untuned Qwen also trails Claude where mistakes are expensive: on Vals MedCode it scores **28.7% against Sonnet 4.5's 40.6%**, and on full contracts it falsely reports "no related clause" up to 30% of the time, against 2.5% for Claude.

"Done properly" has a concrete meaning, and each step has a measured number behind it:

- a few hundred to a few thousand checked examples;
- distillation from Apache- or MIT-licensed open teachers rather than from Claude, whose terms forbid training competing models;
- LoRA fine-tuning followed by reinforcement learning;
- the smallest model that passes;
- FP8 quantization, which is essentially lossless;
- evaluation against a well-prompted frontier model.

I recomputed the economics against **Sonnet 4.5 at list price ($4.09 per million tokens at a 10:1 input:output mix)**:

- **Self-hosted:** a right-sized, fine-tuned Qwen3-14B in FP8 on two rented H100s breaks even at **3.9 billion tokens a month on a lean budget and 6.9 billion on a typical one**. At 50 billion tokens a month it saves **85%**.
- **Managed, per-token serving:** the same kind of fine-tuned model breaks even at **0.6 billion tokens a month lean and 3.8–4.0 billion typical**.

The thesis has limits. **Claude Haiku 5.5, at about $0.136 per million, is cheaper per token than every tuned option**, so the savings case is against Sonnet- and Opus-class models on tasks the cheap tier cannot do. And nearly every success figure is self-reported or vendor-published. Sonnet 4.5 retires from the Claude API today, 30 November 2026. Against its replacement, Sonnet 5.5 ($2 / $10), the typical self-hosted break-even moves to about 7.9 billion tokens a month.

## Part 1: A rented H100 must stay 54% busy just to match the median vendor

Part 1 asks a narrow question first: for the *same* untuned model, is it cheaper to buy tokens from an API vendor or to rent GPUs and serve it yourself? The test model is **Qwen3.8-27B**, a 27-billion-parameter dense model released as open weights on 14 August 2026 ([Hugging Face](https://huggingface.co/Qwen/Qwen3.8-27B)). The API market for it is crowded and cheap:

- Alibaba's official price is **$0.50 input / $3.00 output per million tokens** ([Alibaba Model Studio](https://www.alibabacloud.com/help/en/model-studio/model-pricing)).
- **23 third-party vendors** on OpenRouter sell it, with a median list price of **$0.19 / $2.00** ([OpenRouter providers](https://openrouter.ai/qwen/qwen3.8-27b/providers)).
- At a chat-style 3:1 input:output blend, that is **$0.64 per million tokens at the median**, $1.13 at Alibaba's price and about $0.40 at the floor.

On the hardware side, the median H100 rents for **$4.39 an hour** across 69 offers ([gpucompare](https://gpucompare.com/price-index)). The nearest measured proxy, a dense Qwen3-32B on one H100, serves 2,353 total tokens per second with default vLLM and 4,285 with TensorRT-LLM in FP8 ([GPUStack](https://docs.gpustack.ai/2.3/performance-lab/qwen3-32b/h100/)). I planned with 3,500 tokens per second. On that basis one fully busy H100 costs **$0.35 per million tokens**. That is $0.50 at 70% utilization and $1.45 at 24%, which is the ceiling for business-hours traffic.

To match the median vendor, the GPU must therefore average **54% utilization, 24 hours a day**. It needs 87% to match the cheapest vendor. An independent study on identical H100 hardware found effective cost ranging from **$0.21 to $15.25 per million output tokens** depending on load, an "underutilization penalty of 2.5–24x" ([arXiv 2606.11690](https://arxiv.org/abs/2606.11690)). Production also needs a second replica for uptime ([Together docs](https://docs.together.ai/docs/dedicated-endpoints/pricing)) and about half an engineer, which I put at $7,300 a month ([Spheron](https://www.spheron.network/blog/llm-inference-on-premise-vs-cloud/)). With those added, the comparison looks like this:

| Monthly volume (3:1 mix) | GPUs | Self-hosted per month | API at median ($0.64/M) | API at Alibaba official ($1.13/M) |
|---|---|---|---|---|
| 1B | 2 | $13,709 | $641 | $1,125 |
| 10B | 2 | $13,709 | $6,406 | $11,250 |
| 25B | 4 | $20,119 | $16,016 | $28,125 |
| 50B | 8 | $32,938 | $32,031 | $56,250 |
| 100B | 16 | $65,875 | $64,062 | $112,500 |

Against the median vendor, self-hosting the untuned model **never clearly wins**: it reaches rough parity at 50–100 billion tokens a month. It beats Alibaba's official price only above about 12 billion. OpenRouter reaches the same conclusion by another route: its larger configurations "never" beat the cheapest zero-retention endpoint ([OpenRouter blog](https://openrouter.ai/blog/insights/self-hosted-llm-vs-api/)). OpenRouter sells API routing, but its formula leaves out staff, which flatters self-hosting.

The studies that favor self-hosting assume full GPU load and free staff. Pan et al. put payback for a Qwen3-30B against Claude-4 Sonnet at 1.6 months, but they excluded staffing and assumed full measured throughput ([arXiv 2509.18101](https://arxiv.org/abs/2509.18101)). The lesson for Part 1 is that the cost advantage of open weights has largely been captured by vendors who run the same weights at higher utilization than one company can reach.

## Part 1: Untuned Qwen loses to Claude exactly where mistakes cost money

The second Part 1 comparison is untuned open model against Claude. This one is not about price: untuned Qwen3.8-27B via the median vendor costs about **$0.35 per million at a 10:1 document mix, against $4.09 for Sonnet 4.5**. The problem is accuracy on domain work.

Sonnet 4.5 is the baseline because it has the most domain benchmark data. Vals AI lists Sonnet 4.5 (thinking) at **84.08% on LegalBench**, 62.2% on CaseLaw v2, 73.3% on TaxEval v2, 64.0% on MortgageTax, **44.13% on MedCode** and 84.10% on MedScribe ([Vals AI](https://www.vals.ai/models/anthropic_claude-sonnet-4-5-20250929-thinking)). An aggregator lists untuned Qwen3.8-27B against Sonnet 4.5 at **28.7% vs 40.6% on MedCode**, but **83.8% vs 84.5% on MedScribe**, and notes the test setups were not documented as identical ([gradually.ai](https://www.gradually.ai/en/llm-comparison/claude-sonnet-4.5-vs-qwen-3.8-27b/)). Its Sonnet score of 40.6% also differs from Vals' own 44.13%, a further sign the runs are not identical. The split matters for the story. The untuned open model is near parity on writing clinical notes, but about 12 points behind on medical coding, where a wrong code has a direct cost.

Contracts show the same pattern. ContractEval ran 15 untuned open models on CUAD clause extraction, using full contracts as context:

- GPT-4.1 led at **0.641 F1**.
- The best open model, Qwen3-8B in thinking mode, scored 0.540, slightly above Claude Sonnet 4's 0.523. Qwen3-14B scored 0.473.
- The decisive gap was laziness: Qwen3 models wrongly answered "no related clause" **up to about 30% of the time, against 2.5% for Claude Sonnet 4**.
- Every model, Claude included, scored near zero on rare high-risk clauses such as uncapped liability.

([ContractEval](https://arxiv.org/abs/2508.03080)). On financial filings, untuned Qwen3-32B reached 0.29 F1 against GPT-4o's 0.54, again with very low recall ([FinTagging](https://arxiv.org/html/2505.20650v5)).

Companies that ran this test on their own data saw the same result:

- **EvenUp** wrote that out-of-the-box open models were "competitive but didn't beat the frontier baseline" on legal billing extraction ([EvenUp](https://www.evenuplaw.com/blog/fine-tuned-open-weight-model-billing-extraction/)).
- **Zeta Global** found base Nemotron 30B at **61.3%** tool-routing accuracy against 89.3% for the closed model. Untuned Kimi K3 Fast (87.58%) and GLM 5.3 Flash (87.16%) also fell short ([Fireworks/Zeta](https://fireworks.ai/customers/zeta-fine-tuned-nemotron-models-case-study)).
- **Exowatt** measured base Qwen3-14B at **0.415 macro-F1**, against 0.538 for Sonnet 4.6 and 0.625 for Opus 4.7 ([AWS ML blog](https://aws.amazon.com/blogs/machine-learning/exowatt-beats-frontier-models-on-accuracy-with-sagemaker-serverless-model-customization/)).

A coding-agent study shows how a small benchmark gap becomes a large real-world one. A self-hosted GLM cut compute cost by up to 71%, but 74.9% of its commits were defect repairs, against 45.9% for Claude. Once repair time was counted, the dedicated setup cost **$14,051 against $9,774 for the Claude API** ([arXiv 2607.13080](https://arxiv.org/abs/2607.13080)).

The error arithmetic explains why a 12-point gap is fatal. Assume a 20-page document job (20,000 input tokens plus a 2,000-token answer). Sonnet 4.5 costs **$0.09 per document**, and untuned Qwen via an API costs under one cent. Now assume each doubtful output sends the document to a human reviewer for 15 minutes at $100 an hour, which is **$25 a review** (my assumption). Every extra percentage point of escalations then costs $0.25 per document processed. The switch saves about $0.082 a document, so the untuned model can afford to be only **about 0.33 points** worse than Sonnet on escalations before it loses money. A MedCode-sized gap wipes out the token savings about 35 times over. That is the Part 1 verdict: the untuned model is cheap per token and expensive per correct answer.

## Part 2: Five companies watched the untuned model lose, then won by tuning it

Part 2's evidence is a set of named, dated cases. In the five rows marked ★, the company documented the full arc: the untuned open model lost to a frontier model, and the tuned version beat it.

| Company and task | Before (frontier) | After (open, tuned) | Accuracy: untuned → frontier → tuned | Cost before → after | Training examples | Date | Published by |
|---|---|---|---|---|---|---|---|
| ★ **EvenUp**, legal billing extraction | Unnamed frontier model | Qwen3.5-397B-A17B, LoRA SFT, merged, FP8 block-wise | Untuned "didn't beat" frontier → tuned **+6%** total match rate | **−50%** per case; p50 latency −68% | "A few hundred" labeled | 19 Oct 2026 | Company blog |
| ★ **Exowatt**, energy-market event classification | Claude Opus 4.7, Sonnet 4.6 | Qwen3-14B, LoRA SFT (1 epoch, rank 16) | **0.415 → 0.625 (Opus) → 0.975** macro-F1 | **$29.26 → $0.60** per 1,000 answers (49×) | 22,000 rows (86,281 with paraphrases) | 27 Oct 2026 | Vendor marketing (AWS), co-written with company |
| ★ **Kinetic Systems**, healthcare-admin agent | Claude Opus 4.6 | Qwen3.5-27B, LoRA rank 8, 1 epoch | **17.1% → 25.7% → 40.0%** task success (n=35) | Not disclosed for tuned run | 100 trajectories | 14 Apr 2026 | Company preprint |
| ★ **Zeta Global**, marketing tool routing | "GPT-6.1 Sol" | Nemotron 3.5 30B-A3B, managed SFT | **61.3% → 89.3% → 94.7%** | −47% per request (−72% with 8B); −94% per summary | Cleaned production traces | 3 Nov 2026 | Vendor marketing (Fireworks) |
| ★ **Cursor Composer 2**, coding agent | Claude Opus 4.6 High | Kimi K2.5 + continued pretraining + large-scale RL | **36.0 → 58.2 → 61.3** CursorBench (GPT-5.4: 63.9) | Sold at $0.50 / $2.50 per M vs Opus 4.6 list $5 / $25 | Large-scale RL on real sessions | 19 Mar 2026 | Company (sells the model) |
| Checkr, background-check classification | GPT-4 (+RAG) | Llama-2-7B, then Llama-3-8B LoRA | Hard cases 81.8% (GPT-4) → 85.0% (tuned 7B) → ~90% (8B) | **~$12,000 → <$800/month**; 15 s → 0.15 s | "Thousands" | Sep 2024 | Vendor blog by company engineer + press interview |
| Intercom, query canonicalization | GPT-4.1 | Qwen3-14B, SFT + RL | Passed back-tests and production A/B; no numbers | ~**$250K/month** → "saved almost all" (recalled) | Not disclosed | 26 Feb 2026 | Company executive on podcast |
| Harvey, Legal Agent Benchmark | Claude Opus 4.7 | Kimi K2.6, SFT on passing trajectories | All-pass 11 → 14 (Opus) → **15**/100; mean 0.911 (Opus) vs 0.876 | **$954 → $84** per 100-task run | Not disclosed | 3 Jun 2026 | Vendor marketing (Fireworks) |
| EliseAI, structured extraction | "100B+ parameter" closed APIs | Qwen 4B, SFT + on-policy self-distillation | 99% on a key feature; "matches or exceeds" | **−60%**; p90 2.2 s → 250 ms | Not disclosed | 2026 (undated) | Vendor marketing (Baseten) |
| TorchSight, sensitive-document classification | Claude Sonnet 4, GPT-5, Gemini 2.5 Pro | Qwen3.5-27B LoRA | 79.9% (Sonnet 4) → **95.0%**; 93.8% external set | Not published | 78,358 | May 2026 | Academic preprint |
| P4IR, building regulation → code | Few-shot, retrieval-prompted **Sonnet 4.5**, Opus 4.5, GPT-5.2 | Mistral-7B, SFT + GRPO | Tree edit distance **20.49 vs 27.81** for Sonnet 4.5 (lower is better) | Not published | 664 pairs | Jun 2026 | Academic |

Sources: [EvenUp](https://www.evenuplaw.com/blog/fine-tuned-open-weight-model-billing-extraction/); [AWS/Exowatt](https://aws.amazon.com/blogs/machine-learning/exowatt-beats-frontier-models-on-accuracy-with-sagemaker-serverless-model-customization/); [Kinetic, arXiv 2604.09937](https://arxiv.org/html/2604.09937); [Fireworks/Zeta](https://fireworks.ai/customers/zeta-fine-tuned-nemotron-models-case-study); [Cursor Composer 2 report](https://cursor.com/resources/Composer2.pdf) and [pricing](https://cursor.com/blog/composer-2); [Rubrik/Checkr](https://www.rubrik.com/blog/ai/24/how-checkr-streamlines-background-checks-with-fine-tuned-small-language) and [Computerworld](https://www.computerworld.com/article/3541362/checkr-ditches-gpt-4-for-a-smaller-genai-model-streamlines-background-checks.html); [Chain of Thought/Intercom](https://chainofthought.show/podcast/49-how-intercom-cut-250k-month-by-ditching-gpt-for-qwen/); [Fireworks/Harvey LAB](https://fireworks.ai/customers/open-source-ai-agents-harvey-legal-benchmark); [Baseten/EliseAI](https://www.baseten.co/resources/customers/how-eliseai-trains-specialized-models/); [TorchSight](https://arxiv.org/pdf/2605.20368); [P4IR](https://arxiv.org/abs/2606.22402). The Opus 4.6 list price is from [Anthropic pricing](https://docs.anthropic.com/en/docs/about-claude/pricing).

Three patterns run through the table:

- **Domains:** the wins cover legal (EvenUp, Harvey, P4IR), medical administration (Kinetic), document classification and extraction (TorchSight, EliseAI, Checkr) and structured routing (Zeta, Exowatt). Every task is narrow and has a checkable answer.
- **Model size:** the tuned models span 4B to 1T parameters, and the 2026 wins have moved up to 14B–400B bases. Savings now come from both a cheaper model and owning the serving stack: EvenUp merged its adapter and served it in FP8, and Exowatt ran an 8-bit model on a CPU.
- **Who wrote it up:** apart from Checkr's press interview, none of these figures has been independently audited. Coverage of Exowatt notes that "these figures come from the companies' own evaluation, which has not been independently replicated" ([Global Tech News Desk](https://www.globaltechnewsdesk.com/2026/10/exowatt-says-fine-tuned-17b-qwen-model.html)).

Each case also has a caveat a journalist should say on screen:

- EvenUp names neither its frontier baseline nor whether "6%" means points or a relative gain.
- Kinetic's tuned model was tested in a cheaper setting than its headline evaluation, where Opus 4.6 with Anthropic's computer-use tool reached 36.3%.
- Cursor's comparison uses its own benchmark, and GPT-5.4 still scores higher.
- Harvey's tuned Kimi ties Opus on the strict all-pass metric but trails it on mean score.

P4IR deserves special mention. It is the only study in the notes that pits a tuned open model against **Sonnet 4.5 itself**, prompted with retrieved few-shot examples. Its metric measures structural similarity to reference code, not legal correctness ([P4IR](https://arxiv.org/abs/2606.22402)).

## The recipe: nine steps, each with a number behind it

"Properly" is the hinge of the thesis. The evidence supports a specific sequence, summarized in the table below and then discussed where the details matter.

| Step | What the evidence says to do | Number behind it | Source |
|---|---|---|---|
| 1. Pick a narrow, checkable task and test the untuned model first | Run a well-prompted untrained model in production before training; skip RL if the base already passes | Intercom tests "a well-prompted but untrained model" first; AWS says reinforcement fine-tuning "might be unnecessary" above 95% baseline reward | [Intercom](https://chainofthought.show/podcast/49-how-intercom-cut-250k-month-by-ditching-gpt-for-qwen/); [Bedrock RFT docs](https://docs.aws.amazon.com/bedrock/latest/userguide/reinforcement-fine-tuning.html) |
| 2. Collect hundreds to low thousands of checked examples; favor variety over volume | Most gains come early; clean labels beat more rows | 200 examples lifted extraction from 70% to 88%, with most gains by 1,000 and a plateau near 6,500; Exowatt's 684 rows trained 11 epochs reached 0.879 vs 0.911 with more varied data | [arXiv 2407.13906](https://arxiv.org/abs/2407.13906); [AWS/Exowatt](https://aws.amazon.com/blogs/machine-learning/exowatt-beats-frontier-models-on-accuracy-with-sagemaker-serverless-model-customization/) |
| 3. Distill from a permissively licensed teacher | Generate and filter training data with an Apache- or MIT-licensed open model | R1-Distill-Qwen-32B scored **72.6** on AIME24 vs o1-mini's 63.6; RL alone on the same base reached 47.0. Qwen3 distillation hit 74.4 in 1,800 GPU-hours vs 67.6 for RL in 17,920 | [DeepSeek-R1](https://arxiv.org/abs/2501.12948v1); [Qwen3 report](https://arxiv.org/html/2505.09388.pdf) |
| 4. Fine-tune with LoRA on all layers | LoRA matches full fine-tuning on small and medium datasets; attention-only LoRA underperforms | HumanEval: LoRA rank 256 scored 0.498 vs 0.497 for full fine-tuning; Kinetic won with rank 8, one epoch, 100 examples | [arXiv 2405.09673](https://arxiv.org/abs/2405.09673); [Thinking Machines](https://thinkingmachines.ai/blog/lora/); [Kinetic](https://arxiv.org/html/2604.09937) |
| 5. Add RL on a verifiable reward after SFT | SFT then RL beats either alone; use preference tuning (DPO) only for judgment tasks | Unilaw-R1: SFT 48.0, RL 50.4, both 53.2. Qwen3-14B on HealthBench cardiology went from 0.362 to 0.502, vs 0.508 for GPT-OSS-120B. DPO added nothing to clinical classification after SFT took F1 from 0.63 to 0.98 | [Unilaw-R1](https://arxiv.org/abs/2510.10072); [arXiv 2606.05174](https://arxiv.org/html/2606.05174); [PMC12457693](https://pmc.ncbi.nlm.nih.gov/articles/PMC12457693/) |
| 6. Right-size: use the smallest model that passes | 1–8B for extraction and classification; 14–32B for multi-step reasoning | Merchant extraction: 4B **96.60%** vs 8B 96.95% F1. Exowatt's 1.7B scored 0.911 vs Opus 4.7's 0.680. But Fino1-8B averaged 50.77 vs 60.25 for 14B and 61.01 for GPT-4o | [arXiv 2606.08051](https://arxiv.org/abs/2606.08051); [Fino1](https://arxiv.org/html/2502.08127v2) |
| 7. Merge the adapter in BF16, then quantize and re-test | Use FP8 by default; use calibrated 4-bit only after it passes your own eval | FP8 is "effectively lossless"; a naive 4-bit merge cost **37 points** (detailed in the next section) | [Red Hat, ACL 2025](https://aclanthology.org/2025.acl-long.1304.pdf); [arXiv 2609.04526](https://arxiv.org/abs/2609.04526) |
| 8. Evaluate against a well-prompted frontier model on real held-out documents | Use newer or external data; give the frontier model few-shot retrieval; test the quantized model you will actually serve | Contamination inflated scores by up to 16 points; MedSlice fell from 0.92 to 0.85 F1 on external notes | [arXiv 2410.09247](https://arxiv.org/abs/2410.09247); [MedSlice](https://academic.oup.com/jamiaopen/article-pdf/9/1/ooaf179/66416215/ooaf179.pdf) |
| 9. Serve it efficiently: tuned engine, batching, caching, a cascade for hard cases | Pick the engine and cache shared prompts; send low-confidence items to the frontier model | Engine tuning added +20% to +190% throughput; prefix caching gave **7.5×** with a 4,000-token shared prompt; RouteLLM cut cost 85% while keeping 95% of GPT-4 quality | [GPUStack](https://docs.gpustack.ai/2.3/performance-lab/qwen3-14b/h100/); [Runcrate](https://dev.to/runcrate/vllm-prefix-caching-on-vs-off-75x-the-throughput-with-a-4000-token-system-prompt-on-one-l40s-31ol); [RouteLLM](https://www.lmsys.org/blog/2024-07-01-routellm/) |

**Step 3 is where the law matters.** Anthropic's Commercial Terms bar customers from using the services "to build a competing product or service, including to train competing AI models" ([Anthropic Commercial Terms](https://www.anthropic.com/legal/commercial-terms)). They have no carve-out for internal models. Anthropic has also accused DeepSeek, Moonshot and MiniMax of distilling Claude through about 24,000 fraudulent accounts, while calling distillation itself "a widely used and legitimate training method" ([Anthropic](https://www.anthropic.com/news/detecting-and-preventing-distillation-attacks)).

The clean route is an open teacher:

- **Qwen3.5-397B-A17B** is Apache 2.0, with a perpetual right to prepare derivative works ([license](https://huggingface.co/Qwen/Qwen3.5-397B-A17B/blob/main/LICENSE)).
- **DeepSeek-R1** is MIT ([license](https://huggingface.co/deepseek-ai/DeepSeek-R1/raw/main/LICENSE)).
- **GLM-4.5/4.6** are MIT ([Hugging Face docs](https://huggingface.co/docs/transformers/model_doc/glm4_moe)).
- Kimi K2's modified MIT license only requires a "Kimi K2" display above 100 million monthly users ([license](https://huggingface.co/moonshotai/Kimi-K2-Instruct/raw/main/LICENSE)).

Exowatt shows both paths in one write-up. Its edge model's paraphrases came from Qwen3-235B for about **$3.72**, while its cloud model's paraphrases were written by Claude Sonnet 4.6, a use Anthropic's terms leave unclear ([AWS/Exowatt](https://aws.amazon.com/blogs/machine-learning/exowatt-beats-frontier-models-on-accuracy-with-sagemaker-serverless-model-customization/)).

**Step 8 is where most published wins fall short.** Predibase's LoRA Land, in which 224 of 310 fine-tunes beat GPT-4, queried GPT-4 with "zero or single-shot, completion-style prompts" and scored many tasks by text overlap ([LoRA Land](https://arxiv.org/abs/2405.00732)). P4IR shows what a stronger baseline looks like: frontier models got retrieved examples. It also shows that few-shot prompting is not automatically strong: adding a second example worsened Opus 4.5's score from 33.18 to 36.47 ([P4IR](https://arxiv.org/abs/2606.22402)).

**Step 9 has two choices worth stating.** First, speculative decoding is a latency tool, not a cost tool, for batch document work: its gain falls to **1.01×** at batch size 56 ([EAGLE-3](https://arxiv.org/abs/2503.01840)). Second, serving several tasks as adapters on one base model costs about **23% of throughput at 10 adapters** ([multi-LoRA benchmark](https://www.priyaltaneja.com/multi-lora-at-scale)), so a single high-volume task should be merged instead.

The whole recipe is cheap in compute. In the typical budget below, GPU training is about $1,000 out of $190,500. The money goes to expert data, evaluation and engineers ([fine-tuning cost notes](research_notes/Self%20hosting%20LLMs%20vs%20API%20costs/finetune_costs.md)).

## Quantization done right costs one or two points; done wrong it erases the fine-tune

Quantization is the third leg of the thesis, and the evidence is unusually consistent at 8 bits:

- **FP8 is effectively free.** Red Hat ran more than 500,000 evaluations on Llama 3.1 and found FP8 "effectively lossless across all model scales". 8-bit formats averaged 99.75% recovery, and FP8's worst single task was 98.44% ([Red Hat, ACL 2025](https://aclanthology.org/2025.acl-long.1304.pdf); [arXiv 2411.02355](https://arxiv.org/html/2411.02355v2)).
- **On the exact model used in the economics below**, compiled public results show Qwen3-14B in FP8 losing **0.34 points on MMLU and 1.44 on GSM8K**. Across five models, every 8-bit loss was at most 0.77 MMLU points ([arXiv 2611.04380](https://arxiv.org/html/2611.04380)).
- **Calibrated 4-bit costs about one to two points.** Weight-only INT4 cost 0.43–1.43 MMLU points and up to about 4 GSM8K points ([arXiv 2611.04380](https://arxiv.org/html/2611.04380)). Red Hat puts NVFP4 recovery at 95–98% for 7–14B models and 97–99% for about 30B ([Red Hat, Sep 2026](https://developers.redhat.com/articles/2026/09/02/llm-quantization-guide-how-to-do-it--and-how-it-helps)).
- **An independent test of Qwen3.8-27B** found no statistically significant loss from FP8, NVFP4 or INT4-AWQ with thinking off. The authors warn that long reasoning chains "may expose 4-bit error that short answers hide" ([Spheron Research](https://www.spheron.network/research/qwen38-27b-fp8-vs-nvfp4-vs-awq/)). Spheron rents GPUs.

The savings depend on load. In the same Qwen3.8-27B test, at a 20-tokens-per-second-per-user latency target:

- BF16 met the target only at 4 users, costing **$6.61 per million tokens**.
- NVFP4 served 16 users at **$0.95**, which is **6.9× cheaper**.
- With no latency target, NVFP4 was only **1.8× cheaper** than BF16.

([Spheron Research](https://www.spheron.network/research/qwen38-27b-fp8-vs-nvfp4-vs-awq/)). The mechanism is memory. On one H100, Qwen3-32B at INT4 leaves room for **47 concurrent 4K-token users against 4 in BF16** ([AIMultiple](https://aimultiple.com/llm-quantization)). The honest headline is "about 2× at full load, up to about 7× under latency targets", not "4-bit means 4× cheaper".

Two warnings belong in the video:

- **Merge before you quantize.** Merging a LoRA naively into a native 4-bit checkpoint "deletes the adaptation, by up to 39 pp". Llama-3.1-8B on Banking77 went from 93.7 fine-tuned to **55.6** after a naive NVFP4 merge, while merge-aware methods stayed within 0.2 points ([arXiv 2609.04526](https://arxiv.org/abs/2609.04526)). The safe pipeline is the one EvenUp used: merge in BF16, then quantize the merged model, then re-test ([EvenUp](https://www.evenuplaw.com/blog/fine-tuned-open-weight-model-billing-extraction/); [Kaitchup](https://kaitchup.substack.com/p/dont-merge-your-lora-adapter-into)).
- **Calibration data is a lever, not a guarantee.** Calibrating on matched data added 5.92 points on math ([arXiv 2510.10618](https://arxiv.org/abs/2510.10618)). In a clinical study, the same move turned Llama-3.1-8B's MedQA loss from −0.4% into **−49.6%** ([arXiv 2609.22216](https://arxiv.org/abs/2609.22216)).

The scariest quantization number in this research is an outlier, not the norm. In ContractEval, Qwen3-8B's F1 fell from **0.540 to 0.307** under FP8, but only in thinking mode. Without thinking, the drop was 0.530 to 0.491. Thinking mode itself was unstable on the task even in full precision: Qwen3-4B fell from 0.411 to 0.075 when thinking was switched on. The paper reports a single run with no error bars, and similarity scores did not fall while strict span-matching F1 collapsed ([ContractEval](https://arxiv.org/html/2508.03080)).

The right framing is that **long legal documents, thinking mode and quantization together must be tested on your own task**. ContractEval does not show that FP8 normally halves accuracy. The same caution applies to the KV cache, the memory that holds the document being read. FP8 KV cache halves that memory with 97–98% recovery at 128K tokens, but a kernel bug once dropped 128K-token retrieval accuracy from 91% to 13% until it was fixed ([vLLM blog](https://vllm.ai/blog/2026-04-22-fp8-kvcache)).

## Recomputed economics: tuning plus managed serving cuts break-even to 0.6 billion tokens

The economics model a document-heavy workload that moves off Claude. Every input is listed below. Where an input is my assumption rather than a source, the table says so.

| Assumption | Value | Basis |
|---|---|---|
| Document job | 20,000 input + 2,000 output tokens (10:1); 22,000 tokens per document; 45,455 documents per billion tokens | My assumption |
| Sonnet 4.5 | $3 / $15 → (10×3 + 15) ÷ 11 = **$4.09/M**; batch $2.05; $0.09 per document | [Anthropic pricing](https://docs.anthropic.com/en/docs/about-claude/pricing) |
| Sonnet 5.5 (after retirement) | $2 / $10 → **$2.73/M** nominal. Its newer tokenizer produces ~30% more tokens for the same text, so **$3.55/M** effective; batch $1.36 / $1.77 | [Anthropic pricing](https://docs.anthropic.com/en/docs/about-claude/pricing); applying the 30% to Sonnet 5.5 is my inference |
| Haiku 5.5 / Opus 5.5 | $0.10 / $0.50 → **$0.136/M**; $4 / $20 → $5.45/M | [Anthropic pricing](https://docs.anthropic.com/en/docs/about-claude/pricing) |
| GPU | H100 at $4.39/hr × 730 hr = **$3,205/month** | [gpucompare](https://gpucompare.com/price-index) median |
| Qwen3-14B FP8 throughput | **10,000 total tokens/s per H100**. Measured: 10,014 on 32K-token prompts, 12,258 on 4K, 10,426 on chat traffic; late-2025 engines, maximum-throughput runs | [GPUStack Qwen3-14B](https://docs.gpustack.ai/2.3/performance-lab/qwen3-14b/h100/) |
| 27B reference throughput | 4,000 tokens/s (Qwen3-32B FP8 proxy measured at 4,068 on 32K-token prompts) | [GPUStack Qwen3-32B](https://docs.gpustack.ai/2.3/performance-lab/qwen3-32b/h100/) |
| Capacity per H100 at a 70% ceiling | 14B: 10,000 × 3,600 × 730 × 0.7 = **18.4B tokens/month**; 27B: 7.36B | Arithmetic |
| Replicas | Minimum 2. Variant: 1 H100, with overflow and outage traffic sent to a per-token endpoint (that traffic's cost is not modeled) | [Together docs](https://docs.together.ai/docs/dedicated-endpoints/pricing); the variant is my design assumption |
| Serving staff | 0.5 FTE = $7,300/month up to 8 GPUs, 1 FTE above; **$0 for managed per-token** serving | [Spheron](https://www.spheron.network/blog/llm-inference-on-premise-vs-cloud/); the $0 is my assumption |
| Fine-tuning project | Lean $33,800 + $4,000/yr upkeep; typical $190,500 + $46,500/yr; amortized over 18 months | [Fine-tuning cost notes](research_notes/Self%20hosting%20LLMs%20vs%20API%20costs/finetune_costs.md) |
| Managed per-token serving | Bedrock-tuned Qwen3 32B (via its reinforcement fine-tuning service) at $0.20 / $0.78 → **$0.253/M**. Alibaba Qwen3-14B LoRA, Singapore, at $0.35 / $1.40 → **$0.445/M** (Beijing $0.183) | [AWS Bedrock pricing](https://aws.amazon.com/bedrock/pricing/); [Alibaba token mode](https://www.alibabacloud.com/help/en/model-studio/model-deployment-token) |
| Accuracy | Parity with Sonnet assumed in every break-even; any accuracy gain is shown separately | — |
| Tokenizer | Qwen's token count for the same text assumed equal to Sonnet 4.5's (untested) | — |

The earlier typical self-hosted cost of **$28,167 a month** breaks down as:

- two H100s: $6,410;
- 0.5 FTE of serving staff: $7,300;
- the $190,500 fine-tuning project spread over 18 months: $10,583;
- $46,500 a year of upkeep: $3,875.

One correction belongs here. The serving-costs note back-solved roughly $22,300 a month of "engineer" cost from the earlier break-even ([tuned-model serving notes](research_notes/Self%20hosting%20LLMs%20vs%20API%20costs/tuned_model_serving_costs.md)). That figure is wrong. The non-GPU fixed cost is **$21,758, of which only $7,300 is serving staff**; the rest is the amortized fine-tuning project and its upkeep.

The correction changes the story. After right-sizing to one H100, the monthly bill of $24,963 is:

- 42% fine-tuning amortization ($10,583);
- 29% serving staff ($7,300);
- 16% upkeep ($3,875);
- 13% GPU ($3,205).

**The lever that moves the break-even is the size of the fine-tuning project and the serving model, not the GPU.**

The break-even formula is the fixed monthly cost ÷ (API price − per-token serving price). Self-hosted capacity is a fixed cost until another GPU is needed, so self-hosted rows use a per-token price of zero. Two worked examples:

- **Typical 14B on two H100s vs Sonnet 4.5:** $28,168 ÷ $4.09 = **6.9 billion tokens a month**.
- **Typical managed Bedrock vs Sonnet 4.5:** ($10,583 + $3,875) ÷ ($4.09 − $0.253) = $14,458 ÷ $3.838 = **3.8 billion**.

**Monthly cost at each volume (10:1 mix)**

| Volume | ≈ Documents | Sonnet 4.5 list | Sonnet 5.5 effective | Haiku 5.5 | 27B FP8, typical | 14B FP8 2×H100, typical | 14B FP8 2×H100, lean | Bedrock per-token, typical | Bedrock per-token, lean |
|---|---|---|---|---|---|---|---|---|---|
| 1B | 45,000 | $4,091 | $3,545 | $136 | $28,168 | $28,168 | $15,921 | $14,711 | $2,464 |
| 5B | 227,000 | $20,455 | $17,727 | $682 | $28,168 | $28,168 | $15,921 | $15,722 | $3,475 |
| 10B | 455,000 | $40,909 | $35,455 | $1,364 | $28,168 | $28,168 | $15,921 | $16,986 | $4,738 |
| 25B | 1.14M | $102,273 | $88,636 | $3,409 | $34,577 (4 GPUs) | $28,168 (2 GPUs) | $15,921 | $20,777 | $8,529 |
| 50B | 2.27M | $204,545 | $177,273 | $6,818 | $44,191 (7) | $31,372 (3) | $19,125 | $27,095 | $14,847 |
| 100B | 4.55M | $409,091 | $354,545 | $13,636 | $73,924 (14) | $40,987 (6) | $28,739 | $39,731 | $27,484 |

**Break-even volume, in billions of tokens a month**

| Scenario | vs Sonnet 4.5 list ($4.09) | vs Sonnet 4.5 batch ($2.05) | vs Sonnet 5.5 effective ($3.55) | vs Sonnet 5.5 nominal ($2.73) | vs Sonnet 5.5 batch effective ($1.77) | vs Haiku 5.5 ($0.136) |
|---|---|---|---|---|---|---|
| (i) 14B FP8, 2×H100, lean | **3.9** | 7.8 | 4.5 | 5.8 | 9.0 | never |
| (i) 14B FP8, 2×H100, typical | **6.9** | 13.8 | 7.9 | 10.3 | 15.9 | never |
| (i) 14B FP8, 1×H100 + failover, lean | 3.1 | 6.2 | 3.6 | 4.7 | 7.2 | never |
| (i) 14B FP8, 1×H100 + failover, typical | 6.1 | 12.2 | 7.0 | 9.2 | 14.1 | never |
| (ii) Bedrock per-token, lean | **0.6** | 1.2 | 0.7 | 0.9 | 1.5 | never |
| (ii) Bedrock per-token, typical | **3.8** | 8.1 | 4.4 | 5.8 | 9.5 | never |
| (ii) Alibaba Qwen3-14B LoRA (Singapore), lean | 0.6 | 1.4 | 0.7 | 1.0 | 1.7 | never |
| (ii) Alibaba Qwen3-14B LoRA (Singapore), typical | 4.0 | 9.0 | 4.7 | 6.3 | 10.9 | never |
| (iii) 27B FP8, 2×H100, lean (reference) | 3.9 | 7.8 | 4.5 | 5.8 | 9.0 | never |
| (iii) 27B FP8, 2×H100, typical (reference) | 6.9 | 13.8 | 7.9 | 10.3 | 17.7 | never |

**Payback on the one-time project: months to repay it from monthly savings (savings exclude amortization; Sonnet 5.5 effective in parentheses)**

| Scenario | 1B/month | 5B/month | 10B/month | 25B/month | 50B/month |
|---|---|---|---|---|---|
| 14B FP8, 2×H100, lean ($33,800) | never | 5.3 (9.2) | 1.3 (1.6) | 0.4 (0.5) | 0.2 (0.2) |
| 14B FP8, 2×H100, typical ($190,500) | never | 66 (never in practice) | 8.2 (10.7) | 2.2 (2.7) | 1.0 (1.2) |
| 14B FP8, 1×H100, typical | never | 31 (57) | 7.2 (9.0) | 2.2 (2.7) | 1.0 (1.2) |
| Bedrock per-token, lean | 9.6 (11.4) | 1.8 (2.1) | 0.9 (1.0) | 0.4 (0.4) | 0.2 (0.2) |
| Bedrock per-token, typical | never | 12.4 (15.1) | 5.5 (6.6) | 2.1 (2.4) | 1.0 (1.2) |
| Alibaba LoRA (Singapore), typical | never | 13.3 (16.4) | 5.8 (7.0) | 2.2 (2.6) | 1.1 (1.3) |
| 27B FP8, 2×H100, typical (reference) | never | 66 (never in practice) | 8.2 (10.7) | 2.4 (2.9) | 1.1 (1.3) |

Four findings come out of these tables.

First, **right-sizing to 14B does not move the break-even at all while two GPUs cover the volume**. The two-replica floor and the people cost are identical. What right-sizing changes is the slope. At 50 billion tokens a month, the 14B needs 3 GPUs against 7 for the 27B: $31,372 against $44,191, an **85% saving vs Sonnet 4.5** list and 82% vs Sonnet 5.5 effective. At 100 billion tokens, the 14B costs $40,987 against $73,924 for the 27B. The token cost on a full GPU, $4.39 ÷ (10,000 × 0.0036) = **$0.122 per million**, is about 33× below Sonnet 4.5. That is consistent with Exowatt's measured 49×.

Second, **managed per-token serving with a lean project is the biggest break-even mover**. It breaks even at about **0.6 billion tokens a month, roughly 26,000 twenty-page documents**, because it removes both the GPU floor and the serving engineer. The caveats are real:

- Alibaba positions its token mode for "low concurrency and latency requirements" and requires a manual application to scale ([Alibaba token mode](https://www.alibabacloud.com/help/en/model-studio/model-deployment-token)).
- Bedrock's per-token price covers its own reinforcement-tuned Qwen3 32B, an older base model ([AWS Bedrock pricing](https://aws.amazon.com/bedrock/pricing/)).
- DeepInfra's rule of base price + 50% would put a Qwen3.8-27B adapter at about $0.61 per million (break-even 4.2 billion typical, 0.6 billion lean), but its supported base models are unverified, and LoRA there runs 50–60% slower ([DeepInfra](https://deepinfra.com/blog/inference-lora)).
- Together has discontinued serverless LoRA altogether ([Together docs](https://docs.together.ai/docs/fine-tuning/lora-vs-full)).

Third, the **retirement of Sonnet 4.5 raises every threshold by about 15%** if the 30% tokenizer inflation applies, and by about 50% if it does not (the nominal $2.73 column). Against Opus-class prices the case is stronger. Against Opus 5.5 at $5.45 per million, the typical two-H100 deployment breaks even at 5.2 billion tokens and lean managed serving at 0.4 billion.

Fourth, **against Haiku 5.5 nothing breaks even**, a point taken up below.

### The accuracy dividend: when the tuned model is more accurate, reviews pay for it

The break-even tables assume accuracy parity. Several of the strongest cases, however, report the tuned model as **more** accurate:

- Exowatt: +0.35 macro-F1 over Opus 4.7.
- EvenUp: +6% match rate.
- Checkr: against its best-prompted GPT-4-with-retrieval baseline, the tuned 7B lifted overall accuracy from about 95.5% to 97.0%. That is about **1.5 points** by my weighting of Checkr's 98% easy / 2% hard split ([Rubrik/Checkr](https://www.rubrik.com/blog/ai/24/how-checkr-streamlines-background-checks-with-fine-tuned-small-language)).

At the same $25 per review, each point of documents that no longer needs a human saves $0.25 per document processed. That is 2.8 times the entire Sonnet 4.5 cost per document.

| Volume | Documents | Token saving, 14B 2×H100 typical vs Sonnet 4.5 | 0.5 points fewer reviews | 1.5 points (Checkr-sized) | 3 points |
|---|---|---|---|---|---|
| 1B | 45,455 | −$24,077 | +$5,682 | +$17,045 | +$34,091 |
| 5B | 227,273 | −$7,713 | +$28,409 | +$85,227 | +$170,455 |
| 10B | 454,545 | +$12,741 | +$56,818 | +$170,455 | +$340,909 |

The review savings can dwarf the token savings:

- At 5 billion tokens a month, the typical self-hosted deployment loses $7,713 on tokens but nets **+$77,514** with a Checkr-sized 1.5-point accuracy gain.
- At 1 billion tokens, a 3-point gain turns a $24,077 monthly loss into a $10,014 gain.

The mirror image is the danger. At 10 billion tokens, being just 0.1 points *worse* than Sonnet costs $11,364 a month, which eats almost all of the $12,741 token saving. This dividend assumes reviews are triggered by errors. In workflows that review every document anyway, the gain shows up as less rework time rather than fewer reviews.

## What done badly looks like

The case against "fine-tune anything" is as well documented as the case for it. That is why the thesis needs the word "properly". Each failure mode below has a measured size.

**Forgetting.** Fine-tuning Qwen3-8B entirely on internal documents raised internal-QA knowledge from 18% to 43% but cut instruction-following from **85% to 45%**. A 70/30 document/chat mix kept 79%, and an added on-policy distillation phase restored 83% ([Thinking Machines](https://thinkingmachines.ai/blog/on-policy-distillation/)).

**Collapse on new data.** On rule-shifted navigation tests, supervised fine-tuning collapsed accuracy from 80.8% to **1.3%**, while RL raised it to 91.8% ([RLHF Book summary of Chu et al.](https://rlhfbook.com/c/15-regularization)). Biomedical fine-tunes often lost to their own base models on unseen cases: OpenBioLLM-8B scored **18%** on JAMA cases against 57% for its base Llama-3-8B ([arXiv 2408.13833](https://arxiv.org/abs/2408.13833)).

**Small models trained on reasoning data.** The same 817–1,000 examples that lifted a 32B model dropped a 1.5B model's MATH500 score from 49.4% to 26.4% ([Hertel](https://tatehertel.com/research/limo)).

**Naive quantization.** A naive 4-bit LoRA merge erased up to **39 points** of the fine-tune ([arXiv 2609.04526](https://arxiv.org/abs/2609.04526)).

**Weak baselines.** Zero-shot comparisons inflate wins, as in LoRA Land ([LoRA Land](https://arxiv.org/abs/2405.00732)), and benchmark contamination inflated scores by up to 16 points ([arXiv 2410.09247](https://arxiv.org/abs/2410.09247)).

**Fine-tuning that simply did not help:**

- Intercom's earlier GPT-3.5 fine-tunes showed no gain over better prompting ([Intercom](https://chainofthought.show/podcast/49-how-intercom-cut-250k-month-by-ditching-gpt-for-qwen/)).
- Exowatt's **13 fine-tuned Qwen3-8B candidates never beat the prompted 8B baseline**. A smaller model with more varied data did ([AWS/Exowatt](https://aws.amazon.com/blogs/machine-learning/exowatt-beats-frontier-models-on-accuracy-with-sagemaker-serverless-model-customization/)).
- A hospital study fine-tuned open models up to 70B parameters, and prompted GPT-4o still won by **4.9–11.2 points**. The authors also judged GPT-4o cheaper ([PMC13322270](https://pmc.ncbi.nlm.nih.gov/articles/PMC13322270/)).
- Rubric-based RL on Qwen3-32B raised HealthBench Hard from 9.46 to 33.17 but lowered MedXpertQA from 22.41 to 17.55 ([KMed-31B](https://arxiv.org/abs/2611.28719)).

**BloombergGPT is the expensive version of all this.** A 50-billion-parameter finance model trained on 1.3 million A100 GPU-hours was beaten by GPT-4 within months, for example 78.03 against 43.41 on ConvFinQA ([arXiv 2305.05862](https://arxiv.org/html/2305.05862)). The contrast with 2026 is the point: today's wins come from adapting a strong open base with a few hundred to a few thousand examples, not from pretraining a specialist from scratch.

## Where the thesis breaks: Haiku 5.5, low volume and open-ended judgment

**Claude's own cheap tier.** Haiku 5.5 costs $0.10 / $0.50, about **$0.136 per million at a 10:1 mix** ($0.177 with the tokenizer adjustment) ([Anthropic pricing](https://docs.anthropic.com/en/docs/about-claude/pricing)). At 10 billion tokens a month that is a $1,364 bill. Every tuned option costs more:

- Bedrock's per-token rate alone, before any fixed cost, would be $2,527.
- A right-sized 14B on a rented H100 costs $0.174 per million at a 70% ceiling, before staff.

**Against Haiku 5.5, no tuned option breaks even on token cost at any volume.** The savings case therefore lives where the cheap tier is not accurate enough. The notes measure no domain accuracy for Haiku 5.5. One clue points the right way: on Exowatt's alarm-triage task, Haiku 4.5 scored 0.519 macro-F1 against 0.911 for the tuned 1.7B ([AWS/Exowatt](https://aws.amazon.com/blogs/machine-learning/exowatt-beats-frontier-models-on-accuracy-with-sagemaker-serverless-model-customization/)). And Sonnet 4.5 itself manages only 44% on MedCode and 64% on MortgageTax ([Vals AI](https://www.vals.ai/models/anthropic_claude-sonnet-4-5-20250929-thinking)). Any honest deployment should still test Haiku 5.5 first.

**Low volume.** A typical $190,500 project self-hosted never pays back at 1 billion tokens a month and takes 66 months at 5 billion. A fine-tune is a perishable asset:

- Qwen ships a new mid-size base every two to four months ([QwenLM](https://github.com/QwenLM/Qwen3.5/blob/main/README.md)).
- Intercom has already switched from Qwen to "Nvidia and Google base models" ([Chain of Thought](https://chainofthought.show/ai-decoded/can-an-open-model-cut-your-ai-costs/)).
- Epoch AI estimates the price of fixed capability falls **about 47% per quarter** ([Epoch AI](https://epoch.ai/publications/the-plunging-price-of-thought)).

Below roughly half a billion tokens a month, even the lean managed route is marginal, and the API should stay.

**Open-ended judgment.** The frontier still leads where answers cannot be checked against a reference:

- Harvey's tuned Kimi matched Opus 4.7 on all-pass but trailed it on mean score, **0.876 against 0.911** ([Fireworks/Harvey LAB](https://fireworks.ai/customers/open-source-ai-agents-harvey-legal-benchmark)).
- RL narrowed MedGemma's long-record gap to 93.6% but did not close it against Gemini 2.5 Pro's 95.4% ([MedGemma report](https://arxiv.org/html/2507.05201)).
- EvenUp says it plainly: "A frontier model is worse at this job and better at everything else" ([EvenUp](https://www.evenuplaw.com/blog/fine-tuned-open-weight-model-billing-extraction/)).

**Privacy is a weak tie-breaker.** Anthropic signs HIPAA business associate agreements for the API, though covered use requires 30-day data retention unless zero retention is authorized ([Claude Help Center](https://support.claude.com/en/articles/8114513-business-associate-agreements-baa-for-commercial-customers)). Self-hosting is mandatory only when policy forbids third-party hardware.

**Frontier models can be tuned too.** Fine-tuned GPT-4o rose from 39.2% to 56.8% on FinanceQA ([arXiv 2501.18062](https://arxiv.org/pdf/2501.18062)). That route is closing, though: OpenAI's fine-tuning is shut to new users ([OpenAI pricing](https://platform.openai.com/docs/pricing)).

## Who is selling which number

Nearly every success figure in this story is self-reported or published by a company that sells the tuning, the hosting or the hardware. Each rests on an assumption a journalist can test.

| Source | Headline | What they sell | Assumption to test |
|---|---|---|---|
| EvenUp (company) | +6% match rate, −50% cost per case | Legal AI services | Baseline model unnamed; "6%" could be points or relative; no absolute numbers |
| AWS (Exowatt) | 49× cheaper than Opus 4.7, F1 0.975 vs 0.625 | SageMaker, Bedrock | Bedrock list prices × measured tokens; not replicated; cloud paraphrases written by Claude |
| Fireworks (Zeta, Harvey, Genspark) | −47% to −94% cost; 94.7% vs 89.3% | Tuning and GPU serving | "GPT-6.1 Sol" unverified; Opus still leads Harvey's mean score |
| Cursor (company) | Composer 2 beats Opus 4.6 on CursorBench | Sells Composer 2 | Its own benchmark; first omitted the Kimi base ([Business Insider](https://www.businessinsider.com/cursor-composer-chinese-model-kimi-moonshot-ai-coding-low-cost-2026-3)) |
| Kinetic Systems (company preprint) | 40% vs 25.7% for Opus 4.6 | Healthcare-admin agents | n=35; a different, cheaper setting than the headline evaluation |
| Intercom (executive on podcast) | ~$250K a month saved | Customer-service AI | Recalled estimate ("I don't remember exactly"); episode sponsored by Galileo |
| Predibase (LoRA Land, Checkr, Convirza) | 224 of 310 beat GPT-4; Checkr $12K → <$800 | Tuning and serving | Zero- or one-shot GPT-4; text-overlap scoring |
| Baseten / NVIDIA (EliseAI, Sully.ai) | −60%, −90% | Hosting, GPUs | Sully.ai disclosed no fine-tune; EliseAI's baseline unnamed |
| Red Hat / NVIDIA | FP8 lossless; NVFP4 ≤1% loss | Quantization tooling, hardware | Tuned pipelines on general benchmarks |
| Spheron | No significant loss on Qwen3.8-27B; 6.9× cheaper | GPU rental | Thinking off; the latency target chosen |
| Thinking Machines | LoRA ≈ full fine-tuning; distillation 9–30× cheaper | LoRA training API | Tested on math and code, not legal or clinical work |
| OpenRouter | Self-hosting "never" beats the cheapest endpoint | API routing | Omits staff, which actually favors self-hosting |
| Menlo Ventures | Open models fell to 11% of enterprise usage | Anthropic investor | Spend data cannot see self-hosted use |
| Pan et al. (academic) | 1.6-month payback vs Claude-4 Sonnet | Independent | 100% utilization, zero staff |
| This report | Break-even 0.6–6.9B tokens/month vs Sonnet 4.5 | — | 10,000 tokens/s, 70% ceiling, 18-month life, accuracy parity |

Sources for rows not linked above: [AWS/Exowatt](https://aws.amazon.com/blogs/machine-learning/exowatt-beats-frontier-models-on-accuracy-with-sagemaker-serverless-model-customization/); [Fireworks/Zeta](https://fireworks.ai/customers/zeta-fine-tuned-nemotron-models-case-study); [Kinetic](https://arxiv.org/html/2604.09937); [Chain of Thought explainer](https://chainofthought.show/ai-decoded/can-an-open-model-cut-your-ai-costs/); [Predibase Checkr PDF](https://21944583.fs1.hubspotusercontent-na2.net/hubfs/21944583/eBooks/Predibase_Case_Study_Checkr.pdf); [NVIDIA/Sully](https://blogs.nvidia.com/blog/inference-open-source-models-blackwell-reduce-cost-per-token/); [NVIDIA NVFP4](https://developer.nvidia.com/blog/introducing-nvfp4-for-efficient-and-accurate-low-precision-inference/); [Menlo Ventures](https://menlovc.com/perspective/2025-the-state-of-generative-ai-in-the-enterprise/).

## Story beats for the series

The strongest on-screen facts are checkable at a single source. Part 1 builds the "it doesn't pay" setup; Part 2 delivers the payoff and its limits.

**Part 1: the untuned model vs the API**

| Beat | On-screen fact | Source |
|---|---|---|
| The market already sells your model | 23 vendors sell Qwen3.8-27B; median $0.19 in / $2.00 out per million tokens | [OpenRouter](https://openrouter.ai/qwen/qwen3.8-27b/providers) |
| Your GPU has to be busy | A rented H100 must average ~54% utilization, around the clock, to match the median vendor | My arithmetic on [GPUStack](https://docs.gpustack.ai/2.3/performance-lab/qwen3-32b/h100/) and [gpucompare](https://gpucompare.com/price-index) |
| Same GPU, wildly different price | $0.21 to $15.25 per million output tokens on identical H100 hardware, depending on load | [arXiv 2606.11690](https://arxiv.org/abs/2606.11690) |
| The lazy open model | Untuned Qwen3 said "no related clause" up to 30% of the time; Claude Sonnet 4: 2.5% | [ContractEval](https://arxiv.org/abs/2508.03080) |
| The coding gap | Vals MedCode: untuned Qwen3.8-27B 28.7% vs Sonnet 4.5 40.6% (setups not documented as identical) | [gradually.ai](https://www.gradually.ai/en/llm-comparison/claude-sonnet-4.5-vs-qwen-3.8-27b/) |
| A company's own words | "Open-weight performance was competitive but didn't beat the frontier baseline" | [EvenUp](https://www.evenuplaw.com/blog/fine-tuned-open-weight-model-billing-extraction/) |
| Cheaper compute, pricier outcome | Self-hosted GLM: 74.9% of commits were fixes vs 45.9% for Claude; total cost $14,051 vs $9,774 | [arXiv 2607.13080](https://arxiv.org/abs/2607.13080) |
| The deadline | Sonnet 4.5 retires from the Claude API on 30 Nov 2026; Sonnet 5.5 costs $2 / $10 | [Anthropic deprecations](https://docs.anthropic.com/en/docs/about-claude/model-deprecations) |

**Part 2: done properly, it pays**

| Beat | On-screen fact | Source |
|---|---|---|
| The cleanest arc | Qwen3-14B: 0.415 untuned → 0.975 tuned vs Opus 4.7's 0.625; $0.60 vs $29.26 per 1,000 answers | [AWS/Exowatt](https://aws.amazon.com/blogs/machine-learning/exowatt-beats-frontier-models-on-accuracy-with-sagemaker-serverless-model-customization/) |
| Legal, a few hundred examples | Tuned Qwen: +6% match rate, half the cost per case, 68% faster, served in FP8 | [EvenUp](https://www.evenuplaw.com/blog/fine-tuned-open-weight-model-billing-extraction/) |
| 100 examples | Healthcare admin: 17.1% → 40.0% vs Opus 4.6's 25.7% (n=35) | [Kinetic](https://arxiv.org/html/2604.09937) |
| Even a coding tool does it | Kimi K2.5 36.0 → Composer 2 61.3 vs Opus 4.6's 58.2 | [Cursor](https://cursor.com/resources/Composer2.pdf) |
| One-eleventh the cost, with a catch | Harvey benchmark: 15/100 vs Opus's 14/100 all-pass at $84 vs $954, but Opus's mean score is higher | [Fireworks/Harvey](https://fireworks.ai/customers/open-source-ai-agents-harvey-legal-benchmark) |
| Beating Sonnet 4.5 directly | A 7B trained on 664 examples beat retrieval-prompted Sonnet 4.5 (tree edit distance 20.49 vs 27.81) | [P4IR](https://arxiv.org/abs/2606.22402) |
| The legal teacher | DeepSeek-R1's 32B student beat o1-mini on AIME (72.6 vs 63.6); R1 is MIT-licensed | [DeepSeek-R1](https://arxiv.org/abs/2501.12948v1) |
| Quantization done right vs wrong | FP8 "effectively lossless" across 500,000 evaluations; a naive 4-bit merge took a fine-tune from 93.7 to 55.6 | [Red Hat](https://aclanthology.org/2025.acl-long.1304.pdf); [arXiv 2609.04526](https://arxiv.org/abs/2609.04526) |
| Where the money goes | GPU training is ~$1,000 of a typical $190,500 project; experts and engineers are the rest | [Fine-tuning cost notes](research_notes/Self%20hosting%20LLMs%20vs%20API%20costs/finetune_costs.md) |
| The payoff number | Lean tune on managed per-token serving breaks even vs Sonnet 4.5 at ~0.6B tokens (~26,000 documents) a month; a self-hosted 14B saves 85% at 50B tokens | This report's arithmetic |
| The honest limit | Haiku 5.5 at ~$0.136 per million is cheaper than every tuned option | [Anthropic pricing](https://docs.anthropic.com/en/docs/about-claude/pricing) |

## Conclusion

The research moves the decision away from hardware. In Part 1, open weights fail to pay because someone else already runs them at higher utilization. In Part 2, they pay because a company adds something no vendor sells: a few hundred to a few thousand checked examples of its own work. The GPU barely features in the payoff. Once a model is right-sized, its rented H100 is about an eighth of the monthly bill. The fine-tuning project, its upkeep and the serving model decide the break-even, which is why a lean project on managed per-token serving breaks even about ten times sooner than a typical self-hosted one. The most persuasive version of the story is therefore not "open models are cheaper". It is "your labeled data is the asset, and the open model is the cheapest place to cash it in."

Sonnet 4.5's retirement also redraws the competition. The real rival to a tuned open model is no longer Sonnet's price but Anthropic's own cheap tier. A tuned model has to beat Haiku 5.5 on accuracy and Sonnet or Opus on cost at the same time. The cases where it clearly does, in fixed-format legal extraction, medical coding, classification and routing, are also the cases where it is *more* accurate, so the review savings outrun the token savings. That is the strongest and most honest form of the thesis, and it is a claim each company can test on its own documents in weeks for a lean budget of around $34,000.

*Method note: this report synthesizes nine research notes:*

- *[API pricing](research_notes/Self%20hosting%20LLMs%20vs%20API%20costs/api_pricing.md)*
- *[self-hosting costs](research_notes/Self%20hosting%20LLMs%20vs%20API%20costs/self_hosting_costs.md)*
- *[break-even case studies](research_notes/Self%20hosting%20LLMs%20vs%20API%20costs/breakeven_case_studies.md)*
- *[fine-tuning accuracy evidence](research_notes/Self%20hosting%20LLMs%20vs%20API%20costs/finetune_accuracy_evidence.md)*
- *[fine-tuning costs](research_notes/Self%20hosting%20LLMs%20vs%20API%20costs/finetune_costs.md)*
- *[fine-tuning success cases](research_notes/Self%20hosting%20LLMs%20vs%20API%20costs/finetune_success_cases.md)*
- *[quantization evidence](research_notes/Self%20hosting%20LLMs%20vs%20API%20costs/quantization_evidence.md)*
- *[post-training playbook](research_notes/Self%20hosting%20LLMs%20vs%20API%20costs/post_training_playbook.md)*
- *[tuned-model serving costs](research_notes/Self%20hosting%20LLMs%20vs%20API%20costs/tuned_model_serving_costs.md)*

*Prices are as of 29–30 November 2026. All break-even, payback and accuracy-dividend tables are my own arithmetic on the stated assumptions. The Vals AI and gradually.ai scores were checked by web search on 29 November 2026 but not re-fetched while writing this report. No measured long-prompt throughput exists for Qwen3.8-27B, so Qwen3-32B is used as its proxy. The Qwen3-14B throughput comes from late-2025 engine versions run at maximum throughput.*
