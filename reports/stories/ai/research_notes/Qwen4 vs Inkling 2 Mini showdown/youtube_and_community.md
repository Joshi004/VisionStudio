# Qwen4-35B-A3B vs Inkling 2 Mini: head-to-head tests, opinions and quotable moments (4–9 Dec 2026)

**How this was gathered (read first).** On 9 Dec 2026 I scraped YouTube search results and watch pages directly, so titles, channels, view counts, upload dates (YouTube `uploadDate`, Pacific time) and caption-track types come from YouTube page metadata at about 09:00 UTC on 9 Dec. View counts will keep moving. **I could not get spoken-word transcripts.** YouTube returned empty caption files to a plain request, a workaround through YouTube's internal API was refused by my permission system (I did not try to get around it), the public transcript sites I tried (youtubetotranscript.com, youtube-transcript.io, youtubetranscript.com, vidpaper.com) returned nothing, and the Chrome extension was not connected. So **none of the quotes below is a verified spoken line with an mm:ss timestamp.** What I do have verbatim:
- **Creator-written video descriptions** (exact text copied from the watch page). These are the creator's own words and can be shown on screen as evidence, but they are not sound bites.
- **Chapter timestamps** from those descriptions, so an editor can jump to the right part of each video and pull the audio.
- **Hacker News comments**, verbatim, from the HN Algolia API, with exact UTC times and permalinks. HN does not publish comment scores, so there are **no upvote counts for HN comments**.
- Reddit blocked every direct fetch. Reddit items come from a Korean mirror (aiwitness.kr, translated) and a daily Reddit trend report on GitHub.
- X (Twitter) blocked fetches (HTTP 402/451). X text below is the visible text from search-result titles only.
- Three channels say outright that their narration is synthetic: Local Inference, Locally, and AI Reports Now (ElevenLabs). Don't use them as "a person said" sound bites.

Video URL format for every ID: `https://www.youtube.com/watch?v=<ID>`. To jump to a chapter, add `&t=<seconds>s`.

---

**TOP STORY MOMENTS AND QUOTABLE LINES (ranked for a 5–7 minute video)**

1. **The Tetris paradox (best single story beat).** AI WITH Rithesh's description: "Qwen4 built a working Tetris with an AI autopilot. Inkling 2 Mini thought for 50 minutes and never finished it, yet still won the scoreboard 10–9." His tally: "On quality alone, Qwen4 wins 5–3: every game and every coding test." His title calls it "EXTREMELY CLOSE!" Tested offline on a 24 GB MacBook Air M5. Video [7PINj0HjahM](https://www.youtube.com/watch?v=7PINj0HjahM), 4,432 views, uploaded 6 Dec.
2. **"Would you rather have it right, or done?"** BizFlowAI ran 12 business jobs on one AMD R9700. Qwen4 scored 100 on all 12 but needed 43.4 minutes of model work; Inkling scored 97.5 in 9.5 minutes. On the same checkout bug, "Inkling done in 40 s. Qwen4 wrote its fix at 1:24, never changed it, then spent about 10 more minutes building and running its own test harness." Inkling's 20-point loss: "a work log said "done" for an order it should have handed to a person." Video [6YlYxrAraVo](https://www.youtube.com/watch?v=6YlYxrAraVo), 464 views, 4 Dec. Caveat from the same description: "Qwen4 ran at high reasoning effort (its default), Inkling at low."
3. **The drift game and the Claude reality check.** Afroz Ahmad, on a 12 GB RTX 5070: "Same scores on the first 6 jobs. Qwen 4 did all 7 in 82 minutes, Inkling took 177, and in this test only Inkling built a drift game that works." And, in his quick-answer list: "Hard and must be right: Claude. It solved all 5 puzzles in 19 seconds. Neither local model answered." Video [BhJOEc70pww](https://www.youtube.com/watch?v=BhJOEc70pww), 176 views, 7 Dec, manual English captions available.
4. **Inkling can't call the tools.** Joshua Warren's blog (5 Dec): in a 10-scenario multi-turn agent test, Qwen4 checkpoints scored 7–9 of 10 and Inkling 0 of 10, "It never emitted the tool-call format at all." Yet Inkling won all three of his held-out accuracy suites (cos401: 146 vs 111). His line: "The harness you wrap the model in swings scores by more than the model choice does." Other testers saw no tool-call failure (Learn AI with AK: tools 10/10 for both), so this looks like a protocol or harness problem rather than a model limit. — [joshuawarren.com](https://joshuawarren.com/blog/inkling-vs-qwen4-harness-and-hardware-guide/) (wording via a fetch tool; check against the page before putting it on screen)
5. **Both models wrote the same bug.** AI Receipts (12 GB RTX 5070, 12 first-shot 3D browser games): "both models hit the same JavaScript temporal dead zone error (ReferenceError: Cannot access 'bcountEl' before initialization in updateHUD)". Overall, Qwen4 passed 5 of 6 builds to Inkling's 3 of 6 and was "2.50x faster" on wall time, even though Inkling decoded faster (121.4 vs 114.8 tok/s). Chapter "Both models wrote the same bug" at 3:45. Video [SJJKDGjsPEM](https://www.youtube.com/watch?v=SJJKDGjsPEM), 631 views, 7 Dec, manual English captions.
6. **Launch-day "still beats it" on HN.** pavlov (HN, 4 Dec 14:49 UTC): "It's not much of an improvement over Qwen3. Inkling 2 Mini still beats it." Scores: "Inkling 2 Mini 233, Qwen4-35B-A3B 229, Qwen3.8-27B 226 (out to 264). Qwen4 was significantly faster though, 7 minutes per audit vs 17 min for Inkling 2 Mini". — [HN](https://news.ycombinator.com/item?id=50761570)
7. **Hype title vs its own fine print.** AI and Coffee titled its video "Qwen4 35B Is INSANE. The BEST Local AI Model? Fully Tested" (30,772 views), but its description says: "Spoiler: Qwen 4 35B is not today's Opus, but it's the #1 open model under 150B". Pair it with Locally's counter-title "Qwen 4 Is Not As Good As You Think", which re-analyses Unbiased Bob's 86 coding jobs on an RTX 4090: "it scored 89.1% to Inkling 2 Mini's 94.0%". — [X_x3MPnvhWQ](https://www.youtube.com/watch?v=X_x3MPnvhWQ); [CWxFu3A6xsc](https://www.youtube.com/watch?v=CWxFu3A6xsc) (synthetic narration)
8. **The pelican on day one.** Simon Willison posted Qwen4 pelicans at four reasoning levels about 2.5 hours after release ("This model feels really fast… about 84 tokens/second", HN, 4 Dec 04:42 UTC). For Inkling 2 Mini, his 21 Nov verdict was "Pelicans aren't terrible (for the model size)" (from the earlier notes). An X user's side-by-side on a 32 GB M5 Pro: Qwen4 1,009 lines and ~17K tokens vs Inkling 534 lines and ~8.3K tokens. — [HN](https://news.ycombinator.com/item?id=50756539); [pelican gallery](https://tools.simonwillison.net/markdown-svg-renderer?url=https%3A%2F%2Fgist.github.com%2Fsimonw%2Ff0dcb7c72a2431f44cd544005423b2c5); [X @bebuu_ai](https://x.com/bebuu_ai/status/2128798727108534758)

**One-line arc for the script.** Qwen4 is usually faster to a working result and wins the games, builds and agent tasks. Inkling often edges it on careful accuracy (held-out suites, 86-job coding board, 136-job board). Who "overthinks" flips depending on the reasoning setting each tester used.

---

## 1. Which YouTube videos compare the two directly, what did they test, and who won?

### Takeaway
I found 17 videos uploaded 3 Dec (Pacific) to 8 Dec that put the two models head to head. They are mostly small and mid-size channels; the biggest is Max Blade (113K views), whose verdict I could not get because I had no transcript. In the tests I could read, Qwen4 wins more of the builds, games and agent tasks and is usually faster on wall-clock time. Inkling wins or ties on several careful-accuracy suites (The Dark Factory 113 vs 106 out of 136; Unbiased Bob/Locally 94.0% vs 89.1%; Learn AI with AK code 200/200 vs 157/200). No big creator (Fireship, Matthew Berman, AI Explained) has a direct comparison that I found.

### Cited Findings

**Master table (metadata from each YouTube watch page, 9 Dec ~09:00 UTC; "Captions" lists the English tracks the page offers)**

| # | Video | Channel | Uploaded (PT) | Views | Length | Captions | Winner per the creator's own description |
|---|---|---|---|---|---|---|---|
| 1 | [I spent hours vibe coding with local Ai to find out who is KING](https://www.youtube.com/watch?v=Qzupb-fqTxU) | Max Blade | 4 Dec | 113,386 | 15:08 | auto only | **Not stated in description**; verdict chapter at 14:34 |
| 2 | [Qwen 4 35B Is Here: We Tested 1-Bit, 2-Bit and 4-Bit vs Qwen 3.8, Inkling and GLM](https://www.youtube.com/watch?v=hiKaZa2NZjY) | The Dark Factory | 3 Dec 22:16 PT (= 4 Dec UTC) | 30,313 | 10:51 | manual + auto | **Inkling** 113/136 vs Qwen4 4-bit 106/136 |
| 3 | [Qwen4 35B-A3B vs Inkling 2 Mini: 6 Real Tests, One Clear Winner](https://www.youtube.com/watch?v=AMtUYlYybSw) | Fahd Mirza | 5 Dec | 10,519 | 18:19 | auto only | **Qwen4** 4 wins, Inkling 1, 1 draw (per Stork.ai write-up) |
| 4 | [Qwen 4 Is Not As Good As You Think](https://www.youtube.com/watch?v=CWxFu3A6xsc) | Locally | 8 Dec | 7,373 | 13:41 | manual + auto | **Inkling** 94.0% vs 89.1% on 86 coding jobs (re-analysis of Unbiased Bob's data; synthetic narration) |
| 5 | [Qwen 4 35B A3B lokal im Praxistest: Besser als Inkling 2 Mini & Qwen 3.8?](https://www.youtube.com/watch?v=CyT5ZSEre_8) | WebDev 1x1 (German) | 4 Dec | 6,318 | 26:24 | auto (en/de) | Not stated; 8 coding tasks vs Inkling |
| 6 | [Qwen4-35B-A3B vs Inkling 2 Mini: EXTREMELY CLOSE! 19 Local Tests (Games, Code & 3D)](https://www.youtube.com/watch?v=7PINj0HjahM) | AI WITH Rithesh | 6 Dec | 4,432 | 6:58 | auto only | **Inkling 10–9** on speed tiebreaks; **Qwen4 5–3** on quality alone |
| 7 | [Qwen4 35B vs Inkling 2 Mini on RTX 5070 12GB (12 Real Builds)](https://www.youtube.com/watch?v=SJJKDGjsPEM) | AI Receipts | 7 Dec | 631 | 7:39 | manual + auto | **Qwen4** 5/6 vs 3/6 first-shot passes, 2.50x faster wall time |
| 8 | [Qwen4 vs Gemma 4 vs Inkling 2 Mini: Can Local AI Build the Universe?](https://www.youtube.com/watch?v=fghlcoH9rXM) | Just Botond | 6 Dec | 511 | 14:40 | auto only | Both passed in 2 rounds; Qwen4 "the quickest pass: 2 rounds, 13 minutes" |
| 9 | [Qwen4-35B-A3B vs Inkling 2 Mini: 100 vs 97.5 on 12 Business Jobs (R9700)](https://www.youtube.com/watch?v=6YlYxrAraVo) | BizFlowAI | 4 Dec | 464 | 4:28 | auto only | **Qwen4** on accuracy (100 vs 97.5); **Inkling** on time (9.5 vs 43.4 min) |
| 10 | [I Tested Qwen4 vs Inkling 2 Mini on Real Security Bugs](https://www.youtube.com/watch?v=E7KB_yf7xNY) | Local Inference | 5 Dec | 452 | 10:12 | auto only | Mixed (see below); synthetic narration |
| 11 | [Qwen4 35B A3B vs Inkling 2 Mini](https://www.youtube.com/watch?v=_FEmqzlPdt8) | Data Science in your pocket | 7 Dec | 237 | 5:03 | auto only | Not stated (description is only hashtags) |
| 12 | [Qwen 4 vs Inkling 2 Mini: I Tested Both Against Claude Opus](https://www.youtube.com/watch?v=BhJOEc70pww) | Afroz Ahmad | 7 Dec | 176 | 10:03 | manual en-US + auto | **Qwen4** for 32 GB+ RAM (speed); **Inkling** built the only working drift game |
| 13 | [Qwen4 vs Inkling 2 Mini : Which One Fits Your Job?](https://www.youtube.com/watch?v=y78PAFGg61E) | Learn AI with AK | 7 Dec | 170 | 6:20 | manual en-US + auto | Split: **Inkling** on code; **Qwen4** on agent speed (2.6x) |
| 14 | [I Ran Qwen4 35B on a 6GB Laptop. It Beat Inkling 2 Mini](https://www.youtube.com/watch?v=erG1aw40dNQ) | Forward Logic | 7 Dec | 86 | 10:17 | auto only | **Qwen4** 40/40 vs Inkling 30/40 |
| 15 | [Qwen 4 vs Inkling vs Bonsai vs Gemma 4 on a 12 GB GPU: a New Model Won Mid-Test](https://www.youtube.com/watch?v=qwMGJFk-iOQ) | Latent Brief | 7 Dec | 70 | 11:28 | auto only | **Qwen4** 22/25 vs Inkling 18/25 on SWE-bench Verified; Inkling won the blind vote on visuals |
| 16 | [Qwen 4 vs Inkling 2 Mini on a Mac: Which One Do I Keep?](https://www.youtube.com/watch?v=Gwej6moSmWQ) | Tech or Travel | 8 Dec | 17 | 4:56 | auto only | **Qwen4** 4 of 6 rounds, Inkling 1, 1 level |
| 17 | [Qwen 4 35B vs Inkling 2 Mini: US vs China, Who Builds Better??](https://www.youtube.com/watch?v=zf9-CQ-mPXY) | AI Reports Now | 8 Dec | 3 | 9:35 | auto only | **Qwen4** finished 3 of 5 harder builds, Inkling 1 (ElevenLabs voice) |

Also relevant, already in the earlier Qwen4 notes: Unbiased Bob [Vr4JF87sWK4](https://www.youtube.com/watch?v=Vr4JF87sWK4), now 24,260 views, which had Inkling 2 Mini beating Qwen4 on his agent benchmark. The video has been **retitled** from "Qwen 4 Not Matching The Hype" (in the 5 Dec notes) to "Qwen 4 Independent Benchmarks (good; not as strong as claimed)" (YouTube search, 9 Dec).

Excluded: xCreate's "I Tested Inkling 2 Mini for 24 Hours... Better than Qwen 4?" ([Z1CXE4fOlAc](https://www.youtube.com/watch?v=Z1CXE4fOlAc), 37K views) is about two weeks old per YouTube. It predates the Qwen4-35B release, so "Qwen 4" there must mean another Qwen 4 model (Qwen4-Max was out by then).

**Per-video details (all quotes are verbatim from the creator's video description unless marked)**

- **Max Blade (Qzupb-fqTxU, 113,386 views).** Description: "A few days ago I spent 100 hours pushing Inkling 2 Mini as far as I could, so I put them head to head across 6 all-new challenges to find out which local AI you should actually be running at home." Each model got "6 rounds of iteration". Rounds: picture to 3D Blender guitar and amp (1:45), playable 3D platformer, "Emberfall" vs "First Light" (2:31), real-time water physics (6:35), 80s rock guitar solo (8:44), a full "5 Things to Crush 2027" video (10:06), and a 3D-printed CAD trophy (12:10). Verdict at 14:34. **The winner of each round and the overall verdict were not obtained** (no transcript; the linked leaderboard site slopmaxing.com showed only a title). This is the biggest direct comparison, so pull the audio from 14:34. — [YouTube](https://www.youtube.com/watch?v=Qzupb-fqTxU&t=874s)
- **The Dark Factory (hiKaZa2NZjY, 30,313 views).** "We ran the same 136 real jobs on it in three file sizes … and it did not beat Qwen 3.8." Results sheet: "Qwen 4 35B-A3B (LANGUAGE MODEL): 1-bit 98/136 | 2-bit 107/136 | 4-bit 106/136. Rivals, all 4-bit: Qwen 3.8 27B 111/136 (thinking xhigh) | Inkling 2 Mini 113/136 (thinking high) | GLM-5.3 Flash 113/136 (thinking max)". Cloud models on the same jobs scored 125–132. Tokens per job: Qwen4 4-bit 6,501 vs Inkling 9,187 ("Lower means less thinking"). Caveat in the description: "The Qwen 3.8, Inkling and GLM rows are earlier runs of the same 136 jobs." Chapter "Where it won and lost" at 4:21; "My verdict" at 8:08. — [YouTube](https://www.youtube.com/watch?v=hiKaZa2NZjY&t=488s)
- **Fahd Mirza (AMtUYlYybSw, 10,519 views).** Chapters: Bug Fix 1:10, Sketch to Animation 6:13, Hard Maths 8:57, Office Expense Claims 11:23, Multilingual Creativity 13:35, Satellite Image Reasoning 15:27, Final Verdict 17:15. The description itself gives no results. Stork.ai's 7 Dec write-up of the video says: on the Docker bug, Qwen4 ran at 148 tok/s and finished in 3m47s vs Inkling at 59 tok/s in 4m40s; sketch to animation, 2m20s vs 2m49s; both got the exact maths answer (31,516); Inkling's bug report "overstated early locks as 12 instead of 10"; multilingual was a draw; on the satellite image, Inkling "included places Mirza flagged as wrong". Tally: Qwen4 4, Inkling 1, 1 draw. Stork's verdict line (Stork's own wording, not Mirza's): "Qwen4 is the clear pick for users prioritizing fine visual fidelity, robust reasoning depth, and thoroughness over speed." Stork also notes the tally "reflects personal judgment rather than a universal ranking" and never says which test Inkling won. — [Stork.ai](https://www.stork.ai/blog/qwen4-wins-four-of-six-tests-against-inkling-2-mini); [YouTube verdict](https://www.youtube.com/watch?v=AMtUYlYybSw&t=1035s)
- **AI WITH Rithesh (7PINj0HjahM, 4,432 views).** 24 GB MacBook Air M5, "same prompts, same seed, no token limits". 19 tests: "a 30K-token contract, chart and invoice vision, math, coding with hidden tests, tool calling, an agent fixing a buggy repo, a hallucination trap, 4 one-shot web games (Tetris, space shooter, slingshot physics, 3D kart racer) and 4 3D/SVG creations (island, solar system, cyberpunk city, octopus taxi)." Result: "Inkling 10, Qwen4 9, decided by speed tiebreaks. On quality alone, Qwen4 wins 5–3: every game and every coding test. Inkling generates about 25% faster but wrote 37% more tokens, so Qwen4 finished first (3.1 h vs 3.7 h)." Setup caveat: both run as Unsloth UD-IQ3_XXS, but on different engines (llama.cpp with MTP vs Splash with DFlash2). — [YouTube](https://www.youtube.com/watch?v=7PINj0HjahM)
- **AI Receipts (SJJKDGjsPEM, 631 views).** "Inkling 2 Mini decoded faster and booted in seconds, yet Qwen 4 finished 2.50x faster on wall time and passed 5 of 6 builds against 3 of 6." Mean tokens per build: Qwen4 14,882 vs Inkling 38,267 ("Inkling peaked at 57,907 tokens on Round 2 Paper Sky"). Mean wall time: 2m10s vs 5m25s. Server startup: Inkling's engine (Basalt) took 3.6–4.6 s vs 45–50 s for Qwen4's (Strata in Docker). Chapters: "Both models wrote the same bug" 3:45, "One line from working" 4:26, "Tokens a second against wall time" 5:47. — [YouTube](https://www.youtube.com/watch?v=SJJKDGjsPEM&t=225s)
- **BizFlowAI (6YlYxrAraVo, 464 views).** Qwen4: "about 171,000 tokens written, about 72 tokens/s decode". Inkling: "about 55,000 tokens written, about 129 tokens/s". Inkling's lost points: 20 on the month-end orders job (the "done" work log) and 10 on a vendor decision, where "one quote dropped two backtick marks from the source". The creator's question: "Would you rather have it right, or done? Tell me in the comments." There is a follow-up running Qwen4 on low vs high reasoning: [MtLFbmdcrio](https://youtu.be/MtLFbmdcrio) (not checked). Chapters: "The catch: 9.5 vs 43 minutes" 0:23; "Same bug, two ways (real recordings)" 1:51. — [YouTube](https://www.youtube.com/watch?v=6YlYxrAraVo&t=111s)
- **Local Inference (E7KB_yf7xNY, 452 views; "the narration voice is synthetic").** One RTX 3090, two practice security labs. Lab 1: "both confirmed 3 of 3 known bugs, 0 made-up findings. Harder task: Inkling found the real flaw but over-claimed its impact; Qwen4 ruled it out." Lab 2 (a copy of a real chat app with 5 disclosed bugs): "Inkling confirmed 3, partial 1; Qwen4 confirmed 2, partial 2; both missed the same 1; neither fell for a trap." Tokens written: Qwen4 roughly double (71,688 vs 33,117 in lab 1; 98,295 vs 40,280 in lab 2). Speed in the lab: Inkling 61.5 tok/s, Qwen4 126.0 tok/s with MTP. — [YouTube](https://www.youtube.com/watch?v=E7KB_yf7xNY)
- **Afroz Ahmad (BhJOEc70pww, 176 views).** 7 jobs (Pelican SVG, 3D motor page, jelly orange slice, long document, bank export, puzzles, AE86 drift game). Quick answer: "32 GB of RAM or more: keep Qwen 4. Same scores on the first 6 jobs, and 6 to 9 times faster on the 3 simple pages." "A big build you can leave running: try Inkling. It built the working drift game, after one fix round." Chapters: "Why so slow?" 2:09, "The drift game" 6:28, "The full board vs Claude" 7:40. The author is a network engineer with a consulting business (affiliate links and consulting pitch in the description). — [YouTube](https://www.youtube.com/watch?v=BhJOEc70pww&t=388s)
- **Learn AI with AK (y78PAFGg61E, 170 views).** Each model on its own RTX 3060 12 GB. Code round, whole file: "Inkling 200 of 200 (100 percent), Qwen4 157 of 200 (78.5 percent)". The cause was extra example lines: "Example or test lines added after the function: Qwen4 in 22 of 25 code answers, Inkling in 0 of 25". With the function only, Qwen4 scores 199/200. Story prompt: "Qwen4 first visible word after 39.6 seconds … Inkling first visible word after 5.6 seconds". Pi coding agent, 3 repair tasks: Qwen4 103.6 s total vs Inkling 269.3 s. Self-described as "a first look, not a verdict". Caveat: the Qwen4 code numbers come from an earlier episode on a different card. — [YouTube](https://www.youtube.com/watch?v=y78PAFGg61E)
- **Forward Logic (erG1aw40dNQ, 86 views).** RTX 4050 laptop, 6 GB. "Agent test (EdgeProof-40): Qwen4 40/40 · Inkling 2 Mini 30/40 · pruned Inkling 19/40". Caveats in its own notes: the Inkling runs were from 29 Nov, and "Inkling's maths run had light thinking on; Qwen4's had it off." The video was A/B-titled: a YouTube search on 9 Dec showed "Why 2-Bit Qwen4 35B Works on 6GB (and Inkling Breaks)". — [YouTube](https://www.youtube.com/watch?v=erG1aw40dNQ)
- **Latent Brief (qwMGJFk-iOQ, 70 views).** RTX 4070 Ti 12 GB, pi agent. "Qwen 4 (35B-A3B): 22/25, fastest to a working result"; "Inkling 2 Mini: 18/25, best websites and solar system in our blind vote". Teaser: "One was the fastest by a mile and shipped code that never ran. One was so careful it ran out of time. And on the last day, a model that did not exist when we started walked in and beat them all." (Which model fits which teaser line is not stated.) — [YouTube](https://www.youtube.com/watch?v=qwMGJFk-iOQ)
- **Tech or Travel (Gwej6moSmWQ, 17 views).** M5 Pro, 64 GB, Ollama. Results listed as Inkling vs Qwen4: whole suite "6.2 minutes on Inkling 2 Mini, 3.1 minutes on Qwen 4"; quality "45/45 vs 43/45"; agentic BFCL v4 multi-turn (partial run) "48/100 vs 70/100". — [YouTube](https://www.youtube.com/watch?v=Gwej6moSmWQ)
- **Just Botond (fghlcoH9rXM, 511 views).** Eight local models build "the whole universe in a single HTML file", with Claude Code (Opus 5.5) acting as boss and reviewer. "Who passed: Qwen 4 35B-A3B and Inkling 2 Mini in 2 rounds". Qwen4's first try "drew the best zoomed-out views of all eight … but its planets orbited several times a second, so you couldn't click them." Hook: "How many moons does Saturn have? Two of the models disagree." — [YouTube](https://www.youtube.com/watch?v=fghlcoH9rXM)
- **AI Reports Now (zf9-CQ-mPXY, 3 views).** M4 Max Mac Studio. "Kanban was close … Qwen finished 3 of the 5 harder builds inside the hour; Inkling finished 1." "Inkling's trick-question run hit our server's 32,768-token reply limit twice". — [YouTube](https://www.youtube.com/watch?v=zf9-CQ-mPXY)
- **WebDev 1x1 (CyT5ZSEre_8, 6,318 views, German).** Eight coding tasks compared "direkt mit Inkling 2 Mini" (directly with Inkling 2 Mini) on an RTX 5060 Ti 16 GB. Verdict not obtained; the prompts and results are on [localaihub.net](https://localaihub.net/de/videos/qwen-4-35b-a3b/) (not fetched). — [YouTube](https://www.youtube.com/watch?v=CyT5ZSEre_8)

**Test-type scorecard across sources (my tally of the stated winners above)**
- One-shot games and 3D builds: mostly **Qwen4** (Rithesh: every game; AI Receipts 5/6 vs 3/6; AI Reports Now 3 vs 1). Counter-examples: Afroz's drift game (**Inkling** only) and Latent Brief's blind vote on visuals (**Inkling**).
- Coding accuracy: split. **Inkling** wins with Unbiased Bob/Locally (94.0 vs 89.1), AK's whole-file code (200 vs 157), pavlov on HN (233 vs 229) and The Dark Factory (113 vs 106). **Qwen4** wins with Rithesh (hidden-test coding), Latent Brief SWE-bench (22 vs 18) and Forward Logic (40 vs 30).
- Agentic and tool calls: mostly **Qwen4** (Tech or Travel BFCL 70 vs 48; Joshua Warren 7–9/10 vs 0/10; AK agent 2.6x faster). Ties: AK tools 10/10 each.
- Wall-clock time: mostly **Qwen4**, except BizFlowAI (Qwen4 on high reasoning vs Inkling on low).
- Writing and story: AK, story prompt: Inkling's first word in 5.6 s vs 39.6 s, "Inkling wrote a much shorter story". HN users call both models' prose comparable (see section 3).
- SVG pelican: see section 6.

### Inferences
- The fair headline is "split decision". Qwen4 wins on doing things (games, builds, agent loops, wall-clock time). Inkling holds its own or wins on careful accuracy, on the larger suites in particular (136 jobs, 86 jobs).
- Reasoning settings decide many results. BizFlowAI (Qwen4 high vs Inkling low) shows Qwen4 burning about 3x the tokens; AI Receipts and The Dark Factory (both on high) show Inkling burning more. Any "X overthinks" claim in the script needs this caveat.
- Most direct comparisons come from channels with under 1,000 views, several with AI narration. For credibility, prefer The Dark Factory (30K), Fahd Mirza (10.5K), Rithesh, Afroz (manual captions) and AI Receipts (manual captions).

### Gaps
- No verified spoken quotes or mm:ss sound bites (see method note). Before scripting, an editor should pull audio at the chapter times above, especially Max Blade at 14:34, Fahd Mirza at 17:15, The Dark Factory at 8:08 and Rithesh's verdict.
- Max Blade's round winners and verdict, WebDev 1x1's verdict, and anything from Data Science in your pocket (_FEmqzlPdt8) and its Medium article (403 blocked) were not obtained.
- No direct comparison found from Fireship, Matthew Berman, AI Explained, Sam Witteveen, Alex Ziskind or Bijan Bowen (Sam Witteveen and others made Inkling-only or Qwen4-only videos). Alex Grankin's "Is Qwen 4 Better Than Qwen 3.8 Flash Next? 10 Tests" (9qIUURHG-OE) and "Can You Tell Qwen 4 From Claude? A Blind Test" (LLmWh5yNYzk) do not put Inkling in the title. Not checked whether they include it.

---

## 2. Hype vs reality: titles that overclaim, and what the tests showed

### Takeaway
The overclaiming is mostly in Qwen4-only titles ("INSANE", "Opus at home", "Basically Opus Locally!"). The direct-comparison titles are closer to the evidence, and several titles have since been toned down or A/B-tested. No video used "Inkling killer" for Qwen4. The "killer" titles were all about Inkling vs Qwen 3.8 in November.

### Cited Findings
- "Qwen4 35B Is INSANE. The BEST Local AI Model? Fully Tested" (AI and Coffee, 30,772 views, 4 Dec) vs its own description: "Spoiler: Qwen 4 35B is not today's Opus, but it's the #1 open model under 150B, it runs on a gaming PC, and it says "I don't know" more than the frontier models." Its Artificial Analysis index figures: "25 vs 59 vs 62" (Qwen4 vs Opus 5.5 vs GPT-6.2 Astra). — [YouTube](https://www.youtube.com/watch?v=X_x3MPnvhWQ)
- "Opus at home": Devsplainers (16,263 views, 7 Dec): "people online already call it "Opus at home."" and its answer: "On independent tests it ties Claude Haiku 5.5 on a medium setting. It handles everyday jobs well and falls apart on long, multi-step agent work." Chapter "Is Qwen 4 really "Opus at home"?" at 3:20. — [YouTube](https://www.youtube.com/watch?v=F96dxrE_RdA&t=200s)
- "One Clear Winner" (Fahd Mirza) vs the Stork.ai write-up of that video: the 4–1–1 tally "reflects personal judgment rather than a universal ranking". — [Stork.ai](https://www.stork.ai/blog/qwen4-wins-four-of-six-tests-against-inkling-2-mini)
- "EXTREMELY CLOSE!" (Rithesh) is accurate: 10–9 overall, decided by speed tiebreaks. — [YouTube](https://www.youtube.com/watch?v=7PINj0HjahM)
- "It Beat Inkling 2 Mini" (Forward Logic) rests on Inkling runs from a different date, with different thinking settings, on a 40-task test the creator wrote himself. — [YouTube](https://www.youtube.com/watch?v=erG1aw40dNQ)
- "Qwen 4 Is Not As Good As You Think" (Locally) uses Unbiased Bob's 86-job board: "Qwen 4 (Unsloth UD-IQ4_XS, low reasoning) scored 89.1% in 3h34m. Inkling 2 Mini (minimal reasoning) scored 94.0% in 3h07m on the same card". Locally's own article flags that the two runs used different quants and reasoning settings, and that the board lists the GPU as an RTX A6000 while the video says RTX 4090. — [YouTube](https://www.youtube.com/watch?v=CWxFu3A6xsc); [locallyexplains.site](https://locallyexplains.site/qwen-4-not-as-good-as-you-think/)
- Retitles and A/B titles seen on 9 Dec: Unbiased Bob went from "Qwen 4 Not Matching The Hype" to "Qwen 4 Independent Benchmarks (good; not as strong as claimed)". The Dark Factory's NQih9lwQllc appeared as both "I Was Wrong About Qwen 4. We Tested It for 36 Hours on Our Mac and RTX" and "Qwen 4 vs Qwen 3.8: Should You Switch? 36 Hours of Tests on Our Mac and RTX". Locally's video appeared as both "Qwen 4 Local AI Is Not As Good As You Think" and "Qwen 4 Is Not As Good As You Think". — YouTube search results and watch pages, 9 Dec ([Vr4JF87sWK4](https://www.youtube.com/watch?v=Vr4JF87sWK4), [NQih9lwQllc](https://www.youtube.com/watch?v=NQih9lwQllc), [CWxFu3A6xsc](https://www.youtube.com/watch?v=CWxFu3A6xsc))
- "US vs China, Who Builds Better??" (AI Reports Now) frames the comparison as geopolitics; 3 views. — [YouTube](https://www.youtube.com/watch?v=zf9-CQ-mPXY)
- For contrast, the November "killer" titles were about Inkling vs Qwen 3.8: Sam Witteveen "Inkling 2 Mini - The Qwen 27B Killer?" (93,336 views); Kai "Inkling 2 Mini! Finally a Real Qwen 3.8 27B Killer?" (42,372); WorldofAI "Inkling 2 Mini Is INSANE! … BEATS Qwen 3.8 27B!" (108,269). — YouTube search, 9 Dec ([W8MYFyGxSas](https://www.youtube.com/watch?v=W8MYFyGxSas), [t6OlkpO4leM](https://www.youtube.com/watch?v=t6OlkpO4leM), [cUuVObUqbn0](https://www.youtube.com/watch?v=cUuVObUqbn0))

### Inferences
- A clean on-screen gag: the same creator's title says "INSANE" and the description says "not today's Opus".
- The Inkling hype cycle (Nov: "Qwen killer") was followed two weeks later by Qwen4 retaking speed and agent tasks, while Inkling kept several accuracy suites. That works as a "the crown changed hands, sort of" narrative.

### Gaps
- No video titled "Inkling killer" (Qwen4 as the killer) was found.

---

## 3. r/LocalLLaMA and Hacker News: comments comparing the two, numbers, switchers

### Takeaway
Hacker News has the best verbatim material. Launch-thread comments split between "no reason to use inkling-2-mini" (brunoff) and "Inkling 2 Mini still beats it" (pavlov). Later threads ("Local models are good enough now", 640 points) show people running both side by side. Reddit was blocked; the mirrors show no high-profile Reddit thread devoted to the head-to-head.

### Cited Findings
**Hacker News, launch thread "Qwen4-35B-A3B" (1,032 points, 253 comments at fetch; [item 50755448](https://news.ycombinator.com/item?id=50755448)). Comment scores are not public.**
- montroser (4 Dec 03:13 UTC): "If these benchmarks hold, this is absolutely a new state-of-the-art for this weight class. Way far ahead the prior bests, Inkling-2-Mini, and Qwen-3.6-35B-A3B." — [HN](https://news.ycombinator.com/item?id=50755926)
- brunoff (04:43 UTC): "its (35-a3) generation speed is similar to inkling-2-mini's (26-a5.4) and gets faster with mtp … so as of now, no reason to use inkling-2-mini, which loses both on benchmarks and on speed (maybe inkling runtime optmizations lacking here)." — [HN](https://news.ycombinator.com/item?id=50756553)
- **Switcher**, dofm (05:20 UTC): "I deleted Qwen 3.6 35B because of Inkling but this is obviously better turn-by-turn than Inkling even on my limited tests." Also: "it is brash and its code suggestions rather rough round the edges" (on Low reasoning) and "none of the loopy behaviour its predecessor showed" (on High). — [HN](https://news.ycombinator.com/item?id=50756750)
- sznio (06:12 UTC), replying to "no reason to use inkling-2-mini": "comparing Inkling against 3.8-27B, it's prose is much easier to read than Qwen's flavor of claudese." — [HN](https://news.ycombinator.com/item?id=50757064)
- stkdump (07:50 UTC), quoting gmerc's complaint about Qwen4: "> I had to tell it 3 times to upload a file before it stopped proposing an upload structure and actually do it. Didn't have that with 3.8 27b or even with inkling 2 mini." (The text after the quote is attributed to gmerc's original comment, per the earlier notes.) — [HN](https://news.ycombinator.com/item?id=50757694)
- pavlov (14:49 UTC): Inkling 233, Qwen4 229, Qwen3.8-27B 226 out of 264 on a code-audit skill benchmark; "7 minutes per audit vs 17 min for Inkling 2 Mini … This on a 48GB MacBook Pro M5." — [HN](https://news.ycombinator.com/item?id=50761570)
- jakswa (15:43 UTC): "Its capability/prose is very comparable to inkling so far for me, but inkling was a bit slower (different architecture, fast but not qwen-4-35B-fast at release)." Benchmarks: [home.jake.town](https://home.jake.town/benchmarks/models/qwen4-35b-a3b/). — [HN](https://news.ycombinator.com/item?id=50762355)
- gopalv (04:24 UTC): "it's all Qwen as first candidate and Inkling as #2." — [HN](https://news.ycombinator.com/item?id=50756427)

**Hacker News, "Local models are good enough now" (640 points, 6 Dec; [item 50783316](https://news.ycombinator.com/item?id=50783316))**
- ac29: "For me that point was inkling 2 mini (haven't used qwen4 35b much yet, but expect it to be as good or better, and much faster). Not replacing any of my cloud subscriptions yet, but I'm doing real work locally for the first time since buying my 64GB strix halo machine earlier this year." — [HN](https://news.ycombinator.com/item?id=50784860)
- bazza451: "currently running a mix of Inkling2-Mini and Qwen4-35b-A3B on a 64GB M3 Max … (I'm getting 70+tok/s) Wrote a HN app in the last few days just for fun using those two." — [HN](https://news.ycombinator.com/item?id=50784980)
- mikepan: "I'm convinced the default setting is tuned for benchmarks and not actual real-world use." (about Inkling 2 Mini and Qwen) — [HN](https://news.ycombinator.com/item?id=50784961)
- perrygeo: "reasonable quality at 20 tokens/sec (today with Qwen4 or Inkling, optimized). It's not frontier intelligence. It's not fast." — [HN](https://news.ycombinator.com/item?id=50788147)

**Other HN**
- buildbot (6 Dec), Lean formalization benchmark (74 questions): Inkling 2 Mini 15%; "Qwen4-35B-A3B is so far behind I think my deployment is broken, matching Bonsai 2.5 27B at 1/74". — [HN](https://news.ycombinator.com/item?id=50786367)
- badsectoracula (8 Dec, "Local LLM Development is here?", 140 points), quoting the article: "> Qwen4 was not worse in generating code. It was worse in guessing what I really wanted." and adding "(and perhaps Inkling-2-Mini though i could never get it to run in acceptable speed on my hardware)". — [HN](https://news.ycombinator.com/item?id=50807699)

**Reddit (blocked; mirrors and secondary sources only)**
- "Qwen 4 is a generational leap in pelican-gen" by shogoll_new (r/LocalLLaMA, 4 Dec, post 1ycjx1g), about 177 upvotes and 47 comments per the mirror. Claims Qwen4 35B is "much more powerful than Inkling 2 or 3.6 35B" (translated back from the Korean mirror, so **not verbatim**). — [AIwitness mirror](https://aiwitness.kr/community/1ycjx1g); [AGI Hunt](https://agihunt.info/en/p/1a240659814e7df23c6c9e83a72); original [reddit.com/r/LocalLLaMA/comments/1ycjx1g](https://www.reddit.com/r/LocalLLaMA/comments/1ycjx1g)
- "Qwen 4 35B A3B is the first model (at this scale) that feels like a frontier model." (post 1ycr0wi): 1,616 upvotes / 609 comments in the 8 Dec trend report. The mirror shows no comments mentioning Inkling. — [Reddit AI Trend Report, 8 Dec](https://raw.githubusercontent.com/liyedanpdx/reddit-ai-trends/main/reports/latest_report_en.md); [AIwitness mirror](https://aiwitness.kr/community/1ycr0wi)
- "Qwen4 is NOT equal to Flash Next" (1yf3wa4, 227 upvotes / 294 comments, 7 Dec) compares Qwen4 with Qwen's own Flash Next, not with Inkling. — [Trend report](https://raw.githubusercontent.com/liyedanpdx/reddit-ai-trends/main/reports/latest_report_en.md)

**YouTube comments (via vidpaper.com's copy of the Unbiased Bob video page)**
- **Switcher to Inkling**, @epi23: "Only kept Inkling 2 Mini apart from it, all other models are obsolete for me now". — [vidpaper](https://vidpaper.com/watch?v=Vr4JF87sWK4)
- @georgegriffin6114: "Everyone was saying how bad inkling was until new kernels and spec properties were nailed down." — [vidpaper](https://vidpaper.com/watch?v=Vr4JF87sWK4)
- Fahd Mirza video comments (paraphrased by the fetch tool, **not verbatim**): one RTX 5060 Ti user says Inkling runs about twice as fast and fits fully in VRAM; another says Inkling is easier to run but Qwen4 is the better choice if you have the memory. — [vidpaper](https://vidpaper.com/watch?v=AMtUYlYybSw)

### Inferences
- The clearest switcher story is dofm: Qwen 3.6 → Inkling (deleted Qwen) → Qwen4 is "obviously better turn-by-turn". The opposite move is @epi23 keeping only Inkling.
- The 24 GB-and-under crowd leans Inkling (fits in VRAM, ~17–20 GB file). The 32 GB+ crowd leans Qwen4 (speed). This matches Joshua Warren's memory-tier advice and Afroz's "32 GB of RAM or more: keep Qwen 4."

### Gaps
- Reddit comment text, usernames and upvotes for comparison threads could not be verified (Reddit blocked; the mirror strips usernames).
- No HN comment scores exist publicly.

---

## 4. Reactions from known people and the two companies

### Takeaway
I found no statement from Thinking Machines Lab, Mira Murati or Qwen staff that mentions the other model. Simon Willison tested Qwen4 on day one (pelicans, 84 tok/s) and had tested Inkling 2 Mini on 21 Nov, but he has not published a head-to-head. Junyang Lin left Qwen in March 2026, so he is no longer a Qwen spokesperson. Artificial Analysis puts Qwen4 at 25 and Inkling 2 Mini at 20 on its Intelligence Index.

### Cited Findings
- Simon Willison (HN, 4 Dec 04:42 UTC, about 2.5 h after release): "Here are pelicans for reasoning efforts non, low, high, and xhigh … This model feels really fast. I'm running it with the latest llama-server on a M5 MacBook Pro using the Unsloth Q4_K_S model (~36GB) and it's going at about 84 tokens/second." — [HN](https://news.ycombinator.com/item?id=50756539); [pelican gallery](https://tools.simonwillison.net/markdown-svg-renderer?url=https%3A%2F%2Fgist.github.com%2Fsimonw%2Ff0dcb7c72a2431f44cd544005423b2c5)
- Simon Willison (HN, 6 Dec): "I'm really impressed by the new Qwen 4 35BA3 model. It feels fast on my machine thanks to being MoE - ~80 tokens/second output. I've been throwing it tasks like "here's a screenshot of a web page, build it in HTML and CSS" and getting usable and competent results." — [HN](https://news.ycombinator.com/item?id=50785029)
- Simon Willison also used "Qwen 4 35B-A3B running locally via `llama-server`" in his Datasette Advent Day 7 post and video (7 Dec), to describe a photo of pelicans. No Inkling mention, and no December post mentions Inkling 2 Mini. — [simonwillison.net](https://simonwillison.net/2026/Dec/7/llm/)
- Junyang Lin left Alibaba's Qwen team in March 2026 and has since started his own lab. — [Wikipedia](https://en.wikipedia.org/wiki/Junyang_Lin); [VentureBeat](https://venturebeat.com/technology/did-alibaba-just-kneecap-its-powerful-qwen-ai-team-key-figures-depart-in); [36Kr](https://eu.36kr.com/en/p/3814164080090624)
- Artificial Analysis: Qwen4 35B A3B (xhigh) scores 25 on the Intelligence Index. A Russian report on the same measurement puts it 5 points above Qwen3.8-27B and Inkling 2 Mini, which implies Inkling's 20. — [Artificial Analysis](https://artificialanalysis.ai/models/qwen4-35b-a3b); [tproger](https://tproger.ru/news/qwen4-35b-a3b-vozglavila-indeks-artificial-analysis-do-150-mlrd)
- Artificial Analysis non-hallucination rates (as cited by Locally): "Qwen 4 79.56%" vs "Inkling 2 Mini 63.38%" (Qwen 3.8 27B 71.38%). — [locallyexplains.site](https://locallyexplains.site/qwen-4-not-as-good-as-you-think/)
- Qwen's own launch chart includes Inkling 2 Mini as a rival. Local Inference transcribed it: "DeepSWE 61.8 vs 48.2, Terminal-Bench 4.1 21.2 vs 5.6, FrontierCode 16.1 vs 15.1, GPQA 86.9 vs 86.9; ahead on 11 of 12 tests, tied on 1." That makes the comparison official on Qwen's side, though by chart rather than by a staff comment. — [Local Inference description](https://www.youtube.com/watch?v=E7KB_yf7xNY); [Qwen chart](https://qianwen-res.oss-cn-beijing.aliyuncs.com/qwen4-35ba3b/score.png)

### Inferences
- The only "Qwen mentions Inkling" moment I found is Qwen choosing to benchmark against Inkling 2 Mini on its launch chart. Thinking Machines has stayed silent so far.

### Gaps
- No Sebastian Raschka, Latent Space, Interconnects or AINews comparison of the two found (not exhaustively searched; X and newsletters were partly blocked).
- No Thinking Machines or Murati response to Qwen4 found. Absence isn't proof; X could not be searched directly.

---

## 5. Recurring complaints and praise for each, in head-to-head context

### Takeaway
**Qwen4:** praised for wall-clock speed, agent and tool reliability, games and builds, and fewer hallucinations. Criticised for token burn on high reasoning, extra example lines in code, weaker instruction-following and "guessing", soft refusals on security tasks, and weak Lean/maths formalization. **Inkling:** praised for careful accuracy, clean code, prose, fitting in 16–24 GB, and fast first words. Criticised for slow wall clock and very long thinking runs, tool-call format failures in one harness, over-claiming results, and a higher hallucination rate on Artificial Analysis.

### Cited Findings
**Qwen4 complaints**
- Token burn at high reasoning: BizFlowAI, about 171,000 vs 55,000 tokens, 43.4 vs 9.5 min. Local Inference, 71,688 vs 33,117 tokens (lab 1). AK, story prompt: first word at 39.6 s vs 5.6 s. — [6YlYxrAraVo](https://www.youtube.com/watch?v=6YlYxrAraVo); [E7KB_yf7xNY](https://www.youtube.com/watch?v=E7KB_yf7xNY); [y78PAFGg61E](https://www.youtube.com/watch?v=y78PAFGg61E)
- Extra code lines: "Qwen4 in 22 of 25 code answers, Inkling in 0 of 25" (AK). — [YouTube](https://www.youtube.com/watch?v=y78PAFGg61E)
- Instruction following: the gmerc/stkdump "tell it 3 times" complaint, "Didn't have that with … inkling 2 mini". — [HN](https://news.ycombinator.com/item?id=50757694)
- Refusals: stock Qwen4 "soft-refuses 57%" of a 21-case cyber suite; Inkling refused none (Joshua Warren, via fetch tool). — [joshuawarren.com](https://joshuawarren.com/blog/inkling-vs-qwen4-harness-and-hardware-guide/)
- Over-cautious on security: in Local Inference's lab 1, "Qwen4 ruled it out" on a real flaw that Inkling found. — [YouTube](https://www.youtube.com/watch?v=E7KB_yf7xNY)
- Lean formalization 1/74 vs Inkling's 15% (buildbot, who suspects his own deployment). — [HN](https://news.ycombinator.com/item?id=50786367)
- Non-English: a German comparison found Qwen4 "currently not reliable for German answers" (search-summary wording; page not fetched). — [opairs-systems](https://opairs-systems.com/en/insights/qwen4-35b-a3b-test-inkling-gpt-oss-sprachtreue)

**Inkling complaints**
- Slow wall clock: Afroz, 177 vs 82 min; AI Receipts, 5m25s vs 2m10s per build; Tech or Travel, 6.2 vs 3.1 min; AK agent, 269.3 vs 103.6 s. — sources in section 1
- Very long thinking runs: Rithesh's Tetris ("thought for 50 minutes and never finished"); AI Reports Now, the 32,768-token reply limit was hit twice; AI Receipts, a 57,907-token peak. — sources in section 1
- Tool-call format: 0/10 in Joshua Warren's fenced protocol. Contradicted by AK (tools 10/10) and partly by Tech or Travel (BFCL 48/100 vs 70/100). — [joshuawarren.com](https://joshuawarren.com/blog/inkling-vs-qwen4-harness-and-hardware-guide/); [y78PAFGg61E](https://www.youtube.com/watch?v=y78PAFGg61E); [Gwej6moSmWQ](https://www.youtube.com/watch?v=Gwej6moSmWQ)
- Over-claiming: "over-claimed its impact" (Local Inference); "overstated early locks as 12 instead of 10" (Stork on Fahd Mirza); a work log said "done" when the job should have gone to a person (BizFlowAI); satellite places "flagged as wrong" (Stork). — sources in section 1
- Hallucination: Artificial Analysis non-hallucination rate of 63.38% vs Qwen4's 79.56% (via Locally). — [locallyexplains.site](https://locallyexplains.site/qwen-4-not-as-good-as-you-think/)

**Praise**
- Qwen4: "fastest to a working result" (Latent Brief); "2.50x faster on wall time" (AI Receipts); "every game and every coding test" on quality (Rithesh); agent tool calls 7–9/10 (Warren).
- Inkling: wins all three held-out suites in Warren's tests ("Inkling buys its score with per-token compute, and Qwen4 buys its speed by touching fewer weights", fetch-tool wording); 200/200 code (AK); 94.0% on the 86-job board; 113/136 (The Dark Factory); "best websites and solar system in our blind vote" (Latent Brief); prose "much easier to read" (sznio); "Inkling's roughly 18 GB file stays interactive on 16-24 GB hardware, where a 4-bit Qwen4 slows to about 5-10 tok/s" (Warren, fetch-tool wording).

### Inferences
- "Overthinking" is not a fixed property of either model. It follows each tester's reasoning setting and engine. The same pair swaps places between BizFlowAI (Qwen4 burns 3x) and AI Receipts (Inkling burns 2.6x).
- A recurring Inkling failure is claiming more than it did (the "done" log, over-claimed impact, wrong lock count). A recurring Qwen4 failure is doing more than asked (10 extra minutes building its own test harness, extra example lines in code).

### Gaps
- Writing quality was rarely tested head to head; only HN impressions and AK's story test exist.

---

## 6. Memorable moments and the pelican test

### Takeaway
The best story beats are Rithesh's Tetris paradox, BizFlowAI's "right or done", Afroz's drift game, and AI Receipts' identical bug. On pelicans, Simon Willison tested each model separately (Inkling 2 Mini on 21 Nov, Qwen4 on 4 Dec) but never side by side. Community pelican posts (shogoll_new on Reddit, @bebuu_ai on X) favour Qwen4's detail, while Inkling uses half the tokens.

### Cited Findings
- Simon Willison's Qwen4 pelicans at four reasoning levels (4 Dec). — [gallery](https://tools.simonwillison.net/markdown-svg-renderer?url=https%3A%2F%2Fgist.github.com%2Fsimonw%2Ff0dcb7c72a2431f44cd544005423b2c5); [HN](https://news.ycombinator.com/item?id=50756539)
- Simon Willison's Inkling 2 Mini pelicans (HN, 21 Nov): "Pelicans aren't terrible (for the model size)… Generated with Inkling-2-Mini-IQ4_NL.gguf and llama.cpp on a M5 MacBook Pro." — cited in the earlier notes, `Qwen vs Inkling small model showdown/community_reports.md` line 253 ([HN Inkling thread](https://news.ycombinator.com/item?id=50581260))
- @bebuu_ai on X (visible post text from search; full post not fetchable): "Qwen4-35B vs Inkling 2 Mini, a pelican riding a bicycle in test. 🪿 Both running locally on my M5 Pro MacBook with 32GB unified memory. Qwen4-35B-A3B 1,009 lines, ~17K tokens 35–40 tok/s Inkling 2 Mini 534 lines, ~8.3K tokens 42–45 tok/s". Date and engagement not obtained. — [X](https://x.com/bebuu_ai/status/2128798727108534758)
- shogoll_new's Reddit "pelican bench" in Inferometer: Qwen4 "substantially stronger at pelican drawing" than Inkling 2 (AGI Hunt's English rendering). The quants differ (Qwen UD-Q4_K_M vs Inkling Q4_K_M) per yomotherboard. — [AGI Hunt](https://agihunt.info/en/p/1a240659814e7df23c6c9e83a72); [yomotherboard](https://yomotherboard.com/question/how-does-qwen-4-35b-compare-across-quants-and-models/)
- Afroz Ahmad ran "Generate an SVG of a pelican riding a bicycle" as Job 1 and reports "Same scores on the first 6 jobs" (individual pelican result not in the description). — [YouTube](https://www.youtube.com/watch?v=BhJOEc70pww&t=41s)
- @analogalok on X: "Qwen 4 35B A3B Vs Inkling 2 Mini Vs Qwen 3.8 27B (dense) 3 local models. Same Three.js prompts (3D Car + Statue of Liberty). UD-Q4_K_XL - High reasoning - llama.cpp Qwen4-35B-A3B (3B active) -> 173 t/s" (visible text only; post has a video). — [X](https://x.com/analogalok/status/2128738127779099054/video/1)
- Just Botond's planets "orbited several times a second, so you couldn't click them" (Qwen4's first try), and "How many moons does Saturn have? Two of the models disagree." — [YouTube](https://www.youtube.com/watch?v=fghlcoH9rXM)

### Inferences
- For on-screen evidence, Willison's two galleries, shown side by side, are the most credible pelican visual. Label them as tested two weeks apart on different quants.
- The @bebuu_ai numbers sum up the whole showdown: Qwen4 draws twice as much, Inkling spends half the tokens.

### Gaps
- No standard pelican image from either Thinking Machines or Qwen, and no single-tester side-by-side from a known person.
- The @bebuu_ai and @analogalok posts could not be opened (X blocked), so date, engagement and images are unverified.
