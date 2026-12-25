# Visuals review: evidence, footage and graphics (project 99, DeepSeek4.1Flash)

Reviewed on 15 December 2026 by the vision-visuals skill. This is the first pass: the project had no claims, marks or graphics, and GLM suggestions were off. A fact-checker and a producer subagent each critiqued the draft. These notes are for whoever does the next pass on this project, a person or a model. Each item carries its own hint or note in the app. The working files are `visuals/draft.json`, `visuals/drops.json` (empty: nothing existed to drop) and `visuals/preview.json`.

The source notes are `directions.md` (beat by beat, with URLs) and `research_notes/DeepSeek Flash 1214 claims and reception/`. This folder has no `notes.md`.

## The idea behind the mix

A 67-second Short with one thread: **DeepSeek promised "less effort", and an independent clock says it took more.** The viewer should see the promise on DeepSeek's own pages, then the independent numbers on the real leaderboard and blog, with the highlight following the voice.

- **Evidence** sits on every number and quote: the news title, the changelog's "pricing remain unchanged", the two leaderboard rows, Kingy AI's desktop test, the Hacker News comment and the output tokens.
- **One recurring card** (the race card, 1017 vs 1214) explains, and changes state 5 times. Its header is a cut-out of DeepSeek's real title, so the struck slogan is their words, not ours.
- **Footage** shows the 2 things named that are not proof lines: DeepSeek's own speed chart (the claim under test) and the breakingvibe.dev leaderboard page.
- **The presenter** has the hook, the twist, the turn ("So in these tests, it wasn't faster."), "So don't ask how fast a model is." and the closing question. The presenter is not on screen from 4.0 s to 27.6 s: that stretch is the proof, and every shot there runs 2 to 5 s.

### Recurring motifs
1. **The race card, 1017 vs 1214** (one style throughout):
   - g_twice: a timer race. 2 clocks start; 1017 stops at 18:42 while 1214 runs on to 43:16. The header "More Autonomy, Less Effort" gets a "?", then a strike, and the stamp reads "2.3x longer".
   - g_score: one change only. A Score column slides in (127.5 vs 123.5 out of 135), and the "2.3x" stamp stays, dimmed.
   - g_stubborn: the struck slogan is replaced by "More stubborn.", and a $ meter starts on "costs money".
   - g_bill: a cut-out of the changelog line "pricing remain unchanged", then "Price per token: =" and "Bill: ≠", with an output-token bar 2.24x as tall.
   - g_final: the header changes one last time to "Cost per finished task".
   - g_tools (parallel tool lanes) uses the same style, so the card's first state reads as one design.

## Choices worth knowing

- **Hook on the presenter.** The face carries the whole first line (0 to 4 s). The slogan proof arrives at 4 s, as piece 1 of e_update: the news title "DeepSeek-V4.1-Flash-1214: More Autonomy, Less Effort" proves both "version 1214" and the slogan. Piece 2 is the changelog's pricing line, for "Same price.".
- **A split on the pitch.** e_pitch and g_tools share "The pitch: it runs several tools at once," for 3.2 s: DeepSeek's sentence above, the tool lanes below.
- **A chart zoom.** f_chart frames DeepSeek's own wall-clock chart on "so agent jobs finish faster." (2 s). It is the only chart in the video, and it sets up the independent clock that follows. A real chart reads faster than a retyped claim. If it will not read in 2 s, the note falls back to DeepSeek's launch demo.
- **Page to highlight.** f_board scrolls the breakingvibe.dev leaderboard, then cuts to the same page with the 1017 row lit (e_race_old). It scrolls to the 1214 row (e_race_new, a same-page pair), so the highlight follows "The old one… The new one…". Both rows also light Total, which is the proof for "It still scored higher." (g_score says so in its source line).
- **A same-page scroll.** e_kingy1 (the desktop median times, 61.3 s vs 12.2 s) scrolls to e_kingy2 (20 of 24 vs 17). The producer proposed a dot-tally split on e_kingy2. I kept the scroll: it looks like someone really reading, and the race card already carries 4 states.
- **"Not the same bill" has no evidence claim.** No source proves those words, so g_bill reuses the real changelog line as a cut-out instead. The bar is labelled "output tokens × same price": only output tokens are known, and input tokens also bill.
- **Order:** every card and capture shows 1017 first, then 1214, so the bigger number always lands last.
- **Kept warnings** (all deliberate):
  - `split_screen` on e_pitch/g_tools.
  - `scroll_pair`: e_race_old/e_race_new and e_kingy1/e_kingy2 scroll, as intended. e_update/e_pitch and e_kingy2/e_quote cut, which is right because they are different documents. The research later found that c3 and c4 come from 2 model pages, so that pair cuts too.
  - `footage_hidden`, 6 times: the chart-lead marks f3 to f8 wait under their claims' evidence. This is expected (see "Chart leads").

## Decisions on existing items
None: the project had no claims, marks, proposals or graphic suggestions.

Added by this pass, with the app's ids (applied 15 December 2026):

| Draft id | App id | Words |
|---|---|---|
| e_update | c1 | "DeepSeek just upgraded its Flash model…" |
| e_pitch | c2 | "The pitch: it runs several tools at once," |
| e_race_old | c3 | "The old one: 18 minutes, 220 steps." |
| e_race_new | c4 | "The new one: 43 minutes, 312 steps." |
| e_kingy1 | c5 | "Another tester saw the same on desktop tasks: slower," |
| e_kingy2 | c6 | "but 20 passes out of 24, against 17." |
| e_quote | c7 | "One early user put it simply: …" |
| e_tokens | c8 | "On that leaderboard, it produced more than twice the tokens." |
| f_chart | f1 | "so agent jobs finish faster." |
| f_board | f2 | "So an independent leaderboard ran both versions…" |
| g_tools | g1 | "The pitch: it runs several tools at once," |
| g_twice | g2 | "Less effort? It took more than twice as long." |
| g_score | g3 | "It still scored higher." |
| g_stubborn | g4 | "It was more stubborn. And stubborn costs money." |
| g_bill | g5 | "Same price per token. Not the same bill." |
| g_final | g6 | "Ask what a finished task costs." |

Changed after critique:
- e_slogan was dropped, because the hook went to the presenter. Its proof is now e_update's first piece.
- e_race became 2 claims.
- g_stubborn was extended over "And stubborn costs money.".
- g_final and f_chart were added.
- e_pitch was cut to its first half.
- Every hint gained the fact-checker's wrong-row guards.

## Beat map (story order, estimated at 2.5 words/s)
| Time | Words (start) | Track | What the viewer sees |
|---|---|---|---|
| 0.0–4.0 | "DeepSeek's new model promises…" | Presenter | Hook, with the gap "Then someone timed it." |
| 4.0–8.4 | "DeepSeek just upgraded its Flash model…" | Evidence e_update | News title "More Autonomy, Less Effort", then the changelog's "pricing remain unchanged" |
| 8.4–11.6 | "The pitch: it runs several tools at once," | Evidence e_pitch + graphic g_tools | Split: DeepSeek's parallel-tool sentence, with the tool lanes below |
| 11.6–13.6 | "so agent jobs finish faster." | Footage f_chart | DeepSeek's wall-clock chart, outlined on the 1017 and 1214 points |
| 13.6–18.4 | "So an independent leaderboard ran…" | Footage f_board | breakingvibe.dev, scrolling to the DeepSeek rows |
| 18.4–21.2 | "The old one: 18 minutes, 220 steps." | Evidence e_race_old | 1017 row lit: 18m42s, 220, 123.5 |
| 21.2–24.0 | "The new one: 43 minutes, 312 steps." | Evidence e_race_new | The scroll lands on the 1214 row: 43m16s, 312, 127.5 |
| 24.0–27.6 | "Less effort? It took more than twice as long." | Graphic g_twice | Timer race; slogan struck, "2.3x longer" |
| 27.6–29.2 | "But here's the twist." | Presenter | Rehook |
| 29.2–30.8 | "It still scored higher." | Graphic g_score | Score column slides in, 127.5 with a tick |
| 30.8–34.4 | "Another tester saw the same…" | Evidence e_kingy1 | Kingy AI, desktop median times |
| 34.4–37.6 | "but 20 passes out of 24, against 17." | Evidence e_kingy2 | Same page, scrolls to 20 of 24 vs 17 |
| 37.6–42.4 | "One early user put it simply:…" | Evidence e_quote | adamisnotroman's HN comment, tight crop |
| 42.4–45.2 | "So in these tests, it wasn't faster." | Presenter | The turn |
| 45.2–48.4 | "It was more stubborn. And stubborn costs money." | Graphic g_stubborn | "More stubborn." replaces the slogan; $ meter starts |
| 48.4–52.4 | "On that leaderboard, it produced…" | Evidence e_tokens | Output tokens 219,351, then 490,352 |
| 52.4–55.6 | "Same price per token. Not the same bill." | Graphic g_bill | Changelog cut-out, price "=", bill "≠" |
| 55.6–58.8 | "So don't ask how fast a model is." | Presenter | Takeaway, part 1 |
| 58.8–61.2 | "Ask what a finished task costs." | Graphic g_final | "Cost per finished task" |
| 61.2–66.8 | "Would you pay more…" | Presenter | Question, then subscribe |

## Coverage
167 words, about 67 s (estimated):

| Layer | Words | Seconds |
|---|---|---|
| Evidence | 72 | 28.8 |
| Footage | 17 | 6.8 |
| Graphics | 43 | 17.2 |
| Presenter | 43 | 17.2 |
| Sound bites | 0 | 0 |

The presenter has 26% of the time.

## Open points
- **For the owner (the script):**
  - **"Less effort?"** The fact-checker notes that the slogan may mean less effort for the user, or a lower reasoning-effort setting, not less time. DeepSeek's own chart has 1214 at Low effort matching 1017 at Max. DeepSeek's clear claim about time is the pitch, "jobs finish faster", which f_chart now shows. Saying "Faster? It took more than twice as long." would be harder to dispute. Your call.
  - **"wasn't faster"** holds for the 2 tests cited. The same Kingy page shows parallel-tool medians of 6.67 s vs 6.97 s, where 1214 is not slower. "In these tests" covers this; keep it.
  - **The fallback in directions.md** (cut "One early user put it simply:" if the take runs long) would leave e_quote's words missing from the script. Re-anchor e_quote to the quote alone if you make that cut.
- **Owner uploads:** none needed.
- **Re-check on capture day:** breakingvibe.dev is a live leaderboard. Its rows (18m42s / 220 / 123.5 and 43m16s / 312 / 127.5) and the output tokens may change. The hints ask the researcher to report any change. The fallback is the table posted in HN 50890044.
- **Unchecked against the research notes:** these come from directions.md only (re-checked 2026-12-15): the "high" effort rows, the model-page URLs, the 490,352 and 219,351 output tokens, and Kingy's exact headline. The hints ask for word-for-word captures.
- **Caveats the graphics carry:**
  - g_twice: "breakingvibe.dev, high, launch-day run". The run count is not stated on the page, per the notes.
  - g_bill: output tokens only, no dollar totals.
- **Unproven on purpose:** "more stubborn" and "gives up less" are the presenter's reading, delivered as opinion.

## Chart leads
The evidence research handed up 7 chart leads. One (c4 l2, the leaderboard's scatter chart) was skipped because its words overlap another lead. The other 6 became footage marks f3 to f8, which were researched in footage round r2 and checked.

Each one is hidden under its claim's evidence. To show the chart, reject the claim's pieces in the evidence review or set "no proof on screen". To keep the text, accept the pieces.

| Mark | Claim | Chart | Captured | To show the chart |
|---|---|---|---|---|
| f3 | c2 "The pitch: it runs several tools at once," | DeepSeek's wall-clock chart, the DeepSWE v1.1 panel only | Yes, after a retry (the server timed out the first time). Passed | Not useful as is: f3 also sits under graphic g1. **Keep c2.** f1, the Terminal-Bench panel, already shows the speed chart on the next words |
| f4 | c3 "The old one: 18 minutes, 220 steps." | breakingvibe model page for 1017: 123.5/135, DURATION 18m 42s, AGENT STEPS 220 | Yes. Passed | It is the same page as c3 without the highlight. **Keep c3.** |
| f5 | c4 "The new one: 43 minutes, 312 steps." | p1 is the compare cards; p2 is the 1214 model page (43m 16s, 312) | Yes. Passed | **Keep c4.** If you ever use f5, choose p2: it matches f4's layout and p1's figures are small |
| f6 | c5 "…on desktop tasks: slower," | Kingy's median-time panel (61.3 s vs 12.2 s) is beyond the capture limit, so this is the sentence with the median times | Yes, as text after a redo. Passed | Same text as c5's e1. **Keep c5.** |
| f7 | c6 "but 20 passes out of 24, against 17." | p2 is Kingy's real bar chart "Three more passes, longer waits", 20/24 vs 17/24, large and clear | Yes. Passed (p2; p1 is text) | **Consider showing the chart:** reject c6's piece, then keep f7 p2 and drop p1. A bar chart reads faster than a sentence, and it breaks up the 3 text captures in a row (c5, c6, c7). The cost is the c5 to c6 scroll. My recommendation: **show the chart** |
| f8 | c8 "On that leaderboard, it produced more than twice the tokens." | breakingvibe compare page, both model cards: 219,351 tok vs 490,352 tok, model names large | Yes. Passed | It is the same page as c8, unhighlighted. **Keep c8.** The highlight points at the small "tok" figures, which the bigger scores would otherwise outshine |

## Research results

### Evidence: round r1, import 2 (after 1 redo)
| Layer | Found | Partial | Not found | Contradicted | Blocked |
|---|---|---|---|---|---|
| Evidence (8 claims, 14 pieces) | 8 | 0 | 0 | 0 | 0 |

The checker subagents passed every claim after the redo. What each piece shows:
- **c1:** 2 pieces:
  - e1 is DeepSeek's news title "DeepSeek-V4.1-Flash-1214: More Autonomy, Less Effort".
  - e2 is the changelog: "The new model is now live across Web, App & API. The API calling method and pricing remain unchanged". The quote starts one sentence early, so it can only match the 2026-12-14 entry; "Date: 2026-12-14" is in frame. The import's "claim says 1214" warning on e2 is expected: the sentence sits under the 1214 entry heading.
- **c2:** DeepSeek's own English news post: "…dramatically reduces end-to-end task time through parallel tool calls at comparable output lengths."
- **c3 and c4:** the leaderboard table scrolls sideways off a portrait screen, so the rows could not be captured. Each comes instead from its own breakingvibe.dev model page:
  - c3 is /model/deepseek-v4.1-flash-1017-high/: 123.5 / 135, 18m 42s, 220.
  - c4 is /model/deepseek-v4.1-flash-1214-high/: 127.5 / 135, 43m 16s, 312.

  Each has 2 pieces: the name with "effort: high", and the number block. **They cut, not scroll** (2 URLs), and the pieces are built the same way, so the cut matches. The import's "claim says 18 / 43" warnings come from rounding (18m 42s, 43m 16s).
- **c5:** 2 pieces from Kingy AI. e2 is the headline "…passed more desktop tests but took longer", with the Kingy logo and "Published December 14, 2026". e1 is the desktop median times: 12.2 s for 1017, 61.3 s for 1214. There is a strip from the headline down to the times.
- **c6:** the same Kingy page: "Flash 1214 passed 20 of 24 simulated desktop trials. October's Flash 1017 passed 17." The checker confirmed it is the desktop line, not the parallel-tool line (which also has 17).
- **c7:** 2 pieces from HN 50890044. e1 is exactly "It just gets confused less. Period." by adamisnotroman. e2 is the thread title "DeepSeek v4.1 Flash 1214 after an hour of use" with "185 points by adamisnotroman".
- **c8:** the breakingvibe compare page (1017 high vs 1214 high). e1 is "219,351 tok" under "DeepSeek V4.1 Flash (1017)", and e2 is "490,352 tok" under "(1214)". On screen the label is "tok". The page's text confirms these are the Output Tokens row. No input tokens or cost are shown anywhere.

Points for the owner's evidence review:
- **c7 crop:** 2 lines above the quote, the same comment says "DeepSeek reports roughly the same total output token count as the previous model". That is DeepSeek's own claim, which the leaderboard contradicts (c8, 2.24x), so it is not an error. A viewer who pauses will see it.
- **c3/c4 scroll:** the same-page scroll planned for the 2 leaderboard rows will be a cut.
- **c2:** the 2026-12-14 changelog entry has a more literal line: "the new model uses parallel tool calls to significantly reduce the number of waits for tool results". That is an alternative if the news-post sentence reads long in the split.

### Footage: round r1 (2 marks, f1 redone once), then round r2 (the chart leads)
- **f1:** DeepSeek's wall-clock chart, redone to frame the Terminal-Bench 4.1 panel only. The two-panel chart was 2.2:1 and filled a quarter of the frame; this framing fills the width and about 46% of the height. The 1214 Max point (about 0.97 h, 61) and the 1017 Max point (about 1.46 h, 39) are easy to tell apart. **Edit note:** the chart's legend and tick labels are too small on a phone, so label or outline the two Max points "1214" and "1017" in the edit.
- **f2:** the breakingvibe.dev home page, then the Model Rankings table with rows #7 (1214, high) and #8 (1017, high). Only the Rank and Model columns fit in portrait, which is fine for this line.
- Round r2 has all 8 marks. f1 and f2 had to be included because round r1 was not yet reviewed. The session repeated their checked captures with the same settings, and the checker confirmed they match.

| Layer | Found | Partial | Not found | Contradicted | Blocked |
|---|---|---|---|---|---|
| Footage, round r2 import 2 (8 marks, 10 pieces) | 8 | 0 | 0 | 0 | 0 |

Redos: 1 in round r1 (f1), and 1 in round r2 (f3 was blocked by a 522 server timeout; f6 had too wide a highlight). All marks pass. **Review round r2** in the app: it is the newest round.

Edit notes (no research redo left; for capture day):
- **f1 and f3:** the chart legends and tick labels are too small on a phone, and both series are blue. Label the curves or the Max points "1214 (new)" and "1017 (old)" in the edit.
- **f3:** keep the zoom tight. Wider padding brings in the Terminal-Bench axis, plus table rows above and the caption below.
- **f6:** check in the preview that the camera goes straight to the highlight. If it scrolls down from the top of the page, the "What Happened Next?" box (a different test: 21 of 24, 6.67 s vs 6.97 s, where 1214 is faster) passes through the frame.

A note on the tooling: the stored `capture.focus_rects` read as left, top, width, height. The checker prompt in `reference.md` says left, top, right, bottom. The app accepts the boxes as they are, so probably only the reference's wording is wrong. Worth a look.
