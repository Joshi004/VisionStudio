# GLM-5.4 vs GLM-5.3: notes

`script.txt` holds only spoken words, about 1,420 of them. At the pace of your last 3 long videos (126 to 137 words a minute) that is 10 to 11 minutes. It is written as one person talking to another, so it leaves out the usual parts on purpose: no credentials, no "by the end of this video", no numbered lessons, no verdict section.

It uses existing results only. We ran no tests of our own, and the script says so early on.

Full research: `reports/GLM 5 3 vs GLM 5 4.md`. Raw notes: `research_notes/GLM 5 3 vs GLM 5 4/`.

## Before you record

1. **Watch the videos the script leans on, the lampshade one first** (7:41 to 15:09 of https://www.youtube.com/watch?v=u1nwAIvIfto). The research read titles and the creators' own descriptions, never the videos. The opening rests on the lampshade, and the description doesn't say whether that was a 3D model, a print or a picture, so the script only says "asked an AI for a lampshade". The others are Max Blade, NiceKate AI and Conciencia Artificial (the football league starts at 3:55 and could use one more clear detail).
2. **Change the lines that speak for you** if they aren't true for you: "I'd hire that person", "I'd take the 76", "for me that was it, no thanks", "I prefer that to a made-up answer".
3. **Check the time words**: "a few weeks ago", "late November" and "we've just added" suit a video out by mid-January 2027.

## How the story works

One habit runs through everything: this model keeps going back to check its own work.

1. The question: it's insanely good, so why won't people use it? Lampshade, then 20 hours and a bigger plan at 4 in the morning.
2. Why it's slow: it talks to itself, and its makers admit it.
3. The turn: the chicken. The same habit catches a mistake nobody asked it to look for.
4. Is it worth it: the bowling game yes, the football league no.
5. The puzzle: people say slower, the lab's numbers say faster. The lab doesn't use a stopwatch, so it depends on the job.
6. What to do: tell it when to stop, and turn it down for small jobs. The price of turning it down is that it makes more things up.
7. The answer comes from the person in the opening: "I'm just not ready to rely on it."

## Sources, claim by claim

Re-read at the source on 25 December 2026 unless marked otherwise.

- **Lampshade, cat phone, video title, "not ready to rely on it"**: y8y.systems, 27 Nov 2026, https://www.youtube.com/watch?v=u1nwAIvIfto. "It built my most impressive NekoPhone yet, but it also spent three hours and 37 minutes on a lampshade without delivering anything."
- **20 hours, 4 in the morning, $170, the coaster**: Max Blade, 24 Nov 2026, https://www.youtube.com/watch?v=AP6-geE7OoI. $80 for Pro plus $90.67 to upgrade. The coaster is their own joke.
- **Release dates**: GLM-5.4 on 23 Nov, GLM-5.3 about 14 Aug. From the 24 Dec notes, `official_sources.md`.
- **Every word goes through the middle twice**: 28 layers run twice, https://docs.z.ai/guides/llm/glm-5.4. This is not the same thing as the long thinking, and the script keeps them apart.
- **"The 2 of them write at the same speed"**: 98 tokens a second each on Z.ai's own service, Artificial Analysis, 24 Dec.
- **"Marathon thinking"**: Z.ai's launch post, https://z.ai/blog/glm-5.4, also in the guide above. The sentence goes on to say the long thinking "does consistently improve accuracy", which the script passes on.
- **"Thunderous thinking"** (雷霆大思考): Z.ai's Chinese guide, https://docs.bigmodel.cn/cn/guide/models/glm-5.4.
- **The chicken and the melon**: NiceKate AI, 23 Nov 2026, https://www.youtube.com/watch?v=URCzrs848D4, on the highest setting.
- **Bowling, football league, third job**: Conciencia Artificial, 24 Nov 2026, https://www.youtube.com/watch?v=mkxe8FNZDbE. 7/7 in 76:16 against 4/7 in 15:20; 8/8 in 14:05 against 8/8 in 3:30; 8/8 in 22:37 against 6/8 in 7:39. One try each, highest setting. "3 to 5 times more" is 3.4 to 4.7 times the output tokens.
- **15 against 24 minutes**: Artificial Analysis figures quoted by https://www.orcarouter.ai/blog/glm-5-4-aa-score-42 (15.1 against 23.6). Their own archived pages of 4 Dec say 15.8 against 24.0. **These are calculated, not timed**: output tokens per task divided by output speed. The new one wrote 79,400 tokens per task, the old one 119,000.
- **"The people who timed it themselves"**: the Spanish test, plus 70 against 40 minutes, 79 against 28, and 190 against 154 in 3 other tests (`user_reviews.md`).
- **The vague jobs comment**: JasonYip on V2EX, https://www.v2ex.com/t/1261039. The same person got a surprisingly good result from a full brief, but says that took surprisingly long too. So a clear brief is not a proven cure for the slowness, and the script doesn't claim it is.
- **The 3-minute limit**: AICodeKing, 22 Nov 2026, https://www.youtube.com/watch?v=AnTx-vALNH4 (affiliate link, early access). 25/25 in 66.5 seconds on low; high ran out of time as well as max.
- **39%, 12%, 36% and "over 50%"**: Artificial Analysis's AA-Omniscience test. Of the questions it doesn't get right, GLM-5.4 makes something up 11.9% of the time on max, 52.0% on high and 53.9% on low (live page, 25 Dec). GLM-5.3 is at 38.9% on max and 63.2% on low, so don't say the new one is worse on low. The 36% is from their X post of 4 Dec, seen as a search extract, and fits the live figures.
- **"Like a website or a game"**: people voting on web pages clearly prefer the new one, 1,692 against 1,620 on Arena's WebDev board (24 Dec; the page refused us on 25 Dec, so check it before showing it).
- **The Hacker News comment**: RussianCow, 4 Dec 2026, https://news.ycombinator.com/item?id=50754743. The script says it in simpler words. The real quote for the screen: "marginally smarter at the cost of way over-thinking some problems".
- **Prices**: the same on https://docs.z.ai/guides/overview/pricing, and Z.ai's monthly plan gives 1.5 times the quota for the new one. "Where we buy them" is Bitdeer on 24 Dec: $0.63 in and $1.98 out for GLM-5.3, $1.40 and $4.40 for GLM-5.4, so 2.2 times. The script doesn't name Bitdeer.

## Left out on purpose

The scoreboards, because they don't agree and reading them out kills the story: Artificial Analysis 32 to 42 (early December; the page now shows 37 on a newer version), Epoch 156.8 against 157.5, Vals Index 58.40% against 56.17%. They could sit on screen while you say which one you'd use.

If your looped layers video is public, you can add after "twice": "I made a whole video about that, so I won't repeat it here."

## On screen

- Open on a clock running to 3:37:00 beside an empty space.
- Show the real thing wherever the script quotes someone: the video title, Z.ai's sentence, the Spanish results list, the Hacker News comment.
- Bowling and football work best as the same simple picture twice, so only the numbers change.
- For turning it down: 1 dial. As it goes down, 12% climbs past 50%.

## Titles to try

- This AI Spent 3 Hours and 37 Minutes on a Lampshade
- Insanely Good. Doesn't Know When to Stop.

## If it needs to be shorter

Cut in this order: the Chinese forum comment, the third job, then the whole Artificial Analysis puzzle (2 paragraphs, about 1 minute; start the next one with "It really depends on the job you give it").

## What will go stale

Prices, the percentages, "I haven't tested it properly myself yet", and which GLM is the newest.

## Pronunciation

Conciencia Artificial ("kon-SYEN-syah ar-tee-fee-SYAL"), NiceKate ("nice Kate"), Z.ai ("Z dot A I").
