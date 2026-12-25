# Qwen4-35B-A3B vs Inkling 2 Mini: notes

`script.txt` holds only spoken words. It's about 1,090 words, so roughly 7 minutes at the pace of the earlier scripts. The brief asked for 5 to 7 minutes, with quality ahead of length. Optional cuts that bring it to about 5.5 minutes are listed at the end.

The research behind it is the report [Qwen4 vs Inkling 2 Mini showdown](../../reports/stories/ai/Qwen4%20vs%20Inkling%202%20Mini%20showdown.md) and its notes folder (`independent_benchmarks.md`, `local_hardware_and_finetuning.md`, `youtube_and_community.md`). Research was done on 9 December 2026, 5 days after Qwen4's launch. **No evidence has been captured yet.** Every number below still has to pass an evidence round before it goes on screen.

## Title

The working title was "Qwen4 35B A3B against Inkling 2, The only video you need to watch". **Plain "Inkling 2" is the wrong model.** The family has Inkling 2 Mini (26.4B, this video) and Inkling 2 Small, which is confusingly the bigger one (594B total, 17B active). Suggested title:

> **Qwen4 35B A3B vs Inkling 2 Mini: The Only Video You Need to Watch**

The script earns the "only video" promise: its spine is "I tracked down 17 head-to-head videos, plus every independent scoreboard". The viewer gets the summary of all of them, plus the reason they disagree.

## How the story is built

### The viewer's question, and the promise

The viewer clicks for "which one wins?". The research says there's no clean winner: Qwen4 wins at finishing jobs, Inkling often wins on careful accuracy, and the speed winner depends on the engine. So the script makes the split itself the story. The cold open shows the split in one test (Tetris), and the rest of the video explains it.

Three promises are made in the first minute and kept:
1. **Why the tests split.** Paid off at "So why can't 17 videos agree?", about 60% of the way through.
2. **Which one fits your machine.** Paid off in the hardware paragraph and the verdict.
3. **"The one result that would change which model I put in front of a client. It has nothing to do with intelligence."** This is the main open loop. It's paid off at about 75% with the Chinese-character leak, and it becomes the 8th question at the end.

### Story shape

1. **Cold open (about 30 seconds):** the Tetris paradox. Qwen4 built the game, Inkling never finished, and Inkling still won 10 to 9. A concrete, visual contradiction, not a claim.
2. **The "only video" promise:** 17 videos plus the scoreboards, and they "split almost exactly like that Tetris game".
3. **The 3 promises**, including the open loop.
4. **Who's talking:** 2 sentences. "It's a Monday morning question" makes it practical, not academic.
5. **Introductions:** names, dates, free to download, and the Inkling 2 Small naming joke (a light moment that also fixes the title confusion).
6. **Round 1, the referee:** 25 vs 20, then "Or so it looks". Most of the gap is 1 test. Inkling wins the hardest reasoning rows. **Fairness beat:** Alibaba charted Inkling but left those rows out.
7. **Price:** a wash (55 vs 59 cents), because Qwen4 talks more.
8. **Plant:** Qwen4 makes things up less (79.6% vs 63.4%). "Hold on to that."
9. **Round 2, the real world:** the pattern. Qwen4 finishes things (AI Receipts), Inkling edges careful accuracy (The Dark Factory, Unbiased Bob).
10. **"And my favourite":** BizFlowAI's "right, or done?". **Payoff of the plant:** Inkling's false "done" connects back to the hallucination score.
11. **Payoff 1, why they disagree:** different settings, different engines. 154 = 154 on the same engine. The practical question: "on what engine, and at what setting?"
12. **Payoff 2, your machine:** download size against Qwen4's SSD trick.
13. **Payoff 3, the open loop:** Chinese characters in Japanese and German answers. "No benchmark score shows you that."
14. **The Techsergy angle:** fine-tuning, with a fairness beat (the $12 self-report).
15. **Verdict, as of 9 December 2026:** by situation, plus one action.
16. **Series callback:** the 7 questions from earlier videos, plus an 8th: "In what language?"
17. **Comment prompt:** a question viewers can answer from their own experience.

### Viewer psychology choices

- **Open on a paradox, not a claim.** "Never finished it… and still won" makes the viewer want to know how both can be true.
- **"Round 1", "Round 2":** a fight structure fits a versus title, and it tells the viewer where they are.
- **Re-hooks every 30 to 60 seconds** (shorter video, faster rhythm):
  - "And Inkling still won the scoreboard."
  - "Or so it looks."
  - "Here's the interesting part."
  - "Hold on to that."
  - "And my favourite."
  - "So why can't 17 videos agree?"
  - "Now, that result I promised."
  - "And for my work, there's one more difference."
- **Plant and payoff:** the hallucination score is planted in Round 1 and paid off by Inkling's false "done". The "not intelligence" result is planted in the first minute and paid off at the language leak, then again as the 8th question.
- **Fairness beats:** every time one model looks good, the other gets its due. Qwen4 wins the scoreboard, but mostly on 1 test. Alibaba's chart is selective. Inkling is fast, but writes far more. Qwen4 is hard to fine-tune, but has the best self-reported result. Viewers trust a narrator who isn't a fan.
- **The viewer keeps:** a choice by situation, 1 question to ask about any speed claim ("on what engine, and at what setting?"), and the 8th question.
- **Human touch:** "a Monday morning question", the naming joke, "And my favourite", and a creator's own question quoted back to the viewer.

## Things Naresh must confirm before recording

- **"I tracked down 17 videos."** The research read their titles, descriptions, chapter lists and write-ups, not the full videos (no transcripts could be fetched). Before saying it on camera, watch at least the verdict sections of the 5 videos the script names or relies on: AI WITH Rithesh, AI Receipts, The Dark Factory, BizFlowAI, and Max Blade (the biggest one, 113K views, whose verdict wasn't found; verdict chapter at 14:34). If Max Blade's verdict cuts against the "split" story, add 1 line about it.
- **"In my earlier videos, I gave you 7 questions."** This only works if Kimi vs GLM (5 questions), Qwen vs Inkling (the 6th) and the Qwen4 architecture video (the 7th) are published first. If the architecture video isn't out yet, say 6 and drop "And where do the parameters live?".
- **"The one result that would change which model I put in front of a client."** Make sure this is true for Techsergy's clients (non-English users). If not, change it to "the one result that would change which model I'd recommend".
- **"It's a Monday morning question."** Keep only if it sounds like Naresh.
- **The Dark Factory's Inkling score is a continuity risk.** The Qwen vs Inkling script quoted The Dark Factory's November video: Inkling 123 of 136. The December video lists Inkling at 113, calls it an "earlier run of the same 136 jobs", and doesn't explain the gap. Viewers of both videos could notice. Options:
  - Watch the December verdict (8:08) and keep 113 vs 106 only if the creator explains the change. A short on-screen note would then cover it.
  - Or replace the sentence with Afroz Ahmad's drift game: "Afroz Ahmad's test had both models tied on 6 jobs, but only Inkling built a working drift game." ([video](https://www.youtube.com/watch?v=BhJOEc70pww), 7:40 chapter.)
- **Unbiased Bob's 86 jobs used different settings for the 2 models,** according to the report. Locally's video says it ran on an RTX 4090; Bob's board says an RTX A6000. The script doesn't name the card, but check the setting gap in Bob's own video before using the numbers. If it's large, cut the sentence (it's already on the cut list).

## Claims to mark for evidence

Text evidence unless noted. "Highlight" is the wording to look for on the page. Full details are in the notes folder.

| Script claim | Source | Highlight |
|---|---|---|
| 19 tests, same laptop; working Tetris with autopilot; Inkling thought 50 minutes, never finished; Inkling won 10 to 9 | [AI WITH Rithesh](https://www.youtube.com/watch?v=7PINj0HjahM) (description) | "Qwen4 built a working Tetris with an AI autopilot. Inkling 2 Mini thought for 50 minutes and never finished it, yet still won the scoreboard 10–9." |
| 17 head-to-head videos | `youtube_and_community.md`, master table | A collage of the 17 thumbnails works better than a single capture |
| Qwen4 released 4 December; Inkling 2 Mini released 20 November | [HF Qwen4 card](https://huggingface.co/Qwen/Qwen4-35B-A3B); [Thinking Machines](https://thinkingmachines.ai/news/inkling-2-mini/) | Repo date; post date |
| Inkling 2 Small is the bigger sibling | Thinking Machines news / HF (see `independent_benchmarks.md` §6) | 594B total, 17B active |
| 25 vs 20 | [AA comparison](https://artificialanalysis.ai/models/comparisons/inkling-2-mini-vs-qwen4-35b-a3b) | "For intelligence, Qwen4 35B A3B scores highest at 25, against Inkling 2 Mini at 20." |
| Terminal tasks 21.2% vs 5.6%; coding 16.1% vs 15.1% | Same | Terminal-Bench 4.1 and FrontierCode-AA 2.0 rows |
| Hard reasoning: 15.2% vs 11.1% | Same | HLE-Diamond row (the script says "a tough version of Humanity's Last Exam") |
| Alibaba's chart: Inkling on it, 11 ahead, 1 tie; hard reasoning rows missing | [Qwen launch chart](https://qianwen-res.oss-cn-beijing.aliyuncs.com/qwen4-35ba3b/score.png) | The "Inkling2 Mini" bars; GPQA 86.9 vs 86.9; no HLE-Diamond or CritPt panel |
| 55 vs 59 cents per task | AA comparison | "For cost per task, Qwen4 35B A3B is cheapest at $0.55, against Inkling 2 Mini at $0.59." |
| Cheaper per token, writes more; most talkative of 16, Inkling 15th | [AA Qwen4](https://artificialanalysis.ai/models/qwen4-35b-a3b); [AA Inkling](https://artificialanalysis.ai/models/inkling-2-mini) | Price rows ($0.36 vs $0.50 output); verbosity rank #16 of 16 (175M) and #15 of 16 (161M) |
| Hallucination: 79.6% vs 63.4% | AA model pages | AA-Omniscience non-hallucination rate (79.56% and 63.38%) |
| AI Receipts: 12GB card, 5 of 6 vs 3 of 6, 2.5 times faster, Inkling decoded faster | [AI Receipts](https://www.youtube.com/watch?v=SJJKDGjsPEM) (description) | "Qwen 4 finished 2.50x faster on wall time and passed 5 of 6 builds against 3 of 6"; 121.4 vs 114.8 tok/s; 38,267 vs 14,882 tokens per build |
| The Dark Factory: 136 jobs, 113 vs 106 | [The Dark Factory](https://www.youtube.com/watch?v=hiKaZa2NZjY) (description) | "Inkling 2 Mini 113/136" and "4-bit 106/136" |
| Unbiased Bob: 86 coding jobs, 94.0% vs 89.1% | [Locally](https://www.youtube.com/watch?v=CWxFu3A6xsc) re-analysis of [Unbiased Bob](https://www.youtube.com/watch?v=Vr4JF87sWK4) | "it scored 89.1% to Inkling 2 Mini's 94.0%". Better: capture the number from Bob's own video, because Locally uses a synthetic voice |
| BizFlowAI: 12 jobs, 9.5 vs 43.4 minutes, 100 vs 97.5, the "done" order, the question | [BizFlowAI](https://www.youtube.com/watch?v=6YlYxrAraVo) (description) | "a work log said "done" for an order it should have handed to a person"; "Would you rather have it right, or done?" |
| Qwen4 at high, Inkling at low, in that test | Same description | "Qwen4 ran at high reasoning effort (its default), Inkling at low." |
| AA tested Qwen4 only at its highest setting | AA comparison | The "Qwen4 35B A3B (Xhigh)" label |
| Same card, same engine: 154 tok/s each | [OPAIRS](https://opairs-systems.com/en/insights/qwen4-35b-a3b-test-inkling-gpt-oss-sprachtreue) | The 1-request row (154 vs 154), RTX PRO 4500, vLLM |
| Mac mini: Qwen4 faster | [ArcoStudio](https://note.com/alert_raven1023/n/na3ca4d39121d?hl=en) | Median 110 vs 70 tok/s on the M5 Pro Mac mini |
| RTX 5090, different engines: Inkling faster | [akitaonrails](https://github.com/akitaonrails/llm-opensource-benchmark) | Inkling on Basalt 250–346 tok/s; Qwen4 on llama.cpp 198–239 tok/s |
| 17.6GB vs about 35GB at 4-bit | [Unsloth Inkling docs](https://unsloth.ai/docs/models/inkling-2-mini); [Unsloth Qwen4 docs](https://unsloth.ai/docs/models/qwen4) | UD-Q4_K_XL 17.63 GB; UD-Q4_K_M 35.2 GB download |
| Thinking Machines recommends 32GB or more | [HF Inkling card](https://huggingface.co/thinkingmachines/Inkling-2-Mini) | "Apple silicon devices with 32GB or more memory" |
| Lookup table on the SSD; 8 and 12GB cards at 40 to more than 100 tok/s | [Unsloth Qwen4 docs](https://unsloth.ai/docs/models/qwen4); [HF discussion #57](https://huggingface.co/unsloth/Qwen4-35B-A3B-GGUF/discussions/57); [Kartikey Chauhan](https://carteakey.dev/blog/local-inference/running-qwen4-35b-a3b-on-an-rtx-4070/) | "Unsloth auto moves the engram to SSD"; 43.0 tok/s on an 8GB 4060 Ti; about 119 tok/s on a 12GB 4070. Both are self-reports |
| Japanese: 9.1% vs 0.3%, proper names | [ArcoStudio](https://note.com/alert_raven1023/n/na3ca4d39121d?hl=en) | "13 out of 143 cases (9.1%)" and "2 out of 716 cases (0.3%)" |
| German company quote; Inkling stays main model | [OPAIRS](https://opairs-systems.com/en/insights/qwen4-35b-a3b-test-inkling-gpt-oss-sprachtreue) | "Qwen4 is currently not reliable for German answers" and "Inkling 2 Mini therefore stays the main model" |
| Inkling fine-tunes on one 24GB card; free Kaggle GPUs | [Unsloth Inkling docs](https://unsloth.ai/docs/models/inkling-2-mini) | QLoRA peak 21.1 GB; the Kaggle 2×T4 notebook |
| Qwen4 recipes load the full model, about 114GB; NVIDIA uses 4 H100s | [Unsloth Qwen4 docs](https://unsloth.ai/docs/models/qwen4); [OrcaRouter](https://www.orcarouter.ai/blog/qwen4-35b-a3b-agent-arena-debut); NVIDIA LoRA recipe (see `local_hardware_and_finetuning.md` §6) | `load_in_4bit = False`; 113.7 GB in bf16; 4×H100 |
| $12 fine-tune, 59.8% to 74.4% on SWE-bench Verified | [omp-lora](https://github.com/wolfiesch/omp-lora) | The results table. Self-reported, so the script says "one developer reports" |

## Sound bites

**None are marked yet, on purpose.** The research couldn't fetch any video transcripts, so no quote has a verified spoken timestamp. Every quote in the script comes from written text (video descriptions, a company blog), and the narrator reads it.

Good candidates to check by ear, if a clip is wanted:

| Where it would go | Video | Where to look | Note |
|---|---|---|---|
| In place of the Tetris narration, or right after it | [AI WITH Rithesh](https://www.youtube.com/watch?v=7PINj0HjahM) | The Tetris round and the final tally (6:58 video) | Auto captions only |
| "Would you rather have it right, or done?" | [BizFlowAI](https://www.youtube.com/watch?v=6YlYxrAraVo) | End of the video (4:28 long); "The catch" chapter at 0:23 | Check that the creator says it on camera, and not only in the description |
| The Dark Factory's verdict | [The Dark Factory](https://www.youtube.com/watch?v=hiKaZa2NZjY&t=488s) | "My verdict" chapter at 8:08 | Manual captions |
| The biggest video's verdict | [Max Blade](https://www.youtube.com/watch?v=Qzupb-fqTxU&t=874s) | Verdict at 14:34 | 113K views. Unknown verdict |

Each lead-in must name the speaker and end with a colon, as `backend/app/services/soundbite_rules.py` asks. **Avoid as sound bites:** Local Inference, Locally and AI Reports Now say their narration is synthetic.

## Graphics ideas

- **Cold open:** 2 Tetris boards side by side, one playing itself, one frozen with a "50:00" thinking timer. Then a scoreboard flipping to "10 – 9".
- **The 17 thumbnails** as a wall, which then splits into 2 piles.
- **The AA table** with 3 rows lit: Terminal-Bench (big Qwen4 lead), coding (tie), HLE-Diamond (Inkling lead).
- **Alibaba's chart** with "missing" ghost panels for the rows it left out.
- **The price scale:** 55¢ and 59¢ balanced.
- **The hallucination bar:** 79.6% vs 63.4%. Bring it back at the "done" moment.
- **Right or done:** 2 timers (9.5 min, 43.4 min) above 2 scores (97.5, 100).
- **Engine card:** "154 = 154" in big digits, then the Mac and 5090 results flipping direction.
- **Memory tiers:** graphics card, RAM, SSD, with Qwen4's table sitting on the SSD.
- **The language leak:** a Japanese sentence with 1 Chinese character highlighted (make a clear illustrative example, labelled as such).
- **Fine-tuning:** 1 graphics card for Inkling, 4 H100s for Qwen4.
- **The 8 questions card**, with the 8th lighting up.

## Left out on purpose

- **Joshua Warren's 0 of 10 tool calls for Inkling.** It's a dramatic number, but another tester got 10 of 10 from both, so it's likely a harness problem. His DGX Spark speed (68 vs 16 tok/s) contradicts his own claims.
- **"Both models wrote the same bug"** (AI Receipts). A fun beat, but it doesn't move the comparison.
- **Afroz Ahmad's drift game and Claude's 19-second puzzles.** Good, but a 3rd anecdote would slow Round 2. Use it if Round 2 needs a pro-Inkling example in place of Unbiased Bob.
- **Serving many users** (OPAIRS: Qwen4 21–33% faster at 4–16 requests, but 5.8 s vs 0.67 s to the first token at 30). Strong for a company audience. It's the first thing to add back if the video runs short.
- **Tool-call error rates on dottxt** (Inkling's best host now 0.05% vs Qwen4's 0.51%). It flipped since launch week and is a 7-day rolling number.
- **Plotly's 36 vs 34**, which is within Plotly's own noise.
- **The Qwen4 n-gram architecture.** It was covered in the architecture video. This script only says "a big lookup table".
- **The Hacker News "Inkling 2 Mini still beats it" comment.** One anonymous user's private benchmark.

## Facts that will go stale

Re-check right before recording:
- The AA scores, cost per task, verbosity ranks and hallucination rates. They are rolling averages, and AA may add Qwen4 at its default "high" setting.
- YouTube view counts and titles. Several were changed or A/B-tested within days.
- Software support: Inkling on mlx-lm and vLLM, and Qwen4 in vLLM releases and llama.cpp. Speed comparisons may move with them.
- Whether Thinking Machines responds to Qwen4, or releases a new Mini.
- Whether Qwen4-27B ships. If it does, add 1 line at the end.
- Whether anyone reproduces the $12 fine-tune.

## Pronunciation checks for the voice

- Qwen ("chwen", as Alibaba says it; confirm)
- Qwen4-35B-A3B ("Qwen 4, 35 B, A 3 B")
- Inkling 2 Mini, Inkling 2 Small
- Thinking Machines Lab
- Techsergy ("TEK-ser-jee"; confirm)
- BizFlowAI ("Biz Flow A I")
- SWE-bench Verified ("swee bench verified")
- Kaggle ("KAG-ul")
- H100 ("H one hundred")
- RTX 5090 ("R T X fifty ninety")

## Optional cuts to get to about 5.5 minutes

Together these save about 230 words:
- **The Inkling 2 Small joke (about 20 words).** Keep it if the title still says "Inkling 2".
- **The Alibaba chart paragraph (about 40 words).** It's a strong fairness beat, so cut it last.
- **The Unbiased Bob sentence (about 15 words).** The Dark Factory alone carries the point.
- **The Mac mini and RTX 5090 sentences (about 30 words).** Keep "154 tokens a second", which makes the point on its own.
- **The $12 fine-tune sentences (about 40 words).** Without them, the fine-tuning paragraph leans one way, so keep at least "That said, Qwen4 has fans here too" or similar.
- **The 7 questions list (about 45 words).** Replace it with: "In my earlier videos, I gave you 7 questions to ask about any AI comparison. This video adds an 8th. In what language?"
- **"Monday morning question" (about 15 words).**
