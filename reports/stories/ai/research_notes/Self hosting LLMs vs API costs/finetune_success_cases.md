# Named real-world cases (2024 – Nov 2026): companies that replaced a proprietary LLM API with a fine-tuned / post-trained open-weight model

Research date: 30 Nov 2026. Companion to `finetune_accuracy_evidence.md` (same folder), which already covers academic studies, Checkr details, distillation terms of service and general counter-evidence; this file does not repeat those except where needed.

Source labels used below:
- **COMPANY** = published by the company that did the work (its blog, paper, or an executive on the record).
- **VENDOR (marketing)** = published by a company that sells the fine-tuning, hosting or GPUs used (Predibase, OpenPipe, Baseten, Fireworks, AWS, NVIDIA). Usually co-signed or quoted by the customer, but never independently audited.
- **PRESS** = independent journalism. **ACADEMIC** = paper/preprint (note: Kinetic and TorchSight are preprints, not peer-reviewed).

## 1. Can the earlier leads be confirmed with primary sources, and what exact numbers do they give?

### Takeaway
Most leads hold up, but several are weaker than the shorthand suggested: EvenUp does **not** name its frontier baseline anywhere public; Sully.ai and Airbnb switched to open models **without any disclosed fine-tuning** (so they do not prove the "fine-tune" part of the thesis); Convirza's production "before" system was mostly older Longformer models, with OpenAI only a benchmark; Intercom's $250K/month is a recalled estimate from its Chief AI Officer on a podcast, not a published figure. Checkr, Intercom, EvenUp, EliseAI, Kinetic and TorchSight remain the strongest.

### Cited Findings

**Table-ready summary of the original leads** (details and URLs in the bullets below; "—" = not disclosed in any source found)

| Company | Domain / task | Before | After (size, method, quantization) | Accuracy before → after | Cost before → after | Latency | Training data | Date | Source type |
|---|---|---|---|---|---|---|---|---|---|
| EvenUp | Legal (personal injury) – medical billing extraction | Unnamed "frontier baseline" | Qwen3.5-397B-A17B, LoRA SFT, FP8 block-wise quant, vision tower removed | Total match rate +6% vs frontier | −50% cost per case | −68% p50 | "a few hundred labeled examples" | 19 Oct 2026 | COMPANY |
| Intercom | Customer service – query canonicalization (RAG pre-step) | GPT-4.1 | Qwen3 14B, post-trained (LoRA early, now full unquantized SFT + RL) | — (passed back-tests + production A/B) | ~"a quarter million dollars a month" → "saved almost all" | — | — | podcast 26 Feb 2026 | COMPANY exec (podcast) |
| Checkr | Background checks (HR/legal) – charge classification, 230 classes | GPT-4 (+RAG) | Llama-3-8B-instruct LoRA (Predibase) | Hard 2%: GPT-4 81.8% → ~90%; Llama-2-7B FT 85.0% | ~$12K/mo → <$800/mo | 15 s → 0.15 s | "thousands of examples" | Sep 2024 | VENDOR blog by Checkr engineer + PRESS (Computerworld) |
| EliseAI | Housing & healthcare front desk – structured JSON extraction | "100B+ parameter" closed APIs | Qwen 4B, SFT + On-Policy Self-Distillation + iterative SFT | 99% on one key feature; "matches or exceeds frontier" | ~−60% | p90 2.2 s → 250 ms | — | 2026 (page undated) | VENDOR (Baseten) |
| Convirza | Call-center analytics – 60+ scoring indicators | Longformer models; OpenAI as comparison | Llama-3-8B + 60 LoRA adapters (Predibase LoRAX) | +8% avg F1 vs OpenAI (model unnamed) | 10× cheaper than OpenAI | sub-second (0.1 s in talk) | "smaller but highly curated" | Nov 2024 | VENDOR (Predibase) |
| Axis | Regulatory/legal intelligence – event processing | GPT-4-Turbo | Mistral 7B fine-tune (OpenPipe) | — ("in some cases outperform GPT-4") | >95% lower per token | — | "as small as a few hundred examples" | 4 Jan 2024 | VENDOR (OpenPipe) |
| Kinetic Systems | Healthcare admin – computer-use agent (insurance/portal workflows) | Claude Opus 4.6 (untuned) | Qwen 3.5 27B, LoRA rank 8, 1 epoch (Tinker API) | Task success: base 17.1%, Opus 4.6 25.7%, tuned 40.0% (n=35) | — | — | 100 trajectories | 14 Apr 2026 | ACADEMIC preprint by the company |
| TorchSight | Security – sensitive-document classification | Claude Sonnet 4, GPT-5, Gemini 2.5 Pro | Qwen 3.5 27B LoRA | Sonnet 4 79.9% → tuned 95.0% (93.8% external set) | — | — | 78,358 samples | May 2026 | ACADEMIC preprint |
| Sully.ai | Healthcare – clinical notes, coding | Unnamed closed models | gpt-oss-120b, **no fine-tune disclosed**, NVFP4 quantization | — | −90% | −65% median | n/a | Feb 2026 | VENDOR (Baseten, NVIDIA) |
| Airbnb | Customer-service agent | OpenAI models | Qwen among 13 models, **no fine-tune disclosed** | — | — ("fast and cheap") | — | n/a | 21 Oct 2025 | PRESS (Bloomberg via Fortune) |

**EvenUp (legal / personal injury) – verified, baseline model not named**
- Blog dated 19 Oct 2026 by Vishwakarma Singh: "A fine-tuned Qwen model improved total match rate by 6% over our frontier baseline, while cutting cost per case by 50% and reducing p50 latency by roughly 68%." "Total match rate" = predicted total billing amount within 1% of ground truth, measured on a holdout set excluded from training. — [EvenUp blog](https://www.evenuplaw.com/blog/fine-tuned-open-weight-model-billing-extraction/)
- Ideal before/after arc stated explicitly: "We started by testing out-of-the-box open-weight models against frontier models on billing extraction. Open-weight performance was competitive but didn't beat the frontier baseline." — [EvenUp blog](https://www.evenuplaw.com/blog/fine-tuned-open-weight-model-billing-extraction/)
- Method: SFT with LoRA on base Qwen3.5-397B-A17B, "a training set of a few hundred labeled examples", trained on NVIDIA B300; picked the lowest-validation-loss checkpoint to avoid overfitting. Serving: removed the vision tower, "quantized the merged model to FP8 using block-wise quantization", served on NVIDIA B200 with SGLang and DFlash, auto-scaling, "usage-based GPU billing with third-party hosting" (host not named). — [EvenUp blog](https://www.evenuplaw.com/blog/fine-tuned-open-weight-model-billing-extraction/)
- Frontier failure modes named: missing quantity multipliers, treating cost estimates as bills, grouping charges under the wrong provider. — [EvenUp blog](https://www.evenuplaw.com/blog/fine-tuned-open-weight-model-billing-extraction/)
- Limits the company states itself: needs a labeled-data pipeline; "task-specific by design… A frontier model is worse at this job and better at everything else"; self-hosting means owning quantization, serving, auto-scaling and utilization. — [EvenUp blog](https://www.evenuplaw.com/blog/fine-tuned-open-weight-model-billing-extraction/)
- Team: led by Vishwakarma Singh, supervised by Haixun Wang, with ~8 further named contributors. — [EvenUp blog](https://www.evenuplaw.com/blog/fine-tuned-open-weight-model-billing-extraction/)
- **Which frontier model?** Not named in the blog, the EvenUp company LinkedIn post, or the posts by Haixun Wang and Saketh Bachu, all dated 19 Oct 2026. Haixun Wang adds: "Billing is one task, and the model is still large. Our ambition: … a much smaller, general-purpose PI model." — [EvenUp LinkedIn](https://www.linkedin.com/posts/evenup_can-a-fine-tuned-open-model-beat-frontier-activity-7518008137451352065-tCYJ); [Haixun Wang LinkedIn](https://www.linkedin.com/posts/haixun_our-fine-tuned-open-model-now-beats-frontier-activity-7518063825888137217-nP7W)
- Scale context: EvenUp has handled over 200,000 personal-injury cases (Oct 2025). — [Fortune, 7 Oct 2025](https://fortune.com/2025/10/07/exclusive-evenup-raises-150-million-series-e-at-2-billion-valuation-as-ai-reshapes-personal-injury-law/)

**Intercom (customer service) – verified from the executive's own words, numbers are estimates**
- Fergal Reid (Intercom Chief AI Officer), Chain of Thought podcast ep. 49, 26 Feb 2026: query summarization/canonicalization ran on "models like GPT-4.1… we're spending a lot of money on that summarization task. I don't remember exactly, but it could have been like a quarter million dollars a month… a 14 billion parameter Qwen 3 model… we were able to… post train that model to do that summarization task… and saved almost all of those, you know, several hundred thousand a month on inference." (around 9:22) — [Chain of Thought episode page/transcript](https://chainofthought.show/podcast/49-how-intercom-cut-250k-month-by-ditching-gpt-for-qwen/); [YouTube](https://www.youtube.com/watch?v=M3jIBplHl1w)
- Before/after process: "we always like to do a production test of a well-prompted but untrained model before we go and then start post-training… the Qwen 3 models performed well on our back test for our simpler tasks." (15:04) The hardest prompt (answering the user) still runs on Claude Sonnet 4, "in the process of moving to Sonnet 4… 5". — [Chain of Thought transcript](https://chainofthought.show/podcast/49-how-intercom-cut-250k-month-by-ditching-gpt-for-qwen/)
- Method/hardware (11:25): standard instance is "one node of… H200"; started with LoRA and Unsloth, now "full supervised fine-tuning, unquantized supervised fine-tuning" plus reinforcement learning with a custom "resolution model" as reward; models served "at scale on AWS". — [Chain of Thought transcript](https://chainofthought.show/podcast/49-how-intercom-cut-250k-month-by-ditching-gpt-for-qwen/)
- Effort: Intercom's AI team grew from 10 to 55 people in about 2.5 years. Update Oct 2026, Reid on LinkedIn: "The important piece is a post training pipeline that works well, not any one base model. We have since switched to Nvidia and Google base models." — [Chain of Thought explainer, updated 6 Nov 2026](https://chainofthought.show/ai-decoded/can-an-open-model-cut-your-ai-costs/)
- Disclosure: the episode was sponsored by Galileo (an AI evaluation company, not Intercom's model vendor). — [Chain of Thought explainer](https://chainofthought.show/ai-decoded/can-an-open-model-cut-your-ai-costs/)

**Checkr (background checks) – verified previously**
- Numbers and sources in `finetune_accuracy_evidence.md` §1: GPT-4 87.8% / 81.8% (easy 98% / hard 2% of records), GPT-4+RAG 95.8% / 79.3%, fine-tuned Llama-2-7B 97.2% / 85.0%, production Llama-3-8B ~90% on the hard 2%; 0.15 s vs 15 s; <$800/month vs ~$12K/month. — [Rubrik/Predibase blog by Checkr engineer](https://www.rubrik.com/blog/ai/24/how-checkr-streamlines-background-checks-with-fine-tuned-small-language); [Computerworld, 30 Sep 2024](https://www.computerworld.com/article/3541362/checkr-ditches-gpt-4-for-a-smaller-genai-model-streamlines-background-checks.html)

**EliseAI (housing + healthcare) – verified, vendor page**
- Default recipe "supervised fine-tuning on Qwen-4B", size chosen by latency budget; harder fields used On-Policy Self-Distillation and iterative SFT from Baseten's applied-research team. Results: "99% accuracy on one of the most important features in the leasing platform"; "250ms p90 latency, down from 2.2 seconds on closed-source APIs"; "~60% reduction in inference costs"; "matching or exceeding models 25x its size on production benchmarks". Before: "100B+ parameter APIs" (not named). Volume: "millions of conversations every month". — [Baseten customer story](https://www.baseten.co/resources/customers/how-eliseai-trains-specialized-models/)
- A voice feature had a 1.3 s latency ceiling that closed models (~2 s) could not meet. Quote from Mario Martone, Head of AI Research: "Nearly every time we found the fine-tuned model made a mistake in production, the root cause was the same: the ground truth data contained the error." — [Baseten customer story](https://www.baseten.co/resources/customers/how-eliseai-trains-specialized-models/)

**Convirza (call analytics) – verified, vendor; "before" was not mainly an API**
- Predibase case study (25 Nov 2024): one Llama-3-8B base with 60+ LoRA adapters; "10x reduction in operational costs, an 8% improvement in F1 scores, and an 80% increase in throughput compared to OpenAI". — [Predibase blog mirror on Plushcap](https://www.plushcap.com/content/predibase/blog/predibase-improving-agent-feedback-with-multi-lora-at-convirza); [Lumiary summary with date](https://lumiary.ai/cases/convirza-llama-3-call-scorecards)
- The production system being replaced was Longformer models costing $500–$1,500 per indicator per month; the OpenAI model used for comparison and the test set are not specified. — [Lumiary](https://lumiary.ai/cases/convirza-llama-3-call-scorecards); [ZenML LLMOps summary of the Convirza talk](https://www.zenml.io/llmops-database/optimizing-call-center-analytics-with-small-language-models-and-multi-adapter-serving)
- Talk version: target was sub-2-second inference, achieved 0.1 s; adapter training under 3 hours vs 9–24+ hours for Longformer. — [ZenML](https://www.zenml.io/llmops-database/optimizing-call-center-analytics-with-small-language-models-and-multi-adapter-serving); [The Deep View webinar notice](https://www.thedeepview.com/newsletter/nov-21-webinar-how-convirza-scaled-small-language-models-for-real-time-call-analytics-without-breaki)

**Axis – verified previously** (OpenPipe, 4 Jan 2024): fine-tuned Mistral 7B, >95% per-token savings vs GPT-4-Turbo, 1M+ events/month, no accuracy numbers. — [OpenPipe](https://openpipe.ai/blog/axis-case-study)

**Kinetic Systems HealthAdminBench (healthcare admin) – verified**
- Qwen-3.5-27B fine-tuned with LoRA (rank 8, one epoch, lr 3.4e-4, via the Tinker API) on trajectories for 100 training tasks; on 35 held-out tasks: 40.0% task success vs 17.1% for base Qwen and 25.7% for Claude Opus 4.6. — [HealthAdminBench, arXiv 2604.09937](https://arxiv.org/html/2604.09937); [Kinetic Systems blog, 14 Apr 2026](https://kineticsystems.ai/blog/healthadminbench-automating-healthcare-administration-with-computer-use-agents)
- Caveat stated by the authors: this experiment used accessibility-tree observations and task-only prompts, "different than those used in the rest of this results section"; in the main setting Claude Opus 4.6 with Anthropic's computer-use tool reached 36.3%. Only relative differences within the fine-tuning section are meaningful, and n=35. The training traces were "self-distillation on golden traces" generated with step-by-step prompts. No cost figures. — [arXiv 2604.09937](https://arxiv.org/html/2604.09937); [Kinetic blog](https://kineticsystems.ai/blog/healthadminbench-automating-healthcare-administration-with-computer-use-agents)

**TorchSight – verified previously**: Qwen 3.5 27B LoRA, 78,358 samples, 95.0% vs Claude Sonnet 4 79.9%; 93.8% on a 500-sample external set; synthetic main benchmark. — [arXiv 2605.20368](https://arxiv.org/pdf/2605.20368)

**Sully.ai (healthcare) – verified, but no fine-tuning of the main model**
- NVIDIA blog, 12 Feb 2026: Sully moved to Baseten's Model API serving "open source models such as gpt-oss-120b" on Blackwell using NVFP4; "inference costs dropped by 90%… while response times improved by 65% for critical workflows like generating medical notes"; 30M+ minutes returned to physicians. — [NVIDIA blog](https://blogs.nvidia.com/blog/inference-open-source-models-blackwell-reduce-cost-per-token/)
- Baseten LinkedIn, 10 Feb 2026: live on HGX B200 "just 2 days after the model's release"; 21× return on agent spend. — [Baseten LinkedIn](https://www.linkedin.com/posts/baseten_continuing-this-week-with-a-case-study-activity-7427034495175798785-5Pn4)
- Only fine-tuning Sully discloses: a "Fine-tuned speculative decoding model that improved acceptance from 2 to 8 tokens" (a speed component, not the answering model). — [Sully.ai API page](https://www.sully.ai/api)

**Airbnb – verified quote, no fine-tuning or numbers**
- Brian Chesky to Bloomberg, 21 Oct 2025: "We're relying a lot on Alibaba's Qwen model. It's very good. It's also fast and cheap… We use OpenAI's latest models, but we typically don't use them that much in production because there are faster and cheaper models." The agent uses 13 models; AI actions cut live-agent need by 15%. — [Fortune/Bloomberg](https://fortune.com/2025/10/21/brian-chesky-openai-tools-not-ready/)
- May 2026, after a US House probe: "We're primarily using a variety of open-source models, including U.S. open-source models." — [Forbes, 21 May 2026](https://www.forbes.com/sites/anishasircar/2026/05/21/airbnb-ceo-brian-chesky-called-chinese-ai-fast-and-cheap-now-congress-wants-answers/)

### Inferences
- For the video's thesis, the cleanest first-party proof points are **EvenUp** (legal, fine-tune + FP8 quantization, explicit "untuned didn't beat frontier, tuned did" arc) and **Intercom** (largest named dollar figure, from the executive). Checkr adds an independent press interview.
- Sully.ai and Airbnb should be presented as "switched to open models for cost", not as fine-tuning wins.
- EvenUp's "6%" could mean 6 percentage points or 6% relative; the blog does not say. Without the baseline name or absolute scores, it should be described as "an unnamed frontier model".

### Gaps
- EvenUp's frontier baseline model, absolute match-rate numbers and dollar cost per case: not published anywhere found.
- Intercom: no accuracy numbers, no hosting cost after migration, no exact date of the switch; the $250K is a recalled estimate ("I don't remember exactly").
- EliseAI page has no visible publication date; the closed-source API used before is not named.
- Convirza's OpenAI comparison model and test set are not disclosed. I did not fetch Predibase's own page (used a mirror and summaries).
- TorchSight and Kinetic publish no cost-per-call comparisons.

## 2. What other strong 2025–2026 named cases exist?

### Takeaway
The strongest new cases are **Exowatt** (AWS, Oct 2026: fine-tuned Qwen3-14B beat Claude Opus 4.7 at ~49× lower cost), **Zeta Global** (Fireworks, Nov 2026: fine-tuned Nemotron 30B beat "GPT-6.1 Sol" on tool routing, 6× faster), **Cursor Composer 2** (Mar 2026: post-trained Kimi K2.5 matches Opus 4.6 on Cursor's benchmark at $0.50/$2.50 per M tokens), and in legal **Harvey** (Fireworks, 2026: post-trained Kimi models roughly double base all-pass rates and match Opus 4.7 all-pass at ~1/11 the cost). In insurance, EXL reports a fine-tuned Llama 3.1-8B beating GPT-4/Claude/Gemini by 30% on its tasks. Almost all are vendor-published.

### Cited Findings

**Additional cases – table-ready**

| Company | Domain / task | Before | After | Accuracy before → after | Cost | Latency | Training data / effort | Date | Source type |
|---|---|---|---|---|---|---|---|---|---|
| Exowatt (cloud) | Energy – market-event classification | Claude Opus 4.7 / Sonnet 4.6 | Qwen3-14B, LoRA SFT (1 epoch, r16), Bedrock Custom Model Import | Macro-F1: base 0.415, Sonnet 4.6 0.538, Opus 4.7 0.625, tuned 0.975 | $29.26 (Opus) vs $0.60 per 1,000 answers | ~4 s | 22,000 train rows → 86,281 with paraphrases; 23 jobs, ~155 h, 6 days | 27 Oct 2026 | VENDOR (AWS) co-written with Exowatt |
| Exowatt (edge) | Energy – alarm triage | Claude Opus 4.7 / Sonnet 4.6 / Haiku 4.5 | Qwen3-1.7B, LoRA SFT, 8-bit GGUF on CPU | Opus 0.680, Sonnet 0.698 → tuned 0.911 macro-F1 | ~$22 (Opus) vs $0 metered per 1,000 | offline | 2,522 examples; ~32 min, $20–25 training | 27 Oct 2026 | VENDOR (AWS) |
| Zeta Global | Marketing analytics – tool routing + report summaries | "GPT-6.1 Sol" (strongest closed model tested) | Nemotron 3.5 Lightning 30B-A3B and Nemotron Nano 8B, managed SFT | Routing: base 61.3% → 94.7% vs GPT-6.1 Sol 89.3% (475 cases) | −47% (30B) / −72% (8B) per routing request; −94% per summary | 0.33 s vs 2.08 s median | cleaned production traces; filtered frontier outputs for summaries | 3 Nov 2026 | VENDOR (Fireworks) |
| Cursor (Composer 2) | Software engineering agent | Users' frontier API choices | Kimi K2.5 (1.04T / 32B active) + continued pretraining + large-scale RL | CursorBench: Kimi K2.5 36.0 → 61.3; Opus 4.6 High 58.2; GPT-5.4 63.9 | $0.50 / $2.50 per M tokens | — | large-scale RL on real Cursor sessions | 19 Mar 2026 | COMPANY |
| Harvey (Tenet) | Legal – long-horizon agent work | Base Kimi K3 | Kimi K3 + async RL (Fireworks) | LAB all-pass 10.8% → 19.7% | $5.62 → $5.92 per task | — | tens of thousands of rollouts per checkpoint | 26 Aug 2026 | VENDOR (Fireworks) with Harvey |
| Harvey LAB experiment | Legal – Legal Agent Benchmark (100 tasks) | Claude Opus 4.7 | Kimi K2.6 SFT on passing LAB trajectories | All-pass: Opus 14/100 vs SFT Kimi 15/100; mean score Opus 0.911 vs SFT 0.876 | Opus $954 vs SFT Kimi $84 per 100-task run | — | — | 3 Jun 2026 | VENDOR (Fireworks) |
| EXL | Insurance – claims/medical-record summarization, Q&A, tag extraction | GPT-4, Claude 3.5 Sonnet, Gemini 1.5 Pro | Llama 3.1-8B-instruct, LoRA SFT (NVIDIA NeMo/NIM) | "30% improvement in accuracy" in internal studies | — | — | >14,000 claims per task; 500 for negotiation guidance | press release (date not captured) | COMPANY + NVIDIA partnership |
| Genspark | Deep-research agent | Unnamed frontier closed model | Kimi K2 + reinforcement fine-tuning (Fireworks) | "12% higher quality and 33% more tool calls" | −50% | — | — | not captured | VENDOR (Fireworks) |

**Exowatt (AWS, 27 Oct 2026)** — best documented arc in the set
- "The team first tried Qwen3-8B with prompting and guardrails, which plateaued below the target (0.735 macro-F1)." Base Qwen3-1.7B "failed the validity gate"; the fine-tuned Qwen3-1.7B reached 0.911 macro-F1 on 320 test cases vs Claude Sonnet 4.6 0.698, Opus 4.7 0.680, Haiku 4.5 0.519. — [AWS ML blog](https://aws.amazon.com/blogs/machine-learning/exowatt-beats-frontier-models-on-accuracy-with-sagemaker-serverless-model-customization/)
- Edge model: "Quantized to 8 bits (about 1.71 GiB), the model runs offline in a 6 GiB llama.cpp pod on the site's existing CPU server." Training "about 32 minutes… for roughly $20–$25"; data 2,522 examples (684 verified decisions + 1,838 paraphrases generated by Qwen3-235B for about $3.72); one fault family held out entirely. — [AWS ML blog](https://aws.amazon.com/blogs/machine-learning/exowatt-beats-frontier-models-on-accuracy-with-sagemaker-serverless-model-customization/)
- Cloud model (Qwen3-14B): macro-F1 base 0.415 → 0.975 (event accuracy 0.983, valid JSON 1.000) vs Claude Opus 4.7 0.625 and Sonnet 4.6 0.538; "+0.35 macro-F1 over Claude Opus 4.7 (95 percent confidence interval 0.324 to 0.371) at about 49× lower cost per 1,000 answers ($0.60 compared to $29.26)"; 0.968 on a second, later test set; hosted at $6.86/hour only while active. Costs are "Amazon Bedrock list prices times measured tokens per answer". — [AWS ML blog](https://aws.amazon.com/blogs/machine-learning/exowatt-beats-frontier-models-on-accuracy-with-sagemaker-serverless-model-customization/)
- Training data for the cloud model is public ERCOT market data, rule-labeled; paraphrases written by Claude Sonnet 4.6. Six days "from initial plan to a champion model serving", nine days experimentation-to-production overall. — [AWS ML blog](https://aws.amazon.com/blogs/machine-learning/exowatt-beats-frontier-models-on-accuracy-with-sagemaker-serverless-model-customization/)

**Zeta Global (Fireworks, 3 Nov 2026)**
- SFT took Nemotron Nano 8B from 45.9% to 92.8% exact tool selection and Nemotron 3.5 Lightning 30B-A3B from 61.3% to 94.7%, vs 89.26% for "GPT-6.1 Sol, the strongest closed model tested", over 475 benchmark cases; median 0.33 s vs 2.08 s; "Lightning 30B costs 47% less per request than GPT-6.1 Sol and Nano 8B costs 72% less" at 1 request/second on dedicated GPUs; summaries "at 94% lower cost per request"; end-to-end production answer correctness +12.3%. Untuned general open models (Kimi K3 Fast 87.58%, GLM 5.3 Flash 87.16%) scored below the closed model. — [Fireworks customer story](https://fireworks.ai/customers/zeta-fine-tuned-nemotron-models-case-study)

**Cursor Composer 2 (19 Mar 2026)**
- Base model "Kimi K2.5, a 1.04T parameter / 32B active parameter Mixture-of-Experts model", extended with continued pretraining (trained in MXFP8 on NVIDIA B300s) and large-scale reinforcement learning. CursorBench-3 scores: Composer 2 61.3, Kimi K2.5 (base) 36.0, Claude Opus 4.6 High 58.2, GPT-5.4 63.9, GPT-5.3 Codex 59.1. SWE-bench Multilingual: Composer 2 73.7 vs Opus 4.6 75.8/77.8. — [Composer 2 technical report](https://cursor.com/resources/Composer2.pdf)
- Price: "$0.50/M input and $2.50/M output tokens"; fast variant $1.50/$7.50. — [Cursor blog](https://cursor.com/blog/composer-2)
- Cursor initially did not mention the Kimi base; co-founder Aman Sanger: "It was a miss to not mention the Kimi base in our blog from the start." — [Business Insider, Mar 2026](https://www.businessinsider.com/cursor-composer-chinese-model-kimi-moonshot-ai-coding-low-cost-2026-3)

**Harvey (legal)**
- Tenet (26 Aug 2026): Kimi K3 post-trained with asynchronous RL; LAB all-pass 19.7% vs 10.8% for base Kimi K3, LAB Contracts 11.3% vs 9.3%; Mercor Apex Agents (Corporate Law) 58.8% → 74.0%; Crosby Redline Bench 49.3% → 55.5% (neither in training); "no significant regression" on LegalBench, CUAD, MAUD; $5.92 vs $5.62 per LAB task; "state-of-the-art performance on LAB Contracts and places second on LAB." — [Fireworks / Harvey](https://fireworks.ai/customers/harvey-tenet-kimi-k3-post-training)
- LAB experiment (3 Jun 2026): SFT of Kimi K2.6 on passing trajectories moved all-pass 11/100 → 15/100 (mean 0.863 → 0.876) at $84 vs $75; RFT raised mean to 0.886. Claude Opus 4.7: 14/100 all-pass, mean 0.911, $954. GLM 5.1 worker calling Opus 4.7 as advisor: 18/100 at $368. — [Fireworks / Harvey LAB](https://fireworks.ai/customers/open-source-ai-agents-harvey-legal-benchmark)
- Earlier context (Apr 2024): Harvey's first custom model was built with OpenAI on proprietary GPT (see companion file). — [OpenAI](https://openai.com/index/harvey/)

**EXL Insurance LLM (insurance)**
- Press release: "In internal studies, the EXL Insurance LLM achieved a 30% improvement in accuracy on insurance tasks, surpassing top pre-trained models, such as OpenAI GPT4, Claude and Gemini"; built with NVIDIA AI Enterprise; tasks: claims reconciliation, data extraction, Q&A, chronology summarization. — [EXL press release](https://ir.exlservice.com/news-releases/news-release-details/exl-launches-specialized-insurance-large-language-model-llm)
- White paper: base Llama 3.1-8B-instruct, LoRA SFT; >14,000 claims for most tasks, 500 for negotiation guidance; compared against Claude 3.5 Sonnet ("robust performance in the existing processes within EXL"), Llama 3.1 70B, Gemini 1.5 Pro, OpenAI o1; metrics BLEU/ROUGE/BERTScore/METEOR plus SME review; claims review "used to take days… reduced the time to mere hours". — [EXL white paper](https://www.exlservice.com/insights/white-paper/ai-powered-insurance-workflows-operationalizing-llms-with-exl-insurance-llm)

**Genspark (Fireworks)**: "used Fireworks RFT on Kimi K2 to beat a frontier closed model with 12% higher quality and 33% more tool calls, at half the cost." Only the summary snippet was retrieved. — [Fireworks customer story](https://fireworks.ai/customers/genspark-deep-research-agent-rft)

**Other relevant data points (weaker or partial)**
- Salesforce (AWS, 3 Dec 2025): reinforcement fine-tuning on Bedrock showed "up to 73% improvement over base model in accuracy for our specific business requirements" — no comparison to an API, no cost. — [About Amazon](https://www.aboutamazon.com/news/aws/amazon-sagemaker-ai-amazon-bedrock-aws-ai-agents)
- Unnamed DACH insurance group (consultancy case study): **untuned** Qwen3-32B with tuned retrieval, 600-task blind expert eval: 93.4% accepted vs 94.6% for an unnamed frontier API; citation faithfulness 97.1% vs 94.8%; ~€10,900/month API vs ~€1,030/month running cost + €38,500 capex; 42,000 requests/day. Client not named; vendor marketing. — [Valletta Software](https://vallettasoftware.com/success-stories/story/on-prem-llm-insurance-group-dach)

### Inferences
- The 2026 cases show the pattern moving up in model size: from 7–8B LoRA fine-tunes (2024: Checkr, Axis, Convirza) to post-training 27B–1T-parameter open models (Kinetic, EvenUp, Cursor, Harvey). The savings now come from both a smaller/cheaper model and owning serving (FP8/NVFP4 quantization, dedicated GPUs).
- Harvey LAB is the most honest legal data point: fine-tuned Kimi matched Opus 4.7 on the strict all-pass metric at ~1/11 the cost, but Opus still had the higher mean score.

### Gaps
- Not searched or nothing found within the budget for: Abridge, Hippocratic AI, Nubank, Ramp, Mercor (as a customer), Shopify, DoorDash, Uber, Thomson Reuters, LexisNexis, Robin AI, Spellbook, Indian/Middle East enterprises, Together AI, Modal, Google Vertex tuning, Mistral enterprise fine-tunes.
- A secondary "index" lists Pinterest ("similar task quality at <10% cost" with fine-tuned open models), Boosted.ai (finance-tuned smaller model, 90% lower cost), Dropbox, Ito and CarbonTrail; I did not verify their primary sources. — [Conscious Engines index](https://consciousengines.com/blog/frontier-model-downshift-index)
- EXL press-release date and any cost figure were not captured; the search synthesis mentioned "30% cost reduction" but I did not find it in the source text, so it is not reported.
- "GPT-6.1 Sol" (Zeta) is quoted as named by Fireworks; I did not independently check that model's identity or pricing.
- A consultancy case (CipherSense, unnamed fintech) and an "Applied Crew" blog reported similar numbers but name no client; excluded.

## 3. Which cases explicitly tried an UNTUNED open model first, found it worse, then fine-tuned to beat the API?

### Takeaway
Five named cases document this arc with numbers or explicit statements: **EvenUp**, **Exowatt**, **Kinetic Systems**, **Zeta Global** and **Cursor**. Intercom describes the same process (production test of an untrained model, then post-training) but gives no numbers.

### Cited Findings
- **EvenUp**: untuned open models "competitive but didn't beat the frontier baseline"; fine-tuned Qwen3.5-397B then beat it by 6% on total match rate at half the cost. — [EvenUp blog](https://www.evenuplaw.com/blog/fine-tuned-open-weight-model-billing-extraction/)
- **Exowatt**: prompted Qwen3-8B plateaued at 0.735 macro-F1; base Qwen3-14B scored 0.415 vs Opus 4.7 0.625; fine-tuned Qwen3-14B 0.975. Base Qwen3-1.7B failed validity; tuned 0.911 vs Sonnet 4.6 0.698. — [AWS ML blog](https://aws.amazon.com/blogs/machine-learning/exowatt-beats-frontier-models-on-accuracy-with-sagemaker-serverless-model-customization/)
- **Kinetic Systems**: base Qwen 3.5 27B 17.1% < Claude Opus 4.6 25.7% < fine-tuned Qwen 40.0% task success (n=35). — [arXiv 2604.09937](https://arxiv.org/html/2604.09937)
- **Zeta Global**: base Nemotron 30B 61.3% < GPT-6.1 Sol 89.3% < fine-tuned 94.7% on tool routing. — [Fireworks](https://fireworks.ai/customers/zeta-fine-tuned-nemotron-models-case-study)
- **Cursor**: base Kimi K2.5 36.0 < Opus 4.6 High 58.2 < Composer 2 61.3 on CursorBench. — [Composer 2 technical report](https://cursor.com/resources/Composer2.pdf)
- **Harvey LAB**: base Kimi K2.6 11/100 all-pass < Opus 4.7 14/100 ≤ SFT Kimi K2.6 15/100. — [Fireworks / Harvey](https://fireworks.ai/customers/open-source-ai-agents-harvey-legal-benchmark)
- **Intercom**: "we always like to do a production test of a well-prompted but untrained model before we go and then start post-training." — [Chain of Thought transcript, 15:04](https://chainofthought.show/podcast/49-how-intercom-cut-250k-month-by-ditching-gpt-for-qwen/)

### Inferences
- These cases directly support the first half of the thesis ("untuned open model usually is not better") and the second half ("post-trained, it beats the API at lower cost"). EvenUp and Exowatt also include quantization (FP8; 8-bit GGUF), covering the "quantize properly" part.
- Every arc is measured on the company's own task-specific test set, which the fine-tuned model's training data resembles. That is the realistic production comparison, but it flatters the fine-tune versus a prompted frontier model.

### Gaps
- No case found that compares the fine-tuned open model against a **fine-tuned** frontier model on the same task.

## 4. Is there independent (non-vendor) evidence that supports these savings?

### Takeaway
Very little. Independent press confirms Checkr's numbers via interview and confirms the existence (not the economics) of Airbnb's and Cursor's open-model use. Everything else is first-party or vendor-published; the academic preprints (TorchSight, Kinetic) support accuracy but not cost.

### Cited Findings
- Computerworld interviewed Checkr directly (30 Sep 2024) on the GPT-4 → fine-tuned Llama switch. — [Computerworld](https://www.computerworld.com/article/3541362/checkr-ditches-gpt-4-for-a-smaller-genai-model-streamlines-background-checks.html)
- Bloomberg interview (via Fortune, 21 Oct 2025) for Airbnb's reliance on Qwen. — [Fortune](https://fortune.com/2025/10/21/brian-chesky-openai-tools-not-ready/)
- Business Insider (Mar 2026) on Cursor's Kimi K2.5 base. — [Business Insider](https://www.businessinsider.com/cursor-composer-chinese-model-kimi-moonshot-ai-coding-low-cost-2026-3)
- Outlets covering Exowatt flag that "These figures come from the companies' own evaluation, which has not been independently replicated." — [Global Tech News Desk](https://www.globaltechnewsdesk.com/2026/10/exowatt-says-fine-tuned-17b-qwen-model.html)
- Academic accuracy evidence (MedSlice, Strata clinical extraction, LoRA Land etc.) is in `finetune_accuracy_evidence.md`.

### Inferences
- The video can honestly say the savings pattern is reported consistently across many companies and vendors, but that none of the dollar figures has been independently audited.

### Gaps
- No independent audit or replication of any company's cost-savings figure was found.

## 5. Counter-evidence: cases where fine-tuning failed, underperformed or was abandoned

### Takeaway
Fine-tuning is not automatic: Intercom's earlier fine-tunes of GPT-3.5 showed no gain over better prompting, Exowatt's 13 fine-tuned 8B candidates never beat a prompted baseline, Opus 4.7 still leads Harvey's benchmark on mean score, and base models go stale (Intercom has already switched off Qwen).

### Cited Findings
- Intercom (2:27): "We fine-tuned models like in the GPT 3.5 turbo series, and we did A-B tests and production of those, but we just didn't see the improvement overall versus… getting better and prompting them." They decided not to train their own models for a long period. — [Chain of Thought transcript](https://chainofthought.show/podcast/49-how-intercom-cut-250k-month-by-ditching-gpt-for-qwen/)
- Exowatt: "Thirteen fine-tuned Qwen3-8B candidates across 12 dataset versions never beat the prompted 8B baseline. The smaller model with more varied data did." Training the 684 original rows for 11 epochs reached only 0.879 vs 0.911 with more varied data. — [AWS ML blog](https://aws.amazon.com/blogs/machine-learning/exowatt-beats-frontier-models-on-accuracy-with-sagemaker-serverless-model-customization/)
- Harvey LAB: Claude Opus 4.7 mean score 0.911 vs 0.876 (SFT) and 0.886 (RFT) for Kimi K2.6. — [Fireworks / Harvey LAB](https://fireworks.ai/customers/open-source-ai-agents-harvey-legal-benchmark)
- Kinetic: in the main evaluation setting, Claude Opus 4.6 with Anthropic's computer-use tool reached 36.3%; the fine-tuned model was only tested in a cheaper, different setting. — [arXiv 2604.09937](https://arxiv.org/html/2604.09937)
- Intercom switched from Qwen to "Nvidia and Google base models" by Oct 2026; base models are a perishable choice. — [Chain of Thought explainer](https://chainofthought.show/ai-decoded/can-an-open-model-cut-your-ai-costs/)
- EvenUp's own stated limits: needs a labeled-data pipeline, works only for one task, and self-hosting means owning the infrastructure. — [EvenUp blog](https://www.evenuplaw.com/blog/fine-tuned-open-weight-model-billing-extraction/)
- Hospital study (Sep 2025): QLoRA-tuned open models up to Llama 3.1 70B still trailed prompted GPT-4o by 4.9–11.2 points, and GPT-4o was judged cheaper (details in companion file). — [PMC13322270](https://pmc.ncbi.nlm.nih.gov/articles/PMC13322270/)
- Unverified, secondary: Ito's move from GPT-5.3-codex to MiniMax M3 cut median model cost per run 55% but raised the terminal failure rate from 2.4% to 4.5%. — [Conscious Engines index](https://consciousengines.com/blog/frontier-model-downshift-index)

### Inferences
- Success depends on data quality and variety more than on model size or epochs (Exowatt, EliseAI's "the data" quote), and on a task narrow enough to measure.

### Gaps
- No named company found that publicly abandoned a fine-tuned open model in production and returned to a frontier API in 2025–2026.
