# Per-token pricing landscape: Kimi K3.1 Pro vs Anthropic Claude (as of 30 November 2026)

All prices are USD per 1 million tokens (MTok), before tax, unless stated otherwise. "Captured" is the date the price was read, either by me on 30 Nov 2026 or the date a source says it checked. All web pages were fetched on 30 Nov 2026.

**Release-date caveat (affects framing):** The brief says Kimi K3.1 Pro was "released 2 November 2026". No source I found gives that date. OpenRouter and Artificial Analysis both give **23 October 2026** as the release date (API launch). MxChat says Moonshot **opened the weights on 4 November 2026**. Microsoft Foundry announced availability on 5 November 2026. — [OpenRouter](https://openrouter.ai/moonshotai/kimi-k3.1-pro/providers); [Artificial Analysis](https://artificialanalysis.ai/models/kimi-k3-1-pro); [MxChat providers test](https://mxchat.ai/kimi-k3-1-pro-providers-open-weights/); [Microsoft Foundry blog](https://techcommunity.microsoft.com/blog/azure-ai-foundry-blog/moonshot-ai%E2%80%99s-kimi-k3-1-pro-comes-to-microsoft-foundry/4570292)

---

## Q1. Moonshot's official API price for kimi-k3.1-pro, and Kimi / Kimi Code subscription plans

### Takeaway
Moonshot charges a flat **$2.00 input / $0.20 cached input / $10.00 output**. Cache writes cost $2.00 for a 5-minute TTL or $4.00 for a 1-hour TTL. There are no context-length tiers and no off-peak discount, but the Batch API costs 60% of standard. A "Highspeed" variant costs double, except that cached input stays at $0.20. Consumer plans that include Kimi Code run from $19/month (Plus) to $199/month (Ultra). Kimi Code usage is capped by a rolling 5-hour window plus a shared monthly credit pool, and Moonshot publishes no numeric token quotas.

### Cited Findings
**API list prices (Moonshot first-party)**

| Model | Input | Cached input (hit) | 5-min cache write | 1-hour cache write | Output | Context |
|---|---|---|---|---|---|---|
| kimi-k3.1-pro | $2.00 | $0.20 | $2.00 | $4.00 | $10.00 | 1,048,576 |
| kimi-k3.1-pro-highspeed | $4.00 | $0.20 | $4.00 | $8.00 | $20.00 | 1,048,576 |
| kimi-k3 (predecessor, for reference) | $3.00 | $0.30 | — | — | $15.00 | 1,048,576 |

- The table above comes from Moonshot's own Kimi pricing explainer (page "Updated 2026-11-27"). It says "Rates checked on October 24, 2026", and that K3.1 Pro "uses flat per-token pricing across its context window, without context-length pricing tiers." — [Kimi K3.1 Pro Pricing (kimi.ai)](https://www.kimi.ai/resources/kimi-k3-1-pro-pricing)
- Highspeed "doubles the listed regular-input, output, and cache-write rates. Its cached-input rate stays at $0.20 per million tokens." — [kimi.ai](https://www.kimi.ai/resources/kimi-k3-1-pro-pricing)
- Standard K3.1 Pro is one-third cheaper than Kimi K3 on input, output and cached input. — [kimi.ai](https://www.kimi.ai/resources/kimi-k3-1-pro-pricing)
- Billing logic: cache hits, cache writes and uncached tokens are mutually exclusive and add up to total input, so a cache-write token is not also charged as regular input. Moonshot's own formula is: cost = (uncached × input + cache hits × cached rate + 5-min writes × 5-min write rate + 1-hour writes × 1-hour write rate + output × output rate) ÷ 1,000,000. — [kimi.ai](https://www.kimi.ai/resources/kimi-k3-1-pro-pricing)
- K3.1 Pro "always reasons". `reasoning_effort` accepts `low`, `high` or `max`, and the default is `max`. Reasoning tokens are billed as output. — [kimi.ai](https://www.kimi.ai/resources/kimi-k3-1-pro-pricing); [Hugging Face model card](https://huggingface.co/moonshotai/Kimi-K3.1-Pro)
- Batch API: "`kimi-k3.1-pro` and `kimi-k3` support batch inference ... billed at 60% of the standard price." Context caching is enabled automatically, with a default 5-minute TTL. — [Kimi platform pricing docs](https://platform.kimi.ai/docs/pricing/chat) (the price table itself did not render in the fetched text; only the notes did)
- No off-peak discount: two independent write-ups found none for Kimi. The contrast is DeepSeek, which offers off-peak pricing at half price. — [shattered.io](https://shattered.io/deepseek-api-pricing-vs-kimi-k3-1-pro-cached-input-0-006-vs-0-20-2026/); [oneaiapikey.com (read 26 Nov 2026)](https://oneaiapikey.com/resources/blog/cheap-open-model-api-prices)
- Shattered.io reports that Moonshot advertises Highspeed as "two to three times faster" than standard. — [shattered.io](https://shattered.io/deepseek-api-pricing-vs-kimi-k3-1-pro-cached-input-0-006-vs-0-20-2026/)
- The API is pay-as-you-go with no subscription, and is billed separately from Kimi membership and Kimi Code. — [Kimi platform pricing docs](https://platform.kimi.ai/docs/pricing/chat); [kimi.ai FAQ](https://www.kimi.ai/resources/kimi-k3-1-pro-pricing)
- Moonshot's documentation says that for typical English text, 1 token is roughly 3–4 characters. — [Kimi platform pricing docs](https://platform.kimi.ai/docs/pricing/chat)

**Kimi membership plans, international, USD (captured 19 October 2026 per Kimi Help Center)**

| Plan | Monthly billing | Annual total | Effective monthly (annual) | Kimi Code | K3.1 Pro Highspeed | 1M-context chat |
|---|---|---|---|---|---|---|
| Free | $0 | — | — | No | No | No |
| Plus | $19 | $180 | $15 | Yes | No | No |
| Pro | $39 | $372 | $31 | Yes | Yes | Yes (Kimi Code docs) |
| Max | $99 | $948 | $79 | Yes | Yes | Yes |
| Ultra | $199 | $1,908 | $159 | Yes | Yes | Yes |

- Prices and annual totals come from the Kimi Help Center: "International membership pricing with annual billing, captured on October 19, 2026." — [Kimi Help Center: Pricing details](https://www.kimi.ai/help/membership/membership-pricing)
- The effective monthly rates ($15, $31, $79, $159) and the agent-credit multipliers (Plus "More", Pro 2×, Max 5×, Ultra 10×) are confirmed on the 27 Nov 2026 explainer. — [kimi.ai](https://www.kimi.ai/resources/kimi-k3-1-pro-pricing)
- The two sources differ slightly on 1M-token access. The explainer lists "K3 extra-long chat capacity: up to 1M tokens" for Max and Ultra only, while the Kimi Code docs say "K3.1 Pro and K3 1M context" starts at Pro. — [kimi.ai](https://www.kimi.ai/resources/kimi-k3-1-pro-pricing); [Kimi Code membership docs](https://www.kimi.com/code/docs/en/kimi-code/membership)
- China plans (CNY, captured 19 Oct 2026, monthly / annual): Go ¥49 / ¥468 (no Kimi Code); Plus ¥99 / ¥948; Pro ¥199 / ¥1,908; Max ¥699 / ¥6,708; Ultra ¥1,399 / ¥13,428. — [Kimi Help Center: Membership overview](https://www.kimi.com/en/help/membership/membership-overview)
- Kimi Code usage limits for new plans: "the weekly quota limit is removed ... only the rolling 5-hour rate window remains," and all plans share "the Kimi membership monthly total quota". If that monthly total is reached, Kimi Code is frozen until the reset. Legacy plans (Andante/Moderato/Allegretto/Allegro/Vivace) keep a weekly 7-day quota as well. All devices and API keys share one quota. — [Kimi Code membership docs](https://www.kimi.com/code/docs/en/kimi-code/membership); [Kimi Help Center: update rules](https://www.kimi.com/en/help/membership/membership-update-rules)
- Credits refresh monthly for both monthly and annual plans, unused credits do not roll over, and credit use "mainly depends on the amount of tokens consumed". — [Kimi Help Center: update rules](https://www.kimi.com/en/help/membership/membership-update-rules)

### Inferences
- Batch price for kimi-k3.1-pro at 60% of standard works out to about **$1.20 input / $6.00 output** (my arithmetic). Whether the 60% also applies to cached input and cache writes is not stated.
- Because K3.1 Pro's 5-minute cache write is billed at 1.0× the input price, while Anthropic charges 1.25×, caching on Kimi is never more expensive than not caching. A miss after the TTL expires costs $2.00 rather than $0.20.
- On the subscription side, the closest like-for-like comparisons are Kimi Pro ($39/month) against Claude Pro ($20/month) and Kimi Max ($99/month) against Claude Max ($100/month). Neither vendor publishes token quotas, so subscription cost per task cannot be derived from list prices.

### Gaps
- I could not render the price table on platform.kimi.ai itself (the page loads it with JavaScript). The figures above come from Moonshot's own kimi.ai explainer and are corroborated by Cloudflare, LiteLLM, Artificial Analysis and OpenRouter. I found no long-context tier and no off-peak discount; the 1M context is priced flat.
- Moonshot does not publish numeric Kimi Code quotas (tokens or requests per 5-hour window, or monthly credit size).

---

## Q2. Third-party providers: prices, quantization, throughput, uptime; median, cheapest, weighted average

### Takeaway
The market has converged on Moonshot's **$2.00 / $0.20 / $10.00**, which is the median input, cached and output price across the 33 endpoints on OpenRouter. The cheapest listed endpoints are Relace and Wafer for input (about $0.24–0.25), and Decart (promo $6.20) or Pareto ($7.00) for output. Premium routes such as Amazon Bedrock, Alibaba "Prime" and Moonshot Highspeed cost $4.00–4.60 input and $20–23 output. OpenRouter says the weighted average customers actually pay is **$0.3187/M input and $9.895/M output**, because cache-hit rates run at roughly 81–98%. Microsoft Foundry charges $2.30 / $0.23 / $11.50 when Azure hosts the model, or $2.05 / $0.20 / $10.35 through Fireworks.

### Cited Findings
**OpenRouter provider list (captured 30 Nov 2026).** Quantization comes from the MxChat snapshot of 5 Nov 2026 where available; "—" means not listed.

| Provider (OpenRouter) | Input | Output | Cache read | Latency | Throughput | Uptime | Quantization (5 Nov) |
|---|---|---|---|---|---|---|---|
| Nebius Token Factory | $2.00 | $10.00 | $0.20 | 0.79 s | 149 tok/s | 99.97% | fp4 |
| Relace | $0.2403 | $8.1523 | $0.20 | 1.26 s | 104 tok/s | 100.00% | fp4 |
| Modal | $2.00 | $10.00 | $0.20 | 0.76 s | 121 tok/s | 100.00% | mxfp4 |
| Wafer (endpoint A) | $0.253 | $8.80 | $0.18 | 0.96 s | 113 tok/s | 100.00% | mxfp4 |
| Wafer (endpoint B) | $1.80 | $9.00 | $0.18 | 0.89 s | 134 tok/s | 100.00% | mxfp4 |
| Reka AI | $2.00 | $10.00 | $0.20 | 1.03 s | 126 tok/s | 100.00% | — |
| River | $2.00 | $10.00 | $0.20 | 0.65 s | 101 tok/s | 99.83% | — |
| Doubleword | $2.00 | $10.00 | $0.20 | 0.92 s | 109 tok/s | 99.65% | — |
| DigitalOcean | $1.90 | $9.50 | $0.19 | 1.25 s | 86 tok/s | 100.00% | — |
| Parasail | $2.00 | $10.00 | $0.20 | 1.15 s | 109 tok/s | 99.95% | fp4 |
| Morph | $1.375 | $9.00 | $0.172 | 1.79 s | 87 tok/s | 99.97% | fp8 |
| Pareto Inference | $1.40 | $7.00 | $0.14 | 0.97 s | 76 tok/s | 100.00% | — |
| PrimaLabs | $2.00 | $10.00 | $0.20 | 1.07 s | 99 tok/s | 99.97% | not listed |
| inference.net (×2) | $1.80 | $9.00 | $0.227 | 0.69–0.72 s | 97–102 tok/s | 100.00% | mxfp4 |
| inference.net Fast (×2) | $2.70 | $13.50 | $0.27 | 0.60–0.66 s | 110–111 tok/s | 100.00% | mxfp4 |
| AkashML | $1.75 | $10.00 | $0.18 | 1.35 s | 91 tok/s | 100.00% | fp4 |
| io.net (5% off; list $2.40/$12.00/$0.26) | $2.28 | $11.40 | $0.247 | 1.75 s | 112 tok/s | 99.96% | — |
| Sail Research (endpoint A) | $1.0425 | $9.35 | $0.187 | 1.73 s | 55 tok/s | 99.78% | fp4 |
| Sail Research (endpoint B) | $1.4025 | $9.35 | $0.187 | 0.68 s | 63 tok/s | 99.28% | fp4 |
| Makora | $2.00 | $9.49 | $0.20 | 0.58 s | 89 tok/s | 99.13% | — |
| Together | $2.00 | $10.00 | $0.20 | 1.28 s | 49 tok/s | 98.90% | not listed |
| Fireworks (endpoint A) | $2.00 | $10.00 | $0.20 | 1.02 s | 50 tok/s | 99.43% | — |
| Fireworks (endpoint B) | $2.50 | $12.50 | $0.25 | 0.94 s | 82 tok/s | 99.54% | — |
| DeepInfra (5% off; list $2.00/$10.00/$0.20) | $1.90 | $9.50 | $0.19 | 0.98 s | 42 tok/s | 99.80% | bf16 |
| Alibaba Cloud Int. Prime | $4.60 | $23.00 | $0.23 | 3.24 s | 53 tok/s | 100.00% | — |
| Alibaba Cloud Int. | $2.30 | $11.50 | $0.23 | 2.42 s | 37 tok/s | 99.14% | not listed |
| Amazon Bedrock (endpoint A) | $4.40 | $22.00 | $0.22 | 2.29 s | 83 tok/s | 100.00% | — |
| Amazon Bedrock (endpoint B) | $4.00 | $20.00 | $0.20 | 5.96 s | 89 tok/s | 100.00% | — |
| Decart (38% off; list $2.00/$10.00/$0.20) | $1.24 | $6.20 | $0.124 | 54.99 s | 57 tok/s | 99.63% | — |
| Moonshot AI | $2.00 | $10.00 | $0.20 | 2.99 s | 31 tok/s | 100.00% | mxfp4 |
| Moonshot AI Highspeed | $4.00 | $20.00 | $0.20 | 4.73 s | 53 tok/s | 100.00% | mxfp4 |

- Table source (prices, latency, throughput, uptime): [OpenRouter providers page](https://openrouter.ai/moonshotai/kimi-k3.1-pro/providers). Quantization: [MxChat, 5 Nov 2026](https://mxchat.ai/kimi-k3-1-pro-providers-open-weights/).
- The model card says the native weights are **MXFP4 weights / MXFP8 activations (quantization-aware training)**, so fp4 and mxfp4 hosts are serving close to native precision. — [Hugging Face model card](https://huggingface.co/moonshotai/Kimi-K3.1-Pro)
- OpenRouter's headline price for the model is "$0.2403 / $8.152 per 1M", which is Relace's cheapest-endpoint price, not Moonshot's. OpenRouter counts 24 provider companies. — [OpenRouter](https://openrouter.ai/moonshotai/kimi-k3.1-pro/providers)
- **Weighted average actually paid on OpenRouter:** "$0.3187/M tokens" input and "$9.895/M tokens" output, described as "The average price customers actually pay ... Caching and discounts mean the price actually paid is often well below the listed one." — [OpenRouter](https://openrouter.ai/moonshotai/kimi-k3.1-pro/providers)
- Effective input price and cache-hit rate per provider, as OpenRouter shows them (selected rows): Wafer $0.185 effective input at 93.0% cache hits with a 14.1% token share; Relace $0.203 at 92.5% (12.6% share); DigitalOcean $0.364 at 89.8% (10.6% share); Nebius $0.433 at 87.0% (7.2% share); Moonshot AI $0.536 at 81.3% (1.8% share); Moonshot Highspeed $0.831 at 83.4%; Amazon Bedrock $0.281 at 98.5%. — [OpenRouter](https://openrouter.ai/moonshotai/kimi-k3.1-pro/providers)
- OpenRouter model-level uptime over 3 days is 99.99% and availability is 99.93%; availability "without routing" is 98.00%. The best P50 throughput across providers is 149 tok/s. — [OpenRouter](https://openrouter.ai/moonshotai/kimi-k3.1-pro/providers)

**Off-OpenRouter listings**

| Provider | Input | Cached | Output | Captured / source date |
|---|---|---|---|---|
| Microsoft Foundry (Azure-hosted "Kimi 3.1 Pro") | $2.30 | $0.23 | $11.50 | Blog 5 Nov 2026 |
| Microsoft Foundry: Fireworks on Foundry (FW-Kimi-K3.1-Pro, Global Standard) | $2.05 | $0.20 | $10.35 | Blog 10 Nov 2026 |
| Cloudflare Workers AI | $2.00 | $0.20 | $10.00 | Captured 30 Nov |
| Alibaba Cloud Model Studio: Singapore (International) and US-scope | $2.00 | $0.20 | $10.00 | Page updated 5 Nov 2026 |
| Alibaba Cloud Model Studio: Beijing, Frankfurt, Virginia, Tokyo, Hong Kong (Global scope) | $1.837 | $0.184 | $9.611 | Page updated 5 Nov 2026 |
| QwenCloud | Same structure: $2 / $0.2 / $10 (International, US) and $1.837 / $0.184 / $9.611 (Global) | | | Captured 30 Nov |
| Baseten, Databricks, GMI Cloud, Nebius AI Studio, Together AI, Fireworks AI, OpenCode Go (per LiteLLM price file) | $2.00 | $0.20 | $10.00 | LiteLLM prices updated 24 Nov 2026 |
| Inference APIs (LiteLLM) | $2.60 | $0.26 | $13.00 | LiteLLM, 24 Nov |
| Kyma API (LiteLLM) | $2.70 | $0.27 | $13.50 | LiteLLM, 24 Nov |
| EmpirioLabs AI (LiteLLM) | $2.00 | $1.80 (sic) | $10.00 | LiteLLM, 24 Nov |
| Hugging Face (Inference Providers) | $1.24 | — | $6.20 | Cut 25 Nov 2026 (Sovyron) |
| JZSTOKEN | $1.17 | $0.0778 | $5.84 (cache write $1.17) | Sovyron, 29 Nov |

- Microsoft Foundry, Azure-hosted: "Kimi 3.1 Pro | $2.30 | $0.23 | $11.50". Foundry lists output limits at 262.144K tokens. — [Microsoft Foundry blog, 5 Nov 2026](https://techcommunity.microsoft.com/blog/azure-ai-foundry-blog/moonshot-ai%E2%80%99s-kimi-k3-1-pro-comes-to-microsoft-foundry/4570292); [Foundry catalog](https://ai.azure.com/catalog/models/Kimi-K3.1-Pro)
- Fireworks on Foundry: "FW-Kimi-K3.1-Pro | Global Standard | $2.05 | $0.20 | $10.35". Its data is processed outside Microsoft systems and outside Foundry's data-residency terms. — [Microsoft Foundry blog, 10 Nov 2026](https://techcommunity.microsoft.com/blog/azure-ai-foundry-blog/introducing-kimi-k3-1-pro-through-fireworks-on-microsoft-foundry/4571875); [Foundry catalog (FW)](https://ai.azure.com/catalog/models/FW-Kimi-K3.1-Pro)
- Cloudflare: $2.00 / $10.00 / $0.20 cached. — [Cloudflare AI docs](https://developers.cloudflare.com/ai/models/moonshotai/kimi-k3.1-pro/)
- Alibaba Model Studio shows "only the original pricing ... excluding limited-time promotions". The regional prices are as in the table. — [Alibaba Cloud Model Studio](https://www.alibabacloud.com/help/en/model-studio/kimi-k3-1-pro); [QwenCloud](https://docs.qwencloud.com/models/kimi-k3-1-pro)
- LiteLLM (as of 29 Nov 2026): across 13 providers, input ranges from $2.00 to $2.70. NVIDIA NIM is listed without a price. — [LiteLLM](https://models.litellm.ai/models/kimi-k3.1-pro)
- Sovyron (updated 29 Nov 2026) says 78 providers carry the model, with the cheapest output at $5.46 on Liquid Inference. It also lists the model in 5 flat-rate subscription plans, including OpenCode Go "from $10/mo". — [Sovyron](https://sovyron.com/models/kimi-k3-1-pro/)
- Fireworks batch mode is 50% off input and output. — [oneaiapikey.com (read 26 Nov 2026)](https://oneaiapikey.com/resources/blog/cheap-open-model-api-prices)
- **Artificial Analysis:** In $2.00, Out $10.00, cache discount 90%. The blended price is **$1.54/M** on a 7:2:1 cache-hit/input/output ratio. Cost per Intelligence Index task is **$3.68**. The Intelligence Index run used 113M output tokens and 7.01B input tokens. Output speed is 36 tok/s on Kimi's API, 33.3 minutes per task. AA calls it "expensive" next to open-weight peers (median $0.53 in / $2.10 out). The page mentions both "21 of 21 providers" and "19 API providers". — [Artificial Analysis](https://artificialanalysis.ai/models/kimi-k3-1-pro)
- In MxChat's measured test (5 Nov 2026, 17 endpoints, identical 4,174-input / 579-output request), 1,000 answers cost $6.22 on Relace and $28.28 on Moonshot Highspeed, with 12 of 17 endpoints between $12.72 and $14.91. Moonshot's own endpoint had a median of 21.24 s. — [MxChat](https://mxchat.ai/kimi-k3-1-pro-providers-open-weights/)
- OpenRouter's default routing spread requests across hosts at about the common $2/$10 rate. Adding `:floor` routed every request to Relace and more than halved the cost. — [MxChat](https://mxchat.ai/kimi-k3-1-pro-providers-open-weights/)
- Licence: companies selling API access with group revenue above $20M over 12 months need a separate agreement with Moonshot. This is MxChat's reading of the licence. — [MxChat](https://mxchat.ai/kimi-k3-1-pro-providers-open-weights/)

### Inferences
- **Median across the 33 OpenRouter endpoints at displayed prices** (my calculation): input **$2.00**, output **$10.00**, cache read **$0.20**. Thirteen endpoints are below $2.00 input, eleven are at exactly $2.00, and nine are above.
- **Cheapest at list price:** input is Relace at $0.2403, with Wafer A at $0.253. Output is Pareto at $7.00 (list) or Decart at $6.20 (38% promo). Cache read is Decart at $0.124 (promo) or Pareto at $0.14 (list).
- Relace's and Wafer A's input prices of about $0.24–0.25 sit right next to their $0.18–0.20 cache-read prices. That suggests the uncached input is priced almost like a cache hit, which only pays off for input-heavy workloads. MxChat noted Relace is "the outlier on input, not output". Treat these as unusual and changeable: Relace was $0.39 input on 5 Nov.
- Amazon Bedrock's two endpoints ($4.00 and $4.40) differ by exactly 10%, which matches Bedrock's usual regional-endpoint premium. Artificial Analysis labels a Bedrock route "Amazon High Speed". The 2× price likely reflects a high-speed tier, but this is unconfirmed.
- Because OpenRouter's effective input price ($0.3187) is about 1/6 of list, cost-per-task conversions should use measured cache-hit ratios. Applying list input prices to all input tokens would overstate cost for agentic workloads.
- Moonshot's own endpoint is among the slowest on OpenRouter at 31 tok/s, against 149 tok/s for Nebius at the same price. For wall-clock-sensitive tasks, the provider choice matters more than price.

### Gaps
- **Groq:** I found no Groq listing for Kimi K3.1 Pro on OpenRouter, LiteLLM or Artificial Analysis.
- **Baseten:** only LiteLLM's price-file entry ($2.00 / $0.20 / $10.00). I did not fetch Baseten's own page. Fireworks and Together are confirmed through OpenRouter and LiteLLM but not their own pricing pages.
- Quantization for about half the OpenRouter endpoints, including River, Reka, Doubleword, DigitalOcean, Pareto, Makora, Decart, Bedrock and io.net, was not shown in what I captured.
- OpenRouter's throughput and latency are P50 snapshots over a rolling window, not guarantees.

---

## Q3. Anthropic list prices for Claude Opus 5.5, Sonnet 5.5, Haiku 5.5, Fable 5.1 / 5.2, and tokenizer effects

### Takeaway
Anthropic's current list prices are: **Opus 5.5 $4 / $20**, **Sonnet 5.5 $2 / $10** (the same headline rate as Kimi K3.1 Pro), **Haiku 5.5 $0.10 / $0.50** up to 100K-token prompts and $0.50 / $2.50 above that, **Fable 5.2 $8 / $40**, and **Fable 5.1 $10 / $50** (now listed as legacy). 5-minute cache writes cost 1.25× input and 1-hour writes cost 2×. Cache reads cost 0.05× input on Opus and Sonnet 5.5 and 0.025× on Fable 5.1 and 5.2. Batch is 50% off, US-only inference adds 1.1×, and fast mode is a premium. Claude 4.7+ tokenizers produce about 30% more tokens than earlier Claude models. One measured prompt was 64% more tokens on Claude Sonnet 5.5 than on Kimi.

### Cited Findings
**Claude API list prices (captured 30 Nov 2026)**

| Model | Input | 5-min cache write | 1-hour cache write | Cache read (hit) | Output | Batch input / output |
|---|---|---|---|---|---|---|
| Claude Fable 5.2 | $8 | $10 | $16 | $0.20 (0.025×) | $40 | $4 / $20 |
| Claude Fable 5.1 (legacy on claude.com) | $10 | $12.50 | $20 | $0.25 (0.025×) | $50 | $5 / $25 |
| Claude Opus 5.5 | $4 | $5 | $8 | $0.20 (0.05×) | $20 | $2 / $10 |
| Claude Sonnet 5.5 | $2 | $2.50 | $4 | $0.10 (0.05×) | $10 | $1 / $5 |
| Claude Haiku 5.5, prompts ≤100K tokens | $0.10 | $0.125 | $0.20 | $0.01 | $0.50 | $0.05 / $0.25 |
| Claude Haiku 5.5, prompts >100K tokens | $0.50 | $0.625 | $1.00 | $0.05 | $2.50 | $0.25 / $1.25 |
| Claude Mythos 5.2 (limited availability) | $8 | $10 | $16 | $0.20 | $40 | $4 / $20 |
| Claude Opus 5 / 4.8 / 4.7 (older reference) | $5 | $6.25 | $10 | $0.50 | $25 | $2.50 / $12.50 |
| Claude Sonnet 5 (older reference) | $2 | $2.50 | $4 | $0.20 | $10 | $1 / $5 |

- Table source: [Anthropic pricing docs](https://docs.anthropic.com/en/docs/about-claude/pricing). The consumer-facing pricing page shows the same Fable 5.2, Opus 5.5, Sonnet 5.5 and Haiku 5.5 prices and moves Fable 5.1 to "Legacy models". — [claude.com/pricing](https://claude.com/pricing)
- Footnotes: "Cache hits and refreshes on Claude Fable 5.2, Claude Mythos 5.2, Claude Fable 5.1, and Claude Mythos 5.1 are priced at 0.025x the base input price". "Cache hits ... on Claude Opus 5.5 and Claude Sonnet 5.5 are priced at 0.05x". "All other models use the standard 0.1x multiplier." — [Anthropic pricing docs](https://docs.anthropic.com/en/docs/about-claude/pricing)
- Sonnet 5's $2/$10 was introductory pricing through 31 Aug 2026. It "is now the standard price", and the planned rise to $3/$15 "will not occur". — [Anthropic pricing docs](https://docs.anthropic.com/en/docs/about-claude/pricing)
- **Long context:** "Claude 4.6 and later models (except Claude Haiku 5.5) ... include the full 1M token context window at standard pricing." Haiku 5.5 switches to its higher prices when the prompt, counted with cache reads and writes, exceeds 100,000 tokens. — [Anthropic pricing docs](https://docs.anthropic.com/en/docs/about-claude/pricing)
- **Batch:** "50 percent discount on both input and output tokens". It can be combined with prompt caching. — [Anthropic pricing docs](https://docs.anthropic.com/en/docs/about-claude/pricing)
- **US-only data residency:** "For Claude 4.6 and later models, specifying US-only inference through the `inference_geo` parameter incurs a 1.1x multiplier on all token pricing categories, including input tokens, output tokens, cache writes, and cache reads." This applies on the Claude API, Claude Platform on AWS, Claude on Google Cloud (Anthropic-managed), and Foundry US Data Zone. On Bedrock and Vertex, regional or multi-region endpoints carry a 10% premium over global. — [Anthropic pricing docs](https://docs.anthropic.com/en/docs/about-claude/pricing)
- **Fast mode** (up to 2.5× output speed): Opus 5.5 $8 / $40; Fable 5.2 and Mythos 5.2 $16 / $80; Opus 5 and 4.8 $10 / $50. It stacks with caching and data-residency multipliers and is not available with Batch. — [Anthropic pricing docs](https://docs.anthropic.com/en/docs/about-claude/pricing)
- **Agent overheads that add billable tokens:** tool-use system prompt of 286 tokens on Opus, Sonnet and Haiku 5.5; bash tool +325 input tokens and text editor tool +974 on Claude 4.7+ models; web search $10 per 1,000 searches; Managed Agents $0.08 per session-hour; code execution $0.05 per container-hour after 1,550 free hours per month (claude.com says "50 free hours of usage daily"). — [Anthropic pricing docs](https://docs.anthropic.com/en/docs/about-claude/pricing); [claude.com/pricing](https://claude.com/pricing)
- **Tokenizer:** "Claude 4.7 and later models and Claude Mythos Preview use a newer tokenizer ... This tokenizer produces approximately 30% more tokens for the same text. The exact increase depends on the content and workload shape." — [Anthropic pricing docs](https://docs.anthropic.com/en/docs/about-claude/pricing); [Anthropic token-counting docs](https://platform.claude.com/docs/en/build-with-claude/token-counting)
- **Kimi's tokenizer:** the model card lists a vocabulary size of **160K**. — [Hugging Face model card](https://huggingface.co/moonshotai/Kimi-K3.1-Pro)
- **Measured Kimi vs Claude token counts on the same text:** one English retrieval-augmented support-bot prompt (system prompt plus four documentation passages) was "4,174 input tokens on Kimi and 6,838 on Claude, 64% more" (Claude Sonnet 5.5, billed counts via OpenRouter, 29 Oct 2026). At identical $2/$10 rates, 1,000 answers cost $12.76 on Kimi K3.1 Pro (default reasoning, 441 output tokens per answer) against $17.17 on Sonnet 5.5 (349 output tokens per answer). — [MxChat pricing test](https://mxchat.ai/kimi-k3-1-pro-pricing-chatbot-test/); [MxChat providers test](https://mxchat.ai/kimi-k3-1-pro-providers-open-weights/)
- Tokenwatt published a cross-vendor tokenizer comparison on code (tokens per KB). It found billed counts match the public tokenizers for Kimi K2.6 and others, and that "Claude and Gemini publish no tokenizer, so ... the providers' billed counts are the only source." — [tokenwatt.io](https://www.tokenwatt.io/blog/tokenizer-tax-2026.html)
- Both vendors offer counting endpoints for measuring your own text: Moonshot's `/v1/tokenizers/estimate-token-count` with `model: "kimi-k3.1-pro"`, and Anthropic's token-counting endpoint, which counts with the tokenizer of the model you pass. — [Kimi estimate tokens](https://platform.kimi.ai/docs/api/estimate); [Anthropic token counting](https://platform.claude.com/docs/en/build-with-claude/token-counting)

### Inferences
- At list prices, Sonnet 5.5 and Kimi K3.1 Pro share the same $2 / $10 headline rate. Sonnet 5.5's cache read is cheaper ($0.10 against $0.20), but its 5-minute cache write costs more ($2.50 against $2.00). If the same text produces 30–64% more tokens on Claude, Sonnet 5.5's effective cost per unit of text is about 1.3–1.6× Kimi's on input-dominated workloads. This rests on a single prompt sample for the 64% figure.
- Opus 5.5 at $4 / $20 is exactly 2× Kimi standard and equal to Kimi Highspeed on uncached input and output. Kimi's Highspeed cache read ($0.20) equals Opus 5.5's.
- For cost per task, the tokenizer gap applies to output too, not just input. The MxChat evidence measured input only. Reasoning-length differences, such as Kimi at default `max` effort, can easily outweigh the tokenizer effect.

### Gaps
- I found only one primary measurement (MxChat, English documentation text) comparing Kimi K3.1 Pro and Claude 4.7+ token counts on identical text. Tokenwatt's per-KB figures for Kimi and Claude on code were not retrieved. There is no evidence for non-English text, code-heavy agent traces, or images.
- Anthropic does not publish its tokenizer, so token ratios can only be measured empirically.
- Bedrock and Vertex (Google-managed) prices for Claude 5.5 models were not captured; Anthropic points to those vendors' own pages.

---

## Q4. Claude Pro / Max / Team subscriptions, compared with Kimi Code subscriptions

### Takeaway
Claude Pro costs $20/month, or $17/month billed annually at $200 up front. Max is $100/month (5× Pro usage plus $100/month in API credits) and Ultra is $200/month (10× Pro weekly usage, no 5-hour limit, $200/month in API credits). Team seats cost $25 Standard or $125 Premium monthly, and $20 / $100 billed annually. Enterprise is $20 per seat plus usage at API rates. Kimi's Kimi Code-capable plans cost $19, $39, $99 and $199 monthly. The price points are similar, but neither vendor publishes token quotas.

### Cited Findings
| Plan | Monthly | Annual (effective monthly) | Usage | Notes |
|---|---|---|---|---|
| Claude Free | $0 | — | Limited per 5 hours and per week | No Claude Code |
| Claude Pro | $20 | $17 ($200 billed up front) | 1× baseline | Claude Code included. Fable only via paid usage credits |
| Claude Max | $100 | Monthly only | 5× Pro every 5 hours and every week | Fable up to 50% of weekly limit. $100/month API credits |
| Claude Ultra | $200 | Monthly only | 10× Pro weekly; no 5-hour limit (verified accounts) | $200/month API credits |
| Claude Team Standard | $25/seat | $20/seat | More than Pro | 2–150 seats |
| Claude Team Premium | $125/seat | $100/seat | 5× Standard | Fable 50% of weekly limit. Up to $500/month API credits (team) |
| Claude Enterprise | — | $20/seat + usage at API rates | Usage-billed | Annual only |

- Pro, Max and Ultra prices, the usage multipliers, Fable access and the API credits: [claude.com/pricing](https://claude.com/pricing) (captured 30 Nov 2026)
- "Max gives you 5x the usage of Pro, every 5 hours and every week. Ultra gives you 10x the weekly usage of Pro, with no 5-hour limit for verified accounts." Usage is shared across web, desktop, mobile and Claude Code. Paid plans can "turn on usage credits to keep working at standard API rates". — [claude.com/pricing FAQ](https://claude.com/pricing)
- Enterprise: "$20 per seat per month plus usage billed at API rates". — [claude.com/pricing FAQ](https://claude.com/pricing)
- Team: Standard "$25 per member per month, billed monthly; $20 ... billed annually". Premium "$125 ... monthly; $100 ... annually". Minimum two members, up to 150 seats, US prices. — [Claude Help Center: Team plan](https://support.claude.com/en/articles/9266767-what-is-the-team-plan); corroborated by [Claude Team updates](https://claude.com/resources/articles/claude-team-updates) and [theaitoolaudit.com (checked 16 Nov 2026)](https://www.theaitoolaudit.com/2026/11/claude-team-plan-explained.html)
- Euro prices (Belgian account, excluding tax, recorded 28 Sep 2026 and still the same on an 8 Nov 2026 invoice): Pro €18/month or €180/year, Max €90, Ultra €180. — [MACCUS](https://maccus.fr/en/claude-subscription-plans/)
- Kimi plans for comparison: Plus $19, Pro $39, Max $99, Ultra $199 monthly (annual effective $15, $31, $79, $159). Kimi Code is included from Plus upward, and Highspeed from Pro upward. — [Kimi Help Center](https://www.kimi.ai/help/membership/membership-pricing)

### Inferences
- Kimi's subscriptions are Moonshot-only products. The K3.1 Pro open weights also appear in third-party flat-rate plans, for example OpenCode Go "from $10/mo" per Sovyron, which have no Claude equivalent.
- Claude Max and Ultra bundle API credits equal to their monthly price. This changes the "subscription vs API" comparison for builders, and Kimi offers nothing like it: Moonshot says membership does not replace API billing.

### Gaps
- Neither Anthropic nor Moonshot publishes token or message quotas for any tier, so the cost per task under a subscription cannot be derived from public data.
- I did not confirm Kimi's Team or Enterprise offerings.

---

## Q5. Has Moonshot or any provider changed Kimi K3.1 Pro pricing since launch?

### Takeaway
Moonshot's first-party price has not changed since launch: $2 / $0.20 / $10, checked 24 Oct 2026 and still listed on 27–30 Nov. Third-party prices have moved a lot. Hugging Face cut its price 38% on 25 Nov. Alibaba reportedly cut from $2.30 to $2.00 on 19 Nov, which conflicts with OpenRouter still showing $2.30 today. NanoGPT, DevPass and Venice also cut. Several OpenRouter hosts (Relace, Sail Research, Morph) have re-priced repeatedly, and Morph oscillates about 5% within a single day.

### Cited Findings
- Moonshot's explainer, updated 27 Nov 2026, still shows $2 / $10 / $0.20 with "Rates checked on October 24, 2026". LiteLLM (29 Nov), Artificial Analysis and OpenRouter (30 Nov) show the same first-party rates. — [kimi.ai](https://www.kimi.ai/resources/kimi-k3-1-pro-pricing); [LiteLLM](https://models.litellm.ai/models/kimi-k3.1-pro); [Artificial Analysis](https://artificialanalysis.ai/models/kimi-k3-1-pro)
- Kimi membership plans were renamed (legacy Andante/Moderato/Allegretto/Allegro/Vivace became Go/Plus/Pro/Max/Ultra) "with pricing unchanged", and the weekly Kimi Code quota was removed for new members. — [Kimi Code membership docs](https://www.kimi.com/code/docs/en/kimi-code/membership)
- Alibaba on OpenRouter, 19 Nov 2026: input $2.30 → $2.00, output $11.50 → $10.00, cache read $0.23 → $0.20 (−13%). — [tokenbarometer.com](https://tokenbarometer.com/changes/2026-11-19-moonshot-kimi-k3-1-pro-alibaba-price_down-1). **This conflicts with** OpenRouter on 30 Nov, which still shows "Alibaba Cloud Int." at $2.30 / $11.50 / $0.23. — [OpenRouter](https://openrouter.ai/moonshotai/kimi-k3.1-pro/providers)
- Sovyron's price-change log (tracking since 24 Oct 2026): Hugging Face $2 / $10 → $1.24 / $6.20 on 25 Nov (−38%); NanoGPT $2 / $10 → $1.40 / $7 on 16 Nov; DevPass $2 / $10 → $1.90 / $9.50 on 6 Nov; Venice $3 / $15 → $3.75 / $18.75 on 31 Oct, then → $2 / $10 on 5 Nov. Kilo Gateway and the OpenRouter headline price swung between about $0.24 / $8.40 and $2–4 / $10–20 between 13 and 29 Nov. — [Sovyron](https://sovyron.com/models/kimi-k3-1-pro/)
- On 29 Nov 2026, Morph (fp8) toggled several times between $1.38 / $9.00 and $1.31 / $8.55, a ±5% move. — [SF·SIX price changes](https://sfsi.exchange/ai-price-changes)
- Comparing the 5 Nov snapshot with 30 Nov on OpenRouter: Relace input went from $0.39 to $0.2403 and output from $7.94 to $8.15. Sail Research went from $0.63 / $30.18 to $1.0425–1.4025 / $9.35. Morph went from $1.91 / $0.47 cached / $12.00 to $1.375 / $0.172 / $9.00. Wafer went from $1.80 / $9.00 to one endpoint unchanged plus a new $0.253 / $8.80 endpoint. — [MxChat, 5 Nov](https://mxchat.ai/kimi-k3-1-pro-providers-open-weights/); [OpenRouter, 30 Nov](https://openrouter.ai/moonshotai/kimi-k3.1-pro/providers)
- Promotions currently shown on OpenRouter (temporary, not list): Decart 38% off, io.net 5% off, DeepInfra 5% off. — [OpenRouter](https://openrouter.ai/moonshotai/kimi-k3.1-pro/providers)
- Launch-period context: MxChat reports that on about 29 Oct, Moonshot was the only host on OpenRouter. By 5 Nov there were 20 endpoints from 15 companies, after the weights opened on 4 Nov. — [MxChat](https://mxchat.ai/kimi-k3-1-pro-providers-open-weights/)

### Inferences
- **Stable list prices for modelling:** Moonshot standard at $2 / $0.20 / $10 (Highspeed $4 / $0.20 / $20); Microsoft Foundry at $2.30 / $0.23 / $11.50 (Azure) and $2.05 / $0.20 / $10.35 (Fireworks); Claude per the Anthropic table above.
- **Promotional or volatile, to be treated as snapshots:** Decart, io.net, DeepInfra, Hugging Face's $1.24 / $6.20 (which matches Decart's 38%-off price and may be the same underlying offer, unconfirmed), and Relace, Wafer A, Sail and Morph input prices.
- The Alibaba conflict may be because there are two Alibaba endpoints, or the cut may have been reversed. I could not resolve it.

### Gaps
- No Moonshot announcement of any K3.1 Pro price change was found. Absence is inferred from unchanged listings.
- No price history for Fireworks, Together or Baseten direct pages was found.
- I found no evidence of any Anthropic price change for Opus, Sonnet or Haiku 5.5 or Fable 5.2 since their launches. I did not specifically search Anthropic's price history beyond the Sonnet 5 note above.
