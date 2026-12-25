# Visuals review: evidence, footage and graphics (project 96, QwenUpgrade)

Reviewed on 12 December 2026, after GLM's first pass. These notes are for whoever (person or model) does the next pass on this project's evidence claims, footage marks or graphic suggestions. Each kept item already carries its own hint or note in the app. Dropped evidence and footage items say why in their hint or note. Dropped graphic proposals can't hold a note, so their reasons are below.

## The idea behind the mix

- **Evidence** goes on the exact words of a number or quote a sceptical viewer would check. It's a screenshot of the source.
- **Graphics** go on the sentence before or after that evidence. They explain the number (a comparison, a ranking, before and after) and carry a small source line.
- **Footage** introduces things the script names: Hugging Face pages, Artificial Analysis, the HN thread, GitHub issue #15, and the owner's own earlier videos.
- **The presenter** keeps the hooks, re-hooks, opinions and verdict lines: "The one it replaces.", "This time, nothing.", "Same name. 58% bigger.", "Qwen4 doesn't, yet.", "More concise than what?", "It changed the exam.", "Not how much the model knows…", "But a model trained for new jobs can lose old habits.", and the close.
- **A recurring "claims card"** (g7, g8, g14) holds the countdown together: 4 slots, slot 4 locked, then a recap with a verdict per claim.
- Coverage is about 145 words of evidence, 90 of footage and 270 of graphics, out of 865. The presenter has about 360, almost all of them hooks and opinions.

## Rules this pass followed (dropped since)

On 2026-12-14 the owner dropped these as rules: they are defaults the agent weighs per video, and the app no longer has the minimum lengths or the scene-cut split behind rules 3 and 4. They are kept here as the record of why this pass chose what it did. The current guidance is the `vision-visuals` skill (`tools/visuals-skill/`).

1. **Never put evidence and a graphic on the same words.** An overlay that meets evidence splits the screen 50/50. GLM's first pass did this 5 times (p3/c3+c4, p4/c5+c6, p5/c7–c9, p6/c11+c12, p7/c16).
2. **No two graphics back to back.** Put a presenter line, footage or evidence between them.
3. **A graphic must not cross a paragraph break.** A scene boundary would cut it into 2 short overlays. That's why the claims card covers only "Now, the launch made 4 headline claims. Let's test them." and the presenter says "Claim 1: …".
4. **A graphic needs about 8 or more words** (it lasts at least 3 s). A shorter one runs on into the next shot, and if that shot is evidence, the screen splits. **Footage needs about 5 or more words** (at least 2 s).
5. **No evidence from the same source back to back.** Merge it into one claim with 2 pieces, as with the issue #15 numbers (c24), or put a presenter line between (c1 and c21, both from the Qwen3.6 card).
6. Footage never shows on words that hold evidence or a graphic, so footage marks sit only on free words.
7. Hints and notes are capped at 300 characters. Name the page, the exact line to capture, the number of pieces and their order.

## Decisions on GLM's first pass

| Item | Decision | Why |
|---|---|---|
| c1, c2, c3, c5, c6, c7, c10, c11, c13, c17 | Kept, hint added | Each one is a number or label a viewer would question |
| c4 | Dropped | Folded into c3 (AA's verbosity chart shows the ranking). g9 explains it |
| c8, c9 | Dropped | g11 (51 tiles vs 12, only 2 shared) covers them. The cold open already shows score.png |
| c12 | Dropped | Folded into c11's Qwen3.6 piece. g13 explains "older, easier version" |
| c14, c15 | Dropped | Merged into owner claim c24 (2 pieces, same issue) |
| c16 | Dropped | p7 (now g16) shows the German and Turkish rates |
| f1, f2, f4, f5 | Kept, note rewritten | Each names a real page. f4 is the first mention of Artificial Analysis |
| f3 | Dropped | The card's warning is now evidence c21 |
| f6 | Dropped | 4 words was too short. Replaced by f10 over the whole sentence |
| p1 (g5), p7 (g16) | Kept, note added | No overlap with evidence |
| p2 | Dropped | "36B to 57B" is now evidence c20 (HF "Model size"). g6 covers only the download sizes |
| p3 | Dropped | Overlapped c3. g9 covers only the next sentence |
| p4 | Dropped | Overlapped the price evidence c5/c6. g10 is on "each word got about 6 times cheaper" |
| p5 | Dropped | Overlapped c7. g11 is on "Qwen4's launch reported 12. Only 2 tests appear on both." |
| p6 | Dropped | Overlapped c11. g13 is on the 44.9% sentence only |

Added by this review: evidence c18 to c24, footage f7 to f12, graphics g1 to g4, g6 to g15 and g17 to g19 (19 graphics in all).

## Beat map (story order)

| Words (start) | Track | What the viewer sees |
|---|---|---|
| "When Alibaba released" | Presenter | Hook |
| "its first open Qwen4 model" | Footage f1 | Qwen4 HF card or X launch post |
| "it showed 1 chart. 12 tests, 4 models." | Evidence c18 | score.png, legend without Qwen3.6 |
| "And the model you'd most want…" / "The one it replaces." | Presenter | Hook, re-hook |
| "Qwen3.6-35B-A3B, from April. … on paper." | Graphic g1 | 2 ID cards, 3 ticks |
| "When Qwen3.6 launched, Alibaba charted…" | Evidence c19 | Qwen3.6 card table with the Qwen3.5 column |
| "This time, nothing." / "So I put them side by side myself." | Presenter | |
| "what really changed, which claims hold up…" | Graphic g2 | 3-promise roadmap |
| "It's not on any chart… exactly 0." | Presenter | Plant |
| "CEO of Techsergy." | Footage f2 | Techsergy site |
| "Both models have 40 layers…" | Graphic g3 | Spec sheet |
| "We counted every parameter…" | Footage f7 | HF Files tabs |
| "The experts hold 32.2 billion…" | Graphic g4 | Digit match, "our count" |
| "which I covered in my architecture video:" | Footage f8 | Owner's project 94 video |
| "the token picker, the 4 streams…" | Graphic g5 | 4 additions |
| "That table takes the model from about 36 billion…" | Evidence c20 | HF "Model size", 2 pieces |
| "The full download grows from 72GB to 114GB." | Graphic g6 | Size bars, +58% |
| "Same name. 58% bigger." | Presenter | Re-hook |
| "Now, the launch made 4 headline claims…" | Graphic g7 | Claims card |
| "Claim 1: …" | Presenter | |
| "Qwen3.6 could already stretch to 1,010,000 tokens." | Evidence c1 | Qwen3.6 card |
| "What's new is the word 'native'…" | Presenter | |
| "which the old model card warned…" | Evidence c21 | YaRN warning |
| "Does it hold up… doesn't test long documents at all." | Presenter | |
| "Artificial Analysis's main long document test," | Footage f4 | AA site |
| "Qwen3.6 has a score, 71.7%." | Evidence c2 | AA-LCR |
| "Qwen4 doesn't, yet." | Presenter | Punchline |
| "Claim 2: native multimodal…" | Graphic g8 | Claims card, slot 2 |
| "better token efficiency… 'markedly more concise.'" | Evidence c22 | Qwen4 card, highlight 3 |
| "More concise than what? The card doesn't say." | Presenter | Re-hook |
| "Qwen4 writes about 205,000 tokens per task." | Evidence c3 | AA verbosity chart |
| "That's the most of all 19 models…" | Graphic g9 | Ranked bars, median line |
| "In fairness, it may think more cleanly." | Presenter | Fairness |
| "One Hacker News user wrote" | Footage f5 | HN thread title |
| "Qwen3.6 'chases its own tail.' …" | Evidence c23 | dofm's comment |
| "And the cost? On Alibaba's API," | Presenter | |
| "$2.25…" / "36 cents." | Evidence c5, c6 | Price pair |
| "So yes, tasks can cost a lot less." | Presenter | |
| "each word got about 6 times cheaper." | Graphic g10 | Price bars, 6x |
| "Which leaves claim 4, and the missing model." | Presenter | Re-hook |
| "Qwen3.6's launch reported about 50 scores:" | Evidence c7 | Long benchmark tables |
| "Qwen4's launch reported 12. Only 2…" | Graphic g11 | Tiles, 2 shared |
| "It changed the exam." / "almost the same student" | Presenter | Main insight |
| "Qwen3.6 scored 86.0. Qwen4, 86.9." | Evidence c10 | GPQA rows |
| "…reasoning about images, 75% and 76%." | Graphic g12 | Old-exam scoreboard |
| "Now give them the new exam…" | Presenter | Re-hook |
| "Artificial Analysis ran both. On tasks in a computer terminal," | Footage f9 | Terminal-Bench page |
| "Qwen4 scored 21.2%. Qwen3.6 scored 0." | Evidence c11 | AA Terminal-Bench 4.1 |
| "On an older, easier version… 44.9%." | Graphic g13 | TB 2.1 vs 4.1 |
| "5.2% for Qwen3.6, against 57.9%…" | Evidence c13 | AutomationBench |
| "That's claim 4… it holds up." | Graphic g14 | Claims card recap |
| "So that's what really changed… lose old habits." | Presenter | Thesis, turn |
| "On launch day… opened a bug report." | Footage f10 | Issue #15 header |
| "Qwen4 was slipping Chinese, Russian…" | Graphic g15 | Illustration of the leak |
| "In 5 to 11%… 0 times in 336." | Evidence c24 | Issue #15, 2 pieces |
| "Others added their own languages…" | Graphic g16 | German and Turkish rates |
| "Changing the engine, the compression…" | Footage f11 | Issue comments montage |
| "Everything points to the model itself…" | Presenter | |
| "Its label: 'enhancement.'" | Evidence c17 | Open badge, labels |
| "So, should you switch?…" | Presenter | |
| "Switch to Qwen4 if…" | Graphic g17 | Green verdict card |
| "The jump is real…" | Presenter | |
| "Stay on Qwen3.6 if…" | Graphic g18 | Blue verdict card |
| "There, the gap is small…" | Presenter | |
| "In my earlier videos, I built a list…" | Footage f12 | Owner's earlier videos |
| "The last one was… Compared with what?" | Graphic g19 | Checklist, 9th question |
| "When a launch leaves out…" to the end | Presenter | Close, comment prompt |

## Open points for the next pass

- **Re-check on capture day** (the hints say so): c2 (Qwen4 still has no AA-LCR score?) and c17 (issue #15 still open and labelled "enhancement"?). If either changed, the script line is wrong, not just the evidence.
- **f2 is short** ("CEO of Techsergy.", 3 words). It runs on over "We help companies…", which is fine. Widen it only if the footage gets dropped as too short.
- **g6** is about 7 words and may run about 0.3 s into "Same name. 58% bigger." That's over the presenter, so no split.
- **If the story is edited**, re-run the visuals preview (`GET /api/projects/{id}/visuals-preview`, or `/vision-visuals`) and read its errors and warnings.
- **Don't add AI B-roll back.** If a stretch looks bare once scenes exist, prefer one more footage mark (a named page) over B-roll.
