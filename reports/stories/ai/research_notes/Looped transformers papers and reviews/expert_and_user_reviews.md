# Looped transformers: what experts, researchers, developers and users say in writing (as of 30 Nov 2026)

Scope notes for the writer: this file covers written opinion only (blogs, Substacks, LessWrong, social posts, Hacker News, Reddit, GitHub, Hugging Face discussions, independent test blogs). It excludes YouTube, academic paper results and official lab benchmark claims, which other researchers cover. Inkling 2 Mini user experience versus Qwen is already in `reports/stories/ai/Qwen vs Inkling small model showdown.md` and is not repeated here except where it bears on looping itself. "Second-hand" means I saw the quote only inside someone else's article, not on the speaker's own page.

Background fact that frames everything below: on 1 Sep 2026 The Information (Amir Efrati, Stephanie Palazzolo, Rocket Drew) reported that OpenAI's GPT-6 Astra uses "recurrent depth", a looped-transformer technique, citing a source who said it can "obscure some or all of the AI's reasoning", and that OpenAI "limited Astra's loop so the model still produces a legible chain of thought" — [Yesterday in AI newsletter summary, 1 Sep 2026](https://mintresearch.org/newsletters/yinai/2026-09-01/). An HN commenter notes "The model card doesn't mention it at all; it was reported by The Information prior to model release, then confirmed by OpenAI researchers" — [Hacker News comment](https://news.ycombinator.com/item?id=50027043). I did not read The Information article itself (paywalled); its wording here is second-hand.

## 1. Expert commentary on the architecture: enthusiastic, skeptical or worried, and why?

### Takeaway
Technical explainers (Raschka, Jingang Wang, Rauno Arike, xuan) converge on "it's layer reuse, not magic": looping saves memory, not compute, and is an old idea (Universal Transformers, 2018). Wang is the most careful voice: "conditional optimism", a real "third scaling axis" but "not free depth". The safety community (Greenblatt, Shlegeris, Neel Nanda, Zvi, Nathan Lambert from the other direction) is not worried about Astra's current two-ish loops but about the dial being turned up later.

### Cited Findings

**Sebastian Raschka (ML researcher, author of "Build a Large Language Model (From Scratch)") — 2 Sep 2026 — skeptical of the hype**
- "A lot of hype around OpenAI's Astra model being a 'recurrent depth or looped transformer'. Let's debunk this a bit." — [Raschka blog](https://sebastianraschka.com/blog/2026/openai-astra-looped-transformers.html)
- "Yes, that's it. The looped transformer idea is just reusing layers in the transformer block." — [Raschka blog](https://sebastianraschka.com/blog/2026/openai-astra-looped-transformers.html)
- On the cost trade: "instead of requiring 2x the storage and RAM to host this model, it stays at the same size since we reuse the components. However, it's almost 2x as expensive in terms of compute, because we run the embedded text through almost 2x as many layers." — [Raschka blog](https://sebastianraschka.com/blog/2026/openai-astra-looped-transformers.html)
- Headline line: "In sum, Astra may be a really good model, but this shouldn't be about this 'looped transformer aspect,' which is just a tiny architectural tweak." — [Raschka blog](https://sebastianraschka.com/blog/2026/openai-astra-looped-transformers.html)
- He credits Nanbeige 4.2 as, "as far as I know, … the first notable open-weight model that adopted this approach" and says Nanbeige's report found "two passes gave the best trade-off and retained about 75% of the token efficiency of a standard architecture. (More passes gave barely any gains but made the training much slower and much more expensive.)" — [Raschka blog](https://sebastianraschka.com/blog/2026/openai-astra-looped-transformers.html) (this is Raschka relaying Nanbeige's own report, i.e. a lab claim).
- The post says it is the "website version of my Substack note" — [Raschka blog](https://sebastianraschka.com/blog/2026/openai-astra-looped-transformers.html).

**Jingang Wang ("Loop Transformers: A Third Scaling Axis", technical overview) — 22 Jul 2026 — conditional optimist**
- Core verdict: "My current view is that looping is a real scaling axis, but not free depth and not yet a universally validated replacement at frontier scale." — [Wang blog](https://bitwjg.github.io/posts/2026-07-22-loop-transformers-third-scaling-axis.html)
- "The appealing claim is not that a small model becomes a large model for free." — [Wang blog](https://bitwjg.github.io/posts/2026-07-22-loop-transformers-third-scaling-axis.html)
- "First, parameter sharing is not computation sharing. Looping reduces the number of distinct weights, not the operations executed per token." — [Wang blog](https://bitwjg.github.io/posts/2026-07-22-loop-transformers-third-scaling-axis.html)
- On what would count as a breakthrough: "Improving only the first [quality vs stored parameters] may amount to trading compute for memory. Improving all three would be much closer to an architectural breakthrough." — [Wang blog](https://bitwjg.github.io/posts/2026-07-22-loop-transformers-third-scaling-axis.html)
- On turning up loops at inference: "One more recurrence is not a free extra thought; it moves the state farther from the trajectory covered during training." — [Wang blog](https://bitwjg.github.io/posts/2026-07-22-loop-transformers-third-scaling-axis.html)
- On interpretability claims: calling hidden trajectories an "invisible chain of thought" "remains an interpretation, not an identified causal mechanism." — [Wang blog](https://bitwjg.github.io/posts/2026-07-22-loop-transformers-third-scaling-axis.html)
- Closing line: "They do not end scaling; they turn it from a line into a design space with at least three dimensions." — [Wang blog](https://bitwjg.github.io/posts/2026-07-22-loop-transformers-third-scaling-axis.html)
- He explicitly labels his view "conditional optimism" (section 13 heading "My view: conditional optimism") and predicts the winning design is not "a 100-layer model into one layer repeated 100 times" but selective sharing with untied prelude/coda layers — [Wang blog](https://bitwjg.github.io/posts/2026-07-22-loop-transformers-third-scaling-axis.html).

**Nathan Lambert (Interconnects; RLHF textbook author) — 23 Nov 2026 — "inevitable", framed as efficiency**
- "It is an inevitable path of optimization that interpretable chain of thought goes away. It being intelligible is an inefficiency brought about how we first discovered inference time reasoning (related to in-context learning). Looped architectures are the first step there." — [Bluesky post via deer.social mirror, 23 Nov 2026](https://deer.social/profile/did:plc:brkj2yocng7vtggmyujy4khq/post/3n2y7trwhy52z); same text on [Skyverse](https://skyverse.social/users/natolambert.bsky.social). An aggregator says it was posted on X — [AITOP](https://aitop.news/item/63380). I found no Interconnects long-form post specifically on looping.

**Rauno Arike (LessWrong, AI-safety writer) — 2 Sep 2026 — measured, "less gloomy than first reactions"**
- "Looped transformers are not the scariest possible version of neuralese." — [LessWrong (GreaterWrong mirror)](https://www.greaterwrong.com/posts/PLisnSFir8y5AHkmP/how-concerned-should-we-be-about-astra-s-recurrent)
- Relaying "thebes": "there's nothing inherently more difficult about monitoring a 32-layer model looped twice than a 64-layer model looped once. (In fact, I would personally guess that the former is slightly easier to monitor, since weight-tying constrains the expressivity.)" — [LessWrong](https://www.greaterwrong.com/posts/PLisnSFir8y5AHkmP/how-concerned-should-we-be-about-astra-s-recurrent)
- Notes loop counts at scale have gone *down*: Huginn's mean of 32 loops "remains the high-water mark, Ouro … used four, and Loopie … uses two", which "leaves me less worried about a race to the bottom toward looped transformers with hundreds of recurrent loops." He flags that this literature summary was produced by asking an AI model ("I asked Fable to summarize the literature (most of which I haven't read myself)") — [LessWrong](https://www.greaterwrong.com/posts/PLisnSFir8y5AHkmP/how-concerned-should-we-be-about-astra-s-recurrent)
- Guesses "Astra has three to four loops" from Pachocki's statement — [LessWrong](https://www.greaterwrong.com/posts/PLisnSFir8y5AHkmP/how-concerned-should-we-be-about-astra-s-recurrent) (speculation).

**xuan (AI researcher, X post quoted by Zvi) — ~1–2 Sep 2026 — "people are overreacting" (second-hand)**
- "I think people are updating way too negatively on Astra's purported architecture. We've known about recurrent depth / looped transformers for several years now, and just haven't seen them in a frontier model. They don't eliminate CoT, just allow more to be done in a forward pass." — quoted in [Zvi Mowshowitz, "Astra Is Hard to Monitor", 8 Sep 2026](https://thezvi.substack.com/p/astra-is-hard-to-monitor). Zvi's verdict: "Xuan turned out to be correct." — same source.

**Lisan al Gaib (X commentator, quoted by Arike) — Sep 2026 — practical framing (second-hand)**
- "Looped transformers have always been a totally valid arch decision to get better performance under equal params and more compute … The thing that doesnt really work is dynamic looping where usually u make a sacrifice as u cant have the seperate kv cache, and so its sketchy and not reliable or usually worth it" — quoted in [LessWrong](https://www.greaterwrong.com/posts/PLisnSFir8y5AHkmP/how-concerned-should-we-be-about-astra-s-recurrent).

**Miles Brundage (former OpenAI policy lead) — ~1 Sep 2026 — one-line joke (second-hand)**
- "Loopt transformers, you say" — quoted in [Zvi, 8 Sep 2026](https://thezvi.substack.com/p/astra-is-hard-to-monitor). (Loopt was Sam Altman's first startup; this is a pun, not an analysis.)

**Zvi Mowshowitz (Don't Worry About the Vase) — 8 Sep 2026 — worried, but about trajectory**
- "OpenAI is playing with matches, in the house Jakub Pachocki says they are relying on. But the house has not yet burned down." — [Zvi](https://thezvi.substack.com/p/astra-is-hard-to-monitor)
- "By 'hot new AI technique' we mean 'oh no.'" — [Zvi](https://thezvi.substack.com/p/astra-is-hard-to-monitor)
- "I believe that OpenAI is right now only doing a little of this new technique, as a treat. But give me a good reason why, in September 2026, I should trust that to continue." — [Zvi](https://thezvi.substack.com/p/astra-is-hard-to-monitor)
- "The problem going forward is that if high depth works better, 'low depth' is unlikely to be a stable equilibrium." — [Zvi](https://thezvi.substack.com/p/astra-is-hard-to-monitor)

### Camps map (for the writer)
- **Deflaters / "just layer reuse"**: Raschka, xuan, thebes (via Arike), HN users libraryofbabel, jtrn, WhitneyLand. Argument: it's equivalent to stacking more layers with shared weights; Astra's depth is near GPT-4's.
- **Conditional optimists / "third axis"**: Jingang Wang; Loopie team framing (lab claim, not covered here); Nathan Lambert sees it as the efficient future (but cheers the efficiency the safety camp fears).
- **Safety worriers (about the slope, not today's model)**: Ryan Greenblatt, Buck Shlegeris, Neel Nanda, Zvi, Thomas Larsen, Steven Adler, Rob Miles, Alex Mallen, Geoffrey Irving (detailed in section 2).
- **Practitioners**: memory-light but slow, buggy at launch, KV-cache heavy (section 3).

### Inferences
- The expert consensus on *what looping is* is unusually tight; the disagreement is about *where it leads*. That's a clean frame for the video: "everyone agrees it's a small tweak; they disagree on whether it's the first step down a slope."
- Lambert's "inevitable" line is quotable by both camps: optimists read it as progress, safety people read it as exactly the fear.

### Gaps
- No written commentary found from **Andrej Karpathy, Simon Willison, Epoch AI, Tom Goldstein or Jonas Geiping** specifically on Astra or looping in 2026. Searches returned only Geiping/Goldstein's 2025 paper. Treat any attributed quote from them as unverified.
- No Interconnects long-form post on looping found; only Lambert's short social post.
- Raschka's linked video explainer and Substack note were not checked (YouTube out of scope).

## 2. The safety debate: does looping hide reasoning, or was that confused reporting?

### Takeaway
Both sides agree Astra's CoT got harder to monitor; they disagree on whether looping caused it. OpenAI (Pachocki, Korbak, Micah Carroll) and the technical deflaters say the loop is shallow ("within a factor of two of GPT-4") and the decline comes from capability gains. The safety camp says the timing is suspicious ("dark matter"), that the loop count is a dial, and that a race to deeper loops would "destroy" CoT monitoring. The most balanced line: "Astra can be monitored, but a lot less reliably than Sol could be" (Zvi).

### Cited Findings

**"Confused reporting" side**
- Jakub Pachocki (OpenAI Chief Scientist), X post ~1 Sep 2026: "I want to prevent a race into unmonitorability kicked off by confused reporting. The depth of the computation graph for our present frontier models, including Astra, is within a factor of two of GPT-4. … I do think it is fragile and unfortunately trending in a negative direction, for reasons not contingent on architecture changes that I will write about soon." — quoted in [Zvi](https://thezvi.substack.com/p/astra-is-hard-to-monitor), [LessWrong/Arike](https://www.greaterwrong.com/posts/PLisnSFir8y5AHkmP/how-concerned-should-we-be-about-astra-s-recurrent) and [HN](https://news.ycombinator.com/item?id=49627370). Original tweet not fetched; quotes match across three sources.
- Raschka: "Reusing layers does not by itself suppress visible chain of thought. It adds computation in hidden states before the next token is emitted, just as ordinary transformer layers do." And: "we would get the same effect if we were scaling up the model size, like GPT 5.6 Luna -> GPT 5.6 Sol." He suggests the journalist "misunderstood the looped transformer method." — [Raschka, 2 Sep 2026](https://sebastianraschka.com/blog/2026/openai-astra-looped-transformers.html)
- Tomek Korbak (OpenAI): "We believe monitorability drop comes from a jump in intelligence and not direct optimization pressure on CoT or architecture changes." Also: "i think the day when a frontier lab trains a frontier-scale recurrent (or otherwise unmonitorable) language model would be one of the darkest in the current AI era. this day is not today" — quoted in [Zvi](https://thezvi.substack.com/p/astra-is-hard-to-monitor) (second-hand).
- Micah Carroll (OpenAI, RSI Preparedness): "A race to the bottom in monitorability due to a false belief that OpenAI is using neuralese models would be incredibly stupid." — quoted in [Zvi](https://thezvi.substack.com/p/astra-is-hard-to-monitor) (second-hand).
- Dean W. Ball (policy analyst): "this latest panic over the false claim that OpenAI is 'doing neuralese' underscores the need for regulation … We are now adjudicating technically complex and nuanced claims on the timeline with almost no ground-truth information" — quoted in [Zvi](https://thezvi.substack.com/p/astra-is-hard-to-monitor) (second-hand).
- Amir Efrati (The Information reporter, follow-up): "Astra's chain of thought can be monitored, y'all. OpenAI said it today, as we wrote in our piece. This is about the future and what happens as new techniques proliferate and get supercharged." — quoted in [Zvi](https://thezvi.substack.com/p/astra-is-hard-to-monitor) (second-hand).
- Pachocki's essay "An Alien Mind" (OpenAI, 6 Sep 2026) says CoT monitoring is OpenAI's main bet and that "our ability to rely on CoT monitoring is progressively diminishing" (as quoted by Zvi); Zvi says the essay "does not mention architectural changes or recurrent depth, except implicitly" — [OpenAI](https://openai.com/index/an-alien-mind/); [Zvi on An Alien Mind](https://thezvi.substack.com/p/an-alien-mind-jakub-pachocki-warns).

**"This is a real worry" side**
- Ryan Greenblatt (Redwood Research), early reaction: "This may be the single worst development for AI security/safety to date. … My biggest concern is that a natural progression from here would involve scaling up the opaque reasoning to the point where the model reasons entirely or almost entirely in latent space. This would very likely destroy the usefulness of chain-of-thought for monitoring/oversight" — quoted in [Zvi](https://thezvi.substack.com/p/astra-is-hard-to-monitor) (second-hand; Zvi notes it was written before the model card).
- Greenblatt, after Pachocki's clarification: "Transparency about the opaque serial depth is great, but this statement is consistent with Astra having a configurable 'dial' that is currently set to a low depth but could be trivially increased." — quoted in [LessWrong/Arike](https://www.greaterwrong.com/posts/PLisnSFir8y5AHkmP/how-concerned-should-we-be-about-astra-s-recurrent) (second-hand).
- Buck Shlegeris (Redwood Research CEO): "I am extremely concerned by the reporting that Astra uses opaque recurrence. … If OpenAI pushes this technique further, they'll have the option to massively increase the recurrence and totally destroys CoT monitorability." — quoted in [Zvi](https://thezvi.substack.com/p/astra-is-hard-to-monitor) (second-hand).
- Neel Nanda (Google DeepMind interpretability): "CoT is our best current tool for safety & interpretability, losing it would be a major tragedy. … I'm not too worried about a model with 2x the number of effective layers of GPT-4, but the risk of a slippery slope to a large number loops seems super bad." — quoted in [Zvi](https://thezvi.substack.com/p/astra-is-hard-to-monitor) (second-hand).
- Geoffrey Irving (UK AISI chief scientist): "If the depth is 100s or the like ('every once in a while we spit out a token'), this is a fake bound. It is the equivalent of saying 'we monitor the CoT' without discussing error rates: reality grades based on numbers, not just binary 'we tried'." — quoted in [LessWrong/Arike](https://www.greaterwrong.com/posts/PLisnSFir8y5AHkmP/how-concerned-should-we-be-about-astra-s-recurrent) (second-hand).
- Steven Adler (ex-OpenAI safety): "If this is true, OpenAI seems to be violating one of the few redlines that exist in the AI industry." Later: "Man, I really hope the reporting is mistaken" — quoted in [Zvi](https://thezvi.substack.com/p/astra-is-hard-to-monitor) (second-hand).
- Rob Miles (AI-safety YouTuber, written post): "I expect they will say that they're only doing a little bit of neuralese as a treat, and the chain-of-thought is not too badly affected, and then they'll steadily crank that dial up and up because there's no clear fence on that slippery slope." — quoted in [Zvi](https://thezvi.substack.com/p/astra-is-hard-to-monitor) (second-hand).
- Thomas Larsen (AI Futures Project) first said "Very bad if true … This is also an example of things going faster than AI 2027", then updated after Pachocki: "great news! The architecture is less bad than I assumed, it seems to be only a minor increase in the opaque serial depth." — quoted in [Zvi](https://thezvi.substack.com/p/astra-is-hard-to-monitor) (second-hand). Good example of the "overreact, then correct" arc.
- Zvi's own case that looping may still matter: monitorability decline "is too large compared to straight lines on graphs. There is 'dark matter.'" and "There was at least one architectural change, recurrent depth, that contributes to this effect, even if OpenAI says the magnitude of impact is low." — [Zvi](https://thezvi.substack.com/p/astra-is-hard-to-monitor)
- Zvi's balanced bottom line: "Astra can be monitored, but a lot less reliably than Sol could be monitored." — [Zvi](https://thezvi.substack.com/p/astra-is-hard-to-monitor)

**The "CoT was always going to go" contrarians (OpenAI staff, personal views)**
- Joshua Achiam (OpenAI): "chain of thought interpretability was always going to be so fragile as to be an unacceptable backstop for long-term AI safety" — quoted in [Zvi](https://thezvi.substack.com/p/astra-is-hard-to-monitor) (second-hand).
- roon (OpenAI): "models doing any circuit computation at all is neuralese." — quoted in [Zvi](https://thezvi.substack.com/p/astra-is-hard-to-monitor) (second-hand). Gary Marcus replied: "kicking away the rickety scaffolding before we have something better is insane." — same source.

**Evidence people cite about Astra's monitorability (relevant context; these are system-card / third-party numbers, cited only as what commentators argue over)**
- Commentators quote the Astra system card: among CoTs of 750–1,250 tokens, "GPT-6 Astra successfully controls 60.9%, compared with 16.1% for GPT-5.6 Sol" — quoted in [Zvi](https://thezvi.substack.com/p/astra-is-hard-to-monitor) and [HN](https://news.ycombinator.com/item?id=49627370). The UK AISI no-CoT math time horizon "30.9 minutes compared to 3.6 minutes for GPT 5.6 Sol", with AISI noting possible contamination — quoted in [HN](https://news.ycombinator.com/item?id=49627370) and [Zvi](https://thezvi.substack.com/p/astra-is-hard-to-monitor).
- Thinking Machines (lab claim, relevant only as the one lab that published a loop-vs-monitorability test): its variable-loop model's "chain of thought grew shorter with more loops but stayed legible throughout" and it "didn't trend higher on tests of agentic sabotage as loops were added" — [Thinking Machines, Inkling 2 Mini launch](https://thinkingmachines.ai/news/inkling-2-mini/). Not independently verified.

### Inferences
- The fairest on-screen framing: "Looping doesn't hide your reasoning by itself — it's like adding more layers. The worry is that it gives labs a cheap dial for more hidden thinking per word, and nobody outside can see where the dial is set."
- OpenAI never put recurrent depth in the Astra model card (per HN), which helps explain why the leak caused panic; Dean Ball's "adjudicating … on the timeline" quote captures this well.

### Gaps
- Original X posts by Pachocki, Greenblatt, Shlegeris, Nanda, Brundage, Korbak were not fetched directly; all are second-hand via Zvi, Arike or HN. Wording is consistent across sources where it overlaps.
- No public statement found from OpenAI giving Astra's actual loop count.

## 3. Practitioner experience running looped models

### Takeaway
The same pattern repeats across every open looped model: small on disk, but slower than its parameter count suggests, KV-cache hungry (each loop pass keeps its own cache), and broken in at least one runtime at launch. Looped models need loop-aware loaders; generic loaders give "fluent, confident, wrong tokens" rather than crashing. Speed often improves a lot once community kernels land (SenseNova 12 → 44.5 tok/s in a fork; Vulkan 16 → 37 tok/s).

### Cited Findings

**Nanbeige4.2-3B (22 layers × 2 loops)**
- John Halloran's replication (arXiv 2608.13987): "we identify five independent bugs which prevent the released checkpoint from running via Hugging Face transformers out of the box (including a silently-zeroed RoPE buffer and calls to removed transformers cache APIs)" and "fixing these bugs is still not sufficient for agentic tasks, due to the LT's layer-reuse strategy (which effectively doubles peak attention memory)." Chunked prefill extended usable context "by 2.7× on 32 GiB"; debugged model completes "up to 30% of real agentic tasks (up from the original's 0%)" on an MCPMark subset — [arXiv abstract](https://arxiv.org/abs/2608.13987); [HTML](https://arxiv.org/html/2608.13987).
- The worst bug is silent: the RoPE buffer is zeroed so "the model runs without knowing token order. This manifests as fluent-looking but positionally-incoherent generation rather than a crash" — [arXiv HTML](https://arxiv.org/html/2608.13987).
- Halloran's Hugging Face card adds that the released `config.json` "disables every one of the model's more novel advertised features (LoopSplit, … mHC, depth attention, n-gram embeddings) — what actually runs is standard GQA attention plus a weight-shared loop over 22 layers, executed twice." — [HF johnhalloran/Nanbeige4.2-3B-mps-fix](https://huggingface.co/johnhalloran/Nanbeige4.2-3B-mps-fix)
- OsaurusAI MLX build warning: "This architecture needs a loader that knows about the loop … A 22-slot cache does not crash — it emits fluent, confident, wrong tokens from the first one." It also says "`mlx_lm` 0.31.x has no `nanbeige` model class." Measured 29.3 tok/s (thinking on) on M5 Max — [HF OsaurusAI](https://huggingface.co/OsaurusAI/Nanbeige4.2-3B-JANG_6M)
- Nanbeige team (HF discussion, 26 Jul 2026), on KV-cache size: "we did try sharing the KV cache across loop passes, but it noticeably hurt performance, so we kept the full cache in Nanbeige4.2." A user on an 8 GB RTX 5060 reports Q4 weights max out at 32,768 context — [HF discussion #18](https://huggingface.co/Nanbeige/Nanbeige4.2-3B/discussions/18)
- u/crusaderky, r/LocalLLaMA, 30 Jul 2026 ("Nanbeige4.2-3B: I'm not impressed", 19 points): "it's a looped model: all layers are traversed twice. This means that, at a theoretical baseline, it has the speed and context size of a 6B model." Notes it was "currently broken in llamacpp master" pending PR #26324. Verdict: "Want something small? Not a good model (tiny on disk, enormous in VRAM). Want something fast? Also no, particularly when you measure time-per-task instead of tok/s." — [Reddit](https://www.reddit.com/r/LocalLLaMA/comments/1vayzwm/nanbeige423b_im_not_impressed/)
- u/insraq (positive), 28 Jul 2026: "For my use case, it matches or surpasses Qwen 3.5 9B / Gemma 12B! The downside is that it is rather slow for a model of that size … Also the looped transformer is rather KV cache unfriendly." — [Reddit](https://www.reddit.com/r/LocalLLaMA/comments/1v8su38/nanbeige_42_3b_garbage_output/)
- Same thread, u/MaxKruse96 (7 points): "the model is dogshit." — [Reddit](https://www.reddit.com/r/LocalLLaMA/comments/1v8su38/nanbeige_42_3b_garbage_output/)
- HN user tesnorindian tried a Q8 GGUF: "it is compute intensive (due to looped layers) and made a mistake during tool call" — [HN](https://news.ycombinator.com/item?id=49627370)

**SenseNova-Loop-9B (32 physical layers → 56 logical; layers 4–27 run twice, per Mococo)**
- Runtime status: support is via SenseNova's own llama.cpp PR #32588, opened 19 Nov 2026 and **still open** as of its last update 28 Nov 2026. Its own limitations list: "Tensor split mode is not supported", "Full-model numerical parity remains unverified for this revision. The reported Vulkan greedy-output divergence requires further investigation." — [llama.cpp PR #32588](https://github.com/ggml-org/llama.cpp/pull/32588). A third-party GGUF warns stock llama.cpp "cannot load these" — [HF guideboardlabs](https://huggingface.co/guideboardlabs/SenseNova-Loop-9B-GGUF).
- PR commenter Gretorm (RX 9070 XT, Vulkan), 19 Nov: "Generation is slow on Vulkan (16 t/s) because the router matmul asks for F32 input precision, which Vulkan refuses, so it runs on CPU. Letting Vulkan accept it … gives 37 t/s" and "CPU and Vulkan give noticeably different outputs (greedy diverges at token 3)." — [PR #32588](https://github.com/ggml-org/llama.cpp/pull/32588)
- PR commenter Hi-Angel: "For some reason the model thinks I am using chinese"; SenseNova replied "We've also observed the model misidentifying the input language and are looking into it." — [PR #32588](https://github.com/ggml-org/llama.cpp/pull/32588)
- MococoTECH (Japanese blog, RX 7900 XT, ROCm): 256K context fit in ~14 GiB VRAM while Qwen3.8-27B on the same card topped out at 64K, but generation was ~5.8 tok/s vs Qwen 27B's 33.0, "about one sixth"; cause traced to 52,729 tiny graph nodes per token. Title: "256K は約 14GiB に収まり生成は 27B の 6 分の 1 だった" ("256K fits in about 14 GiB, and generation was one-sixth of the 27B") — [MococoTECH](https://mococo.co.jp/blog/sensenova-loop-9b-rx-7900-xt-256k-context-slow-decode) (date not shown on excerpt; my translation).
- Radiance Systems (RTX 5060 Ti 16 GB, 19 Nov 2026): SenseNova 16 tok/s vs Gemma 4 12B 48 tok/s; tool assistant check 52/67 vs 67/67; blind wins 6 vs 22. "The slowness is therefore clearly due to SenseNova's loop architecture." Highlight: "less than 6 GB in 4-bit." Problems: "In 7 out of 67 questions, the model restarts its 'thinking' process … looping until it hits the length limit" — [Radiance Systems](https://www.radiancesystems.eu/en/blogs/intelligence-artificielle-et-llm-local/quel-pc-pour-sensenova-loop-9b)
- Community fork by yudhanjaya with fused kernels: decode 12.1 → 44.5 tok/s, graph nodes ~53,000 → ~7,000 (9B Q5_K_M, CUDA) — [GitHub yudhanjaya/llama.cpp](https://github.com/yudhanjaya/llama.cpp)

**Loopie (20B-A2B and 6B-A0.6B, layer-loop R=2)**
- Running it requires the authors' own forks: "pip install https://github.com/zitian-gao/vllm --force-reinstall" and a forked transformers; the HF page says "This model isn't deployed by any Inference Provider." — [HF Loopie-20B-A2B-preview](https://huggingface.co/zitian-gao/Loopie-20B-A2B-preview)
- A secondary write-up says "vLLM-Loopie: inference serving for looped Transformer models (code pending release)" — [nestfrontier](https://nestfrontier.com/gold-at-imo-and-ipho-with-just-2b-active-parameters). Conflicts slightly with the HF card, which already gives a vLLM fork URL.

**Inkling 2 Mini loop count (practitioner angle only)**
- llama.cpp support merged on launch day (PR #32694, merged 20 Nov 2026) — [llama.cpp PR #32694](https://github.com/ggml-org/llama.cpp/pull/32694).
- Sina Fathi-Kazerooni (independent blog, 22 Nov 2026), 12 GB GPU, using the variable-loop research checkpoint: 1 pass 17.1 tok/s, 2 passes 10.9, 3 passes 7.8; CIFAR-10 accuracy 94.6% → 95.4% and GSM8K (50 Qs) 94% → 100%. "For naming the class of an image, 1 pass gets 99% of the accuracy in half the time. For math, I'd keep all 3." He notes differences on CIFAR are "inside one standard error" — [sinafathi.com](https://sinafathi.com/2026/inkling-2-mini-on-a-12-gb-gpu-zero-shot-cifar-10-loop-depth-and-expert-routing/)
- Fathi's finding on what the loop does: "Pass 2 is a small polish on pass 1. Pass 3 is something else: its output points in a very different direction from pass 2's." — [sinafathi.com](https://sinafathi.com/2026/inkling-2-mini-on-a-12-gb-gpu-zero-shot-cifar-10-loop-depth-and-expert-routing/)
- Source conflict on the research checkpoint's training range: Thinking Machines says it "was trained with between one and five looping passes" — [TML](https://thinkingmachines.ai/news/inkling-2-mini/); Fathi says "trained to work with 1, 2 or 3 passes" — [sinafathi.com](https://sinafathi.com/2026/inkling-2-mini-on-a-12-gb-gpu-zero-shot-cifar-10-loop-depth-and-expert-routing/). Use TML's wording.

**The general memory/bandwidth point (HN, technically precise)**
- HN user brausepulver: "Looping decreases memory capacity/FLOP but not bytes loaded/FLOP, since weights need to be loaded again for the 2nd pass. Plus … capacity required for KV will be that of the equivalent unlooped model (44 blocks) and KV is typically larger than weights at long context." — [HN](https://news.ycombinator.com/item?id=49627370)
- HN user ThunderBee ("I work on small scale recurrent transformer architectures"): "Better Multi hop reasoning is one of the most notable improvements of the architecture. The tricky part is figuring out a way to optimize the number of times you loop … Too few and you leave performance on the table too many and performance begins to drop." — [HN](https://news.ycombinator.com/item?id=49627370)

### Inferences
- Runtime support pattern as of 30 Nov 2026: Inkling — merged in llama.cpp on day one (big-lab, Hugging Face-assisted); Nanbeige — broken in llama.cpp master at launch, needed fixes, no stock MLX class; SenseNova — official llama.cpp PR still open after 11 days, community forks fix speed; Loopie — author forks only. Looping is not a "drop-in" architecture for local runtimes yet.
- The recurring practitioner verdict "tiny on disk, enormous in VRAM" (crusaderky) and "speed of a 6B" for a 3B model match Raschka's "same storage, ~2x compute" explanation — experts and users agree on the trade.

### Gaps
- No Ollama-specific or vLLM-mainline support status found for SenseNova-Loop or Loopie; no user reports found of anyone actually running Loopie outside the authors.
- No independent written speed test found for Loopie.
- MococoTECH post date not visible in the excerpt.

## 4. Hacker News and Reddit threads: dominant sentiment, top takes, memorable lines

### Takeaway
HN's top looping thread (521 points) mostly sided with Raschka: "it's just stacking layers with shared weights", with a vocal minority pointing to Astra's system-card numbers and dynamic looping as real reasons for concern. r/LocalLLaMA's Nanbeige reception went from hype (436-point launch post) to "not impressed" on speed, KV cache and overthinking. I found no r/MachineLearning thread.

### Cited Findings

**HN: "GPT-6 Astra, looped transformers, and hidden reasoning" (sebastianraschka.com) — 521 points, 162 comments, ~Sep 2026 (page shows "78 days ago")** — [HN](https://news.ycombinator.com/item?id=49627370)
- libraryofbabel (top-level, deflater): "In fact, it's just the same as stacking more transformer layers, except that you reuse the weights and so save GPU memory. It's still just producing one token at a time". Also: "Everyone interested in LLM internals should read Sebastian. He's great."
- WhitneyLand: "No. It's not at all by definition hidden reasoning. … Raschka is right in this post, The Information article was wrong." Also criticises the Last Week in AI podcast (8 Sep) for saying OpenAI implemented "latent reasoning, ala the coconut paper".
- jtrn: "There is nothing about looping the processing though the same layers a set amount of times, that is any different from copy/pasting the layers and processing it though the same weight. Except it would be stupid waste."
- throw3954 (counterpoint): "if loop depth is determined dynamically between tokens, a single transformer can compute any computable function between tokens. … current transformers run a fixed-length program per step. … Dynamically looped transformers can run any program between tokens." Then: "It's probably fine in practice at these scales though."
- famouswaffles (counterpoint): "If the model has significantly more ability to stuff away information outside visible reasoning than every other model including ones in its size class then surely it is reasonable to assume the architecture tweak … is somewhat responsible".
- cubefox: "This article is not up-to-date … the usage of recurrent depth (Neuralese) is exactly predicting less CoT monitorability even at equal capability."
- stratos123 quotes the system card's Table 10 example where, told not to reason about a question, Astra's CoT reads "I will focus on a calm visual scene: sunlight crossing a wooden desk, a ceramic mug near the window" — the thread's most vivid image of CoT control.
- shawntan (researcher): "universal transformers (looping transformers, but everyone has since forgotten prior work)".
- Memorable jokes: tsunamifury: "double TLDR: This is a Turbo V4 instead of a huge V8 of a model."; logicchains: "Schmidhuber must be rolling in his bed"; DrNosferatu: "(surprising they called it 'loop')"; 0c3ca83: "Don't worry, it'll make us rich -- and that's nearly the same as everything being just fine".
- Speculation (flag): kgeist: "If the rumors are true that Astra is a looped transformer, a more practical approach would be to dynamically adjust the loop count during peak hours." — pure speculation, no evidence.

**HN: separate Astra thread comment (author not captured)** — [HN item 50027043](https://news.ycombinator.com/item?id=50027043)
- "This is basically a cheap way to get some of the effect of stacking more layers, without having to pay the cost of having more real layers that need to be trained." and "The really bad scenario, however, is that this may create a race to the bottom where OpenAI and Anthropic feel the need to use more recurrent depth in each generation to not get outcompeted on capabilities, completely bricking CoT monitoring for both model families."

**Reddit r/LocalLLaMA**
- Launch: "New Model: Nanbeige4.2-3B (Looped Transformer, outperforms 4x size)", 436 points, 150 comments, 21 Jul 2026. Top reply u/Mashic (62 points): "It could be benchmarked. It needs to be independently tested." u/kaisurniwurer: "It's 3B but double looped, so virtual network is 6B. Logic tells me it takes half as much memory, inferences half as fast and could easily outperform 3B but will likely underperform against full 6B." — [Reddit](https://www.reddit.com/r/LocalLLaMA/comments/1v2n7l6/new_model_nanbeige423b_looped_transformer/)
- Later: u/crusaderky's "I'm not impressed" (19 points, 30 Jul) and the "Garbage Output" thread (28 Jul) — quotes in section 3. The overthinking complaint: "at [max] thinking level, where it is benchmarked, it thinks and thinks and thinks and just does not stop." — [Reddit](https://www.reddit.com/r/LocalLLaMA/comments/1vayzwm/nanbeige423b_im_not_impressed/)
- Inkling-specific Reddit/HN reactions are in the existing Qwen vs Inkling report.

### Inferences
- Dominant HN sentiment: the leak was overhyped; the looping itself is mundane; but Astra's CoT controllability is real and unexplained. Dominant r/LocalLLaMA sentiment: looping makes small models feel bigger on quality but behave like bigger models on speed and memory — the promise "3B that acts like 12B" collides with "3B that runs like 6B".
- A clean on-screen joke: "Turbo V4 instead of a V8" (HN) pairs well with Raschka's "tiny architectural tweak".

### Gaps
- No r/MachineLearning thread on looped transformers, Astra recurrent depth, SenseNova-Loop or Loopie found.
- No Reddit or HN thread found specifically about SenseNova-Loop-9B or Loopie; discussion of those lives mainly on GitHub and blogs.
- HN comment upvote counts aren't shown on HN, so "top upvoted" can only be inferred from position in the thread.

## 5. Next big thing or niche efficiency trick?

### Takeaway
Written opinion leans to "useful efficiency trick with a real but conditional upside", not a revolution. Wang's "third scaling axis" is the strongest pro framing, but he himself hedges it heavily; Raschka and HN call it "layer reuse". The one group that treats it as potentially epochal is the safety community — because of where it might lead, not because of what it does today. Lambert's "inevitable … first step" is the only notable voice calling it the direction of travel.

### Cited Findings
- Pro framing: "Loop Transformers introduce a third control knob between them: reuse the same Transformer parameters to update hidden states repeatedly" — [Wang](https://bitwjg.github.io/posts/2026-07-22-loop-transformers-third-scaling-axis.html). Hedge in same post: Ouro's appendix shows "a standard Transformer with independent layer parameters still outperforms the LoopLM" when size, tokens and executions are controlled, so "Looping must earn its advantage through parameter reuse, increased training scale, adaptive depth, or better systems behavior—not by assuming that sharing has no cost." — [Wang](https://bitwjg.github.io/posts/2026-07-22-loop-transformers-third-scaling-axis.html)
- Wang on Loopie: its "strongest conclusion is therefore not that looped models now beat large models everywhere. It is that layer-looping can turn parameter sharing into activation, pipeline, and batch efficiency" — [Wang](https://bitwjg.github.io/posts/2026-07-22-loop-transformers-third-scaling-axis.html)
- Niche framing: "just a tiny architectural tweak" — [Raschka](https://sebastianraschka.com/blog/2026/openai-astra-looped-transformers.html); "a cheap way to add more layers" — libraryofbabel, [HN](https://news.ycombinator.com/item?id=49627370).
- Possible reason it's arriving now (HN namibj): "I guess we did manage to eventually seriously crash into the wall 'more compute than normal … transformers can efficiently consume with the limited training data we have'" — [HN](https://news.ycombinator.com/item?id=49627370). Arike offers a related hypothesis: "recurrent approaches become increasingly practical as more of the total compute goes toward RL rather than pretraining" — [LessWrong](https://www.greaterwrong.com/posts/PLisnSFir8y5AHkmP/how-concerned-should-we-be-about-astra-s-recurrent). Both are speculation.
- Trend evidence that loops are getting shallower, not deeper, at scale (Huginn 32 → Ouro 4 → Loopie 2) — [LessWrong/Arike](https://www.greaterwrong.com/posts/PLisnSFir8y5AHkmP/how-concerned-should-we-be-about-astra-s-recurrent). Note that Inkling uses 3 and SenseNova 2 (layer-loop of middle block), consistent with this.
- "Inevitable" framing: Lambert — [Bluesky mirror](https://deer.social/profile/did:plc:brkj2yocng7vtggmyujy4khq/post/3n2y7trwhy52z).
- Lisan al Gaib's rough number (speculative): "another recurrent depth paper found running the same recurrent block twice gave it about a 1.38× effective-parameter multiplier" — quoted in [LessWrong](https://www.greaterwrong.com/posts/PLisnSFir8y5AHkmP/how-concerned-should-we-be-about-astra-s-recurrent) (second-hand; paper not named).

### Inferences
- For a "help companies choose models" audience, the practical verdict from written sources is: looping buys you a model that fits in less memory and reasons a bit better per parameter, paid for in speed, KV-cache memory and immature tooling. It is a reason to *test* a looped model when VRAM is the constraint, not a reason to prefer one by default.
- All five shipped looped models in this story (Nanbeige 2 loops, SenseNova 2, Loopie 2, Inkling 3, Astra estimated 3–4 by Arike) use shallow loops, which supports the "efficiency trick for now" reading and also the safety camp's point that the dial exists.

### Gaps
- No Epoch AI, SemiAnalysis or Stratechery-style analysis found on looping's economics.
- No written view found from Thinking Machines, SenseTime or Nanbeige staff outside launch materials (excluded as lab claims).
