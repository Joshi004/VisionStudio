# Visuals review: evidence, footage and graphics (project 98, Gema4VsQwen4)

Reviewed on 15 December 2026 by the vision-visuals skill, then updated the same day to take in the owner's edits (a script line about techsergy, and changes to the app's items). This is the second pass: the first (14 December, after GLM's suggestions) followed layout rules the owner dropped that day. This pass keeps most of its work and uses the new freedom: splits on key numbers, same-page scrolls, one-word cards, and no face cuts under 1.5 s. It was checked by a fact-checker and a producer subagent.

These notes are for whoever does the next pass, a person or a model. Each kept item carries its own hint or note in the app, and each dropped GLM item says why in its own. The working files are `visuals/draft.json`, `visuals/drops.json` and `visuals/preview.json`.

## The idea behind the mix

The video is a mystery: "31 became 4, and nobody retrained it." The viewer should **see the clues**: real pages with the number highlighted, and recurring cards that change as the answer arrives.

- **Evidence** goes on every number, quote and date a sceptical viewer would check. All AA hints now name the setting, Qwen4 at Xhigh and Gemma 4 26B A4B in Reasoning, because a wrong row is the easiest mistake to make.
- **Ten splits** put the source beside its explanation on key beats. Five are the owner's: 25 vs 4, Terminal-Bench and AutomationBench, thinking-off 14, Mausbiber's verdict, and the lookup table. The other five:
  - the 31→4 cliff;
  - the 57B luggage;
  - the thinking-off lead;
  - Mausbiber's table;
  - the license lanes.
- **Graphics** explain. Where a number is the channel's own, the graphic is the proof and says "our count", "our arithmetic" or "our test".
- **Footage** shows the real things named: Hugging Face, Artificial Analysis, Ollama, the UDHR and Arena. Before any web capture, it uses the owner's own videos and screen recordings.
- **The presenter** keeps the hooks, the reveals, the opinions and the close: "How can both be true?", "It's honesty.", "Same engine. Twice the luggage.", "6 times smarter? No.", "The exam changed.", "It's April against December.", "smart means doing", "Which one do you want writing to your customers?", "You don't run a scoreboard…", "just a number on the box", every "Choose X if…" lead-in and "Smart at what?".

### Recurring motifs (one consistent style each)

1. **The 31 → 4 score card:**
   - g1, the cold open, split with AA's live page showing 4;
   - g12, with the index versions and a "weights unchanged" padlock.
2. **The puzzle card:** g2 (the knowledge bars, then "?"), then the owner's Index bars beside c23, then g15 (resolved as "answering" vs "doing"), then the knowledge bars once more, small, on "18.9% and 18.4%.".
3. **The roadmap tiles:** g3 (machine and job, with a 3rd tile locked). The tile style returns in the verdict cards n_v1, n_v2 and n_v3.
4. **The timeline:** n_8mo plants "8 months" early, and g14 pays it off with the index updates in between.
5. **Engines and luggage:** g6, then g7 (identical engines), then g8 (the trailer, split with HF's "Model size" pages).
6. **The test tiles:**
   - g9: 17 vs 12, with 1 "?";
   - g10: the v4.0 quiz column;
   - n_g11: the "?" tile is named GPQA Diamond and struck out, then quiz vs job.
7. **The 24GB card bar:** g18 (Gemma fits), then g19 (Qwen4 fills it), then n_arith (the 53K marker slides off the card).
8. **The license lanes:** g23 (Qwen green, Gemma grey), then g24 (Gemma turns green and Qwen's flagship closes: the lanes meet in the middle).
9. **The series checklist:** g27 (9 questions, then an empty 10th slot), then the owner's "Smart at what?" card fills the 10th slot.

## Choices worth knowing

- **Same-page scroll:** n_april → c28. The AA April article, the same chart as c1, scrolls on to "primarily due to weaker agentic performance". The owner's splits on c23 and c24 replace the c23 → c24 scroll.
- **Callback with a real page:** n_april re-shows c1's chart.
- **A montage:** n_mont, 4 pieces under a second each on "Give away the small model. Sell the big one.": 2 free download pages, then 2 paid price pages.
- **No face cuts under 1.5 s:** the lead-ins "One headline read:", "Now, Qwen4.", "And Google?", "Still far ahead.", "Then in April,", "In its words:" and "Weights closed. API only." now belong to the item beside them.
- **The verdict:** the presenter says each "Choose X if…" and "a confident wrong answer would hurt you". The cards carry the lists a viewer will pause on.
- **"0 results."** is carried by the real find bar (n_f19, the owner's Ctrl+F recording first), not a drawn stamp.
- **Kept warnings:**
  - The 10 `split_screen` warnings are all deliberate.
  - `footage_hidden`:
    - f23 loses its last 3 words to the owner's "18.9% and 18.4%." card;
    - f31 is never seen: it sits wholly under g20, the owner's honesty meters (see Open points).
  - These `scroll_pair` warnings cut, and that is right:
    - c1/c2 and c2/n_weights;
    - n_totals/c20 and n_maus/c32 (a split stops the scroll);
    - c21/n_c4, c31/n_uncens, n_c18/c34, c34/n_c19 and n_c19/n_open (different documents).

## Decisions on existing items

| Item | Decision | Why |
|---|---|---|
| c1, c11, c23, c24, c26, c27, c28, c34 | Kept, hint sharpened | The AA setting and variant are named, plus Terminal-Bench 4.1 only, the 9-update scroll, the original pledge report and its date, and the scroll from the April chart |
| c12, c13, c20, c21, c25, c29, c31, c32, c33 | Kept as they were | Hints already right |
| c2 (GLM, dropped on 14 Dec) | **Back** as an owner claim on all of g1's words | Proves the cold open's 4 at once, split with the 31→4 card |
| c3, c4, c8, c18, c19 (GLM) | Dropped, widened into owner claims | c3 holds the 2 numbers about 6 s instead of 2.4. The others take the short lead-in or tail words, so there is no flash cut to the face |
| c22 (owner) | Replaced, widened | Starts at "And Google?" and adds the model-card table |
| c30 (owner) | **Removed by the owner** on 15 Dec | g20 (the 80% vs 14% meters) and f31 are on its words now |
| f12, f16, f24 (owner) | Removed, now **evidence** on the same words | The weights claim gets a highlighted commit list, "built the same way" gets the card's MoE line, and Gemini Nano 4 gets the Android blog line (phone footage proved nothing) |
| f19 (owner), f9 (GLM) | Replaced: f19 widened to "0 results.", f9 widened to "Then in April," | Punchline proof, and no flash cuts |
| f30, f31 (owner, new on 15 Dec) | Kept. f30's note was rewritten: screens of techsergy.com | f31 has no note and is never seen (under g20) |
| f13, f14, f23, f26, f27, f28 | Kept, note sharpened | Dates visible, owner upload first, 2 Arena boards, the issue scrolled to 5% and 11% |
| f17, f18, f22, f29 | Kept ("owner upload first" added) | Owner's own recordings and videos beat a web capture |
| f15, f20, f21, f25 | Kept as they were | |
| g2, g3, g11, g25, g26 | Words changed | g2 and g3 hand "How can both be true?" and the honesty teaser back to the presenter. g11 now opens with the GPQA payoff. The verdict cards are split into list cards n_v1, n_v2 and n_v3 |
| g13 | Removed, now **evidence** n_april | It redrew a real chart from the April article, so the page scrolls into c28 instead |
| Owner's 15 Dec graphics: g8 and g24 widened; new on 25 vs 4, Terminal-Bench, thinking-off 14, "18.9% and 18.4%.", 80%/14% (g20), Mausbiber's verdict and "Smart at what?" | Kept, notes written | They had no notes; each now says what it draws and its source |
| g17, g18, g19, g20, g24 | Note changed | g17: one bar halving, metric named, split with AA's values. g18: "before runtime overhead". g19: "lookup table off the card". g20: split with the real table. g24: the license lanes return |
| g1, g7, g8, g9, g12, g14 | Note changed | Split and source lines, "our count", motif links |
| p1 to p8 (GLM proposals) | Unchanged decisions | Already decided on 14 Dec (p3, p4 and p8 kept; the rest dropped). p6's idea, a chart on 80% vs 14%, now exists as n_honest, split with c30 |

Added by this pass:
- **Evidence:** c2 (back), n_weights, n_c3, n_moe, n_totals, n_c4, n_c22, n_april, n_c8, n_lead, n_uncens, n_nano, n_maus, n_c18, n_c19, n_open.
- **Footage:** n_short, n_f19, n_rig, n_f9, n_mont.
- **Graphics:** n_8mo, n_g11, n_arith, n_v1, n_v2, n_v3. The owner's new graphics are prefixed o_ in the draft.

The first draft's n_c24, n_1m, n_same, n_f23, n_honest and n_close were taken out on 15 Dec, so as not to clash with the owner's edits.

## Beat map (story order, times estimated at 2.5 words a second)

| Time | Words (start) | Track | What the viewer sees |
|---|---|---|---|
| 0:00 | "This AI model lost almost 90% of its score. And…" | Presenter |  |
| 0:06 | "an independent referee tested Google's new open…" | Evidence c1 | AA article 'Gemma 4: everything you need to know' (6 Apr 2026): Index chart, Gemma 4 26B A4B = 31 (not the… |
| 0:12 | "Today, on that same referee's website, the same…" | Evidence c35 (split with g1) | AA model page Gemma 4 26B A4B (Reasoning): Intelligence Index 4 (v5.0.2). |
| 0:12 | "Today, on that same referee's website, the same…" | Graphic g1 (split with c35) | Motif 1, the score card 'Gemma 4 26B A4B': Intelligence Index falls 31 (Apr) → 4 (now) like a cliff, tag −87%. |
| 0:16 | "Google hasn't changed a single one of its…" | Evidence c36 | HF commit history of google/gemma-4-26B-A4B-it (commits/main): highlight the 2 Apr commit that uploaded the… |
| 0:20 | "And here's the second puzzle." | Presenter |  |
| 0:22 | "The model now beating it, 25 to 4, is Alibaba's…" | Footage f13 | Qwen4's launch (4 Dec 2026): the Alibaba Qwen launch post on X, else the huggingface.co/blog/qwen4 post… |
| 0:27 | "Yet on the referee's knowledge test," | Presenter |  |
| 0:29 | "the 2 of them know almost exactly the same…" | Evidence c37 | AA comparison Qwen4 35B A3B (Xhigh) vs Gemma 4 26B A4B (Reasoning): AA-Omniscience accuracy 18.93% vs 18.40%,… |
| 0:36 | "Same knowledge. Completely different scores." | Graphic g2 | Motif 2, the puzzle card: 2 pairs of bars. |
| 0:38 | "How can both be true?

By the end of this…" | Presenter |  |
| 0:43 | "You'll know which of the 2 fits your machine,…" | Graphic g3 | Roadmap: 2 tiles appear as said, 'Your machine' (GPU icon), 'Your job' (tools icon); |
| 0:48 | "And you'll see the difference I'd worry about…" | Presenter |  |
| 1:01 | "techsergy help companies choose AI models, and…" | Footage f30 | Screens of techsergy.com (the presenter's company): the home page, then the services on choosing and… |
| 1:05 | "And a wrong pick here doesn't show up on a…" | Presenter |  |
| 1:12 | "If you run AI on your own hardware, these 2 are…" | Footage f32 | ollama.com/library (or HF models sorted by trending) with gemma4 and qwen4 both visible in the list. |
| 1:18 | "So, let's meet them." | Presenter |  |
| 1:20 | "Gemma 4 is Google's family of free,…" | Footage f14 | Gemma 4 launch, 2 Apr 2026: a few seconds of Google's official Gemma 4 announcement video; |
| 1:26 | "It came out on April 2nd, and now comes in 5…" | Graphic g4 | Gemma 4 family on a size scale: E2B, E4B (phone icon), 12B (tag '3 Jun'), 26B A4B, 31B. |
| 1:36 | "Qwen4 is from Alibaba. Its first open model…" | Footage f15 | 2 pieces in order: 1) real photo of Alibaba's Hangzhou campus or an Alibaba Cloud sign (short); |
| 1:44 | "Alibaba's flagship Qwen4 is closed. More on…" | Presenter |  |
| 1:48 | "The fair opponent is the Gemma built the same…" | Evidence c38 | Gemma 4 model card (HF google/gemma-4-26B-A4B-it): the table row or line marking 26B A4B as… |
| 1:53 | "Both are mixture-of-experts models. Instead of…" | Graphic g5 | Mixture of experts in one animation: a token enters a router, a grid of many expert blocks, only a few light… |
| 2:02 | "And keep one thing in mind all the way through." | Presenter |  |
| 2:06 | "Qwen4 is 8 months younger." | Graphic n_8mo | Motif, the timeline (plant): 2 date stamps, 'Gemma 4 · 2 Apr 2026' left, 'Qwen4 · 4 Dec 2026' right, a… |
| 2:08 | "In AI, that's a generation." | Presenter |  |
| 2:10 | "Now, look at the names. Gemma ends in A4B.…" | Graphic g6 | Name decoder: 'Gemma 4 26B A4B' and 'Qwen4-35B-A3B' typed out; |
| 2:20 | "So Gemma runs the bigger engine, right?

No." | Presenter |  |
| 2:24 | "We counted the parameters in the official…" | Footage f17 | Hugging Face 'Files and versions' tabs of google/gemma-4-26B-A4B-it and Qwen/Qwen4-35B-A3B showing the… |
| 2:29 | "Each one uses about 3.8 billion per token.…" | Graphic g7 | Engine match: the 2 engine icons become identical; |
| 2:36 | "The real difference is what they carry." | Presenter |  |
| 2:39 | "Gemma stores about 26 billion parameters, a…" | Evidence c39 (split with g8) | 2 pieces in order: HF model pages of google/gemma-4-26B-A4B-it, then Qwen/Qwen4-35B-A3B: the sidebar 'Model… |
| 2:39 | "Gemma stores about 26 billion parameters, a…" | Graphic g8 (split with c39, c20) | Luggage, split with HF's 'Model size' pages, then the Qwen4 card: 2 identical engines; |
| 2:45 | "Most of the extra is a lookup table with 20…" | Evidence c20 (split with g8) | Qwen4-35B-A3B model card (Hugging Face), architecture section: '…plus 20B n-gram embedding'. |
| 2:52 | "Same engine. Twice the luggage." | Presenter |  |
| 2:54 | "That's question 7 from my architecture video:…" | Footage f18 | The owner's own Qwen4 architecture video (project 94, Qwen4Architecture) at the moment question 7, 'Where do… |
| 2:59 | "Hold on to it. It decides which of these 2 you…" | Presenter |  |
| 3:11 | "When Alibaba launched Qwen3.6, it put Gemma 4…" | Evidence c21 | Qwen3.6-35B-A3B model card (HF): benchmark table header with the Gemma4-31B and Gemma4-26B-A4B columns. |
| 3:16 | "One headline read: "Alibaba's open model…" | Evidence c40 | The Decoder (Apr 2026): the headline exactly as displayed on the page, with outlet and date. |
| 3:22 | "Now, Qwen4. We searched its model card and the…" | Footage f33 | Owner upload first: a screen recording of Ctrl+F 'Gemma' on both pages, ending on the 0/0 count. |
| 3:30 | "And Google? Its own Gemma 4 launch tables…" | Evidence c41 | 2 pieces: Google's Gemma 4 launch table (blog.google, 2 Apr; |
| 3:36 | "Google's model card lists 17 tests. Alibaba's…" | Graphic g9 | 2 columns of test tiles: Gemma 4 card 17, Qwen4 launch chart 12. |
| 3:42 | "So nobody's going to stage this fight for us." | Presenter |  |
| 3:46 | "Let's go to the referee: Artificial Analysis,…" | Footage f20 | artificialanalysis.ai home page or Intelligence Index leaderboard, a slow scroll; |
| 3:52 | "On its Intelligence Index, Qwen4 scores 25.…" | Evidence c23 (split with o_g10) | AA comparison Qwen4 35B A3B (Xhigh) vs Gemma 4 26B A4B (Reasoning): Intelligence Index chart, 25 vs 4, both… |
| 3:52 | "On its Intelligence Index, Qwen4 scores 25.…" | Graphic o_g10 (split with c23) | Split with AA's Index chart: the puzzle card's Index bars alone, Qwen4 25 towering over Gemma 4's 4, Qwen4… |
| 3:56 | "And the details are brutal." | Presenter |  |
| 3:58 | "On Terminal-Bench, tasks in a computer…" | Evidence c24 (split with o_g11) | AA comparison Qwen4 35B A3B (Xhigh) vs Gemma 4 26B A4B (Reasoning), same URL as c23. |
| 3:58 | "On Terminal-Bench, tasks in a computer…" | Graphic o_g11 (split with c24) | Split with AA's charts: 2 pairs of bars build as said, Terminal-Bench 4.1 Qwen4 21.2% vs Gemma 0%, then… |
| 4:08 | "So, is Qwen4 6 times smarter? No. And this is…" | Presenter |  |
| 4:14 | "Back in April, the index was on version 4.0." | Evidence c25 | AA methodology page, Version History: the v4.0 row dated 'January 2026—June 2026'. |
| 4:18 | "It leaned on tests where the model gives a…" | Graphic g10 | 'Index v4.0 · April' column: tiles fill in, GPQA Diamond, SciCode, IFBench highlighted, label 'one answer… |
| 4:24 | "Since then, it's been updated 9 times, and all…" | Evidence c26 | AA methodology, Version History: one scrolling capture from v4.1 to v5.0.2 (9 updates after v4.0),… |
| 4:29 | "Even GPQA, the 1 test Google and Alibaba…" | Graphic n_g11 | Opens on the 17-vs-12 tiles: the '?' tile now reads 'GPQA Diamond' and is struck out. |
| 4:42 | "Long tasks, many steps, real tools." | Footage f21 | A real agent at work: a short screen recording of an AI agent running commands in a terminal, from… |
| 4:44 | "Gemma 4 scored 31 on the old version. 4 on the…" | Graphic g12 | The 31 → 4 score card returns, now with versions under each score: 'Index v4.0: 31', 'Index v5: 4'. |
| 4:50 | "The model didn't get worse. The exam changed." | Presenter |  |
| 4:53 | "That's question 2 on my list: which version of…" | Footage f22 | The owner's own Kimi vs GLM video at the moment question 2, 'Which version of the test, and when?', is on… |
| 4:58 | "And I've never seen it this extreme.

And this…" | Presenter |  |
| 5:04 | "Alibaba's own model from April, Qwen3.6, scores…" | Evidence c27 | AA model page Qwen3.6 35B A3B (the reasoning variant; |
| 5:08 | "It's April against December.

But don't let…" | Presenter |  |
| 5:12 | "Even in April, on the old version, Gemma 4…" | Evidence c42 | Same page as c1 (AA 'Gemma 4: everything you need to know', 6 Apr 2026), same URL: the Index chart. |
| 5:19 | "The referee said why: "primarily due to weaker…" | Evidence c28 | Same page as the claim before (AA 'Gemma 4: everything you need to know', 6 Apr 2026), same URL, so it… |
| 5:23 | "Agents, AI that doesn't just answer but takes…" | Presenter |  |
| 5:33 | "And that 25 is Qwen4 at its highest thinking…" | Evidence c43 (split with o_g16) | AA Qwen4 35B A3B: Intelligence Index by setting (Xhigh 25, High 23, Low 23, Non-reasoning 14). |
| 5:33 | "And that 25 is Qwen4 at its highest thinking…" | Graphic o_g16 (split with c43) | Split with AA's settings: Qwen4's Index bar at 25 (thinking on, Xhigh) drops to 14 as a switch flips off; |
| 5:41 | "So here's what really happened in those 8…" | Graphic g14 | The timeline from the '8 months' plant returns: 2 Apr → 4 Dec 2026, Gemma 4 left, Qwen4 right; |
| 5:47 | "In April, smart meant answering. Now, smart…" | Presenter |  |
| 5:50 | "That's how 2 models can know the same amount,…" | Graphic g15 | The cold-open puzzle card, resolved: knowledge bars 18.9 / 18.4 now labelled 'answering', Index bars 25 / 4… |
| 5:56 | "Now, back to that knowledge test,…" | Footage f23 (split with o_g19) | Artificial Analysis AA-Omniscience page or leaderboard, the test's name clearly visible. |
| 6:00 | "18.9% and 18.4%." | Graphic o_g19 (split with f23) | The puzzle card's knowledge bars return small and fast: 18.9% (Qwen4) and 18.4% (Gemma 4), almost equal,… |
| 6:01 | "That test has a twist." | Presenter |  |
| 6:03 | "A wrong answer loses points. Saying "I don't…" | Evidence c29 | AA methodology, AA-Omniscience section: 'subtracts points for hallucinated responses' and 'keeps abstentions… |
| 6:08 | "And that's where these 2 split…" | Presenter |  |
| 6:13 | "it says so about 80% of the time. Gemma 4,…" | Graphic o_g20 (split with f31) | Two meters 'says "I don't know"': Qwen4 fills to 80%, Gemma 4 to 14%; |
| 6:13 | "it says so about 80% of the time. Gemma 4,…" | Footage f31 (split with o_g20) |  |
| 6:21 | "and it's wrong." | Presenter |  |
| 6:22 | "Picture 2 students who know exactly the same…" | Graphic g16 | 2 exam sheets, same questions. |
| 6:33 | "Which one do you want writing to your…" | Presenter |  |
| 6:39 | "In November 2025, Google pulled an earlier…" | Evidence c11 | TechCrunch, 2 Nov 2025: 'Google pulls Gemma from AI Studio after Senator Blackburn accuses model of… |
| 6:50 | "A different model, but the same kind of…" | Presenter |  |
| 6:54 | "Qwen4's honesty comes partly from thinking.…" | Graphic g17 (split with c44) | One gap bar, 'Qwen4's lead on the AA-Omniscience Index (right answers minus wrong guesses)'. |
| 6:57 | "Switch thinking off, and it loses half of its…" | Evidence c44 (split with g17) | AA, AA-Omniscience Index: Qwen4 35B A3B Xhigh +2, Qwen4 Non-reasoning −25, Gemma 4 26B A4B −52 (comparison… |
| 7:02 | "So, Qwen4 wins? On the scoreboard, clearly. And…" | Presenter |  |
| 7:06 | "Gemma 4 has been downloaded more than 31…" | Evidence c12 | ollama.com/library/gemma4: the 'Downloads' counter (31.3M on 15 Dec, all sizes). |
| 7:11 | "So what does the scoreboard miss?

You don't…" | Presenter |  |
| 7:17 | "Remember the luggage? Here's where you pay for…" | Footage f34 | Owner upload first: the owner's own GPU or rig, or nvidia-smi on a 24GB card. |
| 7:20 | "Google's own 4-bit version of Gemma 4 26B is…" | Evidence c13 | Gemma 4 technical report (arXiv 2607.02770): the QAT Q4_0 size for 26B A4B, 16.2 GB. |
| 7:25 | "On a 24GB graphics card, that leaves room for…" | Graphic g18 | Motif, the 24GB card bar: Gemma 4 26B at 4 bits 16.2GB + full 256K context ~5.6GB = fits, green tick. |
| 7:31 | "Qwen4 promises 1 million tokens. But even at 4…" | Graphic g19 | Same 24GB card bar: a '1M tokens' badge (source: Qwen4 model card) tries to fit; |
| 7:41 | "One tester reached about 53,000 tokens, and…" | Evidence c31 | Atomic Chat blog 'Qwen 4 35B alternatives': ~53K context on an RTX 4090 24GB, and 'its n-gram table stays on… |
| 7:47 | "That tester also publishes an uncensored…" | Evidence c45 | pasqualepillitteri.it news 40922 'Qwen4 35B uncensored, 17 million downloads': the headline and the line… |
| 7:54 | "But our own arithmetic agrees." | Graphic n_arith | The 24GB card bar a 3rd time, one move: a '53K tokens' marker slides off the card's edge into 'system memory'. |
| 7:56 | "A 1 million token window that doesn't fit on…" | Presenter |  |
| 8:05 | "Gemma 4's smallest models are the foundation of…" | Evidence c46 | Android Developers blog 'Announcing Gemma 4 in the AICore developer preview': 'These models are the… |
| 8:12 | "Qwen4 has no small model at all.

Then there's…" | Presenter |  |
| 8:16 | "One Hugging Face user, Mausbiber, ran both on…" | Footage f25 | HF discussion #133 on Qwen/Qwen4-35B-A3B by Mausbiber: title and opening post with username and hardware (2×… |
| 8:22 | "On MCP Atlas, a tool-use test, Qwen4 scored…" | Evidence c47 (split with g20) | HF discussion #133 on Qwen/Qwen4-35B-A3B, Mausbiber's results table: MCP Atlas 69.01 vs 50.7, IFBench 69.19… |
| 8:22 | "On MCP Atlas, a tool-use test, Qwen4 scored…" | Graphic g20 (split with c47) | Split with Mausbiber's real table. |
| 8:33 | "Their verdict: Qwen for tool loops, Gemma 4 for…" | Evidence c32 (split with o_g26) | HF discussion #133 on Qwen/Qwen4-35B-A3B, Mausbiber's post: 'using Qwen for tool loops and Gemma 4 (or Qwen… |
| 8:33 | "Their verdict: Qwen for tool loops, Gemma 4 for…" | Graphic o_g26 (split with c32) | Split with Mausbiber's post: a 2-row card, 'Qwen4 → tool loops', 'Gemma 4 → rule following, user-facing text'. |
| 8:39 | "And then, language." | Presenter |  |
| 8:40 | "Models read text as tokens, and every model…" | Graphic g21 | Tokenizer explainer: one short Hindi phrase (Devanagari, rendered correctly) cut into coloured token chunks… |
| 8:45 | "So we ran our own test. The same document, the…" | Footage f26 | Owner upload first: a screen recording of tokenizer_test.py running, ending on the Hindi 3,324 / 2,094. |
| 8:54 | "English: a tie. Chinese: Qwen4 needs about 16%…" | Graphic g22 | Our UDHR test, tokens Gemma vs Qwen4: English 1,559/1,571 (tie); |
| 9:03 | "So in Hindi, every answer takes more steps to…" | Presenter |  |
| 9:09 | "And as my last video showed, Qwen4 slips…" | Footage f27 | Owner upload first: the owner's Qwen4 vs Qwen3.6 video (project 96, QwenUpgrade) at the German-leak segment. |
| 9:16 | "So why does any of this matter beyond your own…" | Presenter |  |
| 9:24 | "Until this year, most Qwen models had the…" | Graphic g23 | 2 lanes, 'Qwen' and 'Gemma'. |
| 9:31 | "Gemma came with Google's own terms, and many…" | Evidence c33 | VentureBeat (2 Apr 2026) on Gemma 4 moving to Apache 2.0: the line that teams 'often chose Mistral or… |
| 9:37 | "Then in April, Google moved Gemma 4 to Apache…" | Footage f35 | ai.google.dev Gemma 4 license page (or the Gemma 4 model card's License line) showing 'Apache 2.0'. |
| 9:41 | "In its words: "We heard your feedback about the…" | Evidence c48 | Google's post on X (@Google, Apr 2026, status 2039736229600612767): 'We heard your feedback about the need… |
| 9:47 | "In November, Alibaba's Qwen team reportedly…" | Evidence c34 | The original MindStudio report (3 Nov 2026?) that the Qwen team committed to keeping Qwen4 and Qwen5… |
| 9:51 | "13 days later, Alibaba launched its flagship,…" | Evidence c49 | TNW, 16 Nov 2026: 'Alibaba launches Qwen4-Max flagship AI model without open weights'. |
| 9:56 | "The small one did come out open, 18 days after…" | Evidence c50 (split with g24) | HF model card Qwen/Qwen4-35B-A3B: the license tag 'apache-2.0' and the 4 Dec 2026 release date (card text or… |
| 9:56 | "The small one did come out open, 18 days after…" | Graphic g24 (split with c50) | The 2 license lanes return, split with the Qwen4 card: Gemma lane turns green 'Apache 2.0 · Apr 2026'; |
| 10:03 | "So now both companies play the same game." | Presenter |  |
| 10:06 | "Give away the small model. Sell the big one." | Footage f36 | 4 pieces in this order: HF page google/gemma-4-26B-A4B-it, HF page Qwen/Qwen4-35B-A3B, the Gemini API pricing… |
| 10:10 | "So here's my verdict, as of mid-December…" | Presenter |  |
| 10:16 | "agents, coding tools, automations, anything…" | Graphic n_v1 | Verdict card 'Choose Qwen4 if… it does things' (Qwen colour, roadmap tile style): rows fill as said, agents,… |
| 10:20 | "Choose it when a confident wrong answer would…" | Presenter |  |
| 10:24 | "Run it on a Mac with 48GB or more, a 24GB…" | Graphic n_v2 | The Qwen4 verdict card returns with a 'Run it on' row: Mac 48GB+, 24GB card + system memory, API, as said; |
| 10:32 | "Choose Gemma 4 if your model talks to people:" | Presenter |  |
| 10:36 | "writing, support, following strict rules.…" | Graphic n_v3 | Verdict card 'Choose Gemma 4 if… it talks to people' (Gemma colour), same layout as the Qwen4 card: writing,… |
| 10:44 | "Just give it the facts it needs in the prompt,…" | Presenter |  |
| 10:55 | "Arena's public chat and vision boards haven't…" | Footage f28 | 2 pieces: Arena's Text board, then its Vision board, each with its date; |
| 10:59 | "In my earlier videos, I gave you 9 questions to…" | Footage f29 | Montage of the owner's earlier videos in this series (title cards or thumbnails), in release order: Kimi vs… |
| 11:05 | "From who ran the test, to compared with what?…" | Graphic g27 | Series checklist: 9 questions tick by fast (1 'Who ran the test?' … 9 'Compared with what?'), then an empty… |
| 11:10 | "Smart at what?" | Graphic o_g34 | The series checklist's empty 10th slot fills: '10 · Smart at what?', a stamp-like write-in. |
| 11:12 | "Because in April, Gemma 4 scored 31. Today, it…" | Presenter |  |

## Coverage

These are the preview's totals, estimated: 1,739 words and 696 s.

| Layer | Words | Seconds | Note |
|---|---|---|---|
| Evidence | 482 | — | 33 claims |
| Footage | 286 | 108 s on screen | 21 marks |
| Graphics | 611 | 244 s | 36 suggestions; 10 of them split with evidence |
| Presenter | 538 | — | About 31% |

The presenter's longest stretches are:
- the intro, 22 s: the honesty reveal, then who the presenter is;
- the close, 19 s.

Both are on purpose.

## Open points

### Script changes made on 15 Dec, at the owner's request

These came from the fact-check and the research. `script.txt` and the app's story now match.
1. "…and only by moving part of the model into system memory." → "…and only by leaving part of the file on disk." (c31: Atomic Chat's 53K run sat on the GPU, with the n-gram table on disk.)
2. "But at 4 bits, the model alone fills…" → "But even at 4 bits, with its lookup table left out, the rest fills almost all of a 24GB card."
3. "Arena, the biggest public voting board, hasn't ranked Qwen4 there yet." → "Arena's public chat and vision boards haven't ranked Qwen4 yet." (Qwen4 is already on Arena's Agent, WebDev and Safety boards.)
4. "Every Gemma 4 benchmark table…" → "Its own Gemma 4 launch tables compare Gemma only with other Gemmas." (The technical report ranks Gemma against rivals.)
5. "a Mac with 32GB or more" → "a Mac with 48GB or more". (Unsloth reports ~36GB peak.)
6. "many teams picked Qwen instead" → "many teams picked Qwen or Mistral instead". (VentureBeat's words.)
7. "loses half of that lead" → "loses half of its lead on that test". (The halving is on the AA-Omniscience Index.)
8. "pulled more than 31 million times" → "downloaded more than 31 million times". (Ollama's counter reads "Downloads".)
9. "Until this year, Qwen had…" → "Until this year, most Qwen models had…"

The line "Weights closed. API only." was kept on purpose: Qwen4-Max is also in Alibaba's own apps, but it has no weights, and the line is punchier.

The edit re-made 6 items on new words: c41, c44, c31, c33 and c12 became new claims, and f28 a new mark. It also restored 4 graphics the app had dropped: the thinking-off lead, the Qwen4 24GB bar, the Mac verdict row and the license lanes. notes.md still has the old wording in its fact sheet (rows 29, 32, 33, 39, 43 and 44).

### From the owner's 15 Dec edits

- **c30 is removed,** so the video's central number (80% vs 14%) has no source on screen. Only g20's source line carries it. Re-adding c30 as a split with g20 would restore the proof.
- **f31** (on "it says so about 80%…") has no note and sits wholly under g20, so it is never seen. Research on it would be wasted. Delete it, or say what it should show and move it to free words.

### Owner uploads (the notes say "owner upload first")

- **n_f19:** a screen recording of Ctrl+F "Gemma" on the Qwen4 card and the HF launch post, ending on 0/0. A text search can't see inside score.png, so check that image by eye.
- **f26:** a screen recording of `tokenizer_test.py` running, ending on 3,324 / 2,094.
- **f17:** a recording of the parameter count, if one exists.
- **n_rig:** your own GPU or rig, or nvidia-smi on a 24GB card.
- **Your earlier videos:**
  - f18: the architecture video at question 7;
  - f22: Kimi vs GLM at question 2;
  - f27: Qwen4 vs Qwen3.6 at the German leak;
  - f29: the 3 series title cards.

### Re-check on capture day

- **c12:** Ollama is still above 31M pulls.
- **f28:** Arena Text and Vision still have no Qwen4.
- **AA:**
  - c2, c23, n_c24, n_c3, c30, n_c8 and n_lead are unchanged;
  - the methodology is still v5.0.2, because a new version changes "updated 9 times";
  - c34's original report date is 3 Nov, because "13 days later" depends on it.
- **HF:** no new Qwen4 size, and no Gemma 4 weight commit.

### Unproven on screen, on purpose

- **"8 months younger", "April 2nd", "December 4th":** shown on dated graphics. f13 and f14 keep their post dates visible.
- **"Version 5 arrived on October 27th":** n_g11's source line. Evidence there would be covered by the graphic.
- **"Qwen4 promises 1 million tokens":** the owner's widened 24GB graphic carries it, with the source line "Qwen4 model card".
- **"256,000 token context":** g18's source line, "Gemma 4 model card".
- **"3.8 billion per token":** our count (g7), with HF's Qwen4 blog named as backup.
- **"Zapier's":** the AA comparison page won't show it. AA's methodology says it, if a piece is wanted.

### Length

The story is still about 690 s against the 600 s limit. notes.md lists the optional cuts. If you cut, delete the items on those words (f22, f27, c11, and part of n_g11 for the GPQA line), then re-run the preview.

## Research results

Round r1 of each layer ran on 15 Dec 2026, and both rounds are imported. The app's ids differ from the draft's: c35 = c2's new claim, c36 = n_weights, c37 = n_c3, c38 = n_moe, c39 = n_totals, c40 = n_c4, c41 = n_c22, c42 = n_april, c43 = n_c8, c44 = n_lead, c45 = n_uncens, c46 = n_nano, c47 = n_maus, c48 = n_c18, c49 = n_c19, c50 = n_open; f32 = n_short, f33 = n_f19, f34 = n_rig, f35 = n_f9, f36 = n_mont.

| Layer | Found | Partial | Not found | Contradicted | Blocked |
|---|---|---|---|---|---|
| Evidence (33) | 25 | 3 | 0 | 0 | 5 |
| Footage (21) | 15 | 0 | 4 | 0 | 2 |

Fresh checkers opened every capture:
- **Evidence:** 20 pass, 7 weak, 1 fail (c31, where the script is wrong) and 5 blocked.
- **Footage:** 12 pass, 3 weak, 2 blocked and 4 not found.

**Evidence, open items**
- **c31 (fail, the script is wrong):** the Atomic Chat capture is accurate. The 53K run sat *fully on the GPU*, and the n-gram table stayed *on disk*, not in system memory. The owner should change "only by moving part of the model into system memory", for example to "…on a 24GB card, and only because part of the file stays on disk".
- **c1:** in the April article's chart the 26B A4B bar reads **30**. Only the article text says 31. Use e1/e3 (text), not e2 (chart).
- **c37, c24, c27, c44 (blocked):** AA shows these values only in charts or folded FAQs, which the capture tool can't match. Fix: anchor on the chart's text heading (as c23's e2 did): "AA-Omniscience v1.1 Accuracy", "Terminal-Bench 4.1", "AutomationBench-AA", the AA-Omniscience Index chart. For c27, the Qwen4 vs Qwen3.6 project's capture can also be reused.
- **c40 (blocked):** The Decoder's headline matches the script word for word (17 Apr 2026), but a cookie overlay covers every capture. Try an archive.ph snapshot or the print view.
- **c11 (weak):** e1 and e2 are clean. The context images and the strip show the made-up allegation's details: **don't use them.** The source is the senator's repost; TechCrunch itself was refused with a "private address 198.18.x.x" error.
- **c41 (weak):** e1's highlight sits on a cut-off caption. e3 shows the technical report ranking Gemma against other models, so "Every Gemma 4 benchmark table" is too strong (a script point).
- **c45 (weak):** e1 is Atomic Chat's own promo page, which the hint ruled out. e3 has a newsletter banner. A better line is Pillitteri's "Atomic Chat, in the guide it published on December 4…".
- **c47, c32 (weak):** Mausbiber's username isn't in frame.
- **c33 (weak):** VentureBeat rendered without its styling, so no masthead shows. It also says "Mistral or Alibaba's Qwen" (a script point).
- **c48 (weak):** Google's X post shows the right quote and account, but the "Apr 2, 2026" timestamp is only in the context image.
- **c49:** e3's sidebar shows a press contact's name, phone and email. Use e1/e2.
- **Smaller notes:**
  - c12: Ollama shows 31.3M "Downloads", not "pulls".
  - c20: the HF blog says 20.5B.
  - c26: the strip doesn't reach v5.0.2, so the count of 9 updates isn't visible in one piece.
  - c25: the April chart's caption says "Index v4.0", which is a possible second piece.

**Footage, open items**
- **Owner uploads (nothing on the web can stand in):**
  - f33: the Ctrl+F recording. The web captures have no find bar, so nothing on screen backs "0 results".
  - f18, f22, f29: the owner's earlier videos. A web search under "techsergy" found none.
- **f21 (blocked):** YouTube's bot check refused the agent demos. Retry them, or use Gemini CLI, OpenHands, Warp or an asciinema.org recording.
- **f28 (blocked):** lmarena.ai refused the capture tool. The researcher confirmed by text that Qwen4 is absent from the Text and Vision boards. **But Qwen4 is already on Arena's Agent, WebDev and Safety boards**, so the script line should name Text and Vision. Try Wayback snapshots.
- **f30 (weak):** the techsergy.com captures hide the header, so the name and logo never show. An owner screen recording of the site would be best.
- **f36 (weak):** piece 4 (Qwen4-Max) has its price columns cut off. Piece 3 is the Vertex AI page standing in for the Gemini API price page, which hit the 198.18.x.x error.
- **f31 (not found):** it has no note and sits under g20 anyway. The AA values are 9 to 11 screens down a page.
- **f15:** the Alibaba campus photo is soft (1200×675). A larger Commons photo was refused because VISION_FOOTAGE_CONTACT isn't set.
- **f25:** Mausbiber's results are bullets in a reply, not a table. The scroll passes 3 other users' posts.
- **f32:** HF trending is filtered to Unsloth, so it reads as Unsloth's page.

**Network:** several refusals (TechCrunch, the Gemini API price page, gemma.ai) gave "private address 198.18.x.x". That is the range a VPN or proxy in fake-IP mode uses. Turning it off before a redo should help.

**Redo round 1 (15 Dec, VPN off, inside r1):** evidence import 3 gives 26 found, 6 partial and 1 blocked (the old c44, replaced). Footage import 2 gives 16 found, 4 not found and 1 blocked (the old f28, replaced).

| Item | After the redo | Checker |
|---|---|---|
| c11 | TechCrunch's own 2 Nov 2025 list: headline, byline and date; no allegation details in any image | pass |
| c24 | AA's Terminal-Bench 4.1 and AutomationBench-AA charts: 21% vs 0%, 58% vs 2% (rounded) | pass |
| c32, c47 | Mausbiber's lines, with his name visible in the joined (strip) pictures only | pass |
| c40 | The Decoder's headline, byline and 17 Apr 2026, from an unstyled Wayback copy | pass |
| c48 | Google's X post: account, quote and "Apr 2, 2026" in one frame | pass |
| c37 | The AA accuracy chart: 19% vs 18% (rounded), with small crowded labels; Gemma's bar lacks "(Reasoning)" | weak |
| c27 | Qwen3.6's 0 sits at the chart's clipped right edge; its label overlaps others | weak: needs a callout or a manual screenshot |
| c45 | The Pillitteri line is clean; the headline frame has a newsletter bar and an ad block | weak: crop to the headline band |
| f21 | Anthropic's "Introducing Claude Code" video, 12 s of a real terminal session | pass |
| f30 | The capture tool hides the site's fixed header, so no TechSergy logo shows | weak: owner screen recording |
| f36 | Piece 3 is now the real Gemini API pricing page. Piece 4 still shows no Qwen4-Max price and has an ad banner | weak |

c37, c24 and c27 can't do better from AA: its exact decimals sit only in folded text the tool can't capture. A 2nd redo isn't worth it for them. f36 piece 4 could try a page that shows the price plainly (e.g. OpenRouter's qwen4-max page).

A side note from the checker: the Pillitteri article gives Atomic Chat's file as 35.43 GB with 21.2 GB on the GPU. c31's hint says 38.58 / 23.03. Check this when c31 is researched in round 2.

**Round 2 (15 Dec): r1 reused.** Rerunning the pipeline wrote round 2 with every unreviewed item. The owner reviews only the newest round. So r1's results for the 28 claims and 20 marks that round 2 holds unchanged were copied into r2 (only `round_id` was changed). New research ran only for the re-worded c51–c55 and f37. Validate accepted the copies.
- **Evidence r2:** 29 found and 4 partial (60 items, all usable).
- **Footage r2:** 16 found, 4 not found and 1 blocked (26 items, all usable).

| Item | Result | Checker |
|---|---|---|
| c51 | Google's launch table (all Gemma columns) and the model card's header row (all Gemma, 17 benchmark rows) | pass |
| c53 | Ollama's "31.3M Downloads", 15 Dec | pass |
| c54 | Atomic Chat: "n-gram table stays on disk, so only 23.03 GB sits on the GPU" and "RTX 4090 24 GB… up to 53K of context". The 35.43 / 21.2 GB figures were a different quant | pass |
| c52 | AA's Non-Hallucination Rate chart (80 / 49 / 14) shows the same halving, but it isn't the AA-Omniscience Index (2 / −25 / −52), which is folded away. The highlight sits on the title | weak: the split graphic carries the Index numbers, or the owner captures the expanded row by hand |
| c55 | The VentureBeat quote is exact ("pushed many teams toward Mistral or Alibaba's Qwen instead"), but no masthead, headline or date is in frame | weak: add a headline piece, or a lower-third credit |
| f37 | Blocked: the Wayback snapshots redirected or timed out. Live arena.ai (Arena's new domain) wasn't tried | open |

**Next:** the owner reviews round 2 in the app.
