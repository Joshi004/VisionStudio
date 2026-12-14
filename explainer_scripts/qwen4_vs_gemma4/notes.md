# Qwen4-35B-A3B vs Gemma 4 26B A4B: notes

`script.txt` holds only spoken words. It is 1,725 words, so about 10:40 at the pace of the earlier scripts (155 to 165 words a minute). The cuts at the end bring it to about 10:00.

**Revised 14 December: the referee section now names the real tests,** for viewers who follow benchmarks.
- It names:
  - the Intelligence Index and its versions: 4.0 in April, 5 since 27 October
  - the tests that left: GPQA Diamond, SciCode, IFBench
  - the ones that now carry the weight: Terminal-Bench, AutomationBench, AA-Briefcase, FrontierCode
  - AA-Omniscience
  - Mausbiber's MCP Atlas and IFBench
- The source is Artificial Analysis's own version history (rows 21a to 21i).
- It also corrects the old line "In October, the referee rebuilt its test". The rebuild came in steps from June to October.

The research behind it is in `research_notes/Qwen4 vs Gemma 4/` (5 notes files) and the report `reports/Qwen4 vs Gemma 4.md`, all done on 13 December 2026. Some Qwen4 facts reuse `research_notes/Qwen4 launch claims vs reality/`. **No evidence has been captured yet.** Every number still has to pass an evidence round before it goes on screen.

`tokenizer_test.py` reproduces our own Hindi/Chinese/English token count. It was re-run on 13 December and matched exactly. Re-run it before recording if you want to show it on camera.

## Title

Suggested titles, strongest first:

> **Gemma 4 Scored 31. Now It Scores 4. Nothing Changed.**
> **Qwen4 vs Gemma 4: Same Engine, Twice the Luggage**
> **Qwen4 vs Gemma 4: Smart at What?**

Thumbnail ideas:
- A big "31 → 4" next to the Gemma 4 name, with a small "Qwen4: 25" badge.
- Two identical engines, one towing a trailer labelled "+31B".

## How the story is built

### The viewer's question, and the central mystery

The viewer clicks for "Qwen4 or Gemma 4: which one should I run?". The script doesn't answer that head-on. It opens on 2 puzzles a viewer can't leave alone:
1. **A model lost almost 90% of its score, and nobody retrained it.** Gemma 4 26B scored 31 on Artificial Analysis in April and scores 4 today, with the same weights.
2. **Same knowledge, wildly different scores.** Both get about 19% on the referee's knowledge test, yet the score is 25 to 4.

The answer comes at about 3:54 to 5:25, and it is the video's main insight. Between June and October, the referee rebuilt its Intelligence Index around jobs (agents): version 4.0 in April, version 5 since 27 October. Gemma 4 predates that. "In April, smart meant answering. Now, smart means doing." That is also the series' 10th question: **Smart at what?**

### Promises made in the first minute, and where each is kept

| Promise | Kept at |
|---|---|
| How 31 became 4 | 3:48 to 4:30, and again in the closing bookend at 10:17 |
| How "same knowledge, different scores" can both be true | 5:23 ("That's how 2 models can know the same amount, and score 25 and 4") |
| "The difference I'd worry about most… It's honesty" | 5:28 to 6:28 (80% vs 14%) |
| Which one fits your machine | 6:42 to 7:34 (24GB card, phone) |
| Which one fits your job | 7:34 (tools vs rules), then the verdict at 9:19 |

### Story shape (timestamps at 162 words a minute)

1. **0:00 Cold open.** The 31-to-4 mystery, then the "same knowledge" puzzle. It ends on a promise: honesty.
2. **0:54 Who's talking.** Two sentences, then stakes: "a wrong pick… shows up in production", and the viewer's shortlist.
3. **1:11 Meet them.** Gemma's family of 5 against Qwen4's single open model. The fair pairing, and what mixture-of-experts means in one sentence. **The age gap gets planted:** "8 months younger. In AI, that's a generation."
4. **2:00 Open the box.** The names point the wrong way: A4B vs A3B, yet both use about 3.8B per token. **Same engine. Twice the luggage.** This calls back to question 7 and plants the hardware payoff.
5. **2:50 The rivalry that went silent.** In April, Alibaba put Gemma 4 in its tables. In December, a search for "Gemma" returns 0 results. Google's model card lists 17 tests and Alibaba's chart 12, with only 1 overlapping. It's left unnamed here and revealed at 4:08 as GPQA. So we go to the referee.
6. **3:24 The referee.** Artificial Analysis's Intelligence Index: 25 vs 4. Terminal-Bench 21.2% vs 0. Zapier's AutomationBench 57.9% vs 1.9%. "6 times smarter? No."
7. **3:54 The reveal.**
   - In April the index was version 4.0, which leaned on single-answer tests: GPQA Diamond, SciCode, IFBench.
   - It has been updated 9 times since, and all 3 are gone. That includes GPQA, the 1 test both vendors share.
   - Version 5 (27 October) leans on jobs: Terminal-Bench, AutomationBench, AA-Briefcase, FrontierCode. A quiz became a job.
   - Question 2 is called back.
   - **Then the fairness knockout:** Alibaba's own April model scores 0 on Terminal-Bench too. "It's April against December."
   - Then the counterweight: even in April, Gemma trailed on agents. Qwen4 with thinking off scores 14.
8. **5:15 Thesis.** "In April, smart meant answering. Now, smart means doing."
9. **5:28 Honesty.** Same knowledge on AA-Omniscience, but different behaviour when the model doesn't know. Two students. A real-world stake: an earlier Gemma pulled over a made-up accusation. The catch: thinking-off Qwen4 loses half its lead.
10. **6:28 The turn.** "You don't run a scoreboard. You run a computer." Gemma fights back:
    - The luggage payoff on a 24GB card.
    - "A 1 million token window that doesn't fit on your card is just a number on the box."
    - Phones.
    - Tools vs rules (Mausbiber: MCP Atlas vs IFBench, the test the referee no longer counts).
    - Our own Hindi test.
11. **8:31 Zoom out.** The 2 companies "met in the middle": Google opened Gemma's license, and Alibaba closed its flagship. "Give away the small model. Sell the big one."
12. **9:19 Verdict, as of mid-December 2026.** By job, plus a practical tip for Gemma: give it the facts, because it guesses. An honest unknown: chat and images.
13. **10:05 Series payoff.** The 10th question, "Smart at what?". The bookend: "Not one of its weights has changed. What changed is what we ask AI to do."
14. **10:27 Comment prompt.** "Answer, or act?" Every viewer can answer it.

### Storytelling choices, and why

- **Open on a paradox, not a claim.** "Lost almost 90% of its score, and nobody retrained it" is a contradiction the viewer has to resolve. The opening line is 13 words, so it works as a presenter shot with the 31→4 graph.
- **A seesaw structure.** The lead flips every 60 to 90 seconds: Qwen wins the scoreboard, then the yardstick moved, then the gap is still real, then the knowledge is equal, then Qwen is more honest, then Gemma fits your machine, then it's tools for one and rules for the other. Each flip is a re-hook.
- **Three concrete images carry the abstractions:**
  - **Luggage:** stored vs active parameters.
  - **A quiz vs a job:** the old and new index.
  - **Two students:** hallucination.
  Each appears once and is called back once. The luggage is called back at "Remember the luggage? Here's where you pay for it."
- **Fairness beats both ways,** so the narrator reads as neither fan nor hater:
  - The age gap is planted early and paid off in "April against December".
  - Google doesn't get off the hook for agents.
  - Qwen's honesty depends on thinking.
  - The 53K tester's conflict of interest is disclosed.
- **"We tested it ourselves."** The Hindi token count is the channel's own measurement. It is the most shareable moment for an Indian audience, and it's reproducible.
- **Real test names for viewers who follow benchmarks, each with a short gloss for everyone else.** Names are planted where they pay off:
  - The "1 overlap" at 3:24 is left unnamed. At 4:08 it turns out to be GPQA, a test the referee no longer counts.
  - IFBench is named among the dropped tests at 3:54, and returns at 7:50 as the rule-following test Gemma wins.
- **An ending that answers the opening.** The final lines repeat the cold open's numbers (31, 4, unchanged weights) with the new meaning attached.

### Re-hooks (roughly every 20 to 60 seconds)

- "How can both be true?" (0:37)
- "It isn't intelligence. It's honesty." (0:54)
- "In AI, that's a generation." (2:00)
- "So Gemma runs the bigger engine, right? No." (2:12)
- "Same engine. Twice the luggage." (2:41)
- "0 results." (3:14)
- "They overlap on exactly 1." (3:24)
- "So, is Qwen4 6 times smarter? No." (3:51)
- "Even GPQA, the 1 test Google and Alibaba overlap on." (4:10)
- "The exam changed." (4:30)
- "It's April against December." (4:45)
- "Now, smart means doing." (5:23)
- "Which one do you want writing to your customers?" (6:06)
- "So what does the scoreboard miss?" (6:39)
- "just a number on the box." (7:23)
- "On IFBench, the rule-following test the referee no longer counts, it flipped." (7:50)
- "So we ran our own test." (8:04)
- "these 2 companies just met in the middle." (8:38)
- "Smart at what?" (10:17)

### Series continuity

- **Question 7 ("Where do the parameters live?", architecture video):** at the luggage beat.
- **Question 2 ("Which version of the test, and when?", Kimi video):** at the 31→4 reveal, which now names the versions (4.0 in April, 5 since 27 October) and the 9 updates in between. "I've never seen it this extreme" compares with GLM's 51→32 in the Kimi video, which was between 2 different models. Here it's the same model.
- **The last video (Qwen4 vs Qwen3.6):**
  - Qwen3.6 scored 0 on Terminal-Bench there, and that fact is reused here as the fairness knockout.
  - The German language leak gets a one-line callback.
- **Question 10 is new:** "Smart at what?". The list so far:
  1. Who ran the test?
  2. Which version, and when?
  3. Which harness?
  4. What does a finished job cost?
  5. Model or service?
  6. What setting?
  7. Where do the parameters live?
  8. In what language?
  9. Compared with what?
  10. Smart at what?

### Presenter vs proof

Following your standing preference, the presenter goes on hooks and opinions:
- Cold open line 1
- "How can both be true?"
- "Same engine. Twice the luggage."
- "6 times smarter? No."
- "smart means doing"
- "You don't run a scoreboard"
- "just a number on the box"
- The verdict
- "Smart at what?"

Evidence goes on every number and quote in the table below. The beats that suit graphics rather than footage are the luggage, quiz vs job, 2 students, the 24GB card bar and the tokenizer table.

For the reveal, the strongest proof is Artificial Analysis's own Version History (rows 21b to 21e). Scroll from v4.0 to v5.0.2 and highlight the 3 "Removed …" lines. For quiz vs job, a two-column graphic works well, "Index v4.0 (April)" against "Index v5 (now)", with the tests that left and the tests that arrived.

**Names to say:**
- GPQA: "G-P-Q-A"
- SciCode: "SIGH-code"
- IFBench: "I-F bench"
- AA-Omniscience: "A-A om-NISH-ence"
- AA-Briefcase: "A-A briefcase"
- MCP Atlas: "M-C-P atlas"
- Version 4.0: "version 4 point 0", so that the transcript shows 4.0

## Fact sheet: every number, with its source

"AA" means Artificial Analysis, fetched 13 Dec 2026 (index v5.0.2). Qwen4 is at Xhigh effort and Gemma 4 26B A4B in "Reasoning" mode, unless noted.

| # | Script line | Value | Source |
|---|---|---|---|
| 1 | Gemma 4 26B "gave it 31" in April | AA launch article, 6 Apr 2026: 31B 39, **26B A4B 31**, E4B 19, E2B 15 | [AA Gemma 4 article](https://artificialanalysis.ai/articles/gemma-4-everything-you-need-to-know) |
| 2 | "Today… the same model scores 4" | Intelligence Index v5.0.2: 4 | [AA Gemma 4 26B A4B](https://artificialanalysis.ai/models/gemma-4-26b-a4b) |
| 3 | "hasn't changed a single one of its weights" | No re-release of core weights since 2 Apr. Later commits touched only the chat template and tokenizer | [HF commits, 26B A4B](https://huggingface.co/google/gemma-4-26B-A4B-it/commits/main); `lineups_launch_claims.md` §1. Show the commit list |
| 4 | "25 to 4" | Qwen4 25 (Xhigh) vs Gemma 26B 4 | [AA comparison](https://artificialanalysis.ai/models/comparisons/qwen4-35b-a3b-vs-gemma-4-26b-a4b) |
| 5 | Knowledge test 18.9% vs 18.4% (named as AA-Omniscience at 5:28) | AA-Omniscience accuracy 18.93% vs 18.40% | Same AA comparison |
| 6 | April 2nd, now 5 sizes, phone up to 31B | E2B, E4B, 26B A4B, 31B on 2 Apr; 12B on 3 Jun | [Google blog](https://blog.google/innovation-and-ai/technology/developers-tools/gemma-4/); [12B blog](https://blog.google/innovation-and-ai/technology/developers-tools/introducing-gemma-4-12B/). Use 2 April, not the "March 31" on Google's releases page |
| 7 | "built from the same research as Gemini" | "Built from the same world-class research and technology as Gemini 3" | Google blog |
| 8 | Qwen4 open on December 4th, "the only one" | HF lists only Qwen4-35B-A3B and its FP8 copy (13 Dec) | [HF API](https://huggingface.co/api/models?author=Qwen&search=Qwen4) |
| 9 | "Alibaba's flagship Qwen4 is closed" | Qwen4-Max launched 16 Nov, API only | [TNW](https://thenextweb.com/news/alibaba-launches-qwen4-max-flagship-ai-model-without-open-weights) |
| 10 | "8 months younger" | 2 Apr vs 4 Dec 2026 | Rows 6 and 8 |
| 11 | A4B vs A3B, "4 billion against 3" | Qwen card: "35B with 3B activated"; Gemma card: 3.8B active | [Qwen4 card](https://huggingface.co/Qwen/Qwen4-35B-A3B); [Gemma 26B card](https://huggingface.co/google/gemma-4-26B-A4B-it) |
| 12 | "about 3.8 billion per token. Qwen4 actually uses slightly more" | 3.83B vs 3.82B with embeddings (3.32B vs 3.08B without) | **Our own sum** of the official safetensors headers (`architecture_internals.md`). HF's blog says "~3.8B active" for Qwen4. Use a graphic labelled "our count from the official files" |
| 13 | 26B / 52GB vs almost 57B / 114GB | 25.8B / 51.6 GB vs 56.8B / 113.7 GB (BF16) | [HF API Gemma](https://huggingface.co/api/models/google/gemma-4-26B-A4B-it?blobs=true); [HF API Qwen4](https://huggingface.co/api/models/Qwen/Qwen4-35B-A3B?blobs=true) |
| 14 | Lookup table with 20 billion parameters | "plus 20B n-gram embedding" (20.48B in the files) | Qwen4 card |
| 15 | Qwen3.6 put Gemma 4 in its comparison tables | Gemma4-31B and Gemma4-26B-A4B columns | [Qwen3.6 card](https://huggingface.co/Qwen/Qwen3.6-35B-A3B) |
| 16 | The headline | "Alibaba's open model Qwen3.6 leads Google's Gemma 4 across agentic coding benchmarks" | [The Decoder](https://the-decoder.com/alibabas-open-model-qwen3-6-leads-googles-gemma-4-across-agentic-coding-benchmarks/) |
| 17 | "the word Gemma. 0 results" | Text search of the Qwen4 card README and the HF launch post (13 Dec) | [Qwen4 card](https://huggingface.co/Qwen/Qwen4-35B-A3B); [HF blog](https://huggingface.co/blog/qwen4). **Screen-record a Ctrl+F showing 0 matches** |
| 18 | Gemma tables compare only with other Gemmas | Columns are Gemma 4 sizes and Gemma 3 27B | [Gemma 31B card](https://huggingface.co/google/gemma-4-31B-it); [launch table image](https://storage.googleapis.com/gweb-uniblog-publish-prod/documents/gemma-4-table_light_Web_with_Arena.jpg) |
| 19 | 17 tests, 12 tests, overlap on exactly 1 (named as GPQA at 4:08) | Gemma card has 17 benchmark rows; Qwen4 chart has 12. The overlap is GPQA: Gemma's card says "GPQA Diamond", Qwen4's chart just "GPQA" | Gemma card; [Qwen4 score.png](https://qianwen-res.oss-cn-beijing.aliyuncs.com/qwen4-35ba3b/score.png) |
| 20 | Terminal-Bench 21.2% vs 0; Zapier's AutomationBench, "business workflows across apps", 57.9% vs 1.9% | Terminal-Bench 4.1 and AutomationBench-AA. AA: "AutomationBench-AA is Artificial Analysis' run of Zapier's AutomationBench". It tests SaaS workflows across several simulated business apps, with REST APIs as the tools | AA comparison; [AA methodology](https://artificialanalysis.ai/methodology/intelligence-benchmarking) |
| 21a | "On its Intelligence Index" | AA's combined score. Current version: v5.0.2 | [AA methodology](https://artificialanalysis.ai/methodology/intelligence-benchmarking) |
| 21b | "Back in April, the index was on version 4.0" | Version History: v4.0 "January 2026—June 2026", v4.1 "June 2026—August 2026". AA's 6 Apr Gemma article names no version, so this is **inferred from the date ranges** | AA methodology, "Version History" section |
| 21c | "tests where the model gives a single answer, like GPQA Diamond, SciCode and IFBench" | All 3 were in v4.0. GPQA Diamond was "a constituent up to and including v4.1.1"; SciCode "up to and including v4.3.2"; IFBench until v4.1. v4.0 also had 3 agent tests (GDPval-AA, τ²-Bench Telecom, Terminal-Bench Hard), weighted Agents 25%, Coding 25%, General 25%, Scientific Reasoning 25% | AA methodology, Version History and Legacy Evaluations |
| 21d | "updated 9 times" | v4.1, v4.1.1, v4.2, v4.3, v4.3.1, v4.3.2, v5.0, v5.0.1, v5.0.2 | AA methodology, Version History |
| 21e | "all 3 are gone" | v4.1 (June–Aug): "Removed IFBench from the Intelligence Index (we continue to run it on new model releases)". v4.2 (Sept): "Removed GPQA Diamond from the Intelligence Index". v5.0 (Oct): "Removed SciCode from the Intelligence Index" | AA methodology, Version History |
| 21f | "Even GPQA, the 1 test Google and Alibaba overlap on" | Rows 19 and 21e | — |
| 21g | "Version 5 arrived on October 27th" | v5 article dated 27 Oct 2026: "v5 is our biggest upgrade since v4 launched in January" | [AA Index v5 article](https://artificialanalysis.ai/articles/artificial-analysis-intelligence-index-v5) (same source as the Kimi video) |
| 21h | "leans on jobs instead: the 2 I just showed you, plus AA-Briefcase and FrontierCode" | v5.0.2 is "9 evaluations: AA-Briefcase v1.1, AutomationBench-AA, GDP.pdf, FrontierCode-AA 2.0, Terminal-Bench 4.1, AA-Omniscience v1.1, HLE-Diamond, CritPt v2 (Hard Subset), and Terminal-Bench-Science 0.1.0". The 4 agent tests (Terminal-Bench-Science, Terminal-Bench, AA-Briefcase, FrontierCode) carry "55% of the Index weight". AA-Briefcase covers multi-week knowledge-work projects, scored as an Elo rating. FrontierCode 2.0 is Cognition's test of whether a maintainer would merge an agent's change to a real open-source repo | AA methodology; v5 article |
| 21i | "Gemma 4 scored 31 on the old version. 4 on the new one." | Row 1 (31 in April, i.e. v4.0) and row 2 (4 on v5.0.2) | — |
| 22 | Qwen3.6 "scores 0 on Terminal-Bench too" | Terminal-Bench 4.1: 0.0% | [AA Qwen3.6](https://artificialanalysis.ai/models/qwen3-6-35b-a3b) (also row 19 of the Qwen3.6 video's notes) |
| 23 | Trailed Alibaba's same-size models in April; the quote | Qwen3.5 27B 42 vs Gemma 31B 39; Qwen3.5 35B A3B 37 vs Gemma 26B 31. "primarily due to weaker agentic performance" | AA Gemma 4 article |
| 24 | Highest setting 25, thinking off 14 | Xhigh 25, High 23, Low 23, Non-reasoning 14 | AA comparison |
| 25 | Wrong answer loses points, "I don't know" costs nothing | AA-Omniscience "assigns points for correct answers, subtracts points for hallucinated responses" and "keeps abstentions neutral". AA gives no point values, so don't put +1/−1/0 on screen | [AA methodology](https://artificialanalysis.ai/methodology/intelligence-benchmarking), AA-Omniscience section |
| 26 | 80% vs 14% say "I don't know" | Non-hallucination rate 79.56% vs 13.68% (AA: "1 minus the hallucination rate") | AA comparison; AA methodology |
| 27 | Earlier Gemma pulled from AI Studio, Nov 2025 | Sen. Marsha Blackburn said it fabricated a misconduct allegation | [TechCrunch](https://techcrunch.com/2025/11/02/google-pulls-gemma-from-ai-studio-after-senator-blackburn-accuses-model-of-defamation) |
| 28 | Thinking off "loses half of that lead" | Omniscience index: Qwen4 +2 (Xhigh), −25 (non-reasoning); Gemma −52. Lead 54 → 27 | **Our arithmetic** from AA comparison values |
| 29 | Ollama: "more than 31 million times" | gemma4: 31.1M pulls, all sizes (13 Dec). qwen4: 1.2M | [Ollama gemma4](https://ollama.com/library/gemma4) |
| 30 | Google's own 4-bit Gemma 26B "about 16GB" | QAT Q4_0: 16.2 GB | [Gemma 4 technical report](https://arxiv.org/html/2607.02770v2) |
| 31 | Full 256,000 context fits on 24GB | About 20 KiB per token in BF16 → ~5.6 GB at 256K, plus 16.2 GB of weights | **Our arithmetic** (`architecture_internals.md` §KV). Atomic Chat also estimates it fits |
| 32 | Qwen4 at 4 bits "fills almost all of a 24GB card" | Backbone ≈22 GB at ~4.8 bits, with the lookup table off the GPU | **Our arithmetic** (`architecture_internals.md`) |
| 33 | "about 53,000 tokens", part of the model in system memory | 22.2 GiB used, 23.03 GB of a 38.58 GB file on the GPU, RTX 4090 | [Atomic Chat](https://atomic.chat/blog/guides/qwen-4-35b-alternatives) |
| 34 | Tester "publishes an uncensored version" | Atomic Chat's uncensored Qwen4 fork | [Pillitteri](https://pasqualepillitteri.it/en/news/40922/qwen4-35b-uncensored-17-million-downloads) |
| 35 | Foundation of Gemini Nano 4 | "These models are the foundation for the next generation of Gemini Nano"; ML Kit Decisions API (8 Dec) "Built on Gemini Nano 4 (built on Gemma 4)" | [Android Developers blog](https://developer.android.com/blog/posts/announcing-gemma-4-in-the-ai-core-developer-preview) |
| 36 | Mausbiber: MCP Atlas 69% vs 51%, IFBench 69% vs 46%, the quote; IFBench "the referee no longer counts" | MCP Atlas 69.01 vs 50.7; IFBench 69.19 vs 46.22 (both thinking on); 2× RTX 5060 Ti, NVFP4, vLLM. For "no longer counts", see row 21e | [HF discussion #133](https://huggingface.co/Qwen/Qwen4-35B-A3B/discussions/133). Self-reported. The full quote is "using Qwen for tool loops and Gemma 4 (or Qwen 3.8 27B) for rule following and user facing text"; the script drops the bracket |
| 37 | Tokenizer test: English tie, Chinese −16%, Hindi 1.6×, 3,324 vs 2,094 | 1,559 / 1,571; 1,496 / 1,252; 2,094 / 3,324 | **Our own test**, `tokenizer_test.py`, re-run 13 Dec. [UDHR corpus](https://github.com/eric-muller/udhr) |
| 38 | Chinese in German answers, 5 to 11% | Thinking off 5%, thinking on 11%; Qwen3.6 0 of 336 | [GitHub QwenLM/Qwen4 #15](https://github.com/QwenLM/Qwen4/issues/15) |
| 39 | "many teams picked Qwen instead" | Teams "often chose Mistral or Alibaba's Qwen instead" | [VentureBeat](https://venturebeat.com/technology/google-releases-gemma-4-under-apache-2-0-and-that-license-change-may-matter) (reporting plus opinion) |
| 40 | Gemma 4 on Apache 2.0, and the quote | "We heard your feedback about the need for an open source license" | [X @Google](https://x.com/Google/status/2039736229600612767); [Gemma 4 license](https://ai.google.dev/gemma/docs/gemma_4_license) |
| 41 | Qwen team "reportedly committed" | Reported 3 Nov 2026. Secondary source, no verbatim quote | [AF.net reprint of MindStudio](https://af.net/realtime/alibabas-qwen-team-commits-to-keeping-qwen-4-and-qwen-5-open-weight/) |
| 42 | "13 days later… Weights closed. API only." "18 days after that" | 3 Nov → 16 Nov → 4 Dec | TNW (row 9); row 8 |
| 43 | Arena "hasn't ranked Qwen4 there yet" | Latest Text (22 Nov) and Vision (25 Nov) boards predate Qwen4 | [Arena dataset](https://huggingface.co/datasets/lmarena-ai/leaderboard-dataset). **Re-check before recording** |
| 44 | Verdict hardware: Mac 32GB+, 24GB card plus system memory, or API | Same advice as the architecture video. Unsloth: ~36 GB peak on an M5 Max | [Unsloth docs](https://unsloth.ai/docs/models/qwen4) |

## Where a sharp viewer could push back

- **"Gemma 4 scored 39 at launch, not 31."**
  - That was the 31B. The script uses the 26B A4B throughout, which went from 31 to 4. The 31B went from 39 to 4.
- **"The old index already had agent tests."**
  - True: v4.0 had GDPval-AA, τ²-Bench Telecom and Terminal-Bench Hard. AA still shows Gemma 26B at 13.6% on Terminal-Bench Hard.
  - The script says version 4.0 "leaned on" single-answer tests, and version 5 "leans on" jobs. Keep "leaned".
- **"It didn't all change in October."** Right, and the script no longer says it did. The job tests arrived in steps:
  - v4.1 (June): Terminal-Bench 2.1 and τ³-Banking.
  - v4.2 (September): AA-Briefcase and GDP.pdf.
  - v4.3 (September): AutomationBench and Terminal-Bench 4.0.
  - v5.0 (27 October): FrontierCode 2.0 and Terminal-Bench-Science.

  That's why the line is "updated 9 times". Gemma's score probably fell in steps too, but AA shows no history, so the script gives only the endpoints.
- **"Humanity's Last Exam is still in there."**
  - v5 replaced it with HLE-Diamond, a refined 1,000-question version.
  - That's why the script names GPQA Diamond, SciCode and IFBench as the tests that are gone, not HLE.
- **"AA still runs IFBench."**
  - True: "we continue to run it on new model releases". It just no longer counts toward the index.
  - The script says "no longer counts" and "gone" from the index, never that AA stopped running it.
- **"How do you know April was version 4.0?"** AA's April article doesn't name a version. The version history dates v4.0 "January 2026—June 2026", so 6 April falls inside it.
- **"Terminal-Bench isn't new."** Correct, and the script doesn't call it new. Version 4.0 had Terminal-Bench Hard; version 5 uses Terminal-Bench 4.1, a different and harder task set.
- **"Same knowledge" rests on one test,** AA-Omniscience accuracy.
  - The 31B scores slightly higher, at 19.9%.
  - The line is fair, but it means knowledge as AA measures it.
- **Effort settings aren't matched.**
  - Qwen4 is at Xhigh, and Gemma 4 has no effort ladder on AA, only "Reasoning".
  - The script names the thinking-off score, 14, so the gap doesn't rest on Xhigh alone.
- **Cost per task was left out on purpose.**
  - Gemma 26B costs $0.16 per AA task, against $0.55 for Qwen4, and finishes in 17.1 minutes against 29.6.
  - But Gemma scores about 0 on the agent tasks, so part of that "saving" is failing quickly.
  - Per index point, Qwen4 is better value, so don't present cost as a Gemma win.
- **Atomic Chat's 53K figure** comes from a party with an interest, and the script says so.
  - Our arithmetic gives about 20K to 40K tokens without offloading, which agrees.
  - In the same blog, Qwen4 finished a coding test faster (45 s vs 143 s), while Gemma decoded faster (268 vs 192 tok/s). Neither is in the script.
- **Mausbiber is one self-reported user.** The script calls them "One Hugging Face user".
- **The tokenizer result is one document,** and it uses Qwen4's backward-compatible tokenizer file.
  - The vocabulary is identical to the official one, but the official tiktoken path may differ by a few tokens.
- **The Qwen pledge is secondary reporting.** The script says "reportedly".
  - Alibaba's earlier Max models were also API-only. That's why the script never calls Qwen4-Max Alibaba's "first" closed flagship, although one source does.
  - It also notes that the small Qwen4 did come out open.
- **"Gemma for writing and support"** rests on IFEval/IFBench from one user, plus anecdotal praise for Gemma's communication.
  - No shared writing benchmark exists.
- **The 31 million Ollama pulls** cover all Gemma 4 sizes over 8 months.
  - Qwen4's daily pull rate in its first 10 days is about the same as Gemma 4's lifetime average.
  - The script uses the number only as "people still use it", never as "more popular".
- **The Blackburn incident** involved an earlier Gemma in November 2025. The script says "an earlier Gemma" and "A different model".

## Left out on purpose

- **"Qwen4 is 6 times smarter".** The script raises it only to knock it down.
- **GPQA 86.9 vs 82.3**, the only shared vendor benchmark. Settings were undisclosed, and AA measures Gemma at 79.2%. The script names GPQA only as the test the referee no longer counts, and never quotes these scores.
- **Arena WebDev, Qwen4 1,565 vs Gemma 26B 1,358.** It's a real same-board result, but Qwen4 has only 1,078 votes, and Alibaba's own Qwen3.8-27B ranks above it. Usable as an insert (below).
- **The Qwen "phoned home to Beijing" story.** It was a different model, and a retest disputes it.
- **"Gemma 4 is distilled from Gemini".** Google's Gemma 4 report never says so.
- **Google's "#3 open model" claim.** It was true only on launch day; Gemma 4 31B was #74 on Arena's 22 Nov board.
- **Speed comparisons across different hardware,** and OpenRouter speeds, which change daily.
- **The claim that Qwen's lookup table "buys" its 1M window.** The report says this, but the architecture notes describe the table as knowledge capacity, and the long context comes from its attention design. The script only says "a lookup table… which the model consults as it writes".
- **The Washington / "American open model" angle,** and Qwen's 151,448 derivatives vs Google's 82,506. It's strong context, but it would cost about 45 seconds. Available as an insert.

## Re-check before recording

- **AA:**
  - Qwen4 still 25 and Gemma 26B still 4.
  - The Omniscience figures (18.93/18.40, 79.56/13.68, +2/−25/−52).
  - Terminal-Bench 4.1 and AutomationBench.
  - Non-reasoning 14.
  - The methodology page is still on v5.0.2. A new version changes "updated 9 times", and a new component list could change the reveal.
- **Arena Text and Vision:** if Qwen4 now has a row, rewrite "nobody knows yet".
- **Hugging Face:** any new Qwen4 size. That would change "the only one" and "Qwen4 has no small model at all".
- **Google:** any Gemma 4 weight update or new Gemma. That would change "hasn't changed a single one of its weights".
- **Ollama:** the gemma4 pull count.
- **GitHub #15:** still open?

## Optional cuts (to about 10:00)

- "If you run AI on your own hardware, these 2 are probably on your shortlist too." (16 words)
- "That's question 2 on my list: which version of the test, and when? And I've never seen it this extreme." (20)
- "And as my last video showed, Qwen4 slips Chinese into German answers, in 5 to 11% of them." (18)
- Shorten "Now, back to that knowledge test, AA-Omniscience. Same knowledge, remember? 18.9% and 18.4%." to "Now, back to that knowledge test, AA-Omniscience." (saves 6)
- "Even GPQA, the 1 test Google and Alibaba overlap on." (10) Viewers who follow benchmarks will enjoy it, but the reveal works without it.
- The Blackburn paragraph (42 words). It's the strongest real-world stake, so cut it last.

Together these save 112 words, bringing the script to 1,613, just under 10:00.

## Optional inserts

- **Laptop proof, after the phone line (about 30 words):** "Simon Willison asks every new model to draw a pelican on a bicycle. Gemma 4's, he wrote, was 'probably the best pelican I've seen yet from a model that runs on my laptop.'" Source: [simonwillison.net, 2 Apr 2026](https://simonwillison.net/2026/Apr/2/gemma-4/).
- **Arena, in the referee beat (about 30 words):** "On Arena's web development board, where people vote blind, Qwen4 leads Gemma by about 200 points. Though Alibaba's own older Qwen3.8 still ranks above it." Source: Arena dataset, 10 Dec board.
- **The rematch, before the 10 questions (about 25 words):** "The fair rematch hasn't happened yet. When Google answers with a Gemma trained for agents, I'll put them head to head again." Only use this if you mean to do that video.
- **A personal Hindi line, at the tokenizer beat:** if Hindi is part of your own work or life, one sentence saying so will connect strongly with Indian viewers. I didn't write one for you.
- **The Washington angle, in the zoom-out (about 45 words):** "Washington wants Americans building on American open models. But on Hugging Face, Qwen has about 151,000 models built on top of it. Google has about 83,000. And Google's own launch post never mentions America or China. It sells 'digital sovereignty'." Sources:
  - [Hugging Face, Aug 2026](https://huggingface.co/blog/state-of-open-models-summer-2026)
  - [Google blog](https://blog.google/innovation-and-ai/technology/developers-tools/gemma-4/)
  - [AI Action Plan](https://www.whitehouse.gov/wp-content/uploads/2025/07/Americas-AI-Action-Plan.pdf)
