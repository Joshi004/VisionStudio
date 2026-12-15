# Visuals review: evidence, footage and graphics (project 98, Gema4VsQwen4)

Reviewed on 14 December 2026, after GLM's first pass. These notes are for whoever does the next pass on this project's evidence claims, footage marks or graphic suggestions, whether a person or a model.

Each kept item already carries its own hint or note in the app. Each dropped evidence claim or footage mark says why in its own hint or note. A dropped graphic proposal can't hold a note, so the reasons for those are below.

## The idea behind the mix

The video is a mystery: "31 became 4, and nobody retrained it." The visuals are built so the viewer can **see the clues**: real pages, real numbers and recurring cards that change as the answer arrives.

- **Evidence** goes on every number or quote a sceptical viewer would check. It's a screenshot of the source with the words highlighted.
- **Graphics** explain. Each one goes on the sentence next to its evidence, never on the same words, and carries a small source line. Where the number is our own (parameter count, VRAM, tokenizer), the graphic is the proof and says "our count", "our arithmetic" or "our test".
- **Footage** introduces things the script names:
  - Hugging Face pages, Artificial Analysis and the HF discussion
  - the UDHR and Arena
  - Google's launch video and a real Android phone
  - a real agent running in a terminal
  - the owner's own earlier videos (the architecture video, Kimi vs GLM and Qwen4 vs Qwen3.6)
- **The presenter** keeps the hooks, re-hooks, opinions and the close. These include the cold-open line, "How can both be true?", "It isn't intelligence. It's honesty.", "Same engine. Twice the luggage.", "0 results.", "6 times smarter? No.", "The exam changed.", "It's April against December.", "smart means doing", "Which one do you want writing to your customers?", "You don't run a scoreboard…", "just a number on the box", "Weights closed. API only.", "Give away the small model. Sell the big one.", "Smart at what?" and the ending.
- Coverage is about 315 words of evidence (24 claims), 263 of footage (19 marks) and 509 of graphics (27 suggestions), out of 1,725. The presenter has about 640, almost all of them hooks and opinions. That leaves very little room for AI B-roll.

### Recurring visual motifs (keep them one consistent style)

These cards come back and change, so the video feels designed, not assembled:

1. **The 31 → 4 score card:** g1 (cold open), then g12 (with versions "v4.0: 31 / v5: 4" and a "weights unchanged" padlock).
2. **The puzzle card:** g2 ("Same knowledge, different scores: ?"), then g15 (resolved, "answering" vs "doing").
3. **The roadmap tiles** (machine, job, locked third tile): g3. The tile style returns in the verdict cards g25 and g26.
4. **Two engines, then luggage:** g6 (the names suggest different engines), g7 (identical engines, 3.8B), g8 (the trailer, 57B / 114GB).
5. **The quiz vs job columns:** g10 (the v4.0 column), then g11 (v4.0 against v5).
6. **The 24GB card bar:** g18 (Gemma fits), then g19 (Qwen4 fills it).
7. **The series checklist:** g27 (9 questions, then an empty 10th slot).

## Rules this pass followed (dropped since)

On 2026-12-14 the owner dropped these as rules: they are defaults the agent weighs per video, and the app no longer has the minimum lengths or the scene-cut split behind rules 3 and 4. They are kept here as the record of why this pass chose what it did. The current guidance is the `vision-visuals` skill (`tools/visuals-skill/`).

1. **Never put evidence and a graphic on the same words.** That splits the screen 50/50. GLM's p1, p2 and p6 overlapped evidence.
2. **No two graphics back to back.** Put a presenter line, footage or evidence between them. The tightest gap is g18, then "Qwen4 promises 1 million tokens." (5 words of presenter), then g19.
3. **A graphic must not cross a paragraph break.** A scene boundary would cut it.
4. **Graphics need 8 or more words, and footage 5 or more.** GLM's f2, f4, f5 and f11 were 2 to 5 words, so they were widened into owner marks.
5. **No evidence from the same source twice in a row.** c9 and c10 were merged into c30. c5 and c6 became one claim with 2 pieces (c24).
6. **Footage only goes on free words.** GLM's f3, f6 and f10 sat on evidence, so they would never have shown.
7. **Hints and notes stay within 300 characters,** and each one names the page, the exact line, the number of pieces and their order.

## Decisions on GLM's first pass

| Item | Decision | Why |
|---|---|---|
| c1, c3, c4, c8, c11, c12, c13, c18, c19 | Kept, hint added | Each is a number, quote or event a viewer would question |
| c2 | Dropped | g1 (31 → 4) goes there. The 4 is proven later by c23 (AA Index chart) |
| c5, c6, c7, c15 | Dropped | Their words are no longer in the script. Replaced by c24, c25 + c26, and c32 |
| c9, c10 | Dropped | Merged into c30 (same AA page, both rates in one piece) |
| c14 | Dropped | Widened into c31, so the proof stays up for the whole sentence |
| c16 | Dropped | Our own measurement, so there's no outside source. g22 shows it as "our test" |
| c17 | Dropped | f9 shows the license page, and c18 (Google's own words) follows |
| f9 | Kept, note rewritten | Google's license page, 7 free words |
| f1, f2, f4, f5, f7, f8, f11 | Dropped | Too short, or only part of a sentence. Widened into f14, f15, f19, f20, f24, f26 and f28. f2's generic HQ photo is now 1 short piece before the HF search |
| f3, f6, f10 | Dropped | Their words hold evidence (c21, c11, c19) |
| p3 (g8), p4 (g9) | Kept, note added | No overlap. They became the luggage card and the 17 vs 12 tiles |
| p8 (g22) | Kept, **widened** | Now runs to "…Gemma's 2,094", so the exact token counts sit on the graphic (c16 dropped) |
| p1 | Dropped | Its first sentence is evidence c1. g1 covers only "Today, … scores 4." |
| p2 | Dropped | It overlapped c3. Replaced by g2, the puzzle card, on "Same knowledge. Completely different scores. How can both be true?" |
| p5, p7 | Dropped | Their words changed. The benchmark numbers are evidence c24, and the MCP Atlas/IFBench flip is g20 |
| p6 | Dropped | It overlapped c30. Replaced by g16, the two-students exam sheets, where the metaphor and the data become one picture |

Added by this review:
- Evidence: c20 to c34
- Footage: f12 to f29
- Graphics: all 27 suggestions g1 to g27, 3 of which came from GLM (p3, p4 and p8)

## Beat map (story order)

| Words (start) | Track | What the viewer sees |
|---|---|---|
| "This AI model lost almost 90%…" | Presenter | Hook |
| "an independent referee tested … gave it 31." | Evidence c1 | AA April article, 26B A4B = 31 |
| "Today, on that same referee's website… scores 4." | Graphic g1 | 31 → 4 cliff, −87% |
| "Google hasn't changed a single one of its weights." | Footage f12 | HF commit history |
| "And here's the second puzzle." | Presenter | |
| "The model now beating it, 25 to 4…" | Footage f13 | Qwen4 launch post |
| "Yet on the referee's knowledge test…" | Presenter | |
| "18.9% for Qwen4. 18.4% for Gemma." | Evidence c3 | AA-Omniscience accuracy |
| "Same knowledge… How can both be true?" | Graphic g2 | Puzzle card |
| "By the end of this video, you'll know." | Presenter | |
| "You'll know which of the 2 fits your machine…" | Graphic g3 | Roadmap, 3rd tile locked |
| "It isn't intelligence. It's honesty." to "let's meet them" | Presenter | Reveal, intro, stakes |
| "Gemma 4 is Google's family…" | Footage f14 | Google's Gemma 4 launch video/blog |
| "It came out on April 2nd… 5 sizes…" | Graphic g4 | Family lineup |
| "Qwen4 is from Alibaba… the only one" | Footage f15 | Alibaba photo, HF search with 1 result |
| "Alibaba's flagship Qwen4 is closed…" | Presenter | Plant |
| "The fair opponent…: Gemma 4 26B A4B." | Footage f16 | Gemma 26B card |
| "Both are mixture-of-experts…" | Graphic g5 | MoE animation |
| "And keep one thing in mind… a generation." | Presenter | Plant: age gap |
| "Now, look at the names…" | Graphic g6 | Name decoder |
| "So Gemma runs the bigger engine, right? No." | Presenter | Re-hook |
| "We counted the parameters in the official files…" | Footage f17 | HF file tabs |
| "Each one uses about 3.8 billion…" | Graphic g7 | Engine match, "our count" |
| "The real difference is what they carry." | Presenter | |
| "Gemma stores about 26 billion…" | Graphic g8 | Luggage / trailer |
| "Most of the extra is a lookup table…" | Evidence c20 | Qwen4 card "20B n-gram embedding" |
| "Same engine. Twice the luggage." | Presenter | Re-hook |
| "That's question 7 from my architecture video…" | Footage f18 | Owner's architecture video |
| "Hold on to it…" to "one of them did." | Presenter | |
| "When Alibaba launched Qwen3.6…" | Evidence c21 | Qwen3.6 table, Gemma columns |
| "One headline read: …" | Evidence c4 | The Decoder headline |
| "Now, Qwen4." | Presenter | |
| "We searched its model card…" | Footage f19 | Both pages, find bar 0 matches |
| "0 results. And Google?" | Presenter | Punchline |
| "Every Gemma 4 benchmark table…" | Evidence c22 | Google's launch table |
| "Google's model card lists 17 tests…" | Graphic g9 | 17 vs 12 tiles, 1 "?" |
| "So nobody's going to stage this fight…" | Presenter | |
| "Let's go to the referee: Artificial Analysis…" | Footage f20 | AA site |
| "On its Intelligence Index… 25. … 4." | Evidence c23 | AA Index chart |
| "And the details are brutal." | Presenter | |
| "On Terminal-Bench… 57.9% against 1.9%." | Evidence c24 | 2 pieces: TB 4.1, AutomationBench |
| "So, is Qwen4 6 times smarter? No…" | Presenter | Turn |
| "Back in April, the index was on version 4.0." | Evidence c25 | Version History, v4.0 dates |
| "It leaned on tests… GPQA Diamond, SciCode and IFBench." | Graphic g10 | v4.0 quiz column |
| "Since then, it's been updated 9 times…" | Evidence c26 | 3 "Removed" lines |
| "Even GPQA, the 1 test…" | Presenter | Callback (the "?" tile) |
| "Version 5 arrived on October 27th…" | Graphic g11 | Quiz vs job |
| "Long tasks, many steps, real tools." | Footage f21 | Real agent in a terminal |
| "Gemma 4 scored 31 on the old version. 4 on the new one." | Graphic g12 | 31 → 4 with versions |
| "The model didn't get worse. The exam changed." | Presenter | Main reveal |
| "That's question 2 on my list…" | Footage f22 | Owner's Kimi video |
| "And I've never seen it this extreme…" | Presenter | |
| "Alibaba's own model from April, Qwen3.6, scores 0…" | Evidence c27 | AA Qwen3.6 TB 0.0% |
| "It's April against December…" | Presenter | |
| "Even in April, on the old version, Gemma 4 trailed…" | Graphic g13 | April scoreboard |
| "The referee said why: …" | Evidence c28 | AA article quote |
| "Agents, AI that doesn't just answer…" to "highest thinking setting." | Presenter | Opinion |
| "With thinking switched off, it scores 14." | Evidence c8 | AA effort variants |
| "So here's what really happened in those 8 months…" | Graphic g14 | Timeline Apr → Dec, index versions |
| "In April, smart meant answering. Now, smart means doing." | Presenter | Thesis |
| "That's how 2 models can know the same amount…" | Graphic g15 | Puzzle card resolved |
| "Now, back to that knowledge test, AA-Omniscience…" | Footage f23 | AA-Omniscience page (chapter opener) |
| "That test has a twist." | Presenter | |
| "A wrong answer loses points…" | Evidence c29 | AA scoring rule |
| "And that's where these 2 split completely." | Presenter | |
| "When Qwen4 doesn't know… Gemma 4, about 14%." | Evidence c30 | Non-hallucination rates |
| "The rest of the time, it answers anyway…" | Presenter | |
| "Picture 2 students…" | Graphic g16 | Exam sheets, labels revealed |
| "Which one do you want writing…" / "This isn't just a test score." | Presenter | Re-hook |
| "In November 2025, Google pulled an earlier Gemma…" | Evidence c11 | TechCrunch |
| "A different model…" / "One catch." | Presenter | |
| "Qwen4's honesty comes partly from thinking…" | Graphic g17 | Lead 54 → 27 |
| "So, Qwen4 wins? …" | Presenter | |
| "Gemma 4 has been pulled more than 31 million times…" | Evidence c12 | Ollama pulls |
| "So what does the scoreboard miss?" to "pay for it." | Presenter | Turn |
| "Google's own 4-bit version… about 16GB." | Evidence c13 | Gemma 4 report |
| "On a 24GB graphics card…" | Graphic g18 | Card bar: fits |
| "Qwen4 promises 1 million tokens." | Presenter | |
| "But at 4 bits, the model alone fills…" | Graphic g19 | Card bar: full |
| "One tester reached about 53,000 tokens…" | Evidence c31 | Atomic Chat |
| "That tester also publishes…" to "On a phone, there's no contest." | Presenter | Disclosure, punchline |
| "Gemma 4's smallest models… Gemini Nano 4…" | Footage f24 | Real Android/Gemini Nano |
| "Qwen4 has no small model…" / "how they behave." | Presenter | |
| "One Hugging Face user, Mausbiber…" | Footage f25 | HF discussion #133 |
| "On MCP Atlas… Gemma 69%, Qwen4 46%." | Graphic g20 | Tools vs rules flip |
| "Their verdict: …" | Evidence c32 | Mausbiber's quote |
| "And then, language." | Presenter | |
| "Models read text as tokens…" | Graphic g21 | Tokenizer explainer (Hindi) |
| "So we ran our own test… UDHR…" | Footage f26 | Owner's terminal recording if uploaded, then the UDHR in 3 languages |
| "English: a tie… Gemma's 2,094." | Graphic g22 | Our tokenizer results |
| "So in Hindi, every answer takes more steps…" | Presenter | |
| "And as my last video showed…" | Footage f27 | Owner's Qwen4 vs Qwen3.6 video |
| "So why does any of this matter… met in the middle." | Presenter | Re-hook |
| "Until this year, Qwen had the friendlier license…" | Graphic g23 | 2 license lanes |
| "Gemma came with Google's own terms…" | Evidence c33 | VentureBeat |
| "Then in April, Google moved Gemma 4 to Apache 2.0." | Footage f9 | Gemma license page |
| "In its words: …" | Evidence c18 | Google's X post |
| "In November, Alibaba's Qwen team reportedly…" | Evidence c34 | Pledge report |
| "13 days later… Qwen4-Max." | Evidence c19 | TNW |
| "Weights closed. API only." | Presenter | Punchline |
| "The small one did come out open…" | Graphic g24 | Alibaba timeline |
| "So now both companies play the same game…" to "my verdict" | Presenter | Opinion |
| "Choose Qwen4 if…" | Graphic g25 | Qwen4 verdict card |
| "Run it on a Mac with 32GB or more…" | Presenter | |
| "Choose Gemma 4 if…" | Graphic g26 | Gemma verdict card |
| "Just give it the facts…" / "nobody knows yet." | Presenter | |
| "Arena, the biggest public voting board…" | Footage f28 | lmarena.ai board |
| "In my earlier videos, I gave you 9 questions…" | Footage f29 | Owner's series montage |
| "From who ran the test… adds a 10th." | Graphic g27 | Checklist, empty 10th slot |
| "Smart at what?" to the end | Presenter | Payoff, bookend, comment prompt |

## Open points for the next pass

- **The receipts run in the license section** is c33, f9, c18, c34 and c19: 4 screenshots and 1 page in about 25 seconds. That's on purpose: it is the "met in the middle" proof. In the edit, style it as a quick stack of headlines rather than 4 separate full-screen cards. If it feels heavy, drop c34 first; g24 already labels the pledge "reported".
- **Owner uploads would beat web captures in 2 places:**
  - f26: a screen recording of `tokenizer_test.py` running ("So we ran our own test"). Its note already says to use an upload first.
  - f17: the parameter-count notebook, if one exists. Its note doesn't mention an upload yet.
- **Re-check on capture day** (the hints say so):
  - c12: Ollama is still over 31M.
  - f28: Arena still has no Qwen4.
  - c23, c24, c30 and c8: the AA values are unchanged, and AA is still on v5.0.2.

  If one of these has changed, the script line is wrong, not just the evidence.
- **Unproven on screen, on purpose:**
  - "Qwen4 promises 1 million tokens": 5 words between 2 graphics, too short for evidence. The last video already proved it.
  - "8 months younger": g14 shows the dates.
- **The story is still over the length limit:** about 690 s against 600. `notes.md` lists the optional cuts. The cuts touch f22 ("That's question 2…"), the GPQA presenter line, f27 (the German leak) and the c11 paragraph. If you cut, delete those marks too, then re-run the visuals preview.
- **If the story is edited,** re-run the visuals preview (`GET /api/projects/{id}/visuals-preview`, or `/vision-visuals`) and read its errors and warnings.
- **Don't add AI B-roll back.** If a stretch looks bare once scenes exist, prefer one more footage mark (a named page) over B-roll.
