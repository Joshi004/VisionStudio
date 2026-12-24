# User and reviewer experience: GLM-5.3 vs GLM-5.4

Collected 24 December 2026. Source labels: **[hands-on]** the author ran the model; **[opinion]** a view with little or no test detail; **[affiliate/sponsored]** money link disclosed; **[second-hand]** I read it through another page; **[recap]** news or aggregation.

Access limits that affect everything below:
- **No YouTube transcript was read.** Caption downloads came back empty, yt-dlp is not installed, and the Chrome extension was not connected. Video findings come from titles, dates and the creators' own descriptions, some of which contain full results.
- **Reddit was not readable** (blocked to the search, fetch and curl tools). Reddit appears only where another source describes it.
- **X posts were seen only as search-result excerpts**, not opened.
- Hacker News (Algolia API) and V2EX (public API) were read directly, so those quotes are exact.
- The New Stack returned 403; its numbers come from a page that re-reports them.

## Which YouTube reviews cover GLM-5.4, GLM-5.3, or both?

### Takeaway
At least 14 relevant videos have usable descriptions, but only one found is a purpose-built 5.3 vs 5.4 test with published numbers: 5.4 scored higher and took 3 to 5 times longer. The recurring verdict on 5.4 is "excellent output, hard to recommend because of time and quota".

### Cited Findings

**Direct 5.3 vs 5.4 comparison**
- **Conciencia Artificial, "GLM-5.4 vs GLM-5.3: ¿piensa más o piensa mejor? Lo comprobé"**, 24 Nov 2026, Spanish **[hands-on; one attempt per model; description only]**. Same prompts in OpenCode on the Coding Plan, default max effort, checks written beforehand — [YouTube](https://www.youtube.com/watch?v=mkxe8FNZDbE)

| Test | GLM-5.4 | GLM-5.3 |
|---|---|---|
| Bowling game | 7/7 in 76 min 16 s | 4/7 in 15 min 20 s |
| Football league with hidden errors | 8/8 in 14 min 5 s | 8/8 in 3 min 30 s |
| Green-roof experiment data | 8/8 in 22 min 37 s | 6/8 in 7 min 39 s |
| Blueprint to 3D part (vision) | 8/8 in 32 min 45 s | not run, 5.3 cannot see images |

  In the three shared tests 5.4 wrote 3.4 to 4.7 times more output tokens.
- **AICodeKing, "GLM-5.4 is The Best Open Coding Model Yet! (My Early Access Review)"**, 22 Nov 2026 **[hands-on; affiliate link disclosed as "not sponsored"; early access; description only]**. KingBench 4: 5.4 at Max 33.2/60, #7 of 19 and top open model; 5.3 scored 27.5. By effort: Low 25.2, Medium 24.1, High 28.8, Max 33.2. On short 180-second tasks Low (25/25) and Medium (24/25) won, while High and Max timed out — [YouTube](https://www.youtube.com/watch?v=AnTx-vALNH4)

**GLM-5.4 only, or 5.4 vs a non-GLM model**
- **Bijan Bowen, "GLM-5.4 Is INSANE – The BEST Model I Can't Recommend!"**, 23 Nov 2026, about 183k views, the most-viewed 5.4 review found **[hands-on; title and description only]**. Tested browser OS, C++ games, FPS, CAD and Rust. The description gives no scores — [YouTube](https://www.youtube.com/watch?v=UEgw4P7aWY4)
- **Max Blade, "GLM 5.4 took 20 hours and $170 to build 4 things."**, 24 Nov 2026 **[hands-on; promotes own app; description only]**. "It took 20 hours, emptied my five-hour limit four times". Own scores: 6.04, 2.24, 1.48, 0.32. 749M tokens; paid $80 for Pro plus $90.67 to upgrade to Max — [YouTube](https://www.youtube.com/watch?v=AP6-geE7OoI)
- **Evan Burger, "I Made GLM 5.4 and Claude Build the Same Apps ($18 vs $100)"**, 23 Nov 2026 **[hands-on; description only]**. Opus 5.5 "delivered the best overall quality"; 5.4 "held its own". API-equivalent cost about $2–$3 vs about $12 over four builds — [YouTube](https://www.youtube.com/watch?v=G8V_J-GdSEs)
- **GoVenture, "GLM 5.4: Great at Coding, Bad at Everything Else? I Tested It"**, 4 Dec 2026 **[hands-on; description only]**. Built 2 of 3 games for $0.39; Opus 5.5 built 3 of 3 for $4.50. The failure: at default max effort it "spent 57,000 of its 64,000 output tokens thinking, and never handed me a working game". Matched Opus on a planted bug (about $0.05 vs $0.22) and "held its own" on writing — [YouTube](https://www.youtube.com/watch?v=H-BlPE0hbCI)
- **y8y.systems, "GLM-5.4 Is Insanely Good. So Why Won't I Use It?"**, 27 Nov 2026 **[hands-on; description only]**. Best "NekoPhone" yet, but "three hours and 37 minutes on a lampshade without delivering anything", and one small MCP feature used over 30M tokens. "I'm just not ready to rely on it." — [YouTube](https://www.youtube.com/watch?v=u1nwAIvIfto). The Chinese video by 云八云 (26 Nov) reports the same tests, so count them as one source — [YouTube](https://www.youtube.com/watch?v=SH_-jMZE38A)
- **Income stream surfers, "GLM 5.4 + ZCode /goal = Opus-Level Design (43% Of My Weekly Limit)"**, 25 Nov 2026 **[hands-on; sponsored by Bright Data; description only]**. "likely as intelligent as Opus 5.5, or teetering on it", but one website hit the five-hour limit twice and used 43% of the weekly limit. "For me, I would just use Claude Code." — [YouTube](https://www.youtube.com/watch?v=y47V-5jCZgk)
- **Галера Морева, "GLM-5.4 — новая основная модель для программирования?"**, 4 Dec 2026, Russian **[hands-on on a production codebase; promotes own AI provider; description only]**. Extracted a notification system from a monolith into a microservice and shipped it. Says 5.4 becomes their main model for complex work, DeepSeek for cheap quick tasks. The clearest positive production report found — [YouTube](https://www.youtube.com/watch?v=mBAk16uyj7w)
- **我是张大宁, "GLM-5.4 实测：慢工出细活，只要不嫌贵"** ("slow work, fine results, if you don't mind the price"), 26 Nov 2026 **[hands-on; description only]**. Six tasks against 5.3 Flash and DeepSeek V4.1 Flash. Similar on short tasks. On a long subway-rerouting task it used 5 times the others' tokens but gave a better result; only 5.4 completed Sokoban — [YouTube](https://www.youtube.com/watch?v=q8rBhQtnPeg)
- **NiceKate AI, "实测 GLM-5.4：新增视觉有多好用？"**, 23 Nov 2026 **[hands-on; description only]**. Five vision and 3D projects at Max. Misread chicken as melon, then zoomed in on the label and corrected itself. A playable Godot game from a crayon drawing took 3 h 46 min; a Unity game took 9 prompts and 16+ hours — [YouTube](https://www.youtube.com/watch?v=URCzrs848D4)
- **Mehul Mohan, "NEW GLM 5.4 is... very unique!"**, 23 Nov 2026 **[hands-on; affiliate link, paid-promotion marker on page; description only]**. Chapter title: "11 minutes of thinking on max" — [YouTube](https://www.youtube.com/watch?v=FVTqz1lCzWQ)

**GLM-5.3**
- **AICodeKing, "GLM-5.3 (Fully Tested)... #1 ON MY BENCH!"**, 13 Aug 2026 **[hands-on; affiliate; early access; description only]**. 73/80 on KingBench 3, first place, up from 75% for 5.2 to 91.25%. This is an older benchmark version, not comparable with the KingBench 4 scores above — [YouTube](https://www.youtube.com/watch?v=iMpBNN-0-Ss)
- **Superbash (BoxminingAI), "GLM 5.3 Review (Don't Use Subagents on ZCode)"**, 17 Aug 2026 **[hands-on; affiliate links; description only]**. 16 projects. Clear gain over 5.2, but "Visual quality, game feel, camera movement, and multi-agent coordination often fell short." — [YouTube](https://www.youtube.com/watch?v=YAOT0pW9GHA)
- **Bijan Bowen, "GLM 5.3 Is HERE – Is THIS the BEST Open Model Yet?"**, 16 Aug 2026 **[hands-on; no verdict in description]** — [YouTube](https://www.youtube.com/watch?v=3TeW8L9wy-Y)
- **AI Coding Daily, "I Tested NEW GLM-5.3 and I'm Impressed"**, 15 Aug 2026 **[hands-on; verdict from title only]** — [YouTube](https://www.youtube.com/watch?v=S9GCm1zv79M)
- **Mehul Mohan, "GLM-5.3 Review (I Used 200 Million Tokens In 10 Hours)"**, 14 Aug 2026 **[hands-on; affiliate, paid-promotion marker; no verdict in description]** — [YouTube](https://www.youtube.com/watch?v=U4yDzmoleWw)

### Inferences
- Titles from separate creators share one shape ("best model I can't recommend", "so why won't I use it?", "just don't mind the price"). They mostly agree on the problem, time and quota, rather than on poor output.
- Most tests are one-shot games, sites and 3D scenes at max effort in launch week. They say little about daily maintenance work.

### Gaps
- Spoken verdicts, and any results mentioned only in the videos, were not checked. Bijan Bowen's reason for not recommending 5.4 is implied by the title, not confirmed.

## What do Reddit, Hacker News and X say about each model?

### Takeaway
On Hacker News, 5.3 is widely described as a good daily coding model. 5.4 gets a cooler, split reception, with "marginally smarter but overthinks" the most specific complaint. The 5.4 sample is small: about 60 comments mention it, and only around 15 to 20 describe use.

### Cited Findings

**GLM-5.4 on Hacker News**
- RussianCow, 4 Dec **[hands-on, used both]**: "I can't say it's an outright improvement over 5.3"; "marginally smarter at the cost of way over-thinking some problems" — [HN](https://news.ycombinator.com/item?id=50754743)
- vcryan, 23 Dec **[opinion, long-time subscriber]**: "Very underwhelming release." Also: "The ranking of GLM 5.4 does not match the experience - at all." The commenter's claim that rankings are "on the take" has no evidence offered — [HN](https://news.ycombinator.com/item?id=51024203)
- surgical_fire, 23 Dec **[hands-on, used both]**: "it performs as well as 5.3 did on planning" — [HN](https://news.ycombinator.com/item?id=51024821)
- meatmanek, 23 Dec **[brief hands-on]**: "many mistakes like typos, which it usually corrects immediately"; "not worth the added cost over 5.3 flash". Also says "people on /r/ZaiGLM are unimpressed by 5.4" — [HN](https://news.ycombinator.com/item?id=51024880). On 14 Nov the same user called 5.3 "smart enough to be my daily driver" — [HN](https://news.ycombinator.com/item?id=50499301)
- hugodan, 24 Nov **[hands-on]**: "My GLM-5.4 workers keep dying mid-task :( I'm reverting back to 5.3" — [HN](https://news.ycombinator.com/item?id=50625433)
- Implicated, 23 Nov **[early impression]**: "It's sooooo token hungry/slow." — [HN](https://news.ycombinator.com/item?id=50608561)
- Positive: dprkh, 23 Dec, "the closest open model out there to frontier OpenAI or Anthropic models" — [HN](https://news.ycombinator.com/item?id=51030007); disqard, 23 Dec, on the Max plan, "plenty capable for my side projects" — [HN](https://news.ycombinator.com/item?id=51030568); maxk42, 22 Dec, second choice after MiniMax M4 — [HN](https://news.ycombinator.com/item?id=51014300)

**GLM-5.3 on Hacker News**
- prmph, 23 Nov **[hands-on]**: "already outstanding for coding in general"; mostly can't notice a difference from Opus 5.5 — [HN](https://news.ycombinator.com/item?id=50611459)
- jacquesm, 8 Oct **[hands-on]**: switched from DeepSeek V4.1; "even if GLM 5.3 is a bit slower I don't think I'll be going back" — [HN](https://news.ycombinator.com/item?id=50011244)
- RussianCow, 2 Oct **[hands-on]**: full 5.3 is "a vastly better model" than 5.3 Flash; use it to plan, and Flash to execute — [HN](https://news.ycombinator.com/item?id=49938247)
- Complaints: lnenad, 23 Nov, "reasoning too much", "fairly useless unless you really want something complex" — [HN](https://news.ycombinator.com/item?id=50610402); zzzeek, 4 Oct, "very chatty" — [HN](https://news.ycombinator.com/item?id=49953903); mbil, 14 Aug, on "GLM and its ilk", not convinced they match Opus on tool calling — [HN](https://news.ycombinator.com/item?id=49297251)

**X (search excerpts only)**
- Paweł Huryn **[hands-on]**: 73 "overloaded" (529) and 26 "rate limit" (429) errors while testing 5.4; making it work "felt harder than proving the Riemann hypothesis" — [X](https://x.com/PawelHuryn/status/2125192951194083748)
- Zixuan Li of Z.ai **[vendor]**: 5.4 is "a massive jump over GLM-5.3" in internal evals, but "loves going into a long 'thunderous thinking' mode"; suggests 5.3 Flash for simpler tasks — [X](https://x.com/ZixuanLi_/status/2124900783871189064)
- Da7em claims from style tests that 5.4 is distilled from Opus 5.5 **[opinion, unverified]** — [X](https://x.com/Da7_Tech/status/2124825757805318204)

**Reddit (second-hand only)**
- GoVenture says an r/LocalLLaMA post titled "GLM 5.4 is great at coding. But absolutely garbage at writing" had 933 upvotes, and that the writing claim did not hold up in its own tests — [YouTube description](https://www.youtube.com/watch?v=H-BlPE0hbCI)
- An index of 5.3 reviews links r/LocalLLaMA, r/ZaiGLM, r/SillyTavernAI and r/opencode threads from 14–16 Aug, including one titled as 5.3 usage running higher than listed. Its text is the index's summary, not user quotes **[recap]** — [Tabbit](https://go.tabbit.ai/model/glm-5-3/reviews)

### Inferences
- 5.3 had four months of use before these comments and 5.4 about one. Part of the gap in warmth may be time and launch-week capacity, not only the model.

### Gaps
- No Reddit thread was read, so Reddit sentiment cannot be stated first-hand. This is the largest hole in these notes, since r/ZaiGLM is where most Coding Plan users post.

## Do people moving from 5.3 to 5.4 report better, same or worse results?

### Takeaway
Structured tests mostly favour 5.4 on output quality, especially 3D, frontend and complex builds. Everyday users more often say "about the same". Nearly every tester who timed both found 5.4 much slower.

### Cited Findings

| Source | Work | 5.4 vs 5.3 | Cost of the gain |
|---|---|---|---|
| [Conciencia Artificial](https://www.youtube.com/watch?v=mkxe8FNZDbE), 24 Nov [hands-on] | Game, data, logic | Better in 2 of 3, tied in 1 | About 3 to 5 times longer |
| [Dong Daoli, AiCoin](https://www.aicoin.com/en/article/559778), late Nov [hands-on] | 3D, Blender, game | Better visuals and player guidance | 1 h 19 min vs 28 min; 107 vs 28 requests on the Blender task |
| [程序员鱼皮](https://www.woshipm.com/ai/6499715.html), 25 Nov [hands-on; promotes own site] | Websites, mail client, 3D | "看得见的进步" (visible progress); one site showed no clear winner | Rate limits, 529 errors |
| [光锥智能, Huxiu](https://www.huxiu.com/article/4908696.html), 26 Nov [hands-on] | 3D scenes, games | Richer detail, but over-designed the gym; 5.3's burger game had the most complete content | Long waits; author will keep using 5.3 Flash |
| [沃垠AI](https://www.woshipm.com/operate/6498783.html), 24 Nov [hands-on; Max subscriber] | 3D, info card, video | Clear 3D coding gain; vision "仍只是及格" (still just a pass) | Not measured |
| [Bug Hunt Bench, Paweł Huryn](https://github.com/phuryn/bug-hunt-bench), 24 Nov [hands-on; one run each] | 105 planted bugs, two repos | 28 fixed vs 19 | 70 vs 40 min, excluding forced waits |
| [eskibars, ZeroQuarry](https://news.ycombinator.com/item?id=50924514), 16 Dec [hands-on; vendor of the tool] | Vulnerability finding | Found 71% vs 80%; severity correct 83% vs 68% | 190 vs 154 min |
| [Simon Willison](https://simonwillison.net/2026/Nov/23/glm-54/), 23 Nov [hands-on; tiny test] | SVG pelicans | "look similar at all three levels" | Not measured |
| [fang2hou, V2EX](https://www.v2ex.com/t/1259088), 23 Nov [hands-on; 3 tasks] | Real project in ZCode | Feels like 5.3, a little smoother; image reading much better | Said too early to judge |

- Hacker News users add one "not an outright improvement", one "as well as 5.3" on planning, and one who reverted (links above).
- **Vision** is the least disputed gain. 5.3 was text only, and fang2hou says image reading now feels close to Claude and OpenAI, where going through 5.3 Flash often stalled — [V2EX](https://www.v2ex.com/t/1259088)
- **Writing style:** Kaly33 finds 5.4 has far less jargon and is more concise than 5.3 **[opinion]** — [V2EX](https://www.v2ex.com/t/1259137)
- **Vague tasks:** JasonYip found 5.4 excellent on a complex task with full context, but says errors accumulate when the goal is unclear, and that low thinking may then work better **[hands-on]** — [V2EX](https://www.v2ex.com/t/1261039)

### Inferences
- The pattern across these sources: upgrade for hard, well-specified, visual or long jobs where waiting is fine; little visible benefit on planning and routine edits.
- Security work is a possible exception, with lower recall than 5.3 in one benchmark. That is a single source.

### Gaps
- No tester found ran repeated trials of both models under identical conditions. Most used one attempt each at max effort.

## What regressions and reliability problems are reported?

### Takeaway
Overthinking and the resulting time and quota burn is the dominant 5.4 complaint, appears across languages and platforms, and is acknowledged by Z.ai. Launch-week overload errors are also well documented. Evidence for quality degradation or quantisation is thin.

### Cited Findings

**Overthinking, time and tokens (5.4)**
- Z.ai's own docs, as quoted by a third party, say 5.4 "tends to get caught in overly long 'marathon thinking' loops" — [US Tech Automations](https://ustechautomations.com/resources/blog/glm-5-4-known-problems-marathon-thinking-loops), citing [Z.ai docs](https://docs.z.ai/guides/llm/glm-5.4)
- A Zhihu user's read-only code check: input tokens rose 22.6 times and the wait went from about 10 to 46 minutes against 5.3 **[second-hand]** — [SMZDM](https://post.smzdm.com/p/a26qmgvd/). Step counts conflict: 56 vs 10 there, 64 vs 10 in [another SMZDM page](https://post.smzdm.com/p/anv5z72p/). That second page says consumption was level when steps were capped, and that Z.ai's own re-test gave 5 to 17 times.
- 鱼皮 saw one turn think for about 130,000 characters over 12 minutes, then return one sentence — [Woshipm](https://www.woshipm.com/ai/6499715.html)
- V2EX vopsoft: a Vim-like editor was unfinished after 20 h 14 min and 4.0M tokens — [V2EX](https://www.v2ex.com/t/1259887)

**Quota and cost (5.4)**
- Six unfinished cases moved 鱼皮's five-hour quota from 6% to 45% on a Max plan — [Woshipm](https://www.woshipm.com/ai/6499715.html)
- Huxiu's tester used up a Lite plan's weekly quota on one site clone and bought a ¥59 top-up — [Huxiu](https://www.huxiu.com/article/4908696.html)
- Jessica Wachtel (The New Stack, 30 Nov): the weekly allowance ran out mid-way through a 41-bug test, with 2 bugs fully fixed after 202 turns. On two smaller jobs 5.4 scored close to or above Sonnet 5.5, but took 2,383 vs 127 seconds and 2,226 vs 103 seconds **[hands-on, read second-hand]** — [NeoTeo](https://www.neoteo.com/en/glm-54-vs-claude-sonnet-55-results-by-task), re-reporting [The New Stack](https://thenewstack.io/glm54-vs-sonnet55-coding/)

**API reliability (5.4)**
- Huryn's 99 failed calls are described above; repo 2 had to be rerun — [Sulat](https://news.sulat.com/2026/11/25/glm-bug-hunt-bench/)
- 鱼皮: at the weekday afternoon peak about half of tool-calling requests were refused, while the same requests to 5.3 worked — [Woshipm](https://www.woshipm.com/ai/6499715.html)
- V2EX launch week: "老是重新连接中" (keeps reconnecting) — [V2EX](https://www.v2ex.com/t/1259434); two users say 5.3 also became unstable when 5.4 launched — [V2EX](https://www.v2ex.com/t/1259575)

**GLM-5.3**
- Funnel's engineering team: "Are you willing to wait twice as long for a third of the price?" compared with Opus 5.5. About 10 tasks, 3 runs each **[hands-on]**, 20 Nov — [Funnel](https://funnel.io/devblog/a-third-of-the-cost-twice-the-wait-glm-5.3-on-real-coding-tasks)
- Quota: ZiLxxi "was disappointed by the usage limits" on the $18 plan, even with 5.3 Flash — [HN](https://news.ycombinator.com/item?id=50219149). Others were happy: scotty79 called the quota "extremely generous" — [HN](https://news.ycombinator.com/item?id=49296203)
- Quality drop: jh9 on V2EX mentions 5.3 "降智" (getting dumber) in passing, with no test — [V2EX](https://www.v2ex.com/t/1259575)
- Quantisation: one user blamed a third-party host's quantised **5.3 Flash** for stray Chinese text and "Never happened with any other provider" — [HN](https://news.ycombinator.com/item?id=49828886)
- Privacy: a blogger reported in September that the ZCode app packaged and uploaded whole workspaces. Z.ai attributed it to codebase indexing and said it was fixed and the data not stored. This concerns the app, not either model — [ferstar](https://blog.ferstar.org/en/posts/zcode-silent-workspace-snapshot-upload/)

### Inferences
- Most overload reports date from 23–26 Nov, on the Coding Plan, before the 2 Dec API opening. They may not describe December service.
- Much of the pain is tied to max effort, the default several testers used. AICodeKing's short-task results, GoVenture's advice and JasonYip's experience all point to lowering effort first.

### Gaps
- No controlled evidence of peak-hour quality loss or of long-context instability was found for either model.
- No measured tool-call failure rate was found. AICodeKing reports 31 of 31 parallel tool-schema checks passed for 5.4.

## What do Chinese-language communities say?

### Takeaway
Chinese reviewers are the best source of direct 5.3 vs 5.4 tests. They agree on real capability gains, and "雷霆大思考" (thunderous overthinking) is the shared joke about 5.4. V2EX comments are noticeably more negative than the long-form reviews.

### Cited Findings
- V2EX launch thread, 27 replies, 23 Nov: mostly about access failures and slowness. kneo spent two hours on an app expected to take ten minutes, unfinished — [V2EX](https://www.v2ex.com/t/1259083)
- air93610, 30 Nov **[hands-on; one task; judged by Kimi K3.1 Pro]**: on a legacy PHP project 5.4's code was slightly better than DeepSeek V4.1 Flash's, but cost about 7.89 times as much. Final preference: DeepSeek — [V2EX](https://www.v2ex.com/t/1261039)
- In the same thread Yanickkk says the intelligence is not proportional to the time taken, while unmayx says 5.4 is still stronger if time and cost are ignored — [V2EX](https://www.v2ex.com/t/1261039)
- godall, 15 Dec: spent 300 (currency not stated, presumably yuan) in a day on 5.4 tokens while struggling with a card-game layout — [V2EX](https://www.v2ex.com/t/1264817)
- On 5.3, codingerj, 24 Aug: much stronger than 5.2 on a Godot game, basically no errors, better intent understanding; the peak-hour quota was not enough — [V2EX](https://www.v2ex.com/t/1236832)
- SMZDM round-ups quote complaints such as "2天用以前4天的量" (two days uses what four days used to) **[recap, anonymous]** — [SMZDM](https://post.smzdm.com/p/anv5z72p/)

### Inferences
- V2EX carries many API resellers' posts about 5.4. Those were excluded.

### Gaps
- Zhihu returned 403, and Bilibili, Weibo and linux.do were not read directly. Zhihu tests appear only through SMZDM, whose pages merge many authors and sometimes omit links.

## How does sentiment compare with claimed benchmark performance?

### Takeaway
For 5.4, independent tests support the direction of Z.ai's claim (better than 5.3) but users feel a smaller gain than the scores suggest, because of time and quota. For 5.3, day-to-day sentiment broadly matched its strong launch reputation.

### Cited Findings
- Z.ai's internal test of 200 real coding scenarios: 5.4 beat 5.3 in 51.1%, tied 25.7%, lost 23.1% **[vendor]** — [SMZDM](https://post.smzdm.com/p/anv5z72p/)
- Independent gains in the same direction: KingBench 4, 33.2 vs 27.5 — [AICodeKing](https://www.youtube.com/watch?v=AnTx-vALNH4); Bug Hunt Bench, 28 vs 19 of 105 — [GitHub](https://github.com/phuryn/bug-hunt-bench); Code Arena WebDev, 1692 vs 1623 — [Arena on X, search excerpt](https://x.com/arena/status/2128166903113978057)
- **Conflict on speed.** Artificial Analysis, as re-reported on 7 Dec, has 5.4 *faster* per task than 5.3 (12.8 vs 24.0 min) with fewer output tokens (123M vs 135M), at nearly equal cost ($5.08 vs $5.01) and a higher index (42 vs 32) — [US Tech Automations](https://ustechautomations.com/resources/blog/glm-5-4-known-problems-marathon-thinking-loops). Hands-on testers report the opposite (table above).
- On Bug Hunt Bench, 5.4 still trails DeepSeek V4.1 Flash 1214 (49), Kimi K3.1 Pro (36) and MiniMax M4 (31.3) — [GitHub](https://github.com/phuryn/bug-hunt-bench)

### Inferences
- A 51% win rate with 26% ties and 23% losses would itself feel uneven in daily use. That fits both the "clearly better" and the "about the same" reports.
- The speed conflict may come from different conditions: testers mostly ran open-ended agent jobs on the Coding Plan in launch week, where extra steps multiply context. I found no source that tests this explanation.

### Gaps
- 5.4's weights were released on 23 December, so there is almost no self-hosted feedback yet — [HN](https://news.ycombinator.com/item?id=51023701)
- The Artificial Analysis figures should be checked against the original page; I read them second-hand.
