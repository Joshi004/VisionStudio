# Qwen4-35B-A3B: user reaction and adoption vs Qwen3.6-35B-A3B (is the upgrade felt?)

Research date: 2026-12-10. The model was released 2026-12-04 (Artificial Analysis date, cited by [AlphaSignal](https://alphasignal.ai/model/alibaba-s-qwen4-35b-a3b-uncensored-fork-hits-189k-downloads-in-days)). It is about 6 days old, so all reaction data is early. All counts below are as fetched on 2026-12-10 unless another date is given.

Method limitation: reddit.com was not reachable from this research environment (both direct fetch and domain-restricted search were refused). No r/LocalLLaMA thread could be read directly. User-reaction evidence comes from Hacker News, the Hugging Face community tab, GitHub issues and blogs instead. One Reddit thread (r/LocalLLM) is known only through its HN submission.

## 1. What users report noticing: better, no different, worse

### Takeaway
Reaction is split, not a clear "felt upgrade". Benchmark-minded and coding-agent users report real gains (fewer thinking loops than 3.6, better prose, 27B-class results at MoE speed). The most documented concrete regression is language mixing in non-English output, measured against Qwen3.6-35B-A3B. A vocal group says the model is worse than the dense Qwen3.8-27B, or is disappointed that it isn't a 27B dense model. Very few users explicitly say "no difference". The debate is mostly better vs worse, depending on use case and language.

### Cited Findings

**Biggest discussion venues (sample sizes)**
- HN launch thread "Qwen4-35B-A3B" (links to the HF page): 1,033 points, 254 comments, posted 2026-12-04 — [HN item 50755448](https://news.ycombinator.com/item?id=50755448) (counts via [HN Algolia API](https://hn.algolia.com/api/v1/search?query=Qwen4&tags=story&numericFilters=created_at_i>1764633600)).
- For comparison, the earlier closed "Qwen4-Max" HN thread had 884 points and 486 comments (2026-11-16) — [HN Algolia API](https://hn.algolia.com/api/v1/search?query=Qwen4&tags=story&numericFilters=created_at_i>1764633600).
- HF community tab for Qwen/Qwen4-35B-A3B: about 147+ discussions in 6 days. Only page 1 of 3 was reviewed — [HF discussions](https://huggingface.co/Qwen/Qwen4-35B-A3B/discussions).

**"Noticeably better" (HN launch thread, 2026-12-04 onward; the HN thread is the sample)** — [HN 50755448](https://news.ycombinator.com/item?id=50755448)
- montroser: "Way far ahead the prior bests, Inkling-2-Mini, and Qwen-3.6-35B-A3B." (benchmark-based)
- dofm, on High reasoning mode: "none of the loopy behaviour its predecessor showed". The predecessor is 3.6 35B. The same user wrote: "3.6 35B is good, but it chases its own tail."
- entrope: "it writes much better than Qwen3.6/3.8". They added that it "second-guesses itself quite a bit".
- Balinares: "That's a 25% improvement on 3.8 27B and you're getting that in an MoE."
- nolok: "providing results beating 27b" (own workloads, Q8 quant, 1M context).
- jakswa: "Its prose is so much better so far!"
- HF discussion titles with positive reactions: #137 "Scary good"; #97 "excellent results at FP8 with 1M context"; #134, runs on NVIDIA Spark and V100S (15 reactions) — [HF discussions](https://huggingface.co/Qwen/Qwen4-35B-A3B/discussions).
- Blog/HN: "Qwen4-35B-a3B first useful local model on my RTX3060 12 GB VRAM" (HN, 10 points, 2026-12-05) — [jeena.net](https://jeena.net/qwen4-35b-a3b), [HN Algolia](https://hn.algolia.com/api/v1/search?query=Qwen4&tags=story&numericFilters=created_at_i>1764633600).
- Independent benchmark blogger (AkitaOnRails, 2026-12-04): benchmark-v3 mean 99.9 (16/18 perfect) vs 98.4 for Qwen3.8 Flash-Next. The author wrote: "Qwen4-35B-A3B missed literally 2 individual subtests in the entire run" and "combined strengths that previously forced you to pick between two different models". There is no direct Qwen3.6-35B-A3B comparison in this post — [AkitaOnRails](https://akitaonrails.com/en/2026/12/04/llm-open-source-benchmark-qwen-4-35b-the-new-champion/).

**"No real difference" / underwhelmed**
- No HN commenter in the portion read explicitly reported parity with Qwen3.6-35B-A3B or Qwen3.8-27B — [HN 50755448](https://news.ycombinator.com/item?id=50755448). Only about 100k of 144k characters of the thread was read.
- RachelF (HN): "I was hoping for more", expecting a bigger generational jump — [HN 50755448](https://news.ycombinator.com/item?id=50755448).
- blkpws (HF #113) called it "half size of qwen3.8 flash next but much faster with the same quality more or less" — [HF #113](https://huggingface.co/Qwen/Qwen4-35B-A3B/discussions/113).

**"Worse / regressions"**
- HF #113 "A very bad model after waiting." (27 replies, about 2026-12-07). OP SeniorGrandMaster wrote: "After waiting for this, it is a very bad surprise." The OP called it "a worse model than Qwen3.8 27B" for their use and said: "Honestly, I am just disappointed that Qwen4 did not arrive as a 27B dense model as promised." hzgdeer: "It is really not as good as qwen3.8-27B when I tested on my task." Robsone: "The quality is rather poor." The approximate split among visible replies was 6 agreeing, 12 pushing back and 3 neutral, and much of the pushback was about tone — [HF #113](https://huggingface.co/Qwen/Qwen4-35B-A3B/discussions/113).
- Other negative HF titles: #149 "Weaknesses of Qwen4-35B"; #141, use only for non-agentic-coding tasks; #98 "Create confused" — [HF discussions](https://huggingface.co/Qwen/Qwen4-35B-A3B/discussions).
- postalcoder (HN): "Qwen's svgs are starting to adopt a yellow tint", "particularly obvious when compared to qwen 3.6" — [HN 50755448](https://news.ycombinator.com/item?id=50755448).
- gmerc (HN), vs Flash-Next: "Not even close in prompt adherence for complex tasks"; "I had to tell it 3 times to upload a file" — [HN 50755448](https://news.ycombinator.com/item?id=50755448).
- Verbosity: in the hard-canary runs Qwen4 averaged about 204k output tokens vs about 98k for Qwen3.8, roughly doubling wall time (avg 18.7 min vs 9.1 min) — [AkitaOnRails](https://akitaonrails.com/en/2026/12/04/llm-open-source-benchmark-qwen-4-35b-the-new-champion/).
- Censorship: the r/LocalLLM thread "Qwen 4 having the literal word 'Taiwan' be replaced by China and refusing" reached HN (14 points, 8 comments, 2026-12-06) — [Reddit thread URL](https://old.reddit.com/r/LocalLLM/comments/1ydsck5/qwen_4_having_the_literal_word_taiwan_be_replaced/) (not readable directly; counts from [HN Algolia](https://hn.algolia.com/api/v1/search?query=Qwen4&tags=story&numericFilters=created_at_i>1764633600)).

**The strongest quantified "worse than Qwen3.6" evidence: language mixing (QwenLM/Qwen4 #15)**
- Title: "German answers contain Chinese, Russian and English fragments in 5 to 11% of answers, across MLX and vLLM, 4-bit to FP8 (Qwen3.6-35B-A3B: none)". Opened by pwntr on 2026-12-04. It is still open, labeled `enhancement`, and has 54 comments — [GitHub #15](https://github.com/QwenLM/Qwen4/issues/15).
- Data: Chinese characters appeared in 31/609 German RAG answers with thinking off (5%) and 65/609 with thinking on (11%). "Qwen3.6-35B-A3B gives 0 of 336 on the same prompts." Changing the quant, runtime, template, temperature or system prompt did not remove it. The author says they cannot switch from 3.6 to 4 for German tax/legal work — [GitHub #15](https://github.com/QwenLM/Qwen4/issues/15).
- Comparisons from commenters (Qwen4 vs Qwen3.6): Turkish 22.1% vs 1.8% (Dec 9); Thai 36/170 vs 6/170 (Dec 5); Russian 25/60 vs 2/60 (Dec 4); Hungarian 3/24 vs 0/24 (Dec 5). About 17 of 19 visible commenters confirm. One user on Ollama Q8 did not see it. No substantive maintainer reply was visible — [GitHub #15](https://github.com/QwenLM/Qwen4/issues/15).
- Quote (tgget, Dec 4): "Greedy decoding still produces it, so the foreign token is the top-1 choice at those positions." Quote (JVrachnis, Dec 4): "Greek shows the same thing: 20 to 32% of short answers contain a foreign word." — [GitHub #15](https://github.com/QwenLM/Qwen4/issues/15).
- Community workaround LoRAs cut leaks from 123 to 18 (and to 4 with a script guard) on a 270-answer held-out set — [GitHub #15](https://github.com/QwenLM/Qwen4/issues/15).
- Related issues: #22, GGUF arithmetic errors and CJK tokens in Italian answers, with Q8_0 worse than Q4_K_M (Dec 6); #20, stray fragment after `</think>` in Polish (Dec 5) — [QwenLM/Qwen4 issues](https://github.com/QwenLM/Qwen4/issues).

### Inferences
- English-language coding and agent users are more likely to feel an improvement. Non-English users have a measurable reason to feel a regression versus 3.6. The "is it felt" answer depends on language and workload.
- Much of the "worse" sentiment is measured against Qwen3.8-27B (dense), not the stated predecessor Qwen3.6-35B-A3B. Some of it is disappointment about the model's form (MoE rather than a 27B dense model) rather than its quality.
- Verbosity (about 2x output tokens) means that on local hardware, benchmark gains may be "felt" as slower task completion.

### Gaps
- No r/LocalLLaMA thread titles, upvotes or quotes could be gathered, because Reddit was blocked from this environment. Someone needs to check this manually (sort r/LocalLLaMA by top, past week, query "Qwen4").
- Only about 70% of the HN thread and page 1 of 3 of the HF discussions were read. Counts of each sentiment are therefore approximate and not representative samples.
- X/Twitter reactions from notable developers were not collected. The only X item found was a fan account repeating download numbers (see section 4).

## 2. Recurring bugs and runtime support (llama.cpp, vLLM, SGLang, Ollama, LM Studio, MLX)

### Takeaway
Day-0 support existed in llama.cpp, Ollama, LM Studio and MLX. But the first week was rough. Thinking-mode loops and template bugs are the most frequently reported model-level problems. Ollama and Unsloth GGUF paths had breakage after a llama.cpp update. vLLM support was on main only and SGLang support was pending.

### Cited Findings
**Model-level / template (QwenLM/Qwen4 tracker, 13 open issues; HF tab)**
- #23, the FP8 model gets stuck repeating tool-call intentions inside thinking (Dec 6); #16, keeps polling a background job instead of ending its turn (Dec 4); #21, destructive tool call after an ambiguous non-approval (Dec 6); #17, with thinking disabled, multi-turn chats drop the system-prompt JSON format (Dec 4); #25, fails to accept user corrections (Dec 9) — [QwenLM/Qwen4 issues](https://github.com/QwenLM/Qwen4/issues).
- HF: #132, thinking falls into an endless repetition loop (14 reactions); #130 "Fixing thinking loops"; #136, `enable_thinking=false` doesn't stop reasoning and chain-of-thought leaks into content; #145, the thinking block loses the conversation at 23k tokens; #121, multi-turn history ignored with thinking off; #146, token IDs differ from `encoding_qwen4.py` with whitespace — [HF discussions](https://huggingface.co/Qwen/Qwen4-35B-A3B/discussions).
- Sending only `reasoning_effort: "off"` to the current Jinja template returns HTTP 500 — [AkitaOnRails](https://akitaonrails.com/en/2026/12/04/llm-open-source-benchmark-qwen-4-35b-the-new-champion/).
- The official card defaults to `reasoning_effort="high"` with `preserve_thinking`. It warns that lower effort "can also lead to insufficient analysis, more failures, and repeated retries" — [HF model card](https://huggingface.co/Qwen/Qwen4-35B-A3B).

**N-gram embedding table**
- The card lists "35B with 3B activated, plus 20B n-gram embedding and 2B MTP". The repo size shows 57B params, with "N-gram Embedding: 10,000,000 (bigrams/trigrams at layer 2)" — [HF model card](https://huggingface.co/Qwen/Qwen4-35B-A3B).
- llama.cpp added Qwen4 in PR #33626 ("model: qwen4"), release b12969 on Dec 3. Earlier builds failed with "unknown pre-tokenizer type" 'qwen4'. Unsloth recommends `-ot per_layer_token_embd=CPU` and mmap/lazy flags to keep the table off GPU — reported via [search summary of lilting.ch](https://lilting.ch/en/articles/qwen4-35b-a3b-evo-x2-m1max-test) and [Unsloth docs](https://unsloth.ai/docs/models/qwen4). The flag detail is from a search summary and was not fetched in full.
- User measurement (HN, sznio): "79t/s with the table on disk and 81t/s with the table in ram". Tade0: "Only one row of the n-gram table is read per token." — [HN 50755448](https://news.ycombinator.com/item?id=50755448). So placing the table on disk or in RAM costs little speed.
- On an RTX 5090, Qwen4 used 11.5 GB system RAM (mmap) vs about 42 GB for Flash-Next MoE offload. The author used `-lm dio` on Strix Halo to avoid GTT mmap lockups — [AkitaOnRails](https://akitaonrails.com/en/2026/12/04/llm-open-source-benchmark-qwen-4-35b-the-new-champion/).
- computingforgeeks notes that GitHub's "releases/latest" (v1.1.0, 2026-11-26) predates Qwen4 support, so users must use numbered bNNNNN builds — [computingforgeeks](https://computingforgeeks.com/run-qwen4-35b-a3b-locally/) (via search summary).

**Engine status (from an aggregator digest dated 2026-12-08, [agents-radar #1296](https://github.com/kouweizhu/agents-radar/issues/1296), plus search results)**
- Ollama [#20253](https://github.com/ollama/ollama/issues/20253) "KV cache invalidated when `think` parameter changes mid-conversation (Qwen4 35b)", rated High severity and open. Ollama [#20241](https://github.com/ollama/ollama/issues/20241) "Qwen4-35B GGUF CUDA init crash + Traditional Chinese misread as binary" is closed — [agents-radar digest](https://github.com/kouweizhu/agents-radar/issues/1296).
- The digest says the llama.cpp "b13042/b13029-mix update broke Qwen4-35B-A3B in both Ollama (MLX Metal) and Unsloth (GGUF inference)" and advises pinning to "b13019-mix". It describes Unsloth Qwen4 MoE as "Regression (garbage, hangs)", AMD RDNA4 as "Qwen4-35B GGUF hangs", and the Unsloth beta as having "critical regressions with Qwen4-35B-A3B" — [agents-radar digest](https://github.com/kouweizhu/agents-radar/issues/1296).
- vLLM: AMD MXFP4 MoE kernels [#72613](https://github.com/vllm-project/vllm/pull/72613) and [#72625](https://github.com/vllm-project/vllm/pull/72625) are open, in review — [agents-radar digest](https://github.com/kouweizhu/agents-radar/issues/1296). Per a search summary, vLLM serves the model on main only (vllm-project/vllm#71659, not in a release yet) and SGLang support is an open PR (sgl-project/sglang#55182). These were not fetched directly — [search results](https://github.com/vllm-project/vllm-metal/issues/1485).
- vllm-metal [#1485](https://github.com/vllm-project/vllm-metal/issues/1485), feature request "Support Qwen4-35B-A3B on the paged hybrid runtime". mlx-vlm fork [#2907](https://github.com/Neywa-Labs/mlx-vlm/issues/2907), "qwen4_moe: cannot load mlx-lm-converted checkpoints (mlx-community/Qwen4-35B-A3B-4bit)". Dynamo [#20272](https://github.com/ai-dynamo/dynamo/issues/20272), hallucinated error-like JSON instead of a tool call under dynamo.vllm. These are titles from search results; their status was not verified.
- LM Studio: listed on day one, with "qwen4exp" tag, 22GB minimum memory, GGUF plus MLX 4/6/8-bit — [LM Studio](https://lmstudio.ai/models/qwen/qwen4-35b-a3b).

### Inferences
- Many "it's broken / garbage / loops" complaints in week one probably mix model behavior (thinking loops, language leaks, which reproduce on official FP8 and the transformers reference) with tooling breakage (llama.cpp update regressions, template bugs). This makes "felt quality" partly a tooling-readiness question.
- The language-mixing bug reproduces across runtimes and the reference implementation. That points to the model itself, not a quantization or tooling artifact.

### Gaps
- No direct fetch of the llama.cpp, vLLM, SGLang or Ollama issue trackers was done. The digest gives no llama.cpp issue numbers. vLLM #71659 and SGLang #55182 are unverified.
- The status of most third-party issues was not checked.

## 3. Adoption signals (numbers, dated)

### Takeaway
On every official-channel metric, Qwen3.6-35B-A3B still far outweighs Qwen4-35B-A3B. That is expected 6 days in, but it means there is no evidence yet of mass switching. The headline "tens of millions of downloads" figures come from community re-uploads (Unsloth GGUF, uncensored forks), not the official repo. They count files, not people.

### Cited Findings
**Hugging Face, official Qwen org (fetched 2026-12-10)**
- Qwen/Qwen4-35B-A3B: 214,555 downloads last month; 7.74k likes; model tree of 392 finetunes, 115 adapters, 13 merges and 1,245 quantizations; 36 Spaces — [HF](https://huggingface.co/Qwen/Qwen4-35B-A3B).
- Earlier snapshots of the official repo: 155,467 downloads, 7,183 likes (Pillitteri, dated 2026-12-09) — [Pillitteri](https://pasqualepillitteri.it/en/news/40922/qwen4-35b-uncensored-17-million-downloads). A search snippet showed 185,717, undated — [search result](https://huggingface.co/Qwen/Qwen4-35B-A3B).
- Qwen/Qwen3.6-35B-A3B (released April 2026): 3,139,562 downloads last month; 3.23k likes; 570 finetunes, 419 adapters, 41 merges, 1,053 quantizations; 100 Spaces — [HF](https://huggingface.co/Qwen/Qwen3.6-35B-A3B).
- Note: "last month" is a rolling 30-day window. Qwen4 has had only about 6 days, so the 214k vs 3.14M comparison is not apples-to-apples. Qwen4's quantization count (1,245) already exceeds Qwen3.6's all-time total (1,053) — same two sources.

**Hugging Face, unofficial re-uploads (fetched 2026-12-10 unless noted)**
- unsloth/Qwen4-35B-A3B-GGUF: 22,053,345 downloads last month, 3.11k likes — [HF](https://huggingface.co/unsloth/Qwen4-35B-A3B-GGUF). It showed 17,046,819 in Pillitteri's 2026-12-09 article — [Pillitteri](https://pasqualepillitteri.it/en/news/40922/qwen4-35b-uncensored-17-million-downloads). That is about 100x the official repo.
- orcarouter/Qwen4-35B-A3B-abliterated-GGUF: 325,826 downloads last month, 1.27k likes — [HF](https://huggingface.co/orcarouter/Qwen4-35B-A3B-abliterated-GGUF). AlphaSignal reported about 188-189k on 2026-12-05 — [AlphaSignal](https://alphasignal.ai/model/alibaba-s-qwen4-35b-a3b-uncensored-fork-hits-189k-downloads-in-days). This uncensored fork alone has more downloads than the official repo.

**Ollama (fetched 2026-12-10)**
- `qwen4` library: 907.2K downloads; 35b-a3b tags 36-37GB (q4_K_M), plus bf16 (114GB) and MLX nvfp4 (36GB); updated 6 days ago — [Ollama qwen4](https://ollama.com/library/qwen4).
- `qwen3.6` library: 8.1M downloads; `qwen3.6:35b` is 23GB with 256K context; updated 1 month ago — [Ollama qwen3.6](https://ollama.com/library/qwen3.6). The Qwen4 default tag is about 14GB larger (36-37GB vs 23GB), which matters for 24-32GB machines.

**LM Studio (fetched 2026-12-10)**
- qwen/qwen4-35b-a3b: 107.9K downloads; updated 3 days ago — [LM Studio](https://lmstudio.ai/models/qwen/qwen4-35b-a3b).

**OpenRouter**
- The model is live at `qwen/qwen4-35b-a3b` with at least 12 provider listings. The cheapest is Darkbloom at $0.024 in / $0.144 out per M tokens; Alibaba Cloud Int. is $0.06 / $0.36 — [OpenRouter](https://openrouter.ai/qwen/qwen4-35b-a3b).
- Neither Qwen4-35B-A3B nor Qwen3.6-35B-A3B appeared in the weekly top list on the rankings page. The top three are DeepSeek V4.1 Flash 1017 (71.7T), GLM 5.3 Flash (14.4T) and DeepSeek V4.1 Flash (12.6T); #10 Claude Haiku 5.5 has 3.5T tokens/week — [OpenRouter rankings](https://openrouter.ai/rankings). So both Qwen models are below about 3.5T tokens/week.

**Hosted API signals**
- Show HN: "Hemmingway Cloud – 1,500 tok/s Qwen4 35B API" (14 points, 2026-12-09) — [HN Algolia](https://hn.algolia.com/api/v1/search?query=Qwen4&tags=story&numericFilters=created_at_i>1764633600).

### Inferences
- Total model-tree activity (1,245 quantizations in 6 days, more than Qwen3.6's lifetime total) suggests strong tinkerer interest. Downloads are concentrated in community GGUF repos rather than the official repo.
- The lack of an OpenRouter top-10 position means there is no evidence of meaningful hosted-API switching yet.

### Gaps
- No per-model OpenRouter token-usage numbers or ranks for either model could be retrieved; the model page did not expose usage stats via fetch.
- No Ollama download count specific to the 35b-a3b tag; the library count covers all qwen4 tags.

## 4. The "uncensored" derivatives wave and download distortion

### Takeaway
Within about 5 days, uncensored, abliterated and "Heretic" forks reportedly drew around 10-18 million Hugging Face downloads. That is far more than the official repo's roughly 155-215k. Hugging Face counts every GGUF file fetch, including HEAD requests, so these numbers measure file pulls, not users. They heavily distort any download-based "adoption" claim.

### Cited Findings
- Cybernews article "Millions download AI models that refuse nothing: Qwen4-35B sparks uncensored AI boom". Per its search snippet: over 1,000 Qwen4-35B variants and more than 10 million downloads for uncensored variants. Unsloth's most popular repo had 17M, Atomic Chat's uncensored model 4.3M, OpenUncensored's 3.8M and synthetic0x "Heretic" nearly 2M — [Cybernews](https://cybernews.com/security/qwen4-35b-sparks-uncensored-ai-boom-millions-downloads/). The page returned 403 on direct fetch; numbers come from the search-result summary and the publication date was not verified.
- Pillitteri (2026-12-09), per-repo counts as of 2026-12-09: AtomicChat 4,287,411; OpenUncensored 3,784,465; SC117 (abliterated) 2,251,329; synthetic0x (Heretic) 1,818,359; bartowski quant of OpenUncensored 551,428; dealignai 549,089. Modified copies totaled about 17.9M across 430 repos, out of about 1,000 "Qwen4-35B"-named repos (about 39% of about 46M family total). The article calls this "an order of magnitude of interest, not an estimate of users" — [Pillitteri](https://pasqualepillitteri.it/en/news/40922/qwen4-35b-uncensored-17-million-downloads).
- On counting, citing HF docs: for GGUF, "every downloaded file is counted", and GET and HEAD requests are included. One user pulling two quants counts twice, and update checks and retries inflate counts further — [Pillitteri](https://pasqualepillitteri.it/en/news/40922/qwen4-35b-uncensored-17-million-downloads).
- The X post (fan account FHILY) claims "AtomicChat's uncensored version of Qwen4-35B-A3B has reportedly surpassed 4.28 million downloads in just four days, averaging more than one million downloads daily" — [X](https://x.com/Oluwaphilemon1/status/2130623728471994385).
- AtomicChat built its uncensored version the same day as release (2026-12-04). It says stock Qwen4-35B-A3B refused 74 of 81 clearly harmful English prompts — [AIML API blog](https://aimlapi.com/blog/qwen-4-uncensored) (via search summary). AlphaSignal reports that on XSTest-safe the refusal rate dropped from 4.4% to 1.2% for the orcarouter abliterated build — [AlphaSignal](https://alphasignal.ai/model/alibaba-s-qwen4-35b-a3b-uncensored-fork-hits-189k-downloads-in-days).
- Refusal numbers come "from the people who made the modifications, not from an independent lab" — [Pillitteri](https://pasqualepillitteri.it/en/news/40922/qwen4-35b-uncensored-17-million-downloads).
- Context: Cybernews earlier reported that Qwen3.8-27B passed 3 million HF downloads within three days of its August 14 release. This is a different model; do not conflate the two — [Cybernews Qwen3.8-27B](https://cybernews.com/tech/qwen-38-27b-ai-model-debuts-with-million-downloads/).
- Partly explaining the demand: a Taiwan-censorship complaint thread (r/LocalLLM, surfaced on HN with 14 points) — [HN Algolia](https://hn.algolia.com/api/v1/search?query=Qwen4&tags=story&numericFilters=created_at_i>1764633600).

### Inferences
- "Millions of downloads" headlines do not show that users felt an upgrade. They mostly reflect GGUF multi-file counting, automated pulls, and censorship-driven interest in forks. For a "did people switch" argument, the official repo count (about 215k as of Dec 10) and Ollama/LM Studio counts are better, though still imperfect, proxies.
- An uncensored fork (orcarouter, 325,826) out-downloading the official repo (214,555) on the same day is a clean on-screen illustration of the distortion.

### Gaps
- The exact Cybernews publication date and figures were not verified (403).
- There is no way to deduplicate HF downloads into unique users from public data.

## 5. Are people staying on Qwen3.6-35B-A3B or Qwen3.8-27B, and why?

### Takeaway
There is qualitative evidence of people staying put for four reasons: (a) non-English quality (the language-mixing regression), (b) a preference for dense Qwen3.8-27B's stability and output quality, (c) hardware (Qwen4's default quant is about 36-37GB vs 23GB for Qwen3.6 in Ollama), and (d) first-week tooling breakage. Hard numbers on switching don't exist yet. Official-channel downloads still favor Qwen3.6 by a wide margin.

### Cited Findings
- Language: the #15 author says they cannot switch from Qwen3.6 to Qwen4 for German tax/legal work — [GitHub #15](https://github.com/QwenLM/Qwen4/issues/15).
- Dense 27B preference: dofm (HN) said "I've finally made my peace with 3.8 27B's peculiarities" and "I think 3.8 27B is probably the better choice". gmerc keeps Flash-Next as daily driver — [HN 50755448](https://news.ycombinator.com/item?id=50755448). On HF #113, hzgdeer says it is "not as good as qwen3.8-27B" — [HF #113](https://huggingface.co/Qwen/Qwen4-35B-A3B/discussions/113). In AkitaOnRails's v4 standings, Qwen3.8-27B "stalled at 80.5", and Qwen4 had not been run on v4 yet — [AkitaOnRails](https://akitaonrails.com/en/2026/12/04/llm-open-source-benchmark-qwen-4-35b-the-new-champion/).
- Waiting for other sizes: HF discussions #120 "27B when?" (10 reactions), #102 request for a Qwen4-9B (10 reactions), #99 4B/9B plans, #138 27B/flash-next request — [HF discussions](https://huggingface.co/Qwen/Qwen4-35B-A3B/discussions).
- Hardware: thatsabadlook (HN), "for people who don't have enough vram/unified memory a moe has no comparison". This argues for MoE models on low-memory hardware — [HN 50755448](https://news.ycombinator.com/item?id=50755448). Ollama default tag sizes are qwen4:35b-a3b at 36-37GB and qwen3.6:35b at 23GB — [Ollama qwen4](https://ollama.com/library/qwen4), [Ollama qwen3.6](https://ollama.com/library/qwen3.6). Counterpoint: many HF posts show it running on 12-16GB VRAM GPUs and 24GB Macs with the n-gram table offloaded (#96, #110, #116, #118, #125, #143) — [HF discussions](https://huggingface.co/Qwen/Qwen4-35B-A3B/discussions).
- Tooling: the digest advises pinning llama.cpp to b13019-mix and not auto-updating until Qwen4 regressions are resolved — [agents-radar digest](https://github.com/kouweizhu/agents-radar/issues/1296).
- Official-channel volume: Qwen3.6 has 3.14M HF downloads per month vs 214.6k for Qwen4 in its first 6 days (2026-12-10); Ollama shows 8.1M vs 907.2K — [HF Qwen3.6](https://huggingface.co/Qwen/Qwen3.6-35B-A3B), [HF Qwen4](https://huggingface.co/Qwen/Qwen4-35B-A3B), [Ollama qwen3.6](https://ollama.com/library/qwen3.6), [Ollama qwen4](https://ollama.com/library/qwen4).

### Inferences
- The likely "felt" story: English coding/agent users on mid-to-high-end hardware switch and notice gains. Non-English users, dense-27B fans and people with tight memory or tooling constraints stay, or are waiting for a Qwen4-27B.
- It is too early to measure retention. A follow-up count of HF, Ollama and OpenRouter numbers in about 2-4 weeks would be more meaningful.

### Gaps
- No survey or poll data on switching was found. Reddit polls or "what are you running" threads could not be accessed.
- No Qwen3.8-27B download counts were gathered for direct comparison.
