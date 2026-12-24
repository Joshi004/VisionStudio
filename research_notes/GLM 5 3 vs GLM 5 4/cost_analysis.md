# Cost of using GLM-5.3 vs GLM-5.4

All prices were read on 24 December 2026 unless a different date is given. USD per 1M tokens, written as input / cached input / output, unless marked CNY. No currency conversion is used anywhere. "Calculation" means the researcher's own arithmetic from the cited inputs.

Correction to the brief: GLM-5.4 is no longer only on Z.ai. Its weights are public (first public commit 23 Dec 2026) and many hosts serve it.

## 1. List prices and hosts

### Takeaway
Z.ai charges the same for both models, in USD and in CNY. GLM-5.3 is much cheaper elsewhere because dozens of host endpoints compete on it; most GLM-5.4 hosts still charge Z.ai's list price.

### Cited Findings
**Official Z.ai prices**
- GLM-5.4: $1.40 / $0.26 / $4.40. GLM-5.3: $1.40 / $0.26 / $4.40. Cached-input storage is "Limited-time Free" for both, with no end date given — [Z.ai pricing](https://docs.z.ai/guides/overview/pricing.md)
- China platform: both models CNY 8 / 2 / 28 per 1M tokens, cache storage free for a limited time — [bigmodel.cn pricing](https://docs.bigmodel.cn/cn/guide/start/pricing.md)
- Some comparison sites show $1.20 / $4.00-4.18, or say 5.4 has no API price. These conflict with the official page; the "no API price" articles date from late November, before the API price was listed — e.g. [OpenCode](https://opencode.ai/de/data/compare/zhipuai/glm-5-3/zhipuai/glm-5-4), [eesel, 25 Nov](https://www.eesel.ai/blog/glm-5-4-pricing)

**Hosts' own pages or APIs**

| Host | GLM-5.3 | GLM-5.4 | Source |
|---|---|---|---|
| DeepInfra (fp4, both) | $0.5625 / $0.125 / $2.50 | $1.19 / $0.221 / $3.74 | [5.3 API](https://api.deepinfra.com/models/zai-org/GLM-5.3), [5.4 API](https://api.deepinfra.com/models/zai-org/GLM-5.4) |
| Together | $1.26 / $0.234 / $3.96 | Not listed | [Together](https://www.together.ai/pricing) |
| Fireworks standard | $1.40 / $0.26 / $4.40 | Not listed | [Fireworks](https://fireworks.ai/pricing) |
| Fireworks Flex or Spot | $0.70 / $0.13 / $2.20 | Not listed | [Fireworks](https://fireworks.ai/pricing) |
| Fireworks Flex Spot (Tier 3+/Enterprise) | $0.35 / $0.065 / $1.10 | Not listed | [Fireworks](https://fireworks.ai/pricing) |
| Baseten | $1.40 / $0.14 / $4.40 | $1.40 / $0.18 / $4.40 | [Baseten](https://www.baseten.co/pricing/) |
| Novita | $1.40 / $0.26 / $4.40 | $1.40 / $0.26 / $4.40 | [Novita API](https://api.novita.ai/v3/openai/models) |
| Cloudflare Workers AI | $1.40 / $0.26 / $4.40 | Not found on page | [Cloudflare](https://developers.cloudflare.com/workers-ai/platform/pricing/) |
| SiliconFlow | $1.40 / $0.26 / $4.40 | Not found on page | [SiliconFlow](https://www.siliconflow.com/pricing) |
| Parasail | $1.40 / $0.26 / $4.40 | Not found on its docs page, but on OpenRouter | [Parasail](https://docs.parasail.io/parasail-docs/billing/pricing) |

**Through OpenRouter (live endpoint API)**
- GLM-5.4 has 18 endpoints. Input runs from $1.19 to $1.61 and output from $3.74 to $6.50. Cheapest: Nex AGI $1.19 / $0.221 / $3.74 (15% discount, provisional provider) and Prime Intellect $1.20 / $0.22 / $4.00. Z.ai, Bedrock global, Nebius, Modal, Friendli, Parasail and Crusoe are at $1.40 / $0.26 / $4.40; Mistral and Baseten match that with $0.18 cached — [5.4 endpoints](https://openrouter.ai/api/v1/models/z-ai/glm-5.4/endpoints)
- GLM-5.3 has about 50 endpoints, from $0.0698 / $0.0703 / $1.32 (Relace, fp4) to $2.73 / $0.273 / $8.58 (Baseten fast). Examples in between: SiliconFlow fp8 $0.70 / $0.13 / $1.90; Tenstorrent fp8 $0.40 / $0.03 / $0.80; Cloudflare $0.45 / free / $2.00 — [5.3 endpoints](https://openrouter.ai/api/v1/models/z-ai/glm-5.3/endpoints)
- Average price customers actually paid on OpenRouter, caching included: GLM-5.3 $0.1623 input and $2.722 output; GLM-5.4 $0.3386 input and $4.495 output — [5.3](https://openrouter.ai/z-ai/glm-5.3), [5.4](https://openrouter.ai/z-ai/glm-5.4)
- OpenRouter also lists a free GLM-5.3 variant and a batch variant ($0.28 / $0.061 / $1.249); none was listed for 5.4 — [OpenRouter models API](https://openrouter.ai/api/v1/models)

### Inferences
- Calculation: the average input price paid on OpenRouter is about 2.1x higher for 5.4 (0.3386 / 0.1623) and output about 1.65x higher (4.495 / 2.722).
- Many of the cheapest 5.3 endpoints are fp4. A low price may come with lower accuracy, so quantisation should be checked before comparing.

### Gaps
- Cloudflare and SiliconFlow charge less through OpenRouter than on their own pages. No explanation or end date was found.
- Host prices for 5.4 may move quickly, since the weights had been public for one day.

## 2. Tokens and cost per task

### Takeaway
In the only like-for-like test found, GLM-5.4 used 33% fewer output tokens but 5% more input, so cost per task was almost the same ($5.08 vs $5.01) with a higher score. One user reports the opposite, about 1.5x more tokens at Max.

### Cited Findings
**Artificial Analysis, same index version (v5.0.2), both at Max effort, priced at Z.ai rates**

| Measure | GLM-5.3 (Max) | GLM-5.4 (Max) |
|---|---|---|
| Intelligence Index | 32 | 42 |
| Cost per task | $5.01 | $5.08 |
| Output tokens per task | 119k | 79.4k |
| Input tokens per task | 16.2M | 17M |
| Minutes per task | 23.0 | 13.2 |
| Source | [archived 12 Dec](https://web.archive.org/web/20261212124900/https://artificialanalysis.ai/models/glm-5-3) | [archived 15 Dec](https://web.archive.org/web/20261215150809/https://artificialanalysis.ai/models/glm-5-4) |

- Whole-run totals on v5.0.2, both archived 4 Dec: 5.3 used 10.3B input and 135M output; 5.4 used 10.4B input and 123M output — [5.3](https://web.archive.org/web/20261204102202/https://artificialanalysis.ai/models/glm-5-3), [5.4](https://web.archive.org/web/20261204102126/https://artificialanalysis.ai/models/glm-5-4). This unweighted gap is only 9%; the per-task figures are weighted by benchmark.
- Lower effort, v5.0.2, output per task: 5.4 high 56.2k (index 36) and low 44.3k (index 31); 5.3 low 52k (index 23) — same archived pages as the table
- The live page uses a newer index version: 5.4 Max scores 37, costs $6.57 per task and uses 86.9k output and 22.4M input tokens — [Artificial Analysis 5.4](https://artificialanalysis.ai/models/glm-5-4). 5.3 shows N/A and is marked deprecated — [Artificial Analysis 5.3](https://artificialanalysis.ai/models/glm-5-3). Do not compare $6.57 with $5.01: the versions differ.
- By host, a 5.4 task costs from $3.86 (Multiverse Computing), $4.68 (Mistral) and $4.79 (Baseten), and varies up to 4.2x — [Artificial Analysis providers](https://artificialanalysis.ai/models/glm-5-4/providers)
- Coding agents: OpenCode with GLM-5.3 (Max) averages $5.41 and 52.8 minutes per task and scores 40 — [Artificial Analysis](https://artificialanalysis.ai/agents/coding-agents/opencode)

**Real use in OpenCode**
- GLM-5.4: $0.56 and 1.5M tokens per session on average, 95% cache ratio — [OpenCode 5.4](https://opencode.ai/data/zhipuai/glm-5-4)
- GLM-5.3: $0.82 and 2.6M tokens per session on average, 95% cache ratio — [OpenCode 5.3](https://opencode.ai/data/zhipuai/glm-5-3)
- OpenCode prices both at $1.20 input and $4.18 output, not Z.ai's rates (same pages)

**Vendor and user reports**
- Z.ai says output length falls 10-14% on most of the benchmarks it cites (e.g. MMLU-Pro), but this comes from a 30B test model, not GLM-5.4. It also says 5.4 can get caught in overly long "marathon thinking" loops — [Z.ai GLM-5.4 docs](https://docs.z.ai/guides/llm/glm-5.4.md)
- One Reddit user: token use "seems to be 1.5x of GLM 5.3 on Max level thinking" — [quoted by eesel](https://www.eesel.ai/blog/glm-5-4-pricing). Contradicted by the Artificial Analysis figures above.

**A default that can raise input cost**
- On the standard API, 5.4 keeps earlier reasoning in context by default (`clear_thinking` = false). For earlier models this was off by default on the standard API and already on for the Coding Plan endpoint — [Z.ai thinking mode](https://docs.z.ai/guides/capabilities/thinking-mode.md)

### Inferences
- Calculation: output 79.4/119 = -33%; input 17/16.2 = +5%; cost 5.08/5.01 = +1.4%; time 13.2/23.0 = -43%.
- In long agent tasks input dominates the bill. For 5.4, output costs 0.0794 x $4.40 = $0.35 of $5.08 (7%), which is why fewer output tokens barely change the cost.
- `clear_thinking` = false could add input tokens in multi-turn use when the client returns past reasoning. The size is unmeasured, and cached tokens cost far less than fresh ones. Self-hosted chat templates default to false for both models.
- OpenCode's 32% lower session cost is not proof of efficiency: tasks, users and effort levels are not matched.

### Gaps
- No controlled coding-agent test with 5.3 and 5.4 in the same harness was found. No comparison at equal lower effort beyond "low".
- The Reddit thread was read only through a secondary article.

## 3. GLM Coding Plan

### Takeaway
On the subscription GLM-5.4 is clearly the better deal: each token uses about a third fewer credits than 5.3, so the same plan covers about 50% more tokens.

### Cited Findings

| Plan | Monthly price | 5-hour credits | Weekly credits |
|---|---|---|---|
| Lite | $18 | 2,000 | 10,000 |
| Pro | $80 | 12,000 | 60,000 |
| Max | $168 | 28,000 | 140,000 |
| Team Standard (per seat) | $88 | 15,000 | 66,000 |
| Team Premium (per seat) | $188 | 35,000 | 155,000 |

- Credits: [Z.ai overview](https://docs.z.ai/devpack/overview.md) and [Team plan](https://docs.z.ai/devpack/teamplan.md). Z.ai's docs confirm only "starting at just 18 USD per month". The other prices are from [eesel, 25 Nov](https://www.eesel.ai/blog/en/glm-5-4-pricing.md), which also lists 20% off quarterly and 30% off yearly (Team: 10% off yearly).
- Credit multipliers (input / cached / output): GLM-5.4 4.6 / 1.1 / 16; GLM-5.3 6.9 / 1.7 / 24. Credits = sum of tokens x multiplier, divided by 10,000 — [Z.ai overview](https://docs.z.ai/devpack/overview.md)
- Off-peak use costs 50% of the standard credits. Peak is Monday to Friday, 14:00-18:00 UTC+8 (same source)
- Z.ai's weekly token estimate at 95% cache hits: 5.4 gets 72-146M (Lite), 440-870M (Pro), 1,014-2,028M (Max); 5.3 gets 48-97M, 290-580M, 676-1,352M. Low end is all peak, high end all off-peak (same source)
- Legacy Plan V2 and legacy Team: 5.4 counts 0.67x off-peak and 2x peak; 5.3 counts 1x and 3x — [plan notice](https://docs.z.ai/devpack/notice/usage-revision.md)
- All plans include 5.4, 5.3 and 5.3-Flash. Promotion: 5.3-Flash at half credits from 24 Nov 2026 to 31 Jan 2027 — [Z.ai overview](https://docs.z.ai/devpack/overview.md). The legacy-plan notice gives 24 Dec as the end date.
- Changes: credit-based plans replaced the old ones for new buyers on 30 July 2026; existing subscribers kept their terms until the end of the billing cycle — [plan notice](https://docs.z.ai/devpack/notice/usage-revision.md)
- A price tracker shows Pro $72 and Max $160 in July, then $80 and $168 by 7 September — [July](https://usagepricing.com/blueprint/activity/zhipu-ai-2026-07-22-price-change), [September](https://www.usagepricing.com/blueprint/activity/zhipu-ai-2026-09-07-coding-plan-team-pricing) (read as search summaries)
- Extra Credits Packs last 2 months, with at most 3 purchases a month; the price is shown only at purchase — [terms](https://docs.z.ai/legal-agreement/credits-pack.md)

### Inferences
- If 5.4 really used 1.5x more of every token type, the credit saving would disappear (1.5 x 0.66 = 0.99 of 5.3's credits). If only output grew 1.5x, 5.4 would still use about 10% fewer credits on the 5M/1M example in section 7.

### Gaps
- Live plan prices could not be read: z.ai/subscribe loads them by script, and the Chrome extension was not connected. The page's code contains $18 / $72 / $160, which looks like old fallback data and conflicts with $80 / $168. Check before publishing.
- CNY plan prices were not found.

## 4. Image input

### Takeaway
GLM-5.4 accepts images and GLM-5.3 does not, but Z.ai publishes no rule for how many tokens an image uses.

### Cited Findings
- 5.4 takes video, image, text and file input — [Z.ai GLM-5.4](https://docs.z.ai/guides/llm/glm-5.4.md). 5.3 is text only — [bigmodel.cn pricing](https://docs.bigmodel.cn/cn/guide/start/pricing.md)
- The price table has one input rate for 5.4 and no per-image charge — [Z.ai pricing](https://docs.z.ai/guides/overview/pricing.md)
- API limits: under 5 MB per image and no more than 6000 x 6000 pixels — [chat completion reference](https://docs.z.ai/api-reference/llm/chat-completion.md)
- For the sibling GLM-5.3-Flash, a third-party guide says images are billed as input tokens with no surcharge — [Apidog](https://apidog.com/blog/glm-5-3-flash-vision-api/)

### Inferences
- Images on 5.4 are probably billed as input tokens at $1.40 per 1M. With 5.3, image work needs a second model, which adds cost.

### Gaps
- Tokens per image, by resolution, are not published. The `usage` field of a test request would show them.

## 5. Speed and rate limits

### Takeaway
On Z.ai both now stream at about the same speed, but 5.4 finished benchmark tasks faster because it wrote fewer tokens. Neither price changes with speed, though faster tiers of 5.3 cost more.

### Cited Findings
- Artificial Analysis on Z.ai's API: both models 98 tokens/s; time to first answer token 43.94s for 5.4 and 40.44s for 5.3, at Max — [5.4](https://artificialanalysis.ai/models/glm-5-4), [5.3](https://artificialanalysis.ai/models/glm-5-3)
- Z.ai claims up to 200 tokens/s off-peak and 70-80 tokens/s at peak for 5.4 — [Z.ai GLM-5.4](https://docs.z.ai/guides/llm/glm-5.4.md)
- On OpenRouter 5.4 ranged from 19 tokens/s (Alibaba) to 212 tokens/s (Modal), with Z.ai at 55-57 — [OpenRouter 5.4](https://openrouter.ai/z-ai/glm-5.4)
- Fast 5.3 costs more: Baseten fast at $2.73 / $0.273 / $8.58 runs at about 336-343 tokens/s — [OpenRouter 5.3](https://openrouter.ai/z-ai/glm-5.3)

### Gaps
- Z.ai's concurrency limits per model could not be read (the rate-limit page needs script or sign-in).

## 6. Self-hosting

### Takeaway
Both sets of weights are public and about the same size, so both need a server with roughly 1 TB or more of GPU memory. GLM-5.3 has far more mature tooling and small quantised versions.

### Cited Findings

| | GLM-5.3 | GLM-5.4 |
|---|---|---|
| Weights public | Yes, first commit 27 Aug 2026 | Yes, first commit 23 Dec 2026 |
| Parameters | 753B | 754B |
| Main repo | FP8, 756 GB | MXFP8, 780 GB |
| Other official versions | BF16, 1,507 GB | FP8, 757 GB; BF16, 1,508 GB |
| Licence security review applies to | Model hosts with revenue over $10 billion | Model hosts with revenue over $1 billion |
| Source | [repo](https://huggingface.co/zai-org/GLM-5.3), [licence](https://huggingface.co/zai-org/GLM-5.3/blob/main/LICENSE) | [repo](https://huggingface.co/zai-org/GLM-5.4), [FP8](https://huggingface.co/zai-org/GLM-5.4-FP8), [BF16](https://huggingface.co/zai-org/GLM-5.4-BF16), [licence](https://huggingface.co/zai-org/GLM-5.4/blob/main/LICENSE) |

- Both licences are custom ("other") and otherwise allow free commercial use, changes and resale (licence links above). Revenue is aggregate, over any 12 consecutive months.
- 5.3 hardware: one 8x H200 server for FP8; 8x B200 for the full 1M context — [vLLM 5.3](https://recipes.vllm.ai/zai-org/GLM-5.3)
- 5.4 hardware: 4x GB300, 8x B300 or 8x MI350X/MI355X for MXFP8. vLLM says no released version supports it yet — [vLLM 5.4](https://recipes.vllm.ai/zai-org/GLM-5.4). SGLang also verified FP8 on 8x H200, with context of about 256K-320K — [SGLang 5.4](https://cookbook.sglang.io/autoregressive/GLM/GLM-5.4)
- 5.4 quantised: RadixArk NVFP4 at about 434 GiB, plus INT8 and MXFP4-FP8 (SGLang source above). Community GGUF uploads appeared on 23 Dec — [Hugging Face search](https://huggingface.co/models?search=GLM-5.4)
- 5.3 quantised: Unsloth GGUF needs about 245 GB of memory at 2-bit, 372-475 GB at 4-bit and 810 GB at 8-bit. Its 2-bit file matches the original's top token 78.5% of the time — [Unsloth](https://unsloth.ai/docs/models/glm-5.3)
- GPU rental, on demand per GPU-hour: H200 $5.99, B200 $9.29, B300 $11.49 — [Together](https://www.together.ai/pricing)

### Inferences
- Calculation: 8x H200 for 5.3 = 8 x 5.99 x 24 = $1,150 a day. 8x B300 for 5.4 = 8 x 11.49 x 24 = $2,206 a day.
- Calculation: at OpenCode's average cost per 1M tokens (5.3: 0.82/2.6 = $0.315; 5.4: 0.56/1.5 = $0.373), break-even needs about 3.6 billion tokens a day for 5.3 and 5.9 billion for 5.4. Self-hosting is therefore a choice for privacy or very large volume, not for saving money at normal use. Whether one server can process that much was not checked.

### Gaps
- No measured self-hosting cost per 1M tokens for the two models on the same hardware was found.

## 7. Worked examples and alternatives

### Takeaway
On Z.ai's API the two cost about the same per task. GLM-5.3 on a discount host can halve the bill; GLM-5.4 on the Coding Plan uses about a third fewer credits.

### Cited Findings
Official list prices of alternatives:

| Model | Input | Cached | Output | Source |
|---|---|---|---|---|
| Kimi K3.1 Pro | $2.00 | $0.20 | $10.00 | [Kimi](https://platform.kimi.ai/docs/pricing/chat) |
| DeepSeek V4 Pro, peak | $1.32 | $0.044 | $3.96 | [DeepSeek](https://api-docs.deepseek.com/quick_start/pricing) |
| DeepSeek V4 Pro, off-peak | $0.66 | $0.022 | $1.98 | same |
| Claude Sonnet 5.6 | $2.00 | $0.10 | $10.00 | [Anthropic](https://platform.claude.com/docs/en/about-claude/pricing) |
| Claude Opus 5.6 | $4.00 | $0.20 | $20.00 | same |
| GPT-6.2 Sol (short context, up to 272K input) | $2.00 | $0.10 | $10.00 | [OpenAI](https://developers.openai.com/api/docs/pricing) |

- Cache writes cost extra on Claude, GPT and Kimi's 1-hour tier (same sources); they are left out below.
- Qwen4 Max is $1.425 / $0.07125 / $4.275 on [OpenRouter](https://openrouter.ai/api/v1/models); Alibaba's own page was not checked.

### Inferences
**(a) One long agentic task (calculation).** Token counts are Artificial Analysis v5.0.2 averages. They cover a mixed index (knowledge work, coding, science), so this is a heavy agent task, not a pure coding one. The 98.5% cache-hit rate is implied by the published cost: for 5.3, ($5.01 - 0.119 x $4.40) / 16.2M = $0.277 per 1M input.

| Route | GLM-5.3 (16.2M in, 119k out) | GLM-5.4 (17M in, 79.4k out) |
|---|---|---|
| Z.ai API, published | $5.01 | $5.08 |
| DeepInfra fp4, 98.5% cached | $2.43 | $4.30 |
| Coding Plan credits, peak | 3,166 | 2,086 |
| Coding Plan credits, off-peak | 1,583 | 1,043 |
| Tasks per week on Pro, peak to off-peak | 19 to 38 | 29 to 58 |

- DeepInfra 5.4: 17 x (0.015 x 1.19 + 0.985 x 0.221) + 0.0794 x 3.74 = $4.30.
- Credits 5.4: (0.255M x 4.6 + 16.745M x 1.1 + 0.0794M x 16) / 10,000 = 2,086.
- Smaller, everyday scale: the OpenCode session averages are $0.82 for 5.3 and $0.56 for 5.4 (section 2; tasks not matched).

**(b) 5M input + 1M output (calculation).** Formula: 5 x (1 - hit) x input + 5 x hit x cached + 1 x output.

| Model and route | 0% cached | 80% cached | 95% cached |
|---|---|---|---|
| GLM-5.3 or GLM-5.4, Z.ai | $11.40 | $6.84 | $5.99 |
| GLM-5.3, DeepInfra fp4 | $5.31 | $3.56 | $3.23 |
| GLM-5.4, DeepInfra fp4 | $9.69 | $5.81 | $5.09 |
| DeepSeek V4 Pro, off-peak | $5.28 | $2.73 | $2.25 |
| DeepSeek V4 Pro, peak | $10.56 | $5.46 | $4.50 |
| Kimi K3.1 Pro | $20.00 | $12.80 | $11.45 |
| Claude Sonnet 5.6 or GPT-6.2 Sol | $20.00 | $12.40 | $10.98 |
| Claude Opus 5.6 | $40.00 | $24.80 | $21.95 |

- Z.ai at 80%: 1 x 1.40 + 4 x 0.26 + 4.40 = $6.84.
- If 5.4 did the same work with 33% less output and 5% more input, as in the Artificial Analysis runs, Z.ai at 80% would be $5.50 rather than $6.84. This is an extrapolation.
- Equal token counts do not mean equal work: models use different tokenizers and amounts of reasoning.

### Gaps
- No measured token counts for the alternatives on the same tasks were collected, so table (b) compares price only, not cost per finished task.
