# Qwen4 vs Gemma 4: hands-on local use, community head-to-heads, and adoption (as of 13 Dec 2026)

Research date: 2026-12-13. Release dates: Gemma 4 launched 2026-04-02 in E2B, E4B, 26B-A4B (MoE) and 31B (dense) sizes ([Simon Willison, 2 Apr 2026](https://simonwillison.net/2026/Apr/2/gemma-4/); [Android Developers blog, 2 Apr 2026](https://developer.android.com/blog/posts/announcing-gemma-4-in-the-ai-core-developer-preview)). A 12B was added later: the `google/gemma-4-12B-it` repo was created 2026-05-23 per the [HF API](https://huggingface.co/api/models?author=google&search=gemma-4). Qwen4-35B-A3B was released 2026-12-03/04 and is the only open Qwen4 size. On 2026-12-13 the HF API search of the Qwen org returned only `Qwen4-35B-A3B` and `Qwen4-35B-A3B-FP8` ([HF API](https://huggingface.co/api/models?author=Qwen&search=Qwen4)). So Gemma 4 has been out about 8.3 months and Qwen4 about 10 days.

The like-for-like pair is **Qwen4-35B-A3B (3B active, about 57B stored including a 20B n-gram embedding table)** vs **Gemma 4 26B-A4B (3.8B active, 25.2B stored)** ([OrcaRouter, 4 Dec 2026](https://www.orcarouter.ai/blog/qwen-4-35b-a3b-vs-gemma-4-26b-a4b)).

Method limits: reddit.com returned HTTP 403 again from this environment, so no r/LocalLLaMA thread was read directly. The HN Algolia API also failed on this run. Reddit content appears below only where a third party quoted it. Earlier Qwen4 findings are reused from `../Qwen4 launch claims vs reality/user_reaction_adoption.md` and `independent_evals.md` (cited as "prior notes", with their original links).

## 1. Side-by-side tests by the same person on the same hardware

### Takeaway
Only two same-setup head-to-heads were found, and both are small. In both, **Qwen4-35B-A3B wins on agentic, tool and coding tasks**. **Gemma 4 26B-A4B wins on instruction following and raw decode speed, and uses about 6 GB less VRAM.** No YouTube or X side-by-side was found. The one "Qwen4 76.0% vs Gemma 71.5%" Mac/Ollama claim could not be traced to a verifiable source.

### Cited Findings
**Test A: HF user "Mausbiber" (self-reported, about 2026-12-10), Qwen4 HF discussion #133** — [HF #133](https://huggingface.co/Qwen/Qwen4-35B-A3B/discussions/133)
- Setup: 2x RTX 5060 Ti (32 GB total). All models ran as NVFP4 on vLLM. Models: Gemma 4 26B-A4B, Qwen4-35B-A3B and Qwen3.8-27B.
- IFEval (thinking on): Gemma 4 26B-A4B **94.64%**, Qwen3.8-27B 92.79%, Qwen4-35B-A3B **84.29%**.
- IFBench (thinking on): Gemma **69.19%**, Qwen3.8-27B 69.77%, Qwen4 **46.22%**. With thinking off: Qwen4 **25.58%** vs Gemma **48.84%**.
- MCP Atlas (thinking on): Qwen4 **69.01%** vs Gemma **50.7%**.
- AppWorld (thinking off): Qwen4 **58.3%** vs Gemma **46%**.
- Verdict quote: the numbers support "using Qwen for tool loops and Gemma 4 (or Qwen 3.8 27B) for rule following and user facing text."
- No tok/s, VRAM or context figures were posted. The poster points to llmbenchmarks.io for full runs, which was not fetched.

**Test B: Alex Shapiro, Atomic Chat blog (2026-12-08; tests as of 2026-12-07)** — [Atomic Chat](https://atomic.chat/blog/guides/qwen-4-35b-alternatives)
- Decode speed on an RTX 5090 at 4K context: Gemma 4 26B-A4B **268.0 tok/s**, Gemma 4 31B 68.7 tok/s, Qwen4-35B-A3B **192.0 tok/s**.
- Coding, 9 runs: all three passed 9/9. Wall time was Gemma 26B-A4B **143 s**, Gemma 31B 696 s and Qwen4 **45 s** (603 reasoning tokens).
- Memory: Gemma 26B-A4B Q4_K_M is a 16.80 GB file and used **16.6 GiB** VRAM. Gemma 31B Q4_K_M is 18.69 GB and used 20.0 GiB. Qwen4's 4-bit file is 38.58 GB, but only 23.03 GB sits on the GPU. It used **22.2 GiB** and reached **53K context on an RTX 4090**. Atomic Chat *estimates* Gemma 26B-A4B's full 256K context fits on a 24 GB GPU.
- Verdict: if your hardware runs Qwen4 and you mainly do coding or agentic work, "there may be little reason to switch". Gemma's appeal "lies primarily in multilingual and writing tasks rather than aggregate benchmark performance."
- Possible conflict of interest: Atomic Chat publishes the most-downloaded *uncensored* Qwen4-35B fork, about 4.29M HF downloads on 2026-12-09, per [Pillitteri](https://pasqualepillitteri.it/en/news/40922/qwen4-35b-uncensored-17-million-downloads) (prior notes). It has a commercial interest in local-model traffic.

**Hosted and index comparison (not local, but often quoted)**
- Artificial Analysis Intelligence Index: Qwen4-35B-A3B **25** vs Gemma 4 26B-A4B **4**. Per index run, Qwen4 used 175M output tokens, 14.3 min and **$0.55**, vs Gemma's 17.4 min and **$0.16**. Context is 1,048,576 tokens for Qwen4 vs 262,144 for Gemma. Quote: "Qwen wins on capability per call, Gemma wins on cost and latency per call." — [OrcaRouter, Rowan Sterling, 4 Dec 2026](https://www.orcarouter.ai/blog/qwen-4-35b-a3b-vs-gemma-4-26b-a4b). **Conflict:** OrcaRouter sells Gemma 4 26B-A4B and did not host Qwen4 at time of writing. Its two Gemma price figures also contradict each other ($0.06/$0.33 vs $0.25/$2.90).
- A search summary of a second commentary says the 21-point AA gap "is mostly a measurement of how much thinking each model was asked to do" — [OrcaRouter "Which One to Call?"](https://www.orcarouter.ai/blog/qwen4-35b-a3b-vs-gemma-4-26b-a4b). Not fetched; this is the search summary only.

**Qwen4 speed on similar hardware (prior notes, for context)**
- RTX 4090 with llama.cpp Q4_K_M: about 158 tok/s, and about 21 tok/s with Ollama defaults — [computingforgeeks](https://computingforgeeks.com/run-qwen4-35b-a3b-locally/) (search summary). Unsloth reports about 175 tok/s on an RTX 5090 — [Unsloth docs](https://unsloth.ai/docs/models/qwen4).
- Gemma 4 26B-A4B on an RTX 3090 Q4_K_M with thinking off: about 107 tok/s; about 119–150 tok/s on an RTX 3090/4090 — the search summary attributes these to [insiderllm](https://insiderllm.com/guides/gemma-4-local-ai-guide/) and similar guides. Not fetched. Different person and hardware from the Qwen4 numbers.

### Inferences
- **Speed vs time-to-answer:** Gemma 26B-A4B decodes about 40% faster per token (268 vs 192 tok/s on the same 5090). In Atomic Chat's coding test, though, Qwen4 *finished* 3x sooner (45 s vs 143 s). That implies Gemma spent far more tokens on that task, which cuts against the general finding that Qwen4 is verbose (prior notes: about 2x the output tokens of Qwen3.8 in AkitaOnRails's runs). With n=9 tasks from one author, treat it as an anecdote.
- The emerging community rule of thumb is consistent across both tests and the AA index: **Qwen4 for agents, tools and code; Gemma 4 for following formatting rules, user-facing prose, multilingual work, and tighter VRAM.**
- On a 24 GB GPU, Gemma 26B-A4B fits with long context. Qwen4 fits only with partial offload and about 53K context. On 16 GB cards, Qwen4 runs only with expert/n-gram offload.

### Gaps
- No r/LocalLLaMA same-hardware thread was read (Reddit blocked). Search found none surfaced by third parties either.
- No YouTube or X side-by-side of Qwen4 vs Gemma 4 was found.
- No same-person comparison on vision, writing quality or multilingual output with measured scores was found. Multilingual claims are anecdotal (see section 3).
- A search summary described a Mac/Ollama 200-item test ("qwen4:latest 76.0% vs gemma4:26b 71.5%"). The source page could not be found or verified, and the summary said it also cited an unverifiable "gpt-6-luna" model. **Do not use it.**
- The AA index value of 4 for Gemma 26B-A4B looks anomalously low and could not be checked on artificialanalysis.ai directly.

## 2. On-device, phone, laptop and Mac

### Takeaway
On phones there is no contest. Gemma 4 has E2B/E4B variants that Google ships through Android AICore, as the base of Gemini Nano 4, and through the AI Edge Gallery app. **Qwen4 has no small model at all** (only 35B-A3B as of 2026-12-13). On laptops and Macs, Gemma 26B-A4B (about 17–18 GB) fits machines Qwen4 (about 21–37 GB depending on quant) does not, though both run on 24 GB Macs with tuning.

### Cited Findings
**Phones (Gemma 4 only; vendor-reported)**
- Android AICore Developer Preview (2026-04-02): Gemma 4 ships on Android in **E4B** ("higher reasoning power") and **E2B** ("3x faster than the E4B model"). "These models are the foundation for the next generation of Gemini Nano." Google says it is "up to 4x faster than previous versions and uses up to 60% less battery" and supports over 140 languages, with text, image and audio input. Non-AICore phones can test it via the AI Edge Gallery app — [Android Developers blog](https://developer.android.com/blog/posts/announcing-gemma-4-in-the-ai-core-developer-preview).
- Shipping product: the ML Kit **Decisions API (Alpha), 2026-12-08**, is "Built on Gemini Nano 4 (built on Gemma 4) and Android AICore" — [Android Developers blog listing](https://developer.android.com/blog/posts/announcing-gemma-4-in-the-ai-core-developer-preview).
- LiteRT-LM figures (Google, vendor-reported; via search summary of Google pages, not fetched directly): Gemma 4 E2B decodes at **52 tok/s on GPU on a Galaxy S26 Ultra** (OpenCL) and **56 tok/s on iOS (Metal)**, about 3,808 tok/s prefill, 0.3 s TTFT, 676 MB peak CPU memory, and "under 1.5GB of memory on some devices" with 2/4-bit weights — [LiteRT-LM Gemma 4 page](https://developers.google.com/edge/litert-lm/models/gemma-4), [Google Developers blog](https://developers.googleblog.com/blazing-fast-on-device-genai-with-litert-lm/).
- Google also publishes mobile-specific checkpoints: `google/gemma-4-E4B-it-qat-mobile-transformers`, plus QAT q4_0 GGUFs for E2B, E4B, 12B and 26B-A4B (created May–June 2026) — [HF API](https://huggingface.co/api/models?author=google&search=gemma-4).
- Qwen4: the community is asking for small sizes. HF discussions include #102 (request for a 9B, 10 reactions), #99 (4B/9B plans) and #120 ("27B when?") — [HF discussions](https://huggingface.co/Qwen/Qwen4-35B-A3B/discussions) (prior notes).

**Mac and laptops**
- Simon Willison (2026-04-02), LM Studio GGUFs: "The 2B (4.41GB), 4B (6.33GB) and 26B-A4B (17.99GB) models all worked perfectly." The 31B (19.89GB) "was broken and spat out "---\n" in a loop for every prompt I tried." On 26B-A4B: "probably the best pelican I've seen yet from a model that runs on my laptop." No speed figures — [simonwillison.net](https://simonwillison.net/2026/Apr/2/gemma-4/).
- Gemma 4 26B-A4B on Mac (search summaries, not fetched; each a single self-report): about **56 tok/s** with official `gemma4:26b` on a 48 GB M4 Pro, and about 77 tok/s with a custom IQ4 quant on an M4 Max — [p.simianer.de](https://p.simianer.de/blog/ollama-generated-captions-with-photoprism-vision/gemma4_26b-benchmark.md). About **41.8 tok/s** with q4_K_M on an M4 Max — [markaicode](https://markaicode.com/benchmarks/gemma-4-ollama-benchmark/). On 24 GB Macs the roughly 17 GB model "can actually swap and crawl to ~2 tok/s" (same search set; attribution unclear).
- Qwen4-35B-A3B on Mac (prior notes): Unsloth reports **91 tok/s llama.cpp / 75 tok/s MLX 4-bit on an M5 Max**, about 36 GB peak — [Unsloth docs](https://unsloth.ai/docs/models/qwen4). User reports: M5 Air 24 GB 3-bit 45–50 tok/s (about 35 when hot); M1 Max 64 GB about 60 tok/s MLX — [pasqualepillitteri.it](https://pasqualepillitteri.it/en/news/39173/qwen4-35b-a3b-local-speed-vram-pc-mac). 16 GB M4: 34 tok/s with 11.5 GB off-GPU — [note.com Hack-Log](https://note.com/hacklog_stealth/n/n2a75dd40ebf2?hl=en).
- Ollama default sizes (fetched 2026-12-13): the `qwen4:35b-a3b` default is **36–37 GB**. The `gemma4` page lists e2b, e4b, 12b, 26b and 31b tags (plus MLX variants), and the largest sizes shown are 16 GB and 19 GB — [Ollama qwen4](https://ollama.com/library/qwen4), [Ollama gemma4](https://ollama.com/library/gemma4). The mapping of sizes to tags was not verified tag by tag.

### Inferences
- For "phone or 8–16 GB laptop", the answer is Gemma 4 (E2B/E4B/12B), because Qwen4 has nothing in that class. Qwen users there are still on Qwen3.x small models.
- On 24 GB machines both work, but Gemma 26B-A4B needs less tuning. Qwen4 depends on keeping the n-gram table and experts off-GPU, and Ollama's default Qwen4 path was 3–7x slower than tuned llama.cpp (prior notes).

### Gaps
- No independent (non-Google) phone benchmark of Gemma 4 E2B/E4B was fetched.
- No same-Mac, same-quant Qwen4 vs Gemma 26B-A4B tok/s measurement was found.
- The S26 Ultra second table (18/22 tok/s), probably E4B, is unconfirmed.

## 3. Recurring complaints and praise

### Takeaway
**Qwen4's** recurring problems are model-level: language mixing in non-English output, verbosity and thinking loops, weak instruction following with thinking off, and China-aligned censorship that drives uncensored forks. **Gemma 4's** were mostly launch-time tooling issues: chat-template and tool-calling bugs, a broken 31B GGUF at launch, and a thinking toggle that would not turn off, which were patched in the weeks after release. Its praise centres on instruction following, communication style and multilingual ability.

### Cited Findings
**Qwen4-35B-A3B (from prior notes)**
- Language drift: GitHub QwenLM/Qwen4 #15 found Chinese fragments in 5% (thinking off) to 11% (thinking on) of German answers vs 0/336 for Qwen3.6. Turkish 22.1% vs 1.8%; Greek 20–32% — [GitHub #15](https://github.com/QwenLM/Qwen4/issues/15). A user quoted by Atomic Chat (Reddit) called it "really really bad at writing coherent text that is not English" — [Atomic Chat](https://atomic.chat/blog/guides/qwen-4-35b-alternatives).
- Verbosity: about 204k vs 98k output tokens (vs Qwen3.8), and about 2x wall time — [AkitaOnRails](https://akitaonrails.com/en/2026/12/04/llm-open-source-benchmark-qwen-4-35b-the-new-champion/). Thinking loops: HF #132 (14 reactions), #130; `enable_thinking=false` leaks chain-of-thought (#136) — [HF discussions](https://huggingface.co/Qwen/Qwen4-35B-A3B/discussions).
- Instruction following: IFBench drops to 25.58% with thinking off (Mausbiber) — [HF #133](https://huggingface.co/Qwen/Qwen4-35B-A3B/discussions/133).
- Tool-calling: the FP8 model repeats tool-call intentions inside thinking (#23) and makes a destructive tool call after an ambiguous non-approval (#21) — [QwenLM/Qwen4 issues](https://github.com/QwenLM/Qwen4/issues).
- Refusals and censorship: the "Taiwan" replacement thread (r/LocalLLM via HN). AtomicChat claims the stock model refused 74/81 harmful prompts (self-reported by a modifier) — prior notes; [AIML API blog](https://aimlapi.com/blog/qwen-4-uncensored).
- Tooling: a llama.cpp b13042/b13029 regression broke Qwen4 in Ollama and Unsloth. The advice is to pin b13019 — [agents-radar digest](https://github.com/kouweizhu/agents-radar/issues/1296).
- Praise: "none of the loopy behaviour its predecessor showed", "Its prose is so much better" (HN, vs Qwen3.6) — [HN 50755448](https://news.ycombinator.com/item?id=50755448).

**Gemma 4**
- Broken 31B GGUF at launch: Simon Willison saw it emit "---\n" in a loop — [simonwillison.net](https://simonwillison.net/2026/Apr/2/gemma-4/). An HN user reported broken 31B output locally and switched to AI Studio — [HN mirror](https://hn.nuxt.dev/item/47616361) (search summary).
- Chat-template and tool-calling bugs: an HF PR says that when an assistant message has content and tool calls, the template "ends with `<turn|>\n` but doesn't add `<|turn>model\n` even if add_generation_prompt = true". Commenters also report a Jinja error "Unknown test: sequence" — [HF google/gemma-4-26B-A4B-it #20](https://huggingface.co/google/gemma-4-26B-A4B-it/discussions/20). Unsloth re-uploaded on 2026-04-11 "with Google chat template fixes" that "fixed/improved tool-calling". Users were split on whether this fully fixed it — [Unsloth HF #24](https://huggingface.co/unsloth/gemma-4-26B-A4B-it-GGUF/discussions/24).
- Agent framework breakage: Goose's local provider got "null result from llama cpp" because llama.cpp's parser could not handle the Gemma 4 Jinja template. The workaround was a GGUF with an embedded template — [goose #9110](https://github.com/aaif-goose/goose/issues/9110).
- A forum report (search summary) describes the model intermittently failing to start the first tool call, and announcing an action and then stopping, reproduced on llama.cpp's OpenAI API. It was worse in long chains — source URL not captured; see Gaps.
- Thinking toggle: disabling thinking via llama.cpp reasoning-budget/chat-template-kwargs did not work for one user — [GeekNews/hada.io](https://news.hada.io/topic?id=28138) (search summary).
- Praise: a Reddit user quoted by Atomic Chat said "Gemma 4's language capabilities are grossly overlooked" — [Atomic Chat](https://atomic.chat/blog/guides/qwen-4-35b-alternatives). HF user Duonglv, on Qwen4's tracker: "Gemma 4 31B-IT or even 12B-IT is quite good at communicating, regardless of its intelligence quotient" — [HF #133](https://huggingface.co/Qwen/Qwen4-35B-A3B/discussions/133). Counter-view from pweins in the same thread: Qwen would "merely become akin to Gemma", a model not widely used apart from a translation-specialised variant — [HF #133](https://huggingface.co/Qwen/Qwen4-35B-A3B/discussions/133). There is also an HF discussion titled "Fantastic release!" — [HF gemma-4-26B-A4B-it #15](https://huggingface.co/google/gemma-4-26B-A4B-it/discussions/15) (title only).

### Inferences
- The failure modes differ in kind. Gemma 4's main pain was integration (templates and parsers) that patches can fix, and 8 months on it has had time to settle. Qwen4's top complaints (language leakage reproducing on the reference implementation, verbosity) look like model behaviour that a re-quant won't fix.
- For a non-English audience, the evidence favours Gemma 4. It is anecdotal for Gemma and measured (as a regression) for Qwen4.

### Gaps
- No Gemma 4 hallucination or over-refusal rate measurements were found. No quantified Gemma 4 multilingual test was found to set against Qwen4 #15.
- The Google AI forum thread on first-tool-call failures was seen only in a search summary without a URL.
- No check was made on whether Gemma 4 tool-calling issues remain in current llama.cpp builds.

## 4. Adoption signals (all counts fetched 2026-12-13 unless stated)

### Takeaway
Gemma 4 dominates cumulative and official-channel adoption: tens of millions of official HF downloads, 31.1M Ollama pulls, and Google's own Android product line. Qwen4's **daily pace** in its first 10 days is comparable on Ollama, and stronger on HF likes, quantizations and community GGUF pulls. Qwen4's single model already has more HF likes and quantizations than any single Gemma 4 model. GGUF download counts are inflated by per-file counting and uncensored-fork demand, so they need caveats on screen.

### Cited Findings
**Hugging Face official repos (HF API `downloads` = last 30 days; `downloadsAllTime`; likes)** — [HF API Google](https://huggingface.co/api/models?author=google&search=gemma-4&expand[]=downloads&expand[]=likes&expand[]=downloadsAllTime), [HF API Qwen](https://huggingface.co/api/models?author=Qwen&search=Qwen4&expand[]=downloads&expand[]=likes&expand[]=downloadsAllTime)

| Repo | 30-day downloads | All-time downloads | Likes |
|---|---|---|---|
| google/gemma-4-31B-it | 5,185,867 | 79,253,777 | 4,475 |
| google/gemma-4-26B-A4B-it | 3,377,702 | 79,566,444 | 1,908 |
| google/gemma-4-E4B-it | 3,616,245 | 43,346,695 | 2,084 |
| google/gemma-4-E2B-it | 2,603,878 | 26,765,449 | 1,197 |
| google/gemma-4-12B-it | 1,370,631 | 15,596,538 | 1,789 |
| Qwen/Qwen4-35B-A3B (about 10 days old) | 269,386 | 269,386 | **8,953** |
| Qwen/Qwen4-35B-A3B-FP8 | 186,128 | 186,128 | 993 |

- Growth check: Qwen4's official repo had 214,555 downloads and 7.74k likes on 2026-12-10 (prior notes), and 269,386 and 8,953 on 2026-12-13.

**Community GGUF re-uploads (HF API, 2026-12-13)**
- unsloth/Qwen4-35B-A3B-GGUF: **26,277,564** all-time (10 days), 3,616 likes — [HF API](https://huggingface.co/api/models/unsloth/Qwen4-35B-A3B-GGUF?expand[]=downloadsAllTime).
- unsloth/gemma-4-26B-A4B-it-GGUF: **19,349,360** all-time (since 2026-04-01), 5,797,436 in the last 30 days, 1,397 likes — [HF API](https://huggingface.co/api/models/unsloth/gemma-4-26B-A4B-it-GGUF?expand[]=downloadsAllTime). Other Gemma 4 26B-A4B GGUFs: ggml-org 2,785,149; lmstudio-community 1,882,604; bartowski 1,121,683 all-time. Unsloth 31B/E4B/E2B GGUFs: 6.29M / 7.47M / 6.64M all-time.
- Caveat: for GGUF repos HF counts every file fetched, including HEAD requests — [Pillitteri](https://pasqualepillitteri.it/en/news/40922/qwen4-35b-uncensored-17-million-downloads) (prior notes). Qwen4's larger multi-file quants and uncensored-fork demand (about 17.9M across 430 modified repos by 2026-12-09, same source) inflate its numbers.

**HF model tree (derivatives), from each model page on 2026-12-13.** Order adapters / finetunes / merges / quantizations, inferred by matching the 2026-12-10 Qwen4 figures in prior notes.
- Qwen/Qwen4-35B-A3B: 148 / 472 / 21 / **1,516** — [HF](https://huggingface.co/Qwen/Qwen4-35B-A3B)
- google/gemma-4-26B-A4B-it: 178 / 338 / 22 / 508 — [HF](https://huggingface.co/google/gemma-4-26B-A4B-it)
- google/gemma-4-31B-it: 418 / 465 / 54 / 408 — [HF](https://huggingface.co/google/gemma-4-31B-it)
- google/gemma-4-E4B-it: 585 / 581 / 7 / 515 — [HF](https://huggingface.co/google/gemma-4-E4B-it)
- google/gemma-4-E2B-it: 273 / 569 / 5 / 524 — [HF](https://huggingface.co/google/gemma-4-E2B-it)
- google/gemma-4-12B-it: 199 / 378 / 11 / 446 — [HF](https://huggingface.co/google/gemma-4-12B-it)
- Sum across the five Gemma 4 instruct models: about 1,653 adapters, 2,331 finetunes, 99 merges, 2,401 quantizations.

**Ollama library pull counts (all tags, 2026-12-13)**
- `gemma4`: **31.1M** (out since about April 2026) — [Ollama gemma4](https://ollama.com/library/gemma4)
- `qwen4`: **1.2M** (out since 2026-12-04; it was 907.2K on 2026-12-10 per prior notes) — [Ollama qwen4](https://ollama.com/library/qwen4)
- For reference: `gemma3` 42.6M, `qwen3.6` 8.2M — [Ollama gemma3](https://ollama.com/library/gemma3), [Ollama qwen3.6](https://ollama.com/library/qwen3.6)

**OpenRouter**
- Gemma 4 26B-A4B is listed with about 15 providers, from Chutes at $0.032/$0.117 per M tokens up to Google Vertex at $0.15/$0.60 — [OpenRouter](https://openrouter.ai/google/gemma-4-26b-a4b-it). Qwen4-35B-A3B has at least 12 providers, cheapest $0.024/$0.144 (prior notes) — [OpenRouter](https://openrouter.ai/qwen/qwen4-35b-a3b).
- Neither model was in the weekly top 10 on 2026-12-10, where #10 had 3.5T tokens/week — [OpenRouter rankings](https://openrouter.ai/rankings) (prior notes). Per-model token share was not exposed on fetch.

**Products shipping**
- Gemma 4: the base of **Gemini Nano 4** on Android AICore (E2B/E4B), runs on Google, MediaTek and Qualcomm accelerators, and powers the ML Kit Decisions API (2026-12-08) — [Android Developers blog](https://developer.android.com/blog/posts/announcing-gemma-4-in-the-ai-core-developer-preview). It is hosted on Amazon Bedrock, Google Vertex and Cloudflare among others — [OpenRouter](https://openrouter.ai/google/gemma-4-26b-a4b-it).
- Qwen4: day-0 support in LM Studio (107.9K downloads on 2026-12-10) and Ollama; a Show HN for a "1,500 tok/s Qwen4 35B API" — prior notes; [LM Studio](https://lmstudio.ai/models/qwen/qwen4-35b-a3b).

### Inferences
- **Normalized pace (rough):** Ollama `gemma4` averaged about 31.1M / about 255 days ≈ **122K pulls/day** over its life. `qwen4` added about 293K in 3 days (Dec 10 to 13) ≈ **98K/day**, and about 120K/day over its first 10 days. Qwen4's launch pace is roughly on par with Gemma 4's lifetime average. Gemma 4 also covers five sizes and phone-class models.
- Qwen4's single model already has **2x the likes** of the most-liked Gemma 4 repo (8,953 vs 4,475) and **3x the quantizations** of any single Gemma 4 model (1,516 vs 524 max). That signals strong tinkerer enthusiasm, partly driven by the uncensored-fork wave.
- In 10 days the Unsloth Qwen4 GGUF has more all-time downloads (26.3M) than Unsloth's Gemma 26B-A4B GGUF in 8 months (19.3M). Per-file counting of a much larger model and fork demand mean this should not be presented as "more users".
- On official repos the picture inverts. Gemma 4 26B-A4B-it alone has 79.6M all-time vs 0.27M for Qwen4. Enterprise and transformers users pull Google's official weights; hobbyists pull Qwen4 GGUFs.

### Gaps
- **First-week normalization is not possible from public data.** The HF API gives only 30-day and all-time totals, not historical daily counts, and no archived Gemma 4 first-week figures were found.
- No OpenRouter token share for either model. No per-tag Ollama counts.
- Few named companies shipping Qwen4 were found, which is unsurprising after 10 days. The search for third-party products on Gemma 4 beyond Google's own stack was not exhaustive.

## 5. Direct quotes from respected practitioners comparing the two

### Takeaway
**No respected-practitioner head-to-head was found.** Simon Willison wrote hands-on about Gemma 4 in April 2026, but no Qwen4 vs Gemma 4 post from him, Unsloth or a well-known r/LocalLLaMA poster turned up. The usable comparison quotes come from HF users and vendor blogs.

### Cited Findings
- Simon Willison on Gemma 4 26B-A4B: "probably the best pelican I've seen yet from a model that runs on my laptop" (2026-04-02) — [simonwillison.net](https://simonwillison.net/2026/Apr/2/gemma-4/).
- Mausbiber (HF): "using Qwen for tool loops and Gemma 4 (or Qwen 3.8 27B) for rule following and user facing text" — [HF #133](https://huggingface.co/Qwen/Qwen4-35B-A3B/discussions/133).
- Duonglv (HF): "Gemma 4 31B-IT or even 12B-IT is quite good at communicating, regardless of its intelligence quotient" — [HF #133](https://huggingface.co/Qwen/Qwen4-35B-A3B/discussions/133).
- Rowan Sterling (OrcaRouter, vendor of Gemma): "Qwen wins on capability per call, Gemma wins on cost and latency per call"; "Verbosity, not rate, is the bill." — [OrcaRouter](https://www.orcarouter.ai/blog/qwen-4-35b-a3b-vs-gemma-4-26b-a4b).
- Alex Shapiro (Atomic Chat, publisher of an uncensored Qwen4 fork): Gemma's appeal "lies primarily in multilingual and writing tasks rather than aggregate benchmark performance" — [Atomic Chat](https://atomic.chat/blog/guides/qwen-4-35b-alternatives).

### Inferences
- For the video, the Mausbiber numbers plus quote are the strongest "receipt". They come from a named, self-reported, same-rig test with four benchmarks, but they still need to be labelled as one user's test.

### Gaps
- No Unsloth statement comparing the two. Unsloth docs exist for both, but neither was fetched for a comparison.
- No X posts from notable developers were found. Reddit quotes are only second-hand.
