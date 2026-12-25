# Self-hosting LLMs vs API: published break-even analyses, company stories, and non-cost factors

Research date: 29 Nov 2026. All figures in USD. "Independent" = academic/neutral; "Vendor" = published by a company that sells the self-hosting or fine-tuning product (treat as marketing); "VC" = investor with portfolio exposure.

## 1. Published break-even / TCO analyses: at what volume does self-hosting win?

### Takeaway
There is no single break-even number: published thresholds range from "a few months at ~10M tokens/month" (academic, assumes a fully loaded GPU and ignores staff) to "never" (OpenRouter, against the cheapest API endpoint for the same open model). The variable that decides it is GPU utilization, not token price: a GPU that sits idle most of the day makes self-hosting 2.5–24x more expensive per token than the naive math suggests, and against Claude specifically, prompt caching can push the API's effective price below self-hosted cost.

### Cited Findings

**Pan et al. (Carnegie Mellon + unaffiliated), arXiv 2509.18101, Sept 2025 — Independent (academic preprint)**
- Model: one-time GPU purchase + electricity only, vs linear API spend; assumes business operation of 8 h/day, 20 days/month, the GPU running at its full measured throughput, a 1:2 input:output token ratio, electricity at $0.15/kWh, A100-80GB at $15,000 and RTX 5090 at $2,000. Staffing and maintenance are explicitly excluded ("future work should... extend TCO models to include staffing and maintenance"). — [arXiv 2509.18101](https://arxiv.org/abs/2509.18101)
- Headline: "break-even periods typically within a few months for small models, 2 years for medium models and 5 years for larger models, making it viable primarily for organizations with extreme high-volume processing requirements (≥50M tokens/month) or strict data residency mandates." — [arXiv 2509.18101](https://arxiv.org/abs/2509.18101)
- Break-even vs Claude-4 Sonnet ($3/$15 per M tokens) specifically, in months: Kimi-K2 44.0; GLM-4.5 32.8; Qwen3-235B 21.8; gpt-oss-120B 19.8; GLM-4.5-Air 21.8; Llama-3.3-70B 11.4; EXAONE 4.0 32B 1.4; Qwen3-30B 1.6; Magistral Small 1.9. Across all APIs the range is 0.3 months (small model vs Claude-4 Opus) to 69.3 months (Kimi-K2 vs GPT-5). — [arXiv 2509.18101, Table IV](https://arxiv.org/abs/2509.18101)
- Tiering: SMEs <10M tokens/month → small models, break-even 0.3–3 months; mid-size 10–50M tokens/month → "sweet spot", break-even 3.8–34 months on $15k–$30k dual-A100 setups; >50M tokens/month → large models, $40k–$190k upfront, break-even 3.5–69.3 months, and vs Gemini 2.5 Pro "5–9 years, challenging the economic case unless privacy, sovereignty, or vendor lock-in are overriding concerns." — [arXiv 2509.18101](https://arxiv.org/abs/2509.18101)
- Caveat: the Claude-4 Opus column uses $15/$75 pricing; Anthropic's later Opus models are priced at $5/$25 per M tokens (per the 2026 coding-agent study below), so the Opus break-evens in this paper are now too optimistic for self-hosting. — [arXiv 2607.13080](https://arxiv.org/abs/2607.13080)

**"Beyond Per-Token Pricing: A Concurrency-Aware Methodology", arXiv 2606.11690, June 2026 — Independent (academic preprint)**
- Directly critiques Pan et al. and similar calculators: they "treat utilization as a static, user-supplied number (100% in Pan et al., 80% in SLaM)". — [arXiv 2606.11690](https://arxiv.org/abs/2606.11690)
- Measured on identical H100 hardware: effective cost spans $0.21 to $15.25 per million output tokens — an "underutilization penalty of 2.5–24x across low-to-moderate enterprise offered loads (1–10 requests/second) and up to 36.3x near idle." — [arXiv 2606.11690](https://arxiv.org/abs/2606.11690)
- Quotable line: "At 1 request/second on an H100, a Mixtral 8x7B FP16 deployment costs $15.25 per million tokens—more expensive than Claude Sonnet 4.6. At 25 rps, the same hardware costs $0.87. Same GPU. Same model." — [arXiv 2606.11690](https://arxiv.org/abs/2606.11690)
- Cites practitioner observation that "a GPU at 10% load transforms a $13/MTok cost into $130/MTok." Argues the real crossover "is a surface... not a single point" and that prior single numbers like "self-hosting is cheaper above 50M tokens/month" are misleading. GPU priced at Azure on-demand $6.98/hr per H100; reserved/spot multiplies cost by roughly 0.3–0.7x. — [arXiv 2606.11690](https://arxiv.org/abs/2606.11690)

**OpenRouter, "Self-Hosted LLM vs API: When Does Self-Hosting Pay Off", 12 Nov 2026 — Vendor (OpenRouter sells API routing; has an interest in API-side conclusions)**
- Formula: break-even load = GPU rent per hour ÷ API cost of one fully loaded GPU-hour of tokens; excludes engineering time and spare peak capacity, "so every break-even in this post is a lower bound." — [OpenRouter](https://openrouter.ai/blog/insights/self-hosted-llm-vs-api/)
- Results at 8 Oct 2026 prices: DeepSeek V4.1 Flash on 4x H200 at $2.90/GPU-hr "never" breaks even vs the cheapest zero-data-retention (ZDR) API endpoint (82% load vs median endpoint); on 2x B200 at $3.70/GPU-hr needs 76% load (37% vs median); Qwen3.8 27B on one rented RTX 3090 at $0.50/hr breaks even at 6–12% load (but ~15 tokens/sec per user). — [OpenRouter](https://openrouter.ai/blog/insights/self-hosted-llm-vs-api/)
- Business-hours traffic (40 of 168 hours/week) caps a GPU at ~24% load, which "rules out every DeepSeek row." In monthly terms the rented 3090 ($365/month) pays for itself after ~170M output tokens; the 2x B200 node ($5,402/month) must serve 2.7 billion output tokens/month to beat the cheapest ZDR endpoint. — [OpenRouter](https://openrouter.ai/blog/insights/self-hosted-llm-vs-api/)
- Prices move fast: an Oct 19 endpoint at $0.50/M output moved the 3090 break-even from ~8% to ~29% in eleven days. Published "one cent per million tokens" self-hosting figures mostly count cached input tokens, which are nearly free through APIs too; priced per output token, an H200 at $2.90/hr costs $3.49/M output vs $0.18 at the cheapest ZDR endpoint. — [OpenRouter](https://openrouter.ai/blog/insights/self-hosted-llm-vs-api/)
- Note: this compares self-hosting against API access to the *same open model*, not against Claude. Against Claude Sonnet-class pricing the API side is far more expensive, which moves break-even toward self-hosting.

**Enterprise Strategy Group (now Omdia) for Dell, "Understanding the Total Cost of Inferencing LLMs", April 2025 — Vendor-sponsored (Dell)**
- Scenario: Llama 3 70B with RAG chatbot, 4-year TCO, 3,000 tokens per query, 50 queries/user/day, 5K–50K users, H100s (8 GPUs for 5K users, 72 for 50K), includes admin/ML-ops staff and NVIDIA AI Enterprise licenses. — [ESG/Dell PDF](https://www.delltechnologies.com/asset/no-no/solutions/business-solutions/industry-market/esg-inferencing-on-premises-with-dell-technologies-analyst-paper.pdf)
- Result: 5K users: Dell on-prem $976K vs AWS IaaS $2.142M vs OpenAI GPT-4o API $2.935M over 4 years; on-prem "2.9x to 4.1x (65% to 75%) more cost-effective" than API; GPT-4o ≈ $12.19/user/month vs on-prem ≈ $3.00–$4.28/user/month. 50K users: $6.948M vs $29.302M (4.1x). — [ESG/Dell PDF](https://www.delltechnologies.com/asset/no-no/solutions/business-solutions/industry-market/esg-inferencing-on-premises-with-dell-technologies-analyst-paper.pdf)

**"Inference Economics of Enterprise Coding Agents", arXiv 2607.13080, July 2026 — Independent (single-developer industrial case study, Taiwan)**
- Compared 28 days of Claude Opus 4.7/4.8 via Claude Code vs 28 days of self-hosted GLM-5.1/5.2 (NVFP4) on a 4x B200 slice. Claude API bill: $8,785.21. Without caching the same tokens would have cost $77,059 — prompt caching (99.3% hit rate) cut spend 88.6% to an effective $0.57 per million tokens, "below even the $2.83 amortized unit cost of the shared on-premise slice" and the $11.87/M dedicated-reservation cost. — [arXiv 2607.13080](https://arxiv.org/abs/2607.13080)
- On-prem compute: $10,752 dedicated (4x B200 at $16/hr) or $2,560 shared seat. But the local model's Fix Commit Ratio was 74.9% vs 45.9% for Claude (odds of a commit being a defect repair 2.6–4.9x higher in every difficulty tier). Including developer repair time at $35/hr and ops: "True TCO" Claude $9,773.96 vs GLM $5,859.25 (shared) or $14,051.25 (dedicated). Routing analysis: "no routing policy dominates the pure-API baseline." — [arXiv 2607.13080](https://arxiv.org/abs/2607.13080)

**Practitioner rule of thumb — Low reliability (blog, author promotes an API reseller)**
- Developer self-hosted DeepSeek on rented A100s, shut down after two weeks; at 5M tokens/day API cost ~$37.50/month vs ≥$500/month GPU "sitting idle 80% of the time"; claims break-even "around 50 million tokens per day" and hidden costs (DevOps, monitoring, gateway, updates) of $900–$4,900/month. — [Sciencx / DEV Community, 27 May 2026](https://www.scien.cx/2026/05/27/i-tried-self-hosting-open-source-ai-models-heres-why-i-went-back-to-apis/)

### Inferences
- The ESG/Dell scenario implies ~750M tokens/day at 5K users (5,000 × 50 × 3,000), i.e. ~22B tokens/month — far above the 10–50M tokens/month "sweet spot" in Pan et al. Both "win" for self-hosting, but at volumes ~400x apart; the reader should not treat any single threshold as authoritative.
- The two analyses most favourable to self-hosting (Pan et al., ESG/Dell) assume steady, high utilization and (Pan) zero staff cost; the two most skeptical (OpenRouter, concurrency paper) model idle time explicitly. For a document-processing workload that can be batched around the clock, utilization is controllable, which favours self-hosting more than chat/interactive workloads.
- For the video's Claude Sonnet 4.5 scenario, Pan et al.'s Claude-4 Sonnet column ($3/$15, same list price) is the most directly applicable published number: ~1.5–2 months payback for a 30B model, ~11–22 months for 70B–235B models, under ideal utilization and no staff.

### Gaps
- I did not find a published break-even analysis from SemiAnalysis, Artificial Analysis, Hugging Face, Anyscale, Gartner or IDC that states a token-volume threshold in freely accessible form; SemiAnalysis's work is largely paywalled.
- No analysis found that models the specific case of a fine-tuned 7–30B model replacing Claude Sonnet 4.5 on long legal/medical documents (long input, short output, heavy caching) — the case most relevant to the video.

## 2. Named company stories (with numbers), including reversals

### Takeaway
The best-documented wins are narrow, high-volume classification/extraction tasks where a small fine-tuned model (7–8B, or 4B) replaced GPT-4-class APIs and cut cost 5–20x while matching or beating accuracy — but nearly all numbers come from the fine-tuning vendor's own case studies, and most "self-hosted" wins are actually on a managed open-model platform (Predibase, Baseten, OpenPipe), not the company's own rented GPUs. Documented reversals are mostly small-scale practitioners; I found no well-sourced large-company reversal.

### Cited Findings

**Checkr (background checks) — GPT-4 → fine-tuned Llama, 2024**
- GPT-4 scored 87.8% on the easy 98% of records and 81.8% on the hard 2%, 15 s response, ~$12k/month; GPT-4 + RAG 95.8%/79.3%, 7 s, ~$7k/month; fine-tuned Llama-2-7b 97.2%/85.0%, 0.5 s, <$800/month. Written by Checkr ML engineer Vlad Bukhin. — [Rubrik blog (Checkr engineer)](https://www.rubrik.com/blog/ai/24/how-checkr-streamlines-background-checks-with-fine-tuned-small-language)
- Bukhin: "it was going to cost me about $7,000 per month using GPT, $12,000 if we didn't use RAG... With the SLM, it costs about $800 a month." Also: "I don't know that I would have been able to run a production instance for this problem using GPT." — [Computerworld, 2024](https://www.computerworld.com/article/3541362/checkr-ditches-gpt-4-for-a-smaller-genai-model-streamlines-background-checks.html)
- Vendor version: Llama-3-8B on Predibase, >90% accuracy on hardest 2%, 0.15 s (30x faster than GPT-4), 5x lower inference cost. — [Predibase case study PDF (Vendor)](https://21944583.fs1.hubspotusercontent-na2.net/hubfs/21944583/eBooks/Predibase_Case_Study_Checkr.pdf)

**Convirza (call analytics) — OpenAI → Llama-3-8B + 60 LoRA adapters, Nov 2024 — Vendor (Predibase)**
- 10x cost reduction vs OpenAI, 8% higher average F1, 80% higher throughput; previous Longformer models cost $500–$1,500 per indicator per month; scales to double-digit A100s at peak. Which OpenAI model was compared is not stated. — [Lumiary summary of Predibase case](https://lumiary.ai/cases/convirza-llama-3-call-scorecards); [ZenML LLMOps database](https://www.zenml.io/llmops-database/multi-lora-serving-for-agent-performance-analysis-at-scale)

**Axis (regulatory intelligence) — GPT-4-Turbo → fine-tuned Mistral 7B, Jan 2024 — Vendor (OpenPipe)**
- 1M+ events/month; saved "over 95% on a per-token basis compared to GPT-4-Turbo"; prompt pruning cut input tokens >50%. — [OpenPipe](https://openpipe.ai/blog/axis-case-study)

**Jellypod (newsletter-to-podcast startup) — GPT-4 → fine-tuned Mistral 7B, May 2024 — Founder blog (uses OpenPipe)**
- 88% cost reduction: input $10 → $1.20 per M tokens; output $30 → $1.60 per M; ~50,000 rows of logged GPT-4 outputs used as training data after one week. — [Pierson Marks](https://www.piersonmarks.com/posts/how-i-reduced-my-llm-costs-by-over-85)

**Healthcare examples — Vendor (Baseten)**
- Sully.ai (medical AI): "over 90% reduction in inference costs by switching from closed-source platforms to open-source models." — [Baseten](https://www.baseten.co/resources/customers/sully-ai-returns-30m-clinical-minutes-using-open-source/)
- EliseAI (housing + healthcare ops): fine-tuned Qwen 4B; p90 latency 2.2 s → 250 ms; ~60% lower inference cost; 99% accuracy on a key feature, vs "100B+ parameter APIs". — [Baseten](https://www.baseten.co/resources/customers/how-eliseai-trains-specialized-models/)

**Airbnb — open models (Qwen) over OpenAI for production, Oct 2025 — Press (Bloomberg via Fortune)**
- Chesky: "We're relying a lot on Alibaba's Qwen model. It's very good. It's also fast and cheap... We use OpenAI's latest models, but we typically don't use them that much in production because there are faster and cheaper models." The agent uses 13 models; cut live-agent needs 15%. — [Fortune/Bloomberg, 21 Oct 2025](https://fortune.com/2025/10/21/brian-chesky-openai-tools-not-ready/)
- May 2026: US House committees probed Airbnb's use of Qwen; Chesky said "We are not providing data to any Chinese companies" and that they use "a variety of open-source models, including U.S. open-source models." — [Forbes, 21 May 2026](https://www.forbes.com/sites/anishasircar/2026/05/21/airbnb-ceo-brian-chesky-called-chinese-ai-fast-and-cheap-now-congress-wants-answers/)
- Menlo Ventures also reports Cursor uses Qwen "as the open-source base for its internal model." — [Menlo Ventures, Dec 2025](https://menlovc.com/perspective/2025-the-state-of-generative-ai-in-the-enterprise/)

**Regulated-sector self-hosting**
- University Hospital Bonn (Germany, >10,000 employees): self-hosted DeepSeek-R1 via vLLM in an "isolation-first" network-segmented stack; won approval from compliance, data protection and infosec officers "for processing unanonymized PHI"; now an official hospital service; highest critical-error rate on open-ended conclusion generation. — [arXiv 2604.22768, 2026](https://arxiv.org/html/2604.22768v1)
- Small law-firm examples (UK firms running Llama 3.1 70B / fine-tuned Mistral 7B on-prem citing legal professional privilege) exist but are published by the implementing consultancies and lack independent verification. — [Clickmasters (Vendor)](https://clickmasterssoftwaredevelopmentcompany.co.uk/case-studies/ai-document-intelligence-law-firm); [Remilink (Vendor)](https://remilink.com/case-studies/case-04)

**Reversals / "self-hosting cost more than expected"**
- The 2026 coding-agent study (above) is effectively a reversal case: self-hosted GLM cut compute up to 71% but nearly tripled defect-repair work; dedicated-hardware TCO ($14,051) exceeded Claude API ($9,774). — [arXiv 2607.13080](https://arxiv.org/abs/2607.13080)
- Individual developer reversal (DeepSeek on rented A100s, shut down after two weeks due to idle GPU cost). — [Sciencx / DEV Community, May 2026](https://www.scien.cx/2026/05/27/i-tried-self-hosting-open-source-ai-models-heres-why-i-went-back-to-apis/)
- Individual developer returned from Ollama/local models to OpenAI citing slowness (10–30 s), accuracy and maintenance; "0.5 cents for 100,000 tokens". — [Medium, Apr 2025](https://medium.com/@Shamimw/why-i-stopped-using-ollama-and-local-models-and-switched-back-to-openai-2d125f303e1c)
- Hybrid story: team with a $14,000/month OpenAI bill moved ~80% of workloads (classification, extraction, routing) to self-hosted Llama, kept frontier API for the rest. Single-author Medium post, unverified. — [Medium, 21 Oct 2026](https://medium.com/@erwindev/why-we-moved-from-openai-to-self-hosted-llama-for-80-of-our-workloads-e6f7fb42c57b)

### Inferences
- Common pattern across wins: narrow task, high volume, labeled historical data (often GPT-4's own outputs used as training data), small model (4–8B), latency gains as large as cost gains. None of the wins involve replacing a frontier model on open-ended reasoning.
- "Self-hosted" in most vendor stories means "open weights on a managed inference vendor", which removes most of the ops burden that skeptics cite — so these savings figures are not directly the "rent your own GPUs" scenario.

### Gaps
- Could not verify with primary sources in this pass: DoorDash, Ramp, Shopify, Notion, Uber, Salesforce, Perplexity, Character.ai migrations with numbers. The DoorDash item I found is a third-party blog summary without figures ([A&A Labs](https://aa-labs.co/blog/how-doordash-moved-from-vendor-first-to-open-weight-models-in-its-genai-platform)) and should not be used without the original DoorDash engineering post.
- No named large enterprise publicly documented moving *back* from self-hosting to APIs with numbers.
- No named legal/finance firm with independently verified cost numbers for replacing Claude/GPT with a fine-tuned open model.

## 3. Non-cost factors that change the decision

### Takeaway
Privacy is the most cited reason to self-host, but it is weaker than it used to be: Anthropic's API offers a HIPAA BAA, zero-data-retention, and in-region processing via Bedrock, so "HIPAA requires self-hosting" is not true by default. The strongest durable non-cost arguments for self-hosting are (a) model permanence — API models get retired on ~60 days' notice, a fine-tuned open model you own does not — and (b) policies that forbid data leaving your own hardware at all. The strongest non-cost argument for APIs is quality on hard tasks.

### Cited Findings
- **HIPAA via API is possible:** "With a signed BAA and a HIPAA-enabled organization, you can use supported API features to process PHI." HIPAA readiness covers the Claude API and Claude in Microsoft Foundry; not all features are covered. — [Anthropic docs: API and data retention](https://platform.claude.com/docs/en/manage-claude/api-and-data-retention); [Claude Help Center: BAA](https://support.claude.com/en/articles/8114513-business-associate-agreements-baa-for-commercial-customers)
- Caveat: BAA-covered models "require 30-day data retention and aren't available with zero data retention (ZDR) enabled unless Anthropic has expressly authorized it." — [Claude Help Center: BAA](https://support.claude.com/en/articles/8114513-business-associate-agreements-baa-for-commercial-customers)
- **ZDR:** Under Legacy ZDR "Anthropic does not store customer prompts or responses at rest after the API response is returned"; enabled per organization via sales. — [Anthropic docs](https://platform.claude.com/docs/en/manage-claude/api-and-data-retention)
- **Data residency:** Amazon Bedrock "In-Region" inference: "Your requests never leave the AWS Region you specify"; Geographic routing keeps data within e.g. the EU "for GDPR". — [AWS Bedrock docs](https://docs.aws.amazon.com/bedrock/latest/userguide/models-region-compatibility.html)
- OpenRouter's limit statement on ZDR: "Your prompts are still processed on a provider's GPU, so it doesn't give you control of the hardware... If data must never leave hardware you operate, self-host." — [OpenRouter](https://openrouter.ai/blog/insights/self-hosted-llm-vs-api/)
- Counter-example where compliance team said no data could leave the network (12-facility US hospital, 2.3M patients) — consulting firm's blog, unverified, partly contradicted by the existence of API BAAs. — [Simor Consulting](https://simorconsulting.com/blog/how-a-healthcare-org-deployed-llms-without-violating-hipaa/)
- **Model deprecation:** Anthropic gives "at least 60 days' notice before model retirement"; once retired "requests to it fail" (404). Example: Claude Sonnet 3.5 developers notified 13 Aug 2025, both models retired 28 Oct 2025. — [Anthropic model deprecations](https://platform.claude.com/docs/en/about-claude/model-deprecations)
- Anthropic (Nov 2025) committed to preserve weights of all publicly released models "for, at minimum, the lifetime of Anthropic," but says retiring models is "currently necessary" because serving cost "scales roughly linearly with the number of models we serve." Preservation is not a promise of continued customer access. — [Anthropic, 4 Nov 2025](https://www.anthropic.com/news/deprecation-commitments); [iTechGuides](https://www.itechguides.com/upcoming-deprecation-of-claude-sonnet-3-5-retirement-status-affected-ids-and-migration-guide/)
- Forbes: AI adopters must migrate "fast with very little notice" while "juggling slower processes around compliance, model testing." — [Forbes, 7 Nov 2025](https://www.forbes.com/sites/ronschmelzer/2025/11/07/anthropic-commits-to-preserving-retired-models-what-does-this-mean/)
- **Rate limits / control:** Claude Code "is bound by vendor-side, per-organization rate limits"; self-hosting "removes external rate limits." — [arXiv 2607.13080](https://arxiv.org/abs/2607.13080)
- **Quality gap:** In the same study a single-digit benchmark gap (Intelligence Index 51 vs 56) became a much larger real-world defect gap (74.9% vs 45.9% fix-commit ratio). — [arXiv 2607.13080](https://arxiv.org/abs/2607.13080)
- **Latency:** Checkr 15 s → 0.5 s; EliseAI 2.2 s → 250 ms p90 after moving to small fine-tuned models. — [Rubrik/Checkr](https://www.rubrik.com/blog/ai/24/how-checkr-streamlines-background-checks-with-fine-tuned-small-language); [Baseten (Vendor)](https://www.baseten.co/resources/customers/how-eliseai-trains-specialized-models/)
- **Lock-in cuts both ways:** a16z CIOs say fine-tuned models "require high upfront costs and engineering work while prompts can be more easily ported," so avoiding fine-tuning "helps companies avoid model lock-in"; but agentic workflows are "making it more difficult to switch between models." — [a16z, June 2025](https://a16z.com/ai-enterprise-2025/)
- **Geopolitics of open weights:** Airbnb's Qwen use triggered a US House probe in 2026 even though the model runs without Alibaba accessing data. — [Forbes, May 2026](https://www.forbes.com/sites/anishasircar/2026/05/21/airbnb-ceo-brian-chesky-called-chinese-ai-fast-and-cheap-now-congress-wants-answers/)

### Inferences
- For a legal/medical/finance firm already on Claude Sonnet 4.5, the realistic privacy question is not "API vs self-host" but "is a BAA/ZDR/in-region API contract acceptable to our regulators, clients and insurers?" Self-hosting becomes mandatory only if policy says data must never touch third-party hardware.
- A fine-tuned open model gives permanence: the company controls when (if ever) it changes, avoiding forced re-validation every time a vendor retires a model — valuable in regulated workflows where outputs must be reproducible.

### Gaps
- No authoritative source found on whether sending documents to an LLM API waives attorney-client privilege (bar guidance generally addresses confidentiality, not waiver); not researched in depth here.
- EU AI Act obligations that differ between API users and self-hosters were not found in a citable, specific form in this pass.
- No quantified data on API outage frequency vs self-hosted uptime.

## 4. API-side levers that shift the break-even (caching, batch, routing, falling prices)

### Takeaway
API costs are a moving target that falls 5–10x per year for constant capability, and prompt caching alone cut one Claude workload's bill by 88.6%. A self-hosting investment justified on today's API price can be underwater within a year if API prices keep falling at this rate.

### Cited Findings
- a16z "LLMflation" (Guido Appenzeller, 12 Nov 2024): "For an LLM of equivalent performance, the cost is decreasing by 10x every year." GPT-3 at $60/M tokens (Nov 2021) vs Llama 3.2 3B at $0.06/M — 1,000x in 3 years; GPT-4-level (MMLU 83) prices fell ~62x since March 2023. Methodology caveats acknowledged (MMLU contamination). VC source. — [a16z](https://a16z.com/llmflation-llm-inference-cost/)
- Academic confirmation: price for a given benchmark score falls "around 5x to 10x per year" for frontier models (data from Artificial Analysis and Epoch AI); algorithmic efficiency alone ~3x/year. NeurIPS 2025 workshop paper. — [arXiv 2511.23455](https://arxiv.org/html/2511.23455v1)
- Epoch AI: declines vary by task; the price to reach GPT-4 performance on PhD-level science questions fell ~40x per year. — [Epoch AI](https://epoch.ai/data-insights/llm-inference-price-trends)
- **Prompt caching:** Anthropic cache reads are discounted 90% ($0.50/M vs $5.00/M for Opus 4.7/4.8). In a real 28-day workload, 99.3% cache hit rate cut spend 88.6% ($77,059 → $8,785), making the API cheaper per token than self-hosting. — [arXiv 2607.13080](https://arxiv.org/abs/2607.13080)
- **Routing to cheaper models:** a16z CIOs: closed-source "price-to-performance ratio has become more compelling for small and medium models" (Gemini 2.5 Flash, Grok 3 mini); "Gemini is cheap." 37% of enterprises now use 5+ models. — [a16z, June 2025](https://a16z.com/ai-enterprise-2025/)
- Same open model, different API providers: up to 13x price difference (DeepSeek V4.1 Flash output) — so "API price" in a break-even should be the best available, not list. — [OpenRouter](https://openrouter.ai/blog/insights/self-hosted-llm-vs-api/)
- **Hybrid:** OpenRouter recommends sizing owned GPUs "for the steady base of your traffic... and send the peaks to the API." — [OpenRouter](https://openrouter.ai/blog/insights/self-hosted-llm-vs-api/)

### Inferences
- If API prices fall ~10x/year (a16z) and a self-hosting setup has a 12–24-month payback (Pan et al., 70B–235B vs Claude-4 Sonnet), the payback could slip indefinitely if the vendor cuts prices or ships a cheaper model of equal quality mid-payback. Small models with 1–3-month payback are much less exposed.
- For a document-processing firm, the batch API discount and prompt caching (reusing the same instructions/templates across documents) should be modelled before comparing against GPUs — otherwise the API baseline is overstated.

### Gaps
- I did not independently fetch Anthropic's pricing page in this pass; the batch-API discount (commonly 50%) and current Sonnet 4.5 cache pricing should be taken from the API-pricing researcher's notes.
- No published study quantifies how much cheaper-model routing (e.g. Sonnet → Haiku) reduces a typical enterprise bill.

## 5. Enterprise survey data: open vs closed and why

### Takeaway
Measured by spend, enterprises are moving toward closed models, not away: Menlo Ventures found open-source share of enterprise LLM usage fell from 19% (2024) to 11% (2025), with Anthropic at 40% of enterprise LLM spend. Surveys say control and customization — not cost — drive open-source adoption, and open models are more common at the largest enterprises with on-prem requirements. Spend-based surveys undercount self-hosting by design.

### Cited Findings
- Menlo Ventures, 2025 State of Generative AI in the Enterprise (9 Dec 2025; 495 US enterprise decision-makers, surveyed 7–25 Nov 2025): open-source share of enterprise LLM usage 11%, down from 19%; Chinese open models ~1% of total; Anthropic 40% of enterprise LLM spend (24% in 2024, 12% in 2023), OpenAI 27% (50% in 2023), Google 21%; foundation-model API spend $12.5B in 2025. VC source (Menlo is an Anthropic investor). — [Menlo Ventures](https://menlovc.com/perspective/2025-the-state-of-generative-ai-in-the-enterprise/); [GlobeNewswire release](https://www.globenewswire.com/news-release/2025/12/9/3202258/0/en/menlo-ventures-2025-state-of-generative-ai-report-enterprise-investment-hit-37b-in-2025-tripling-in-one-year.html)
- Caveat: "Self-hosted open models never appear in API or card-spend data at all, so Menlo and Ramp undercount them by design"; Menlo's market sizing "excludes chips, self-hosted inference." — [Rainvent, 4 Oct 2026](https://rainvent.ai/the-state-of-enterprise-ai-late-2026-what-the-reports-agree-on-and-where-they-contradict-each-other/); similar argument in [Fortino Ventures, 24 Jul 2026](https://www.fortino.vc/insights/enterprise-ai-is-going-open-source-or-is-it)
- a16z 2024 (16 changes): 46% of respondents preferred or strongly preferred open source going into 2024; nearly 60% would increase open-source use if fine-tuned open models roughly matched closed; "Control... and customization... far outweighed cost as the primary reasons to adopt open source." One executive: "getting an accurate answer is worth the money." — [a16z, 2024](https://a16z.com/generative-ai-enterprise-2024/)
- a16z 2025 (100 CIOs, 15 industries, 10 Jun 2025): open-source adoption higher at larger enterprises "driven by the preference for on-prem solutions, given data security and compliance considerations, as well as the ability to fine-tune"; "Fine-tuning viewed as less necessary as model capabilities improve" — enterprises "mainly opt for open source models for highly cost-sensitive use cases." — [a16z, 2025](https://a16z.com/ai-enterprise-2025/)
- a16z quote on long context replacing fine-tuning: "instead of taking the training data and parameter-efficient fine-tuning, you just dump it into a long context and get almost equivalent results." — [a16z, 2025](https://a16z.com/ai-enterprise-2025/)

### Inferences
- The 2024 expectation of a "50/50" open/closed split did not materialize in spend data by end-2025; the 2024 intent ("would switch if open matched closed") appears to have been overtaken by closed models getting cheaper and better.
- The survey "why" (control, customization, compliance) lines up with the case studies: open models win on narrow, high-volume, cost-sensitive tasks, while frontier APIs retain the hard, varied work.

### Gaps
- No 2026 edition of the Menlo or a16z enterprise reports was located in this pass; the most recent hard numbers are Dec 2025 (Menlo) and Jun 2025 (a16z).
- No Gartner/IDC figures on open vs closed share were found in freely accessible form.
- No survey breaks out legal/medical/finance specifically.
