# DeepSeek Flash 1214 short: on-screen directions

`script.txt` holds only the spoken words. It is about 165 words, roughly 60 to 65 seconds at a brisk Shorts pace. If a take runs long, cut "One early user put it simply:" down to the quote alone. This file says what goes on screen for each line, and why each beat is there.

Full research: `research_notes/DeepSeek Flash 1214 claims and reception/`. The numbers in the table below were checked again on 2026-12-15 against breakingvibe.dev, Kingy AI and the Hacker News threads.

## Story shape

One thread only: **the promise was "less effort", and the measured effort went up.** The benchmark-score jump (39.2 to 61.1), the Huawei chips, the US federal orders and the "benchmaxxing" debate were left out on purpose. Each is a separate story, and in 60 seconds a second thread costs the first one its clarity.

| Technique | Where |
|---|---|
| **Hook with a gap:** a promise, then a hint that someone checked it. The viewer stays to hear the result. | Line 1 |
| **Plant and payoff:** "Same price" is planted in the setup and paid off as "Same price per token. Not the same bill." | Beats 2 and 7 |
| **Concrete before/after:** 2 rows a viewer can compare at a glance (minutes, steps). No percentages. | Beat 3 |
| **Rehook at the midpoint:** the first loop closes ("more than twice as long"), and "here's the twist" opens a second one before attention drops. | Beats 4 and 5 |
| **A human voice:** one real user quote breaks up the numbers. | Beat 6 |
| **Reframe in 2 words:** "not faster, more stubborn". It is short enough to repeat in the comments. | Beat 7 |
| **Takeaway plus a question:** a rule the viewer keeps, then a question they can answer in the comments. | Beat 8 |

Numbers on screen use the same digits as the narration.

## Beat by beat

| # | Narration | On screen | Visual / proof |
|---|---|---|---|
| 1 | DeepSeek's new model promises "less effort". Then someone timed it. | **"More autonomy. Less effort."**, then a stopwatch starts | Presenter to camera. Proof: DeepSeek news post title "DeepSeek-V4.1-Flash-1214: More Autonomy, Less Effort" ([news](https://api-docs.deepseek.com/news/news261214/)), or the launch post on X |
| 2 | DeepSeek just upgraded its Flash model to version 1214. Same price. The pitch: it runs several tools at once, so agent jobs finish faster. | **V4.1 Flash 1214**, **Same price**, then 3 tool icons firing at once | Changelog line "The API calling method and pricing remain unchanged." ([changelog](https://api-docs.deepseek.com/updates/)). Parallel tool calls: same changelog or the [zh news](https://api-docs.deepseek.com/zh-cn/news/news261214) line on end-to-end time |
| 3 | So an independent leaderboard ran both versions on the same coding test. The old one: 18 minutes, 220 steps. The new one: 43 minutes, 312 steps. | 2 rows: **1017 · 18 min · 220 steps** and **1214 · 43 min · 312 steps** | Screenshot of rows #7 and #8 on [breakingvibe.dev](https://breakingvibe.dev/), with the Duration and Agent Steps columns highlighted. Small text: "high effort, 1 run" |
| 4 | Less effort? It took more than twice as long. | **2.3x longer** | Stopwatch graphic, or the slogan card struck through |
| 5 | But here's the twist. It still scored higher. Another tester saw the same on desktop tasks: slower, but 20 passes out of 24, against 17. | **127.5 vs 123.5**, then **20 of 24 vs 17 of 24** | Same breakingvibe rows, Total column highlighted. Then the [Kingy AI](https://kingy.ai/blog/deepseek-v4-1-flash-1214-benchmarks/) headline "DeepSeek V4.1 Flash 1214 passed more desktop tests but took longer." and its line "Flash 1214 passed 20 of 24 simulated desktop trials. October's Flash 1017 passed 17." |
| 6 | One early user put it simply: "It just gets confused less. Period." | Quote card, exact wording, username adamisnotroman | Hacker News, "DeepSeek v4.1 Flash 1214 after an hour of use" ([HN 50890044](https://news.ycombinator.com/item?id=50890044)) |
| 7 | So in these tests, it wasn't faster. It was more stubborn. And stubborn costs money. On that leaderboard, it produced more than twice the tokens. Same price per token. Not the same bill. | **Not faster. More stubborn.**, then **219,351 → 490,352 tokens**, then **Same price per token ≠ same bill** | breakingvibe model pages: Output Tokens [1214](https://breakingvibe.dev/model/deepseek-v4.1-flash-1214-high/) 490,352 and [1017](https://breakingvibe.dev/model/deepseek-v4.1-flash-1017-high/) 219,351. DeepSeek [pricing page](https://api-docs.deepseek.com/quick_start/pricing) for the unchanged price |
| 8 | So don't ask how fast a model is. Ask what a finished task costs. Would you pay more for a model that gives up less? Subscribe for more. | **Cost per finished task** | Presenter to camera, close |

## Checks before recording

- **Beat 3: one run, one benchmark.** breakingvibe shows 9 verified runs for 9 models, so each model was probably run once. It does not name the harness or provider. Keep "high effort, 1 run" visible and don't call it proof that 1214 is slower everywhere.
- **Beat 5: no statistically clear difference.** Kingy says "None showed a statistically clear difference in pass rate." The narration only reports the counts (20 vs 17). Don't add "proves it fails less". Kingy ran 1214 through OpenRouter on Relace FP4, and its times "include provider delays".
- **Beat 6: use only the adamisnotroman quote.** It is from a 1214 thread. Do not use the popular "tenacity" quote (qlte): the comment it sits in is about Flash 1017.
- **Beat 7: say "in these tests".** DeepSeek's own chart says 1214 is faster on Terminal-Bench 4.1 (about 1 hour vs 1.46 hours), and one playground measured faster token output. The narration limits "wasn't faster" to the 2 independent tests on purpose.
- **Price:** use only "same price", from DeepSeek's changelog. Hacker News and OrcaRouter disagree with it, and with each other ("half the price" vs "2x the price"), because of discount windows.
- **No day words.** The script says "just", not "yesterday", so it still works if the video goes out a few days later.

## Alternative hooks (if line 1 tests weak)

1. "Its slogan is 'less effort'. On the first independent test, it took 312 steps to do a 220-step job."
2. "DeepSeek's upgrade costs the same per token. On its first independent test, it used more than twice the tokens."

The second one leads with cost, which fits the channel's angle, but it gives the ending away in the first line.
