# The Full Cost of Fine-Tuning a 4B–32B Open-Weight LLM for a Domain Task (as of November 2026)

Scope: the one-time and recurring cost of the fine-tuning itself (data, compute, managed services, RL, evaluation, people, retraining). Hosting the tuned model at production scale and whether fine-tuning works are covered by other researchers; hosting fees are only mentioned where they are bundled with a fine-tuning service.

Model naming note: as of November 2026 the current open Qwen mid-size models are Qwen3.5-27B / 35B-A3B (Feb 2026), Qwen3.6-27B / 35B-A3B (Apr 2026) and Qwen3.8-27B (Aug 2026); small models are Qwen3.5-4B / 9B. Google's current mid-size open models on provider price lists are Gemma 4 26B-A4B and Gemma 4 31B. Several provider price lists still quote the older Qwen3 32B / Qwen3 4B.

Scenario assumptions used for all arithmetic below (these are mine, not sourced):
- Scenario A (low): 10,000 examples × 1,500 tokens × 3 epochs = 45M billed training tokens.
- Scenario B (typical): 10,000 examples × 3,000 tokens (a contract/record excerpt plus answer) × 3 epochs = 90M billed training tokens.
- Scenario C (high): 100,000 examples × 3,000 tokens × 3 epochs = 900M billed training tokens.

---

## 1. Data costs: expert labeling, synthetic generation, cleaning, PII/PHI de-identification

### Takeaway
Data is the most expensive part of fine-tuning. Domain experts who write or check training examples cost $55–$150/hour for lawyers and $60–$170/hour for clinicians (oncologists up to $350–$450) in contractor pay alone, and a vendor typically adds roughly 30–60% on top. Generating 10,000 synthetic examples with Claude Sonnet 4.5 costs only about $200–$600 in API fees, and machine de-identification of 10,000 medical records costs about $1,200. The real expense is the expert hours spent checking that data.

### Cited Findings
**Expert annotator rates (contractor pay, late 2026)**
- Mercor lists legal roles for AI training at $55–$150+/hour. US Contract Attorney (Transactional, In-House, Litigation) roles pay $100–$120/hour, Federal Litigation $110–$125/hour, Legal Expert (J.D./LL.B.) $100–$150/hour, Legal Domain Expert for AI Training & Evaluation $60–$100/hour, and Compliance & Risk Specialist $60–$80/hour. Transactional/corporate legal experts get $100–$150/hour versus $55–$135/hour for generalist legal projects. — [Mercor lawyers page](https://www.mercor.com/experts/lawyers/)
- Mercor lists a General Surgeon role at $200/hour. — [Mercor experts](https://www.mercor.com/experts/)
- Surge AI's consultant programs (read Nov 23, 2026): the Legal Consultant program starts at $55/hour (20 hrs/week for 3 months, 5–10 years in law), and the Healthcare Consultant program (coders, CDI, nurses, pharmacists) starts at $60/hour. The Finance and Accounting programs also start at $60/hour. DataAnnotation, named in a court complaint as a Surge Labs business, pays its Professional track (licensed law, finance, medicine) from $40–$125+/hour. — [aitrainingpay.com Surge guide](https://www.aitrainingpay.com/guides/surge-ai-jobs)
- Across 1,184 advertised rates on 39 platforms, law/medicine/finance roles have a median of $80/hour, with a typical band of $45–$150. Rate-card ceilings are Mercor up to $350/hour (physician), micro1 up to $400/hour (attorney), and Surge's expert openings $200–$400/hour. The real hourly rate on task-based platforms is 20–30% below the advertised rate once unpaid time is counted. — [AITraining.jobs domain-expert page](https://aitraining.jobs/roles/domain-expert)
- Built In reported (Nov 2025, older) that Mercor primary-care physician roles paid $130–$170/hour, and Mercor lists an oncologist role at $350–$450/hour. Bloomberg Law reported on Oct 16, 2026 that average Mercor pay reached $110/hour, with civil-rights attorneys at $400/hour. Mercor's homepage shows a $93 average contracted rate. — [REVERB data annotation pricing](https://reverbico.com/blog/data-annotation-pricing/)

**Vendor (buyer-side) pricing and markup**
- The rates above are what contributors are paid, not what buyers pay. TechCrunch (Sept 2025) reported that Mercor charges customers an hourly finder's fee and matching rate on top of contractor pay. Prolific adds a platform fee that is usually 42.8% for corporate customers. iMerit on AWS Marketplace lists $6.12/hour for its standard (offshore) workforce and $28.80/hour for its US-based workforce. Labelbox shows $8/hour and "starting at $10/hour" labeling rates. An unnamed AI lab estimates expert annotators cost 20–40× generic crowd workers. — [REVERB](https://reverbico.com/blog/data-annotation-pricing/)
- Scale AI publishes no unit rate (first 1,000 labeling units free, then pay as you go). Labelbox, Appen, iMerit and Surge pricing pages could not be read by automated tools. — [BotGigs](https://botgigs.com/blog/data-annotation-companies)
- One vendor-comparison site estimates Scale AI expert/STEM SOWs at $75–$195/hour with a $100K+ typical annual commitment and a ~48–62% estimated take rate. It puts Labelbox (Alignerr) at $25K–$75K/year platform plus $50–$150/hour labor (~30–38% take), iMerit domain pods at $22–$65/hour (~38–46% take), and Centaur Labs MD/JD consensus at $14–$65 per case. **Low-reliability source: these are the site's own estimates, not published vendor prices.** — [bestaidatavendors.com](https://bestaidatavendors.com/)
- Another blog puts Scale AI's typical annual minimum at $50K–$150K+ and Labelbox at $15K–$60K+. **This is a vendor blog and the figures are unverified.** — [Dserve AI](https://dserveai.com/blog/data-labeling-pricing-guide-scale-ai-labelbox-snorkel-in-house-costs-2026)

**How much labeled data is needed (this sets the labeling bill)**
- Lawma (2025): "A few hundred to a thousand labeled examples are usually enough" for small fine-tuned open models to beat GPT-4.5 and Claude 3.7 Sonnet on legal annotation tasks. — [Lawma abstract](https://searcharxiv.org/abs/2407.16615)
- Kinetic Systems fine-tuned Qwen 3.5 27B on only 100 healthcare-admin task trajectories, which raised task success from 17.1% to 40%, versus 25.7% for Claude Opus 4.6. — [HealthAdminBench (arXiv 2604.09937)](https://www.arxiv.org/pdf/2604.09937)
- FermiSense used 1,000 labeled examples for a GRPO fine-tune. — [Developers Digest](https://www.developersdigest.tech/blog/500-dollar-rl-fine-tune-beats-frontier-models)
- A November 2026 analysis advises skipping fine-tuning "if you lack a few thousand labeled examples and a held-out eval set". — [beri.net](https://www.beri.net/article/fine-tuning-pricing-openai-azure-bedrock-vertex-hosting-fee-monthly-cost-2026)

**Synthetic data generation (frontier-model API prices)**
- Claude Sonnet 4.5 is now listed under "Legacy models" at $3/MTok input and $15/MTok output (cache read $0.30, cache write $3.75). Sonnet 4.6 is the same price. Sonnet 5 is listed at $2/$10. Anthropic offers a Batch tier, but the page did not show a Batch discount figure. — [Anthropic pricing](https://www.anthropic.com/pricing)
- Cheap open "teacher" models on Together AI include Qwen3.8 Flash at $0.15 input / $0.47 output per 1M tokens, and DeepSeek V4.1 Flash at $0.30 / $1.20. — [Together AI pricing](https://www.together.ai/pricing)

**PHI de-identification**
- Amazon Comprehend Medical DetectPHI costs $0.0014 per 100-character unit for the first 1M units/month, $0.0005 for the next 1M, and $0.00025 beyond 2M, with a 1-unit minimum per request. The free tier is 85,000 units in the first month. — [AWS Comprehend Medical pricing](https://aws.amazon.com/comprehend/medical/pricing/); tier figures from [issoh.co.jp (Nov 2026)](https://www.issoh.co.jp/tech/details/15924/) and [LiteLLM docs](https://docs.litellm.ai/docs/pass_through/comprehend_medical)
- Worked example: 10,000 charts × 5 pages × 1,700 characters = 850,000 units, so DetectPHI costs $1,190/month (without free tier). Running the same volume through entity extraction (NERe) costs $8,500. DetectPHI only flags candidate identifiers and does not guarantee anonymization. Its categories do not map 1:1 to the 18 Safe Harbor identifiers, so the source advises human review and legal sign-off. — [issoh.co.jp](https://www.issoh.co.jp/tech/details/15924/)
- AWS's own page says DetectPHI "finds and tags the 18 specified PHI fields according to Safe Harbor". **This contradicts the issoh.co.jp claim above; the two sources disagree.** — [AWS](https://aws.amazon.com/comprehend/medical/pricing/)

### Inferences
**Synthetic generation cost for 10K examples (my arithmetic):**
- Sonnet 4.5, typical. Each example is 3,000 input tokens (document plus instructions) and 800 output tokens: 3,000 × $3/1M = $0.009, plus 800 × $15/1M = $0.012, so **$0.021 per example, or $210 per 10K**. Generating 3× and filtering down to 10K keepers costs **$630**.
- Sonnet 4.5, high (long contracts). Each example is 10,000 input and 2,000 output tokens: $0.03 + $0.03 = **$0.06 per example, or $600 per 10K and $6,000 per 100K**. With 3× oversampling for 100K keepers, about **$18,000**.
- Open teacher, low (Qwen3.8 Flash on Together). 3,000 × $0.15/1M + 800 × $0.47/1M = $0.00083 per example, so **about $8 per 10K**.

**Human expert labeling or verification (assumptions: minutes per example, rate, markup):**
- Low: 1,000 gold examples × 10 min = 167 hours × $60/hour, contracted directly with no markup = **$10,000**.
- Typical: 2,000 examples expert-written or corrected (the rest synthetic) × 15 min = 500 hours × $100/hour = $50,000, plus a 40% vendor take = **$70,000**.
- High: 10,000 examples fully expert-labeled × 20 min = 3,333 hours × $150/hour = $500,000, plus a 50% vendor take = **$750,000**.

**De-identification:**
- 10K records: about **$1,190** (machine pass).
- 100K records: 8.5M units, priced as 1M × $0.0014 = $1,400, plus 1M × $0.0005 = $500, plus 6.5M × $0.00025 = $1,625, for **$3,525**.
- Human spot-check of a 5% sample (500 records × 5 min ≈ 42 hours × $60): about **$2,500**.
- Legal contracts and loan files need PII redaction rather than PHI. No priced source was found for that; the cost is likely similar or lower.

Data cleaning and formatting is mostly engineer time; it is counted under People (section 6).

### Gaps
- No published buyer-side price list exists from Scale AI, Surge, Labelbox or iMerit for expert legal or medical text annotation. All of them sell by quote. The markup figures come from estimates on secondary sites.
- No source gives measured minutes per example for expert review of contract-analysis or medical-summary training data. My 10–20 minute assumption needs validation.
- I could not confirm Anthropic's Batch API discount percentage from the live page, so I did not apply it.
- Not checked: whether Anthropic's commercial terms restrict using Claude outputs to train a competing model. A journalist should check this before presenting "generate data with Claude" as an option.
- No priced source found for open-source or legal-document PII redaction tools.

---

## 2. Compute costs: GPU-hours for LoRA/QLoRA vs full fine-tuning (4B and ~30B), self-run

### Takeaway
On self-rented GPUs, compute is cheap. A LoRA/QLoRA run on a ~30B model over 10K examples takes roughly 3–21 H100-hours ($40–$170). A real reported run (Qwen3-32B, 60K examples, 3 epochs) used 20.8 H200-hours (about $125 at Together's on-demand rate). A 4B model costs only single-digit to low tens of dollars. Full fine-tuning a 32B model needs at least 8× 80GB GPUs just to fit in memory.

### Cited Findings
- **Real run:** Qwen3-32B with LoRA (134M trainable parameters) on Salesforce xLAM, 60,000 examples, 3 epochs, on 16× H200 (2 nodes, InfiniBand), using DDP rather than FSDP. It took about 78 minutes with 94–100% GPU utilization and produced a 537 MB adapter. Function-call validity went from 3/20 (base) to 16/20 (tuned). (TensorSpace, June 17, 2026) — [TensorSpace](https://tensorspace.net/blog/fine-tuning-qwen3-32b-on-16-h200s)
- Planning estimates for 10,000 examples × ~500 tokens × 3 epochs = 15M tokens (VRAMfarm, Nov 12, 2026; based on compute arithmetic and community reports, not their own benchmarks):

  | Job | GPU | Throughput | Time | GPU cost |
  | --- | --- | --- | --- | --- |
  | QLoRA 32B | H100 | 1,200–2,200 tokens/s | 2.5 hours | €9.20 |
  | LoRA 8B (16-bit) | H100 | 5,000–10,000 tokens/s | 36 minutes | €2.21 |
  | QLoRA 8B (Unsloth) | RTX 4090 | not quoted here | 2 h 50 min | €2.02 |

  "Double the data, double the hours." — [VRAMfarm](https://vramfarm.com/en/blog/fine-tune-llm-how-many-gpus/)
- Qwen3-32B memory at 2K tokens (checked Nov 15, 2026):
  - QLoRA needs 26 GB, so it fits on one H100.
  - LoRA with a 16-bit base needs 72 GB, so it fits on one H100 only with ≤1K-token sequences (2 GPUs otherwise).
  - Full fine-tuning needs about 529 GB, or 8× 80GB GPUs.

  QLoRA runs at an estimated ~2,355 tokens/s, so 10M training tokens take 1.2 hours and cost about $5.18 on Runpod Secure Cloud ($4.39/hour; Community Cloud is $2.69/hour). — [kojen.ai](https://kojen.ai/vram/qwen3-32b/h100)
- On Qwen3-8B and Qwen3-32B, Unsloth fine-tuned up to 3× faster than standard LoRA with about 80% less memory, and allowed batch size 32 where standard LoRA/QLoRA ran out of memory above batch 2 on a 96GB card. The H100 SXM5 was faster than the RTX PRO 6000 Blackwell on dense Qwen3-32B. (Fixstars, Feb 4, 2026) — [Fixstars](https://blog.us.fixstars.com/evaluating-llm-fine-tuning-efficiency-on-nvidia-rtx-6000-blackwell-max-q/)
- GPU rental rates (Nov 2026), per GPU-hour:

  | Provider | H100 | H200 | B200 |
  | --- | --- | --- | --- |
  | Together GPU Clusters, preemptible | $2.00 | $3.00 | $4.65 |
  | Together GPU Clusters, on-demand | $3.99 | $5.99 | $9.29 |
  | Together GPU Clusters, reserved 91+ days | $3.45 | $4.15 | — |
  | Together Dedicated Inference | $5.49 | — | — |
  | Together Post-Training | — | — | $9.00 (promo to Dec 14, 2026; normally $11.00) |

  — [Together AI pricing](https://www.together.ai/pricing)
- Fireworks GPU rates for training and serving: H100 $8.00/hour, H200 $8.00, B200 $13.00. Its Dedicated Training API starts at $8/GPU-hour. — [Fireworks pricing](https://fireworks.ai/pricing)

### Inferences
**Scenario B (90M tokens), Qwen ~32B, QLoRA on one H100 at 1,700 tokens/s:**
- Time: 90M ÷ 1,700 = 52,941 s, about **14.7 hours**. Across the 1,200–2,200 tokens/s range, 11.4–20.8 hours.
- Cost: $59 at Together on-demand ($3.99), $40 at Runpod Community ($2.69), $118 at Fireworks ($8.00).
- Scenario C (900M tokens): about 147 hours, or about **$587** at $3.99.

**Scenario B, ~4–8B model, LoRA 16-bit on H100 at 7,000 tokens/s:**
- 90M ÷ 7,000 = 3.6 hours, or **about $14** at $3.99. A 4B model should be faster than this 8B proxy.

**TensorSpace real run:**
- 16 GPUs × 1.3 hours = 20.8 H200-hours. That is **$125** at Together on-demand ($5.99), $62 at preemptible ($3.00), and $166 at Fireworks ($8.00).

**Full fine-tuning a 32B model:**
- It needs an 8× H100 node at minimum, which costs 8 × $3.99 = **$31.92/hour** on Together on-demand.
- I found no measured wall-clock time for full fine-tuning a ~30B model on 10K–100K examples, so I can't give a sourced run cost. Fireworks prices full SFT at 2× LoRA (section 3), which is a reasonable proxy.

**Experiment multiplier:**
- Real projects run many jobs: hyperparameter sweeps, data-mix ablations, failed runs. Assuming 5–20 runs, Scenario B on a 32B model with QLoRA costs about **$300–$1,200** in total compute.
- Compute is still small next to data and people costs.

### Gaps
- I did not retrieve the official Unsloth benchmark table (tokens/s per model). I found no Axolotl or torchtune numbers specific to Qwen3.5/3.6/3.8 or Gemma 4.
- The TensorSpace post does not state total token count, so its throughput can't be converted to a per-token rate.
- No measured full fine-tuning run (wall-clock and GPU count) for a 27–35B model was found.

---

## 3. Managed fine-tuning service prices (per 1M training tokens) and hosting fees for tuned models

### Takeaway
Managed SFT for open models costs **$0.34–$1.35 per 1M training tokens for ~4B models and $1.05–$6.57 per 1M for ~27–35B models**. A 90M-token job costs about **$30–$590**. OpenAI fine-tuning is closed to new users and is winding down. The hidden cost is **serving the tuned model**: Together has discontinued serverless LoRA, and a dedicated always-on endpoint costs about $4,000–$5,840/month per H100 replica.

### Cited Findings
**Together AI.** Fine-tuning is priced per 1M tokens, counted as training dataset size × epochs plus validation tokens. Two tables appear on the page:

| Model | First table: SFT | First table: DPO | Second, unlabeled table: SFT | Minimum per job |
| --- | --- | --- | --- | --- |
| Qwen3.5 4B / 9B | $0.34 | $0.84 | $0.38 | $4 |
| Qwen3.5 27B, Qwen3.5 35B-A3B, Qwen3.6 27B / 35B-A3B, Qwen3.8 27B | $1.05 | $2.62 | — | $4 |
| Qwen3.5 27B, Qwen3.6 27B | — | — | $1.16 | — |
| Gemma 4 26B-A4B / 31B | $1.05 | $2.62 | — | $4 |
| gpt-oss-20B | $0.40 | — | — | — |
| Llama 3.3 70B | $2.03 | — | $2.24 | — |

The page advertises both LoRA and full fine-tuning but does not say which table is which. beri.net and llmfinetuningservices.com also note this ambiguity. — [Together AI pricing](https://www.together.ai/pricing)

Together's documentation says "Serverless LoRA inference (including Serverless Multi-LoRA) has been discontinued". Adapters now run on dedicated endpoints billed per minute even when idle: an H100 at $5.49/hour comes to $4,008/month. — [beri.net](https://www.beri.net/article/fine-tuning-pricing-openai-azure-bedrock-vertex-hosting-fee-monthly-cost-2026)

**Fireworks AI (live page, Nov 2026).** The new "Serverless Training API" bills per 1M tokens prefilled, sampled and trained. "Train" rates:
- Qwen 3.8 27B: $4.103 (prefill $1.86, sample $5.595)
- Qwen 3.6 35B-A3B: $2.14 (prefill $0.45, sample $1.335)
- Muse Glimmer 30B: $5.86

Muse Glimmer 30B SFT is free through Nov 30. The Dedicated Training API (full-parameter, larger LoRA ranks) bills from $8/GPU-hour. Serving a trained model costs "No [extra]. You pay for the deployment by the GPU-second". — [Fireworks pricing](https://fireworks.ai/pricing)

An aggregator snapshot dated Nov 7, 2026 lists an older Fireworks size-tier card instead. Per 1M training tokens:

| Base model size | LoRA SFT | Full SFT |
| --- | --- | --- |
| Up to 16B | $0.50 | $1.00 |
| 16.1B–80B | $3.00 | $6.00 |
| 80B–300B | $6.00 | $12.00 |

DPO costs 2× SFT. **The live Fireworks page no longer shows this card; it shows per-model rates. Treat the tier card as possibly superseded.** — [llmfinetuningservices.com](https://llmfinetuningservices.com/fine-tuning-prices-by-provider/)

Fireworks serverless LoRA serving (preview) is pay-per-token with no idle fee, but only on GLM 5.3 Flash with up to 3 adapters per base. Every other base model needs a dedicated deployment at $8/H100-hour, which is $5,840/month if kept warm. — [beri.net](https://www.beri.net/article/fine-tuning-pricing-openai-azure-bedrock-vertex-hosting-fee-monthly-cost-2026)

**Google Vertex AI.** Supervised tuning of open models, per 1M training tokens:

| Model | Price per 1M training tokens |
| --- | --- |
| Qwen 3 4B | $1.35 |
| Gemma 3 4B IT | $1.14 |
| Qwen 3 8B | $4.18 |
| Qwen 3 14B | $8.46 |
| Qwen 3 32B | $6.57 |
| Gemma 3 27B IT | $6.83 |

Gemini tuning: 3.5 Flash-Lite costs $3/1M (SFT) and 3.5 Flash costs $10/1M (SFT or RFT). Tuned Gemini 3+ models carry no endpoint fee. They are billed at the base rate on the global endpoint and at 1.5× in specific regions. — [llmfinetuningservices.com](https://llmfinetuningservices.com/fine-tuning-prices-by-provider/); beri.net notes the Vertex page would not render and advises confirming in console ([beri.net](https://www.beri.net/article/fine-tuning-pricing-openai-azure-bedrock-vertex-hosting-fee-monthly-cost-2026))

**Amazon Bedrock.**
- Reinforcement fine-tuning for Qwen3 32B costs **$80 per training hour**. The tuned model serves on demand at $0.20 input / $0.78 output per 1M tokens, plus **$1.95/month storage** per model (US East / US West). — [AWS Bedrock pricing](https://aws.amazon.com/bedrock/pricing/)
- Supervised customization is billed per token (training tokens × epochs) plus monthly storage. — [AWS Bedrock docs](https://docs.aws.amazon.com/bedrock/latest/userguide/custom-models.html)
- Legacy Llama 2 13B / 70B SFT costs $1.49 / $7.99 per 1M tokens. Serving those via Provisioned Throughput costs $23.50 per model-unit-hour, or about $15,461/month on a 1-month term. — [llmfinetuningservices.com](https://llmfinetuningservices.com/fine-tuning-prices-by-provider/); [beri.net](https://www.beri.net/article/fine-tuning-pricing-openai-azure-bedrock-vertex-hosting-fee-monthly-cost-2026)

**OpenAI (reference only).**
- "Fine-tuning is closed to new users. Existing users can continue training for the coming months." Training prices per 1M tokens are $25 for gpt-4.1, $5 for gpt-4.1-mini, $25 for gpt-4o-2024-08-06, and $3 for gpt-4o-mini. — [OpenAI API pricing](https://platform.openai.com/docs/pricing)
- Job creation ends for active customers on Jan 6, 2027. gpt-4.1, gpt-4.1-mini, gpt-4o-2024-08-06 and gpt-4o-mini, and their fine-tunes, shut down on Jan 14, 2027. — [beri.net](https://www.beri.net/article/fine-tuning-pricing-openai-azure-bedrock-vertex-hosting-fee-monthly-cost-2026)

**Azure (reference).**
- A deployed fine-tuned gpt-4.1-mini costs $1.70/hour (about $1,241/month) whether used or not. gpt-oss-20b costs $0.30/hour ($219/month) to host and $3.60/1M tokens to train. — [beri.net](https://www.beri.net/article/fine-tuning-pricing-openai-azure-bedrock-vertex-hosting-fee-monthly-cost-2026)

**beri.net summary.** "One 15M-token supervised run costs $6 to $150 across the platforms below. Keeping the result deployed costs $0 to $5,840 a month before the first request arrives." — [beri.net](https://www.beri.net/article/fine-tuning-pricing-openai-azure-bedrock-vertex-hosting-fee-monthly-cost-2026)

### Inferences
Managed SFT cost per scenario (my arithmetic; Scenario A = 45M tokens, B = 90M, C = 900M):

| Service / model | Rate per 1M | A | B | C |
| --- | --- | --- | --- | --- |
| Together Qwen3.5 4B | $0.34 | $15 | $31 | $306 |
| Vertex Qwen 3 4B | $1.35 | $61 | $122 | $1,215 |
| Together Qwen3.6 / 3.8 27B, Gemma 4 31B | $1.05 | $47 | $95 | $945 |
| Fireworks Qwen 3.6 35B-A3B (train rate) | $2.14 | $96 | $193 | $1,926 |
| Fireworks Qwen 3.8 27B (train rate) | $4.103 | $185 | $369 | $3,693 |
| Vertex Qwen 3 32B | $6.57 | $296 | $591 | $5,913 |
| OpenAI gpt-4.1 (reference, closed) | $25 | $1,125 | $2,250 | $22,500 |

- The managed premium over self-run is modest at these volumes. Self-run Scenario B on a 32B model with QLoRA costs about $40–$118 (section 2), versus $95–$591 managed. Managed services save engineer time on infrastructure.
- For the break-even model, keep the **tuned-model hosting fee** out of the training line. A company wanting per-token serving of a custom Qwen adapter has few options. Bedrock serves only its own RFT'd Qwen3 32B per token. Fireworks serverless LoRA is limited to GLM 5.3 Flash. Otherwise it's dedicated GPUs, which the hosting researcher covers.

### Gaps
- **OpenPipe, Predibase, Mistral (La Plateforme fine-tuning), and Alibaba Model Studio fine-tuning prices were not retrieved** within the research budget.
- Together does not label which of its two tables is LoRA and which is full fine-tuning.
- Vertex's own page could not be rendered by two independent checkers. Its open-model rates (e.g., Qwen 3 32B at $6.57) come from an aggregator that copied them.
- Bedrock SFT rates for current Qwen models were not readable on the public page.

---

## 4. Reinforcement fine-tuning / RL (GRPO, RLVR) costs

### Takeaway
Reported RL fine-tunes of small open models cost a few hundred dollars in compute: about $500 for a GRPO run on Qwen 3.5 9B. Managed RFT on Bedrock costs $80 per training hour for Qwen3 32B. RL is practical only when outputs can be automatically verified. Extraction and classification tasks such as loan-document fields or contract clause tagging qualify; free-form medical summaries mostly do not.

### Cited Findings
- **FermiSense (July 2026):** GRPO on Qwen 3.5 9B Instruct with 1,000 labeled examples, about 2,500 RL steps on a single 80GB GPU, for "approximately $500 in GPU time". Accuracy went from 64.2% to 97%, versus 93% for GPT-5.6 Sol and 91% for Claude Opus 4.8. The inference cost was $0.50 per 1,000 listings versus ~$20–$34 for frontier models. The article also says 2,500 steps take "a few hours" and total compute is "well under $1,000 on spot instances". — [Developers Digest](https://www.developersdigest.tech/blog/500-dollar-rl-fine-tune-beats-frontier-models) (secondary write-up of a FermiSense case study)
- Amazon Bedrock RFT for Qwen3 32B costs $80 per training hour plus $1.95/month storage. — [AWS Bedrock pricing](https://aws.amazon.com/bedrock/pricing/)
- beri.net assumed a 4-hour Bedrock RFT run, which costs $320. — [beri.net](https://www.beri.net/article/fine-tuning-pricing-openai-azure-bedrock-vertex-hosting-fee-monthly-cost-2026)
- Fireworks' Serverless Training API supports "LoRA on popular models, including RL". It bills separately for prefill, sampling and training tokens. For Qwen 3.6 35B-A3B that is $0.45 / $1.335 / $2.14 per 1M; for Qwen 3.8 27B, $1.86 / $5.595 / $4.103. — [Fireworks pricing](https://fireworks.ai/pricing)
- Vertex lists Gemini 3.5 Flash RFT at $0.01 per 1K tokens ($10/1M). — [llmfinetuningservices.com](https://llmfinetuningservices.com/fine-tuning-prices-by-provider/)

### Inferences
- **The FermiSense numbers don't add up internally.** $500 on one 80GB GPU at about $2–$4/hour means roughly 125–250 GPU-hours, not "a few hours". The $500 likely includes repeated runs or a pricier GPU, or the secondary article mixed up figures. **Use $500 as a reported all-in compute budget, not as a single-run cost.**
- Bedrock RFT on Qwen3 32B, assuming 4–10 training hours: 4 × $80 = $320 to 10 × $80 = $800 per run. Allowing 3–5 runs gives about $1,000–$4,000.
- RL needs a reward function (verifier) and often a prior SFT stage. For tasks like loan-field extraction, the verifier is cheap. For summaries, it needs an LLM judge or human preference data, which adds the costs in sections 1 and 5.

### Gaps
- I could not read the original FermiSense case study to resolve the hours-versus-dollars inconsistency.
- No published GRPO/RLVR compute figures were found for a ~27–35B model on a legal or medical task.

---

## 5. Evaluation costs: eval sets, human review, LLM-as-judge, red-teaming

### Takeaway
LLM-as-judge scoring is cheap: about $200 for 10,000 Sonnet 4.5 judgments. The expensive part is having experts build a trustworthy held-out eval set, roughly **$4K–$150K** depending on size and expertise. Every retrain also needs repeated human spot checks.

### Cited Findings
- beri.net recommends building "a 500-item held-out eval set" and testing the best prompt (with caching) against it before training anything. — [beri.net](https://www.beri.net/article/fine-tuning-pricing-openai-azure-bedrock-vertex-hosting-fee-monthly-cost-2026)
- In its function-calling run, TensorSpace found that token accuracy (98.2%) was "a training-health signal, not something to deploy on". The real test was parse-validity on held-out prompts, where the tuned model scored 16/20. The tune also got "slightly worse at plain conversation", a regression that evals must catch. — [TensorSpace](https://tensorspace.net/blog/fine-tuning-qwen3-32b-on-16-h200s)
- Mercor legal experts are hired to "Evaluate", "Test" (build scenarios where the right answer is unclear) and "Review" model outputs. Contract analysis and due diligence are among the listed tasks, at $55–$150/hour. — [Mercor lawyers page](https://www.mercor.com/experts/lawyers/)
- Judge model price: Claude Sonnet 4.5 at $3 / $15 per 1M tokens. — [Anthropic pricing](https://www.anthropic.com/pricing)

### Inferences
**Eval set construction (assumptions):**
- Low: 200 items × 15 min = 50 hours × $80 = **$4,000**.
- Typical: 500 items × 20 min = 167 hours × $100 = **$16,700**.
- High: 2,000 items × 30 min = 1,000 hours × $150 = **$150,000**. This fits regulated medical or lending use, with dual review.

**LLM-as-judge with Sonnet 4.5:**
- Each judgment is 4,000 input and 500 output tokens: $0.012 + $0.0075 = $0.0195.
- 500 items × 20 eval runs = 10,000 judgments, or **about $195**.
- 2,000 items × 50 runs = 100,000 judgments, or **about $1,950**.

**Human spot-review per model release:** 100 items × 15 min = 25 hours × $100 = **$2,500**.

**Red-teaming** (prompt injection, harmful advice, PHI leakage) would likely use the same expert rates. No priced source was found.

### Gaps
- No published price for third-party red-teaming or safety evaluation of a domain fine-tune was found.
- No source measured how many eval items are needed for a statistically meaningful comparison against Claude on a legal or medical task.

---

## 6. People costs: ML engineer / data scientist time and salaries

### Takeaway
US machine-learning engineers have a median total compensation of about **$289K/year** (Levels.fyi, Nov 2026), roughly **$5,600/week**. A 4–16 week project with 1–3 engineers costs about **$15K–$360K** in salary alone, which is usually the single largest line after expert data.

### Cited Findings
- Levels.fyi Machine Learning Engineer, United States (updated Nov 28, 2026; n = 1,013): median total compensation **$288,933**; 25th percentile $200,000; 75th $388,000; 90th $497,500. This includes base, annualized stock and bonus. — [Levels.fyi](https://www.levels.fyi/t/software-engineer/title/machine-learning-engineer/locations/united-states.md)
- Other Levels.fyi medians (Oct 2026): Research scientist $310,715. Software engineer with ML/AI focus $250,000. Data scientist $182,000. The "AI engineer" job title $160,000. BLS May 2025 median wage for computer and information research scientists is $140,300 (wages only, no stock). Levels.fyi's sample skews toward large tech employers. — [WorkInsiders](https://workinsiders.com/ai-engineer-salary/); [Cubitrek](https://cubitrek.com/blog/hire-ai-engineer)
- beri.net budgets a forced model migration as 40 engineer-hours at $120/hour fully loaded (their own estimate), which is $4,800 per migration. — [beri.net](https://www.beri.net/article/fine-tuning-pricing-openai-azure-bedrock-vertex-hosting-fee-monthly-cost-2026)

### Inferences
Weekly cost from total compensation (52 weeks; this excludes benefits and overhead, so fully loaded cost is higher):
- 25th percentile: $200K ÷ 52 = $3,846/week
- Median: $288,933 ÷ 52 = $5,556/week
- 75th percentile: $388K ÷ 52 = $7,462/week

Project scenarios (team size and duration are my assumptions):
- Low: 1 MLE × 4 weeks × $3,846 = **$15,400**
- Typical: 1.5 FTE × 10 weeks × $5,556 = **$83,300**
- High: 3 FTE × 16 weeks × $7,462 = **$358,200**

Add domain-expert time for the task spec, labeling guidelines and sign-off: 40–200 hours × $100–$150/hour = **$4K–$30K**.

### Gaps
- No published survey reports how many engineer-weeks a domain fine-tuning project actually takes. Durations above are assumptions.
- No non-US salary data was gathered.

---

## 7. Recurring costs: retraining cadence, data drift, regression testing

### Takeaway
Qwen released a new mid-size open model roughly **every 2–4 months in 2026** (Qwen3.5-27B in Feb, Qwen3.6-27B in Apr, Qwen3.8-27B in Aug). Each retrain's compute is under ~$600. A full refresh cycle, including new labels, regression evals and engineer time, costs about **$3K–$100K**. At 1–4 cycles a year, that is **about $5K–$400K/year**.

### Cited Findings
- Qwen open releases in 2026:
  - Qwen3.5-397B-A17B: Feb 16
  - Qwen3.5-122B-A10B, 35B-A3B and 27B: Feb 24
  - Qwen3.5 9B / 4B / 2B / 0.8B: Mar 2
  - Qwen3.6-35B-A3B: Apr 16
  - Qwen3.6-27B: Apr 22
  - Qwen3.8-2.4T-A95B: Aug 12
  - Qwen3.8-27B: Aug 14

  — [QwenLM GitHub README](https://github.com/QwenLM/Qwen3.5/blob/main/README.md); [Alibaba Model Studio release log](https://www.alibabacloud.com/help/en/model-studio/newly-released-models)
- "The token cost of a forced retrain is under $150 on most of these paths, and the migration labor around it costs far more." beri.net budgets 40 engineer-hours at $120 (their estimate), or $4,800 per migration. It also recommends budgeting "one forced migration per model every 18 months" for closed models, citing Azure Foundry's 18-month GA lifecycle. — [beri.net](https://www.beri.net/article/fine-tuning-pricing-openai-azure-bedrock-vertex-hosting-fee-monthly-cost-2026)
- Open-weight LoRA adapters can move between hosts, whereas a tuned closed model "dies with its retirement date" (e.g., OpenAI fine-tunes shut down Jan 14, 2027). — [beri.net](https://www.beri.net/article/fine-tuning-pricing-openai-azure-bedrock-vertex-hosting-fee-monthly-cost-2026)
- beri.net's own cost model assumes four retraining runs a year. — [beri.net](https://www.beri.net/article/fine-tuning-pricing-openai-azure-bedrock-vertex-hosting-fee-monthly-cost-2026)

### Inferences
- **Self-hosted open weights do not force a retrain.** The company can keep running Qwen3.6-27B forever. Retraining happens by choice, when a new base model beats the old fine-tune or data drifts (new contract templates, regulations, coding rules). This is a real advantage over closed-model fine-tunes, which do get retired.
- Per-cycle cost (my assumptions):
  - Low: compute $100, LLM-judge regression $200, 20 engineer-hours × $120 = $2,400, no new labels. **About $2,700.**
  - Typical: compute $600, regression judge plus human spot-review $2,700, 40 engineer-hours = $4,800, data refresh of 300 new expert examples × 15 min × $100 × 1.4 = $10,500. **About $18,600.**
  - High: compute $5,000, eval refresh $15,000, 2 engineer-weeks at $7,462 = $14,900, data refresh of 10% of the high labeling budget = $75,000. **About $110,000.**
- Annualized:
  - Low: 1–2 cycles, about $3K–$5K/year.
  - Typical: 2–3 cycles, about $37K–$56K/year.
  - High: 4 cycles, about $440K/year.

### Gaps
- No published data on how often production teams actually re-tune when a new Qwen base model ships, or how much accuracy drifts per quarter on legal or medical documents.
- No Gemma release-cadence data was gathered.

---

## 8. Published end-to-end project budgets ("we fine-tuned X for $Y")

### Takeaway
Public "we did it for $Y" figures almost always report **compute only** (about $100–$500). None of the examples found disclose the full project cost including data labeling, evaluation and salaries.

### Cited Findings
- FermiSense: about $500 of GPU time for a GRPO fine-tune of Qwen 3.5 9B on 1,000 examples. It beat GPT-5.6 Sol and Claude Opus 4.8 on catalog review (97% vs 93% / 91%). — [Developers Digest](https://www.developersdigest.tech/blog/500-dollar-rl-fine-tune-beats-frontier-models)
- TensorSpace: Qwen3-32B LoRA on 60K examples took 78 minutes on 16× H200, or 20.8 GPU-hours. No dollar figure was given; this is about $125 at Together on-demand H200 rates (my arithmetic). — [TensorSpace](https://tensorspace.net/blog/fine-tuning-qwen3-32b-on-16-h200s); [Together pricing](https://www.together.ai/pricing)
- Intercom replaced GPT with a fine-tuned 14B Qwen model for query canonicalization. It saved about $250K/month, but the fine-tuning cost was not disclosed. — [Chain of Thought newsletter (Feb 26, 2026)](https://newsletter.chainofthought.show/p/how-intercom-cut-250kmonth-by-ditching)
- Kinetic Systems' Qwen 3.5 27B SFT on 100 healthcare-admin trajectories outperformed Claude Opus 4.6 on held-out tasks. No training cost was disclosed. Open models ran at under $1 per task versus $5.32 for Claude Opus 4.6. — [Kinetic Systems blog](https://kineticsystems.ai/blog/healthadminbench-automating-healthcare-administration-with-computer-use-agents)
- beri.net: "One 15M-token supervised run costs $6 to $150", and "Preparing the data, building the evaluation and paying for serving afterward almost always dwarf that" (the latter quote is from llmfinetuningservices.com). — [beri.net](https://www.beri.net/article/fine-tuning-pricing-openai-azure-bedrock-vertex-hosting-fee-monthly-cost-2026); [llmfinetuningservices.com](https://llmfinetuningservices.com/fine-tuning-prices-by-provider/)

### Inferences
- "$500 to fine-tune" headlines understate the real cost by roughly **two to three orders of magnitude** once expert data, evaluation and engineer time are included (see the roll-up in section 9).

### Gaps
- No publicly documented **all-in** budget (data + compute + people) was found for a legal, medical or lending fine-tune of a 4B–32B open model.

---

## 9. Roll-up for the break-even model (one-time and recurring)

### Takeaway
A realistic all-in, one-time cost to fine-tune a 4B–32B open model for a regulated domain task is roughly **$35K (lean) / $190K (typical) / $1.35M (high-assurance)**, plus **about $5K / $45K / $440K per year** to keep it current. GPU compute is about 1–2% of the total. Expert data and people make up more than 80%.

### Cited Findings
All inputs are cited in sections 1–7: expert rates ([Mercor](https://www.mercor.com/experts/lawyers/), [aitrainingpay.com](https://www.aitrainingpay.com/guides/surge-ai-jobs), [REVERB](https://reverbico.com/blog/data-annotation-pricing/)); API and training prices ([Anthropic](https://www.anthropic.com/pricing), [Together](https://www.together.ai/pricing), [Fireworks](https://fireworks.ai/pricing), [AWS Comprehend Medical](https://aws.amazon.com/comprehend/medical/pricing/)); compute ([VRAMfarm](https://vramfarm.com/en/blog/fine-tune-llm-how-many-gpus/), [TensorSpace](https://tensorspace.net/blog/fine-tuning-qwen3-32b-on-16-h200s)); salaries ([Levels.fyi](https://www.levels.fyi/t/software-engineer/title/machine-learning-engineer/locations/united-states.md)).

### Inferences
One-time cost (my arithmetic, using the scenarios above):

| Line item | Low | Typical | High |
| --- | --- | --- | --- |
| Synthetic data (API) | $8 (open teacher) | $630 (Sonnet 4.5, 10K kept, 3× oversample) | $18,000 (Sonnet 4.5, 100K kept, long docs) |
| Expert labeling / verification | $10,000 | $70,000 | $750,000 |
| De-identification (machine + human QA) | $0 (non-PHI) | $3,690 | $13,525 |
| Training compute (all runs, incl. RL) | $250 | $1,000 | $25,000 |
| Eval set + LLM judge | $4,195 | $16,862 | $151,950 |
| ML engineering salaries | $15,385 | $83,340 | $358,176 |
| Domain-expert (SME) spec and sign-off | $4,000 | $15,000 | $30,000 |
| **Total one-time** | **≈ $33,800** | **≈ $190,500** | **≈ $1,346,700** |

How the typical total adds up: 630 + 70,000 + 3,690 + 1,000 + 16,862 + 83,340 + 15,000 = $190,522.

Recurring (section 7): about $3K–$5K/year (low), $37K–$56K/year (typical), and about $440K/year (high). This **excludes** GPU hosting of the tuned model, which the hosting researcher covers. If a dedicated endpoint is used, that adds about $4,008/month (Together H100) to $5,840/month (Fireworks H100) per replica ([beri.net](https://www.beri.net/article/fine-tuning-pricing-openai-azure-bedrock-vertex-hosting-fee-monthly-cost-2026)).

For the break-even model:
- Amortize the one-time cost over the model's useful life. Assume 12–24 months, since a new Qwen base model appears every 2–4 months.
- Add the recurring line.
- Compare the result against the monthly Claude Sonnet 4.5 bill ($3 / $15 per 1M tokens). For example, $190K amortized over 18 months is about $10.6K/month before hosting.

### Gaps
- Labeling minutes per example, team size, project duration and retrain cadence are all assumptions. They should be stress-tested in the model, since they dominate the total.
- Not covered: legal/compliance review costs (HIPAA BAA, model-risk management for lending, e.g., SR 11-7-style validation), which may be significant for loan and medical use.
