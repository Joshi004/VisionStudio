# Fine-tuned open models vs the Claude API: notes

`script.txt` holds only spoken words. It's about 1,725 words, so roughly 10.5 minutes at the pace of the Kimi vs GLM script (1,842 words, 11 to 12 minutes). Optional cuts that bring it to 10 minutes flat are listed at the end.

The research behind it is the report [Self hosting LLMs vs API costs](../../reports/stories/ai/Self%20hosting%20LLMs%20vs%20API%20costs.md) (titled "Untuned open models lose, properly tuned ones win") and its notes folder. Research was done on 29 and 30 November 2026. **No evidence has been captured yet.** Every number below still has to pass an evidence round before it goes on screen.

## The thesis

If you just download an open model and swap it in, you're usually worse off than with an API. If you post-train, fine-tune and quantize it properly, it can be more accurate and many times cheaper. The script argues both halves, then names where the thesis breaks, because a narrator who admits the limits is easier to believe.

## How the story is built

### The viewer's question, and the promise

The viewer clicks for "can open models cut my AI bill?". The script answers "both yes and no, and the difference is one word: properly", which turns a yes/no question into a "how".

Three promises are made in the first minute:
1. When the answer is no (paid off in the first half).
2. When it's yes, and the 5 steps that separate the two (paid off in the recipe).
3. **What Exowatt's 13 failed attempts got wrong.** This is the main open loop. It's opened in the cold open, reopened right before the recipe ("And what went wrong in those 13 attempts?"), and paid off in Step 2 ("Variety beat repetition"), about 60% of the way through.

### Story shape

1. **Cold open (about 35 seconds):** Exowatt's 13 failed fine-tunes, then a model 5 times smaller, trained in 32 minutes for $20 to $25, beats Claude Opus 4.7. Failure first, then a surprise win.
2. **The curiosity gap:** "So what changed? Hold on to that question." Then the stakes: a fortune saved, or more than Claude quietly spent.
3. **Who's talking:** Naresh and Techsergy, plus the question clients ask: "Can't we just download a free model and stop paying for Claude?" This is the personal connection: he's answering a question he really gets.
4. **The promise,** aimed at the viewer: "If you pay an AI bill every month, this is for you."
5. **Act 1, the trap (about 3 minutes):**
   - The scenario: Sonnet 4.5 reading contracts, swapped for Qwen3.8-27B.
   - Free to download isn't free to run. **Taxi analogy:** paying per ride vs hiring the taxi all day.
   - The same model is sold by 23 API vendors; your GPU must be busy 54% of the time around the clock.
   - Against Claude, it's cheaper per token, but the accuracy gap (contracts, medical coding) plus the $25 human review wipe out the savings.
   - **Pattern interrupt:** "Cheap per token. Expensive per correct answer."
   - EvenUp's own words close Act 1.
6. **The turn:** "So, case closed?… That's where most people stop. EvenUp didn't." This is the hinge of the video, and the cut point if it's split into a 2-part series.
7. **Act 2, the proof (about 2 minutes):** 5 companies with the same arc: the untuned model lost, the trained one won. EvenUp (legal), Kinetic (healthcare admin), Zeta (marketing), Cursor (a tool viewers use: "You might even be using the next one"), then Exowatt again, with the 49 times cost figure as the climax.
8. **The recipe (about 3 minutes):** 5 steps, each with a number.
   - **Step 1:** test first.
   - **Step 2:** a few hundred expert-checked examples. **Payoff of the open loop:** Exowatt's variety lesson.
   - **Step 3:** legal data, covering Anthropic's terms and open teachers.
   - **Step 4:** LoRA (**sticky-notes analogy**) plus reinforcement learning, and pick the smallest model that passes.
   - **Step 5:** quantization (**JPEG analogy**), then the merge trap and "The fix is boring."
9. **The money (about 1 minute):** the GPU is about $1,000 of a $190,000 project ("The chips are the cheap part"). A lean project on per-token hosting breaks even at about 600 million tokens, or 26,000 documents a month. At 50 billion tokens, it's 85% cheaper. Checkr shows the $25 review "works both ways".
10. **The honest part:** Haiku 5.5, volume, open-ended judgment, and who published the numbers. Each limit connects back to Step 1.
11. **Verdict and reframe:** "The free model isn't the asset. Your data is."
12. **Value the viewer keeps:** 4 questions to ask before fine-tuning.
13. **Comment prompt:** "What's a task your company sends to an AI every single day?… I'll tell you if it's a fine-tuning candidate." It asks for a reply people can give from their own work, and it offers something back.

### Viewer psychology choices

- **Failure before success.** The cold open leads with 13 failures, not the win. It's more believable, and it opens the loop that carries the middle.
- **Re-hooks every 45 to 90 seconds:**
  - "Hold on to that question."
  - "And here's what most people miss."
  - "That's where the real problem starts. Accuracy."
  - "Cheap per token. Expensive per correct answer."
  - "So, case closed?"
  - "EvenUp didn't."
  - "You might even be using the next one."
  - "And what went wrong in those 13 attempts?"
  - "There's a trap, though."
  - "The surprise is where the money goes."
  - "Now, the honest part."
- **Callbacks:** the $25 review is set up in Act 1 as the reason untuned models fail, then flipped in the money section ("It works both ways"). Exowatt opens the video, returns as the 5th case, and pays off in Step 2.
- **Three plain analogies,** each placed where jargon would otherwise lose people: taxi (GPU utilization), sticky notes (LoRA), JPEG (quantization).
- **Talking to one person:** "you", contractions, short lines, and asides ("OK.", "The fix is boring.").
- **Fairness beats:** the strongest counter-points are said out loud: Haiku, low volume, open-ended judgment and vendor-published numbers. This is what lets the pro-fine-tuning verdict land.

### Splitting into the 2-part series

If you'd rather publish two videos, cut after "That's where most people stop. EvenUp didn't." Part 1 ends on that cliffhanger. Part 2 needs a 20-second recap of the untuned trap at the top, and a new cold open could be the Exowatt 0.415 to 0.975 arc, with the 49 times figure. Each part would then run about 4 to 6 minutes. Expand Part 1 with the add-backs listed at the end.

## Things Naresh must confirm before recording

- **"The question I hear most often goes something like this."** Keep it only if clients really ask this. If not: "the question I hear a lot".
- **"I run Techsergy, where we help companies choose AI models, and build and fine-tune their own."** This matches the previous scripts. Confirm it's still how Naresh describes the company.
- **"I'll tell you if it's a fine-tuning candidate. I read them all."** This is a commitment to reply in the comments.

## Accuracy cautions (read before recording)

These are places where the script is accurate but a sharp viewer could push back. The wording was chosen with them in mind; don't strengthen it.

- **Exowatt has two different models.** The 13 failures, the 5-times-smaller model, the 32 minutes, $20 to $25, 0.911 vs 0.680 and the 684/2,500 examples are all the **edge alarm-triage model** (Qwen3-1.7B, 8-bit, on a CPU). The 0.415, 0.975, 0.625 and 49 times figures are the **cloud market-event model** (Qwen3-14B). The script keeps them apart ("on a bigger job"). Don't merge them in edits or on-screen graphics.
- **The 13 failures** were Qwen3-8B fine-tunes across 12 data versions that "never beat the prompted 8B baseline". So "the same model with no training at all, just good instructions" is right; "no instructions" would not be.
- **"Trained on the original 684 alone, the model scored 0.879."** The notes say 11 epochs on the 684 rows reached 0.879, against 0.911 with varied data. Confirm on the AWS page that this was the 1.7B model before recording.
- **Exowatt's cloud model used Claude Sonnet 4.6 to write paraphrases.** That's a use Anthropic's terms leave unclear. The script only says Exowatt's *rewriting for the small model* used an open Qwen model ($3.72, Qwen3-235B), which is accurate. If a viewer asks, that's the honest answer.
- **ContractEval's "up to 30%"** was the worst case, Qwen3 8B AWQ (a compressed version). "Up to" covers it. Claude Sonnet 4 was 2.5%.
- **Medical coding 28.7% vs 40.6%** comes from an aggregator (gradually.ai) quoting Vals AI, which notes the setups weren't documented as identical. Vals' own Sonnet 4.5 page shows 44.13%. Either use the aggregator's pair together, or re-check Vals for a Qwen3.8-27B MedCode score and use Vals for both.
- **EvenUp** doesn't name its frontier baseline, or say whether "6%" is points or relative. The script says "their frontier model" and "6% better", which matches the blog.
- **Kinetic** used n=35, in a different, cheaper setting than its headline evaluation (where Opus 4.6 with Anthropic's computer-use tool reached 36.3%).
- **Zeta's "best closed model they tested"** is named "GPT-6.1 Sol" by Fireworks; I haven't verified that model name, so the script doesn't say it.
- **Cursor** uses its own benchmark, and GPT-5.4 still scores higher (63.9). Kimi K2.5 got continued pretraining plus large-scale RL ("trained it further").
- **54%, 35 cents, 9 cents, 0.3%, 600 million, 26,000 documents, 4 to 7 billion and 85%** are the report's own arithmetic on stated assumptions (3:1 or 10:1 token mix, $4.39 H100, 70% utilization ceiling, $25 per review, 18-month life of a fine-tune, accuracy parity). See the report's economics section.
- **"Host with a cloud provider that charges per token."** The sourced options are Bedrock (an older Qwen3 32B tuned through its reinforcement fine-tuning service, $0.20/$0.78) and Alibaba (Qwen3-14B LoRA, $0.35/$1.40, low concurrency only). Per-token hosting of fine-tunes is rare; Together discontinued it.
- **The 6.9 times figure** is 4-bit (NVFP4) vs uncompressed (BF16) Qwen3.8-27B under a 20 tokens-per-second-per-user latency target, from Spheron, which rents GPUs. With no latency target it was only 1.8 times. The script says "when users needed fast replies".
- **"Several of these teams used LoRA":** EvenUp, Exowatt and Kinetic did. Cursor used RL; Zeta used managed fine-tuning with no method named.
- **Haiku 5.5 "cheaper per token than renting a GPU or hosting a trained model":** true against rented H100s and per-token hosting. It's not true of Exowatt's edge model, which runs on a CPU server they already owned. The script is worded to stay accurate.

## Claims to mark for evidence

These are text evidence. The full quotes and URLs are in the report and its notes. "Highlight" is the wording to look for on the page.

| Script claim | Source | Highlight |
|---|---|---|
| Exowatt: 13 fine-tuned versions never beat the prompted baseline | [AWS ML blog, Exowatt](https://aws.amazon.com/blogs/machine-learning/exowatt-beats-frontier-models-on-accuracy-with-sagemaker-serverless-model-customization/) | "Thirteen fine-tuned Qwen3-8B candidates across 12 dataset versions never beat the prompted 8B baseline. The smaller model with more varied data did." |
| 5 times smaller, 32 minutes, $20 to $25, 0.911 vs 0.680, offline on an existing server | Same | The edge results table; "about 32 minutes… for roughly $20–$25"; "runs offline in a 6 GiB llama.cpp pod on the site's existing CPU server" |
| 684 decisions, about 2,500 examples, $3.72, open Qwen model | Same | "684 verified decisions + 1,838 paraphrases generated by Qwen3-235B for about $3.72" |
| 0.879 vs 0.911 | Same | The 11-epoch result |
| Cloud: 0.415, 0.625, 0.975; 60 cents vs $29.26 per 1,000 answers | Same | The cloud results table and the cost per 1,000 answers rows |
| H100 about $4.39 an hour | [gpucompare price index](https://gpucompare.com/price-index) | Median H100 SXM price |
| 23 vendors; median 19 cents / $2 | [OpenRouter, Qwen3.8-27B providers](https://openrouter.ai/qwen/qwen3.8-27b/providers) | The provider list (count it on capture day) |
| 54% utilization | Report, Part 1 | Arithmetic: $0.35 at full load vs $0.64 median. Show as "our calculation" |
| 35 cents vs $4.09 | Report, Part 1 and economics table | Arithmetic at a 10:1 mix. Show as "our calculation" |
| "no such clause" up to 30% vs 2.5% | [ContractEval, arXiv 2508.03080](https://arxiv.org/abs/2508.03080) | The "no related clause" rates |
| Medical coding 28.7% vs 40.6% | [gradually.ai](https://www.gradually.ai/en/llm-comparison/claude-sonnet-4.5-vs-qwen-3.8-27b/) | The MedCode row (see caution above) |
| $25 review, 9 cents per document, 0.3% | Report, Part 1 | Our assumption and arithmetic. Say "say a review costs $25" (already in the script) |
| "Open-weight performance was competitive but didn't beat the frontier baseline." | [EvenUp blog](https://www.evenuplaw.com/blog/fine-tuned-open-weight-model-billing-extraction/) | That sentence |
| EvenUp: a few hundred examples, 6%, half the cost, 68% faster | Same | "a few hundred labeled examples"; "improved total match rate by 6%… cutting cost per case by 50% and reducing p50 latency by roughly 68%" |
| EvenUp merged, then compressed | Same | "quantized the merged model to FP8 using block-wise quantization" |
| "A frontier model is worse at this job and better at everything else." | Same | That sentence |
| Kinetic: 100 examples, 17.1%, 40%, Opus 4.6 25.7% | [HealthAdminBench, arXiv 2604.09937](https://arxiv.org/html/2604.09937) | The fine-tuning section table |
| Zeta: 61.3%, 94.7%, 89.3% | [Fireworks, Zeta case study](https://fireworks.ai/customers/zeta-fine-tuned-nemotron-models-case-study) | The routing accuracy figures |
| Cursor: Kimi K2.5 36.0, Composer 2 61.3, Opus 4.6 58.2 | [Cursor Composer 2 report](https://cursor.com/resources/Composer2.pdf) | The CursorBench table |
| 200 examples, 70% to 88% | [arXiv 2407.13906](https://arxiv.org/abs/2407.13906) | "200 samples" result |
| Anthropic's terms forbid training competing models | [Anthropic Commercial Terms](https://www.anthropic.com/legal/commercial-terms) | "including to train competing AI models" |
| Qwen and DeepSeek-R1 licences allow it | [Qwen3.5-397B licence](https://huggingface.co/Qwen/Qwen3.5-397B-A17B/blob/main/LICENSE) (Apache 2.0); [DeepSeek-R1 licence](https://huggingface.co/deepseek-ai/DeepSeek-R1/raw/main/LICENSE) (MIT) | The licence headers |
| Legal model 48 to 53.2 | [Unilaw-R1, arXiv 2510.10072](https://arxiv.org/abs/2510.10072) | SFT 48.0; SFT + RL 53.2 |
| FP8 "effectively lossless", 500,000+ evaluations | [Red Hat, ACL 2025](https://aclanthology.org/2025.acl-long.1304.pdf) | "effectively lossless across all model scales" |
| 4-bit usually loses 1 or 2 points | [arXiv 2611.04380](https://arxiv.org/html/2611.04380); [Red Hat, Sep 2026](https://developers.redhat.com/articles/2026/09/02/llm-quantization-guide-how-to-do-it--and-how-it-helps) | INT4 MMLU losses; NVFP4 recovery rates |
| 6.9 times less per token | [Spheron Research](https://www.spheron.network/research/qwen38-27b-fp8-vs-nvfp4-vs-awq/) | $6.61 (BF16) vs $0.95 (NVFP4) at the latency target |
| Merge trap: 93.7 to 55.6 | [arXiv 2609.04526](https://arxiv.org/abs/2609.04526) | The Banking77 naive NVFP4 merge result |
| GPU training about $1,000 of about $190,000; lean $34,000 | [Fine-tuning cost notes](../../reports/stories/ai/research_notes/Self%20hosting%20LLMs%20vs%20API%20costs/finetune_costs.md) | Typical budget $190,500; lean $33,800. These are research estimates, so show them as "typical estimate" |
| 600 million tokens, 26,000 documents; 4 to 7 billion; 85% at 50 billion | Report, economics section | Our arithmetic (break-even and monthly cost tables) |
| Checkr: about $12,000 to under $800, accuracy up | [Computerworld](https://www.computerworld.com/article/3541362/checkr-ditches-gpt-4-for-a-smaller-genai-model-streamlines-background-checks.html); [Rubrik/Checkr](https://www.rubrik.com/blog/ai/24/how-checkr-streamlines-background-checks-with-fine-tuned-small-language) | The cost line and the accuracy table |
| Haiku 5.5 10 cents / 50 cents | [Anthropic pricing](https://docs.anthropic.com/en/docs/about-claude/pricing) | The Haiku 5.5 row (prompts up to 100K tokens) |
| Below about 500 million tokens a month, not worth it | Report, "Where the thesis breaks" | Our judgment from the payback table |

## Sound bites

**None are marked yet.** Every quote in the script (EvenUp's two lines, Red Hat's "effectively lossless") comes from written sources, so the narrator reads them.

One candidate: Intercom's Chief AI Officer, Fergal Reid, talks about the GPT-4.1 to post-trained Qwen3-14B switch on the [Chain of Thought podcast, episode 49](https://chainofthought.show/podcast/49-how-intercom-cut-250k-month-by-ditching-gpt-for-qwen/) (around 9:22). His dollar figure is a recalled estimate ("I don't remember exactly"), so don't use the $250K. A line about testing a well-prompted, untrained model first would fit Step 1 well. The exact words haven't been checked. If one is used, the lead-in must name the speaker and end with a colon, as `backend/app/services/soundbite_rules.py` asks.

## Facts that will go stale

Re-check these right before recording:
- the OpenRouter vendor count (23) and median price for Qwen3.8-27B;
- the H100 rental price ($4.39);
- Anthropic's prices for Sonnet 4.5, Haiku 5.5 and Opus 4.6/4.7. Sonnet 4.5 retired from the Claude API on 30 November 2026. The scenario still works ("Say your company uses Claude Sonnet 4.5…") because the comparison data is for 4.5, but a viewer may point out it's retired. The add-back below turns that into a "why now" beat;
- whether Qwen has released a newer open model than Qwen3.8.

## Pronunciation checks for the voice

- Qwen ("chwen", as Alibaba says it; confirm)
- Qwen3.8-27B ("Qwen three point eight, twenty-seven B"); Qwen3-14B ("Qwen three, fourteen B")
- Exowatt ("EX-oh-watt")
- Techsergy ("TEK-ser-jee"; confirm)
- EvenUp ("even up")
- Checkr ("checker")
- Kimi K2.5 ("KEE-mee K two point five")
- LoRA ("LOR-uh")
- FP8 ("F-P eight")
- DeepSeek-R1 ("deep seek R one")
- Nvidia H100 ("H one hundred")

## Optional cuts to get to 10 minutes flat

Together these save about 100 words:
- **The Zeta Global paragraph (about 22 words).** Then change "I found 5 companies" to "I found several companies".
- **"Sometimes the untrained model is already good enough, and you can skip the rest." (about 15 words).**
- **"Trained on the original 684 alone… 0.911." (about 16 words).** Keep "Variety beat repetition."
- **"Nobody has published how it does on legal or medical documents," (about 11 words).** Keep "so test it first", reworded as "Test it first."
- **"Red Hat ran more than 500,000 evaluations and called it 'effectively lossless.'" (about 12 words).**
- **"In one legal model, that lifted the score from 48 to 53.2." (about 12 words).**

## Add-backs (cut for length, useful for a longer cut or the 2-part version)

- **Why now (about 55 words), before the 4 questions:** "And if your company runs on Claude Sonnet 4.5, there's a reason to look now. Anthropic retired it from its API on November 30th, 2026. You have to re-test on a new model anyway. So make it a contest. Claude, Haiku, an untrained open model, and a lightly trained one. Same documents. Same test."
- **Forgetting warning (about 40 words), after Step 4:** "One warning. Train only on your own documents, and a model can forget how to follow instructions. In one test, instruction following fell from 85% to 45%. Mixing in general examples brought it back to 79%." Source: [Thinking Machines, on-policy distillation](https://thinkingmachines.ai/blog/on-policy-distillation/).
- **Same chip, different price (about 30 words), after the 54% line:** "One study measured the same H100 costing anywhere from $0.21 to $15.25 per million tokens it writes. Same chip. The only difference was how busy it was." Source: [arXiv 2606.11690](https://arxiv.org/abs/2606.11690).
- **Staleness (about 12 words), in the volume point:** "And a trained model goes stale. Qwen releases a new version every few months."
