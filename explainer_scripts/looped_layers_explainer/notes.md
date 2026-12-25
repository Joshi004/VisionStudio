# Looped layers explainer: notes

`script.txt` holds only spoken words, for a word-for-word voice check. About 1,600 words, so roughly 9 to 10 minutes at a brisk narrator pace. The 60-second teaser is in `explainer_scripts/looped_layers_short/`.

Full research with sources: `reports/stories/ai/Looped transformers papers and reviews.md`. Raw notes: `reports/stories/ai/research_notes/Looped transformers papers and reviews/` (papers, official releases, expert and user reviews, YouTube reviews).

## Story shape

1. Cold open: "24 layers, but it runs 48." Three tensions in a row: the lab's 50% claim vs the independent "about half a layer", the Astra panic, and the walk-back.
2. The question: breakthrough, danger, or "a tiny architectural tweak"?
3. Open loop planted: "turn the loops down and the model can stop saying no." Paid off near the end.
4. Intro: Naresh, Techsergy.
5. What a loop is: the writer analogy, Inkling's 24 → 48, "saves space, not time."
6. Second open loop: "why did a 2018 idea take 8 years to ship?" Answered straight away by the papers section.
7. Papers: the accounting problem (116-model study, "buys parameter efficiency..."), the narrow 2026 recipe (SMELT's 6.8–18%), Thinking Machines' unreplicated 50%, "think harder, not know more" (Dory flat), more isn't better (the coding model's 43 → 64.4 → 27.6).
8. Official releases: Inkling's real tie with Qwen, and its "fewer tokens" claim vs AA's 38% more; SenseNova's 3-benchmark "on par"; Nanbeige not looping its own flagship; Astra confirmed vs reported, the deleted Azure page.
9. Experts and users: Raschka, the HN "Turbo V4", the safety panic and walk-back, "the dial", Zvi's matches line, "tiny on disk, enormous in VRAM", the 5.8 vs 33 tokens/s test and the fork that fixed it, "fluent, confident, wrong tokens".
10. YouTube: reach vs substance (Fireship), RepoChad's 7-hour Dory test plus sound bite, Sam Witteveen's 3-loop result, Prompt Engineer 48's easy vs hard split.
11. Payoff: fewer loops, 5.3× more harmful help (Ouro study).
12. Verdict: accounting question, who it's good and bad for, the one number to check, what to watch.
13. Close and comment question.

## Sources for the main claims

Every claim is in the report with links. The ones most likely to be challenged:

- **"Over 50% more efficient"**: Thinking Machines' Inkling 2 Mini post. It comes from the lab's own scaling ladder of unpruned models. Caption it "the lab's own estimate".
- **"About half a layer" and the 116-model study**: Schwethelm et al., arXiv 2604.21106 (NeurIPS 2026). One recurrence is worth r^0.46 unique parameters. At r=4, 410M looped ≈ 580M dense, at the training cost of a 1B model.
- **"Buys parameter efficiency..."**: Closing the Loop, arXiv 2610.00673 (Oct 2026).
- **6.8% to 18%**: SMELT, arXiv 2609.01343 (Sep 2026).
- **Dory flat on facts**: NVIDIA model card, AA-Omniscience 10.03 / 10.08 / 10.03 at 1, 2 and 4 loops.
- **43 → 64.4 → 27.6**: LoopCoder-v2, arXiv 2606.18023, SWE-bench Verified. The collapse is specific to its parallel-loop design; the script says so.
- **Inkling vs Qwen, 20.1, a sixth of the cost, 38% more tokens**: Artificial Analysis' Inkling 2 Mini article.
- **SenseNova "on par"**: Hugging Face card. NL2Repo 41.36 vs 44.60, AutomationBench tie at 36.67, AIDABench 65.31 vs 65.01.
- **Nanbeige's 33B not looped**: HF discussion on Nanbeige4.3-33B ("a better quality–compute trade-off at smaller model sizes").
- **Astra**: the system card says monitorability decreased and names no architecture. The Information cites one anonymous source. Pachocki: "within a factor of two of GPT-4". The deleted Azure line about GPT-6.1 Sol's "two inference passes instead of three" is known only through Model Republic.
- **Safety-researcher quotes**: "possibly the single worst development" (Ryan Greenblatt), "very bad if true" and "great news!..." (Thomas Larsen), and Zvi's "playing with matches". The first three are **second-hand**, via Zvi Mowshowitz and Rauno Arike. Open the original posts on X before naming anyone on screen. The script deliberately doesn't name Greenblatt or Larsen.
- **SenseNova 5.8 vs 33 tokens/s**: MococoTECH, RX 7900 XT. **12.1 → 44.5**: yudhanjaya's llama.cpp fork.
- **"Fluent, confident, wrong tokens"**: OsaurusAI's MLX packaging note on Hugging Face.
- **Fireship never mentions loops**: based on the transcript the researcher checked ("as far as I could find" stays in the script).
- **5.3× harmful help at half depth**: arXiv 2610.15218 (Oct 2026), on Ouro-1.4B-Thinking.
- **3 of the 5 open looped families need special builds**: SenseNova (llama.cpp PR still open on 28 Nov), Nanbeige, and IQuest's models (authors' own forks).

## Sound-bite clips to pull

On-camera presence and voice type are unverified for every clip. Check against the audio.

- RepoChad (https://www.youtube.com/watch?v=ywofOcrOiAI), ~8:50–8:55: "Looping makes Dory think harder. It doesn't make it know more." The auto-captions read "Dori".
- Optional swaps if you want more clips instead of narrated quotes:
  - Sam Witteveen (https://www.youtube.com/watch?v=W8MYFyGxSas), 9:48–9:52: "the looping is saving you memory, but it's not necessarily saving you compute". Manual captions.
  - Raschka (https://www.youtube.com/watch?v=KT4n-z_4QJU), ~22:10: "Just because we are repeating the layers multiple times doesn't mean that the model now has obscure reasoning chains." Manual captions.
  - Prompt Engineer 48 (https://www.youtube.com/watch?v=VLqdcTo-BWw), ~7:21: "the extra passes don't make the answers better, they just make them slower." Easy tasks only.

## Where to cut if it needs to be shorter (to about 7 minutes)

- The coding model's 43 → 64.4 → 27.6 paragraph (about 45 words).
- The HN "Turbo V4" line (about 15 words).
- The SenseNova fork line, keeping only the 5.8 vs 33 figure (about 20 words).
- The Fireship paragraph (about 30 words).
- Prompt Engineer 48's test, leaving RepoChad and Sam Witteveen (about 50 words).

## Facts that will go stale

- AA numbers (20.1 tie, cost per task, 38% more tokens) are rolling measurements. Show "as of late November 2026".
- Runtime support for SenseNova and Nanbeige changes weekly.
- Whether OpenAI ever confirms looping.
- The list of looped models: Nanbeige says more 3B looped models are coming later in 2026.

## Pronunciation checks

Mira Murati (MEE-rah moo-RAH-tee), Nanbeige ("nahn-bay-guh"), BOSS Zhipin ("boss jur-pin"), Zvi Mowshowitz ("tsvee MOH-sho-witz"), Sebastian Raschka ("RASH-ka"), Witteveen ("WIT-uh-vayn"), Ouro ("OO-roh"), SMELT.
