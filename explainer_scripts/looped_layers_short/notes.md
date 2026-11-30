# Looped layers short: notes

`script.txt` holds only spoken words. About 155 words, so roughly 55 to 60 seconds. It works on its own or as a teaser for the long version in `explainer_scripts/looped_layers_explainer/`.

Full research with sources: `reports/stories/ai/Looped transformers papers and reviews.md`. Raw notes: `reports/stories/ai/research_notes/Looped transformers papers and reviews/`.

## Story shape

1. Hook: safety experts alarmed in September, "harder to watch", not "smarter".
2. What it is: the writer analogy, then Inkling's middle layers running 3 times per word.
3. The worry, stated fairly: more thinking before any readable words, but no test has caught it hiding anything yet.
4. It's spreading: SenseTime, BOSS Zhipin's Nanbeige, reportedly OpenAI's Astra (not confirmed).
5. Verdict: saves space, not time, adds no facts. Raschka's "a tiny architectural tweak".

## Sources, claim by claim

- **Alarm in September**: The Information's 1 September report on Astra, and the reactions collected by Zvi Mowshowitz (https://thezvi.substack.com/p/astra-is-hard-to-monitor). Several experts walked it back within days. That is fine to skip in 60 seconds, but the long cut includes it.
- **Inkling runs its middle layers 3 times**: Thinking Machines' launch post (https://thinkingmachines.ai/news/inkling-2-mini/). It has 24 stored layers and does 48 layer runs per token.
- **"So far, tests haven't caught it hiding anything"**: Thinking Machines found "no meaningful reduction in the monitorability" at this scale. NVIDIA's researchers say looping "condenses" the chain of thought rather than removing it.
- **SenseNova-Loop-9B**: SenseTime, 17 November 2026 (https://huggingface.co/sensenova/SenseNova-Loop-9B).
- **Nanbeige4.2-3B**: Nanbeige LLM Lab at BOSS Zhipin, run by Kanzhun Limited (https://huggingface.co/Nanbeige/Nanbeige4.2-3B, arXiv 2607.22083).
- **Astra, reportedly**: The Information cites one anonymous source. The system card names no architecture. Pachocki said only that Astra's depth is "within a factor of two of GPT-4". Say "reportedly" every time.
- **Saves space, not time**: weights are stored once, but every pass costs full compute, and each loop usually keeps its own KV cache ("tiny on disk, enormous in VRAM", r/LocalLLaMA). Sam Witteveen: "the looping is saving you memory, but it's not necessarily saving you compute".
- **Doesn't add facts**: Thinking Machines: looping "doesn't enable its weights to store more facts". Also Ouro (about 2 bits per parameter whether looped or not) and NVIDIA's Dory (knowledge score flat at 1, 2 and 4 loops).
- **"A tiny architectural tweak"**: Sebastian Raschka, 2 September 2026 (https://sebastianraschka.com/blog/2026/openai-astra-looped-transformers.html).

## Facts that will go stale

- Who is "reportedly" looping, and whether OpenAI ever confirms it.
- The list of looped models keeps growing: Dory, Loopie, LoopCoder-v2 and IQuest's coder have shipped too, and Nanbeige says more 3B looped models are coming.

## Pronunciation checks

Mira Murati (MEE-rah moo-RAH-tee), SenseTime, BOSS Zhipin ("boss jur-pin"), Nanbeige ("nahn-bay-guh").
