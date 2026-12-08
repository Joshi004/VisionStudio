# Qwen4-35B-A3B vs Inkling 2 Mini: running them on your own hardware, and fine-tuning them

Compiled 9 Dec 2026. Qwen4-35B-A3B weights went public on 3 Dec (US time) / 4 Dec (Beijing). Inkling 2 Mini went public on 20 Nov. All Qwen4 numbers below are 1 to 5 days old. Inkling numbers are tagged **[launch week]** (20 to 23 Nov, before the llama.cpp fixes landed) or **[post-fix]** (24 Nov onward). "Self-report" means one person on one machine, not reproduced. Earlier notes (`Qwen4 architecture deep dive/measured_impact.md`, `Qwen vs Inkling small model showdown/community_reports.md`) are only repeated where they add a same-machine comparison.

Reading guide: the strongest same-machine comparisons found are (1) OPAIRS, RTX PRO 4500 32 GB, vLLM, (2) ArcoStudio, M5 Pro Mac mini 64 GB, Splash 1.7.6, (3) akitaonrails, RTX 5090, (4) Joshua Warren, DGX Spark, llama.cpp, (5) Novel Cognition, Mac Studio M3 Ultra, oMLX. No YouTube video benchmarking both models on the same machine was found.

## Top findings, ranked (most decisive and story-worthy first)

1. **"Which is faster?" depends on the engine, not the model.** On the same RTX 5090, Qwen4 in llama.cpp decodes at 198–239 tok/s, while Inkling in the Basalt engine decodes at 250–346 tok/s with 15.6k tok/s prefill. In Strata both land at about 110–160 tok/s ([akitaonrails](https://github.com/akitaonrails/llm-opensource-benchmark)). On the same 32 GB RTX PRO 4500 under vLLM, both hit exactly 154 tok/s for a single user ([OPAIRS, 5 Dec](https://opairs-systems.com/en/insights/qwen4-35b-a3b-test-inkling-gpt-oss-sprachtreue)). On a Mac mini Qwen4 was about 1.6× faster (110 vs 70 tok/s) ([ArcoStudio, 5 Dec](https://note.com/alert_raven1023/n/na3ca4d39121d?hl=en)). On a DGX Spark with llama.cpp it was about 4× faster (68 vs 16 tok/s) ([Joshua Warren, 5 Dec](https://joshuawarren.com/blog/inkling-vs-qwen4-harness-and-hardware-guide/)).
2. **Qwen4 runs on cheap GPUs that Inkling struggles on, but its files are big.** The 20B n-gram table can sit on the SSD and the experts in system RAM. Reported results: about 119 tok/s on a 12 GB RTX 4070 (Strata engine), and 43–63 tok/s on an 8 GB RTX 4060 Ti, both self-reports with 32–64 GB of system RAM. Inkling on an 8 GB 4060 Ti with offload managed about 12 tok/s [launch week]. The catch: even Qwen4's 1-bit file is about 20 GiB, a 4-bit download is about 35 GB, and Ollama's default 36–37 GB download needs a 48 GB Mac. Inkling's recommended 4-bit file is 17.6 GB.
3. **Fine-tuning favours Inkling on small hardware, but Qwen4 has the most impressive fine-tune result so far.** Unsloth QLoRA on Inkling peaks at 21.1 GB, so it fits a 24 GB card, and runs on free Kaggle 2×T4. One newsroom fine-tune took 1.1 h on a single RTX 5090. Qwen4's Unsloth recipe loads in 16-bit (`load_in_4bit = False`) with experts and the n-gram table frozen. The bf16 base is about 114 GB, and NVIDIA's LoRA recipe uses 4×H100 at 46 GiB per GPU. Yet a self-reported $12 H200 LoRA ([omp-lora](https://github.com/wolfiesch/omp-lora)) lifted Qwen4 from 59.8% to 74.4% on SWE-bench Verified and cut output tokens per task from 34,666 to 13,765.
4. **Qwen4 slips Chinese characters into other languages, and a production user kept Inkling for that reason.** On the same Mac: 13 of 143 Japanese replies (9.1%) contained Chinese characters for Qwen4, against 2 of 716 (0.3%, both proper nouns) for Inkling ([ArcoStudio](https://note.com/alert_raven1023/n/na3ca4d39121d?hl=en)). A GitHub tally cited by OPAIRS found 5–10% of about 1,300 German answers affected. OPAIRS: "Qwen4 is currently not reliable for German answers… Inkling 2 Mini therefore stays the main model" ([OPAIRS](https://opairs-systems.com/en/insights/qwen4-35b-a3b-test-inkling-gpt-oss-sprachtreue)).
5. **Under load the gap closes, then reverses on latency.** On the same card, Qwen4 serves 21–33% more tokens/s than Inkling at 4–16 concurrent requests. At 30 requests they tie (1,134 vs 1,130 tok/s), but Qwen4's time to first token jumps to 5.8 s against Inkling's 0.67 s ([OPAIRS](https://opairs-systems.com/en/insights/qwen4-35b-a3b-test-inkling-gpt-oss-sprachtreue)). This fits u/grumd's rule (self-report) that "beyond ~10 parallel agents this behaves like a dense 35B" ([Thomas Wilde Tech](https://thomaswildetech.com/software-development/ai-agents/hardware-comparison/qwen4-35b-a3b/)).
6. **Qwen4 reads long prompts about 1.7–1.9× faster than Inkling.** Prefill was 1,900–2,050 vs 1,070–1,210 tok/s on a Mac mini. Time to first token at 50K–100K tokens was 29.0 s vs 52.7 s ([ArcoStudio](https://note.com/alert_raven1023/n/na3ca4d39121d?hl=en)). At 128K, 2,909 vs 1,534 tok/s ([Kartikey Chauhan](https://carteakey.dev/blog/local-inference/running-qwen4-35b-a3b-on-an-rtx-4070/)). The exception is the Basalt engine on a 5090, which gave Inkling 15.6k tok/s.
7. **The thinking dial matters more than the model.** Plank, on one B300: Qwen4 at high effort ran each multi-step round 4–6× slower than Inkling at medium, but did metric verification 1.8× faster (63 s vs 112 s) ([Plank, 4 Dec](https://joinplank.com/fde-founder/benchmarking-qwen4-35b-a3b-against-inkling-2-mini-on-a-b300)). One 512-task extraction benchmark had Inkling at *low* effort beating Qwen4 at *high* (F1 93.84% vs 92.17%) ([LiTianleli via AGI Hunt, 8 Dec](https://agihunt.info/en/p/1a252743a95d16209dc863fd597)). In a Mac spot check, Qwen4 scored 47/48 at low but 42/48 at its default high ([Novel Cognition](https://qwen4.novcog.us.com/)).
8. **Inkling's first-week llama.cpp bugs are fixed; the Mac and vLLM paths still are not finished for either model.** llama.cpp fixed the Inkling gibberish (21 Nov), the CPU-offload corruption (22 Nov) and the tool-call crash #32818 (closed 23 Nov). But mlx-lm Inkling support is still a draft PR with no tool calling (6 Dec), Inkling on vLLM needs a nightly build (0.35.0 is not released), and Qwen4 on vLLM was main-branch-only on 5 Dec. In one agent test Inkling scored 0/10 because it "never emitted the tool-call format" ([Warren](https://joshuawarren.com/blog/inkling-vs-qwen4-harness-and-hardware-guide/)).

---

## 1. Memory: file sizes, official minimums, what testers needed, what fits where

### Takeaway
Inkling is the smaller download: 17.6 GB for the recommended 4-bit file, 22.9 GB at 8-bit. Qwen4's downloads are bigger: about 35 GB at 4-bit, and never under about 20 GiB because the 11.5 GB n-gram table stays at IQ4_NL. In llama.cpp, oMLX and Strata, though, that table can live on the SSD, which brings Qwen4's working memory down to about 24 GB at 4-bit. Below 24 GB, Qwen4's experts can also stream from system RAM. That makes Qwen4 the better fit for an 8–12 GB NVIDIA card with plenty of system RAM. On a 16–24 GB Mac the two are roughly even. Inkling's vendor minimum is 32 GB; Alibaba publishes no official minimum.

### Cited Findings

**Qwen4-35B-A3B file sizes**
- Model card: "35B with 3B activated, plus 20B n-gram embedding and 2B MTP" — [Qwen model card](https://huggingface.co/Qwen/Qwen4-35B-A3B). OrcaRouter counts 56,823,261,843 parameters, 113.7 GB in bf16 — [OrcaRouter](https://www.orcarouter.ai/blog/qwen4-35b-a3b-agent-arena-debut)
- GGUF sizes in GiB: UD-IQ1_S 19.8, UD-Q2_K_XL 25.8, UD-Q3_K_XL 28.8, UD-IQ4_XS 29.8, UD-Q4_K_XL 33.8, UD-Q6_K_XL 48.6, Q8_0 55.9, BF16 105.1. "Even IQ1_S is ~20 GiB, because the n-gram embedding table refuses to shrink." — [Mykola Aleksandrov, 5 Dec](https://www.mykolaaleksandrov.dev/posts/2026/12/running-qwen4-35b-a3b-locally/)
- n-gram table sizes: IQ4_NL at 11.52 GB for every quant up to UD-Q4_K_XL; Q5_1 at 15.36 GB; Q8_0 at 21.76 GB; BF16 at 40.96 GB. UD-Q4_K_M is a 35.2 GB download but 23.7 GB resident with the table on disk. UD-IQ1_S is 9.8 GB resident. "Unsloth auto moves the engram to SSD, reducing 30% of VRAM usage." — [Unsloth Qwen4 docs](https://unsloth.ai/docs/models/qwen4)
- MLX 4-bit (Unsloth): 34.0 GB, text only, no MTP. 35.0 GB peak memory on an M5 Max. — [Unsloth](https://unsloth.ai/docs/models/qwen4). oMLX oQ4e: "22.4GB with SSD offload, against 35.2GB without." Plain MLX 4-bit loads the table into memory and peaks at 33–36 GB. — [Artificial Ignorance](https://www.artificialignorance.net/run-qwen4-35b-a3b-mac-apple-silicon/)
- FP8 / BF16 (vLLM): "GPU-resident weights take 39.7 GB (FP8) or 72.7 GB (BF16)", plus "Host memory: 20.5 GB (FP8) or 41 GB (BF16) for the N-gram table, which is offloaded to host RAM by default" — [vLLM recipe](https://recipes.vllm.ai/Qwen/Qwen4-35B-A3B)
- NVFP4 (community build) on a 32 GB RTX PRO 4500: about 23.7 GiB of GPU memory, with the n-gram table in host memory. The official FP8 "needs about 39.7 GB and does not fit on the card" — [OPAIRS, 5 Dec](https://opairs-systems.com/en/insights/qwen4-35b-a3b-test-inkling-gpt-oss-sprachtreue)
- AWQ: no Qwen4 AWQ repo or measurement found.
- Ollama: default download "36 to 37GB, so with Ollama plan on 48GB". The article says it could not confirm whether Ollama keeps the table on SSD. — [Artificial Ignorance](https://www.artificialignorance.net/run-qwen4-35b-a3b-mac-apple-silicon/)
- Official minimum: none published by Alibaba ([search summary of guides](https://www.artificialignorance.net/run-qwen4-35b-a3b-mac-apple-silicon/); [modelfit.io](https://modelfit.io/blog/qwen4-35b-a3b-mac-memory-requirements/) says "48GB Minimum, 64GB for Q4", which conflicts with the SSD-offload guides).

**Inkling 2 Mini file sizes**
- Architecture: 26.4B total, about 3.4B active, with layers 6–17 run three times. "The 5B active-parameter count includes every pass through the looped layers" (NVIDIA). Warren derives about 5.4B effective active. — [NVIDIA NeMo](https://docs.nvidia.com/nemo/automodel/model-coverage/vision-language-models/thinkingmachines/Inkling-2-Mini); [Warren](https://joshuawarren.com/blog/inkling-vs-qwen4-harness-and-hardware-guide/)
- GGUF sizes (Unsloth): UD-IQ1_S 7.76 GB, UD-IQ1_M 8.02, UD-IQ2_XXS 8.49, UD-Q2_K_XL 9.14, UD-IQ3_XXS 11.66, UD-Q3_K_XL 13.63, UD-IQ4_XS 15.73, UD-Q4_K_M 16.61, UD-Q4_K_XL (recommended) 17.63, UD-Q8_K_XL 22.87. Vision projector +639 MB; DSpark drafter about 0.4 GB. Unsloth's memory guide: 1-bit 9 GB, 2-bit 10–11, 3-bit 13–15, 4-bit 17–18, 8-bit 24 GB. Quality: UD-Q4_K_XL has 98.0% top-token agreement with Q8; UD-IQ2_XXS 90.6%. — [Unsloth Inkling docs](https://unsloth.ai/docs/models/inkling-2-mini)
- Native format: the official checkpoint is mixed NVFP4/MXFP8 ([ai-muninn](https://ai-muninn.com/en/blog/inkling-own-work-sft)), about 20 GB at NVFP4 ([search summary of dev.to](https://dev.to/paullovelace/inkling-2-mini-loops-its-way-past-bigger-models-on-your-laptop-32g0)). An IQ4_NL file is about 18 GB ([Warren](https://joshuawarren.com/blog/inkling-vs-qwen4-harness-and-hardware-guide/)). A 5.4 GB Apple Silicon compression ("LookAtMyQuant") has been reported, not verified ([letsdatascience](https://letsdatascience.com/news/lookatmyquant-compresses-inkling-2-mini-to-54-gb-for-apple-s-0118e0f4)).
- Official minimum: "Apple silicon devices with 32GB or more memory… Other GPUs and platforms are possible, with 32GB or more of VRAM recommended" — [HF model card](https://huggingface.co/thinkingmachines/Inkling-2-Mini)
- llama.cpp memory trap [launch week]: an attention-bias table of "12.9 GB at 128K" made 9 of 12 RTX 3090 setups fail to load until `-ub 128`/`-ub 64` was used — [vramcalculator](https://vramcalculator.com/inkling-2-mini-vram/). The Q8_0 KV cache using more VRAM than F16 was fixed on 23 Nov — [Unsloth Inkling docs](https://unsloth.ai/docs/models/inkling-2-mini)

**Fit matrix (measured self-reports unless marked "estimate")**

| Hardware | Qwen4-35B-A3B | Inkling 2 Mini |
|---|---|---|
| 16 GB Mac | Estimate only: UD-IQ2_XXS (11.9 GB in memory, 23.4 GB download), table on SSD, 8K context, "Experimental" ([Artificial Ignorance](https://www.artificialignorance.net/run-qwen4-35b-a3b-mac-apple-silicon/)). No measured run found. | Estimate only: UD-Q2_K_XL (9.1 GB) or UD-IQ3_XXS (11.7 GB) ([Unsloth](https://unsloth.ai/docs/models/inkling-2-mini)). No measured run found. |
| 24 GB Mac | M5 MacBook Air 24 GB, 3-bit oMLX, table on SSD, 24K context: 45–50 tok/s, "dropping to about 35 after 20-30 minutes because of heat" (pikadhu, self-report) ([Pillitteri](https://pasqualepillitteri.it/en/news/39173/qwen4-35b-a3b-local-speed-vram-pc-mac)). Guide: UD-Q3_K_XL (19.4 GB), 16K–32K context ([Artificial Ignorance](https://www.artificialignorance.net/run-qwen4-35b-a3b-mac-apple-silicon/)) | M2 MacBook Air 24 GB, custom engine: "about 110 t/s prefill / 19 t/s decode" (ltrg, [launch week]) ([HN](https://news.ycombinator.com/item?id=50581260)) |
| 32 GB Mac | Guide: UD-Q4_K_XL (24.7 GB in memory), table on SSD, 64K context (estimate) ([Artificial Ignorance](https://www.artificialignorance.net/run-qwen4-35b-a3b-mac-apple-silicon/)) | M1 Pro 32 GB: "About 10t/s using q4 xl while running browsers" (dgacmu, [launch week]) ([HN](https://news.ycombinator.com/item?id=50581260)). Vendor's stated target. |
| 48 GB Mac | Fits Ollama's default 36–37 GB download; UD-Q6_K or MLX 4-bit, 256K context (estimate) ([Artificial Ignorance](https://www.artificialignorance.net/run-qwen4-35b-a3b-mac-apple-silicon/)) | M4 Pro 48 GB: 25.7 tok/s median (llama.cpp mainline, [launch week]) ([novcog](https://inkling2mini.novcog.us.com/our-test)) |
| 8 GB NVIDIA | RTX 4060 Ti 8 GB + 32 GB DDR5, UD-IQ4_XS: 43.0 tok/s decode / 532 prefill (llama.cpp b13023), 62.7 / 1,489 (RustingStrata 1.5.2), peak VRAM 8,000 MiB (PHDowl) ([HF #57](https://huggingface.co/unsloth/Qwen4-35B-A3B-GGUF/discussions/57)). RTX 2070 Super 8 GB: 40 tok/s ([Pillitteri](https://pasqualepillitteri.it/en/news/39173/qwen4-35b-a3b-local-speed-vram-pc-mac)) | RTX 4060 Ti 8 GB, 10 layers offloaded: about 12 tok/s ([launch week]) ([Ollama #19826](https://github.com/ollama/ollama/issues/19826)) |
| 12 GB NVIDIA | RTX 4070 12 GB + 64 GB DDR5: 36.95 tok/s (llama.cpp b12999, no MTP), about 119 tok/s and 3,024 prefill (Strata 0.1.74 + MTP); table on NVMe; about 24 GB process RAM (Kartikey Chauhan, 4 Dec) ([carteakey](https://carteakey.dev/blog/local-inference/running-qwen4-35b-a3b-on-an-rtx-4070/)) | Not found |
| 16 GB NVIDIA/AMD | RTX 5060 Ti eGPU, UD-IQ2_XS, 34K: 57 tok/s; RX 9070 XT UD-IQ2_XS: 10 tok/s ([Warren](https://joshuawarren.com/blog/inkling-vs-qwen4-harness-and-hardware-guide/)) | RX 9060 XT 16 GB: 17 tok/s ([launch week]) ([HN](https://news.ycombinator.com/item?id=50581260)). Warren says Inkling is "the only one of the two that stays interactive" on 16–24 GB GPU-only setups (his Qwen 5–10 tok/s figure there is an estimate) ([Warren](https://joshuawarren.com/blog/inkling-vs-qwen4-harness-and-hardware-guide/)) |
| 24 GB NVIDIA | RTX 3090: 32.7 → 98.5 tok/s depending on expert cache; 150 tok/s (IQ4_XS all-GPU, Unsloth) ([Pillitteri](https://pasqualepillitteri.it/en/news/39173/qwen4-35b-a3b-local-speed-vram-pc-mac)). RTX 4090: 123 → 158 tok/s with MTP | RTX 4090 llama.cpp b12676: 119 tok/s at 0 context, 72 at 160K, 21.9 GB peak, 196K context ([Aayush Garg, 23 Nov](https://aayushgarg.dev/posts/2026-11-23-inkling2-mini-llamacpp/)). RTX 3090 (ninfer): 130–152 tok/s ([HN](https://news.ycombinator.com/item?id=50581260)) |

- KV cache: Qwen4 needs about 5 GiB at 8-bit for 512K tokens ([Aleksandrov](https://www.mykolaaleksandrov.dev/posts/2026/12/running-qwen4-35b-a3b-locally/)), and about 2.25 GB at 256K with Strata's k8v4 cache ([carteakey](https://carteakey.dev/blog/local-inference/running-qwen4-35b-a3b-on-an-rtx-4070/)). On the same 32 GB card under vLLM, KV capacity was 492,000 tokens for Qwen4 (128K context) vs 242,936 for Inkling (65K context) ([OPAIRS](https://opairs-systems.com/en/insights/qwen4-35b-a3b-test-inkling-gpt-oss-sprachtreue)). On akitaonrails's 5090, Inkling on Basalt "fits 100% in VRAM" with 6.6 GiB free ([akitaonrails](https://github.com/akitaonrails/llm-opensource-benchmark)).

### Inferences
- The "which fits" story splits by platform. On Macs, unified memory treats the SSD-resident n-gram table as Qwen4's trick, and it brings Qwen4 close to Inkling's footprint at 4-bit (about 24 GB vs about 18 GB). On PCs, Qwen4's 3B active experts can stream from system RAM well enough that an 8–12 GB card reaches 40–120 tok/s. Inkling's three passes over its middle layers make offloading costlier, so it wants the whole model in VRAM. This is my inference from the measured numbers; nobody has isolated the cause.
- On disk and download cost Inkling wins clearly: 17.6 GB vs about 35 GB at 4-bit.

### Gaps
- No measured run of either model on a 16 GB Mac, and no Inkling run on a 12 GB GPU.
- No AWQ builds or measurements found for either model. No Inkling FP8 file-size figure found.
- Ollama's handling of the Qwen4 n-gram table (RAM or SSD) is unconfirmed.

## 2. Measured speed of both models on the same machine (generation, prefill, long context)

### Takeaway
There are five or six same-machine comparisons, all single testers. With mainstream engines (llama.cpp, oMLX, Splash, vLLM), Qwen4 is usually faster, by 1.6× on a Mac mini and 4× on a DGX Spark in llama.cpp, and it reads prompts about 1.7–1.9× faster. On a 32 GB workstation card under vLLM, both decode at the same 154 tok/s for a single user. The specialised Basalt engine flips the result on an RTX 5090: Inkling at 250–346 tok/s vs Qwen4 at 198–239 tok/s in llama.cpp.

### Cited Findings

**Same-machine comparisons**
- **OPAIRS (5 Dec), RTX PRO 4500 Blackwell 32 GB, 200 W cap, vLLM.** Qwen4 on vLLM main with a community NVFP4 build, MTP, FP8 KV and 128K context; Inkling in its "production configuration" at 65K context [post-fix]. Output tok/s for Inkling vs Qwen4: 1 request 154 vs 154; 4 requests 327 vs 435; 8 requests 545 vs 682; 16 requests 825 vs 998; 30 requests 1,130 vs 1,134. TTFT at 16 requests 0.26 vs 0.33 s; at 30 requests 0.67 vs 5.8 s. A full 64K request: Qwen4 4.6 s vs Inkling about 8.7 s. Power under load: Inkling 176–191 W, Qwen4 166–189 W. Conclusion: "In the typical load range Qwen4 is faster than Inkling and almost as fast as gpt-oss-20b." — [OPAIRS](https://opairs-systems.com/en/insights/qwen4-35b-a3b-test-inkling-gpt-oss-sprachtreue)
- **ArcoStudio (5 Dec), Mac mini M5 Pro 64 GB, Splash 1.7.6, both with DFlash2 draft, 256K context, daily-use logs (not a controlled benchmark).** Qwen4 UD-Q4_K_M vs Inkling UD-Q4_K_XL [post-fix, logged 29 Nov–5 Dec]. Decode median 110 tok/s (101–121) vs 70 (59–84). Prefill 1,900–2,050 vs 1,070–1,210 tok/s. TTFT 5K–12K: 3.8 vs 6.3 s; 12K–25K: 7.5 vs 13.2 s; 25K–50K: 18.4 vs 30.6 s; 50K–100K: 29.0 vs 52.7 s. Qwen4 decode held up at long context: median 114 tok/s at 64K–128K input and about 120 tok/s above 128K (no Inkling equivalent). "Qwen4 is the overwhelming winner in speed, while Inkling 2 Mini is superior in Japanese stability." — [ArcoStudio](https://note.com/alert_raven1023/n/na3ca4d39121d?hl=en)
- **akitaonrails benchmark repo, RTX 5090 (run dates not given).**
  - Qwen4, llama.cpp mainline with MTP, UD-IQ4_NL: 198–239 tok/s, 8,300 tok/s prefill, 5.1 s TTFT at 32K.
  - Qwen4, Strata v0.2.26: 112–162 tok/s, 2,845 prefill, 14.9 s TTFT.
  - Inkling, Strata SQ-20: 110–154 tok/s, 5.1 s TTFT.
  - Inkling, Basalt v0.5.7 NVFP4-MX8: 250–346 tok/s, 15.6k tok/s prefill, 2.1 s TTFT at 32K.
  - On AMD Strix Halo: Qwen4 llama.cpp 45–65 tok/s (about 34 at 101K), Inkling Strata 14–25 tok/s.
  - [akitaonrails](https://github.com/akitaonrails/llm-opensource-benchmark)
- **Joshua Warren (5 Dec), DGX Spark GB10, llama.cpp.** Qwen4 Q4_K_M at about 68 tok/s vs Inkling IQ4_NL at about 16 tok/s; wall-clock per solved case 6.1 s vs 18.0 s. Held-out suites: "about 103 vs 71 tok/s". Headline: "Qwen4-35B-A3B decodes about 4x faster and finishes a solved task about 3x sooner." His own cyber-t23 table contradicts the 3× claim: Inkling 28 s/case vs stock Qwen4 oQ4e 37 s/case. — [Warren](https://joshuawarren.com/blog/inkling-vs-qwen4-harness-and-hardware-guide/). Caution: 16 tok/s on a Spark is far below Inkling numbers elsewhere, possibly an unoptimised llama.cpp build (my inference).
- **Kartikey Chauhan's eval card at 128K (4 Dec).** Qwen4 121 tok/s decode / 2,909 prefill; Inkling 110 / 1,534; both 79% pass rate. Qwen4 had "roughly twice Inkling's prefill speed". The post does not explicitly say both ran on the same machine (his 12 GB RTX 4070). — [carteakey](https://carteakey.dev/blog/local-inference/running-qwen4-35b-a3b-on-an-rtx-4070/)
- **Novel Cognition (4 Dec), Mac Studio M3 Ultra, oMLX 0.8.5, both 4-bit, default settings, 12 jobs.** Qwen4 10,530 tokens vs Inkling 16,166; 55 s vs 143 s; 46/48 vs 48/48 correct. "a quick spot check, not a benchmark". — [Novel Cognition](https://qwen4.novcog.us.com/)
- **Plank (Anusheel Bhushan, 4 Dec), NVIDIA B300, vLLM.** Metric verification 63 s (Qwen4) vs 112 s (Inkling), but Qwen4 at high thinking was 4–6× slower per multi-step round than Inkling at medium. — [Plank](https://joinplank.com/fde-founder/benchmarking-qwen4-35b-a3b-against-inkling-2-mini-on-a-b300)

**Single-model reference numbers on comparable hardware (not same-tester)**
- Unsloth Inkling, UD-Q4_K_XL, F16 KV, tg1024 [post-fix, after the 23 Nov update]: B200 110.77 tok/s (mainline b12649: 68.00); RTX PRO 6000 125.24; A100 40 GB 67.02; L4 42.88; Ryzen AI Max 32.78 (Linux). DSpark draft adds 1.11–1.17×. — [Unsloth Inkling](https://unsloth.ai/docs/models/inkling-2-mini)
- Unsloth Qwen4, UD-Q4_K_XL, no draft: RTX 5090 174.9 code / 168.6 prose; M5 Max 91.2; RTX Spark 62.8. MTP adds about 1.2–1.35× on code — [Unsloth Qwen4](https://unsloth.ai/docs/models/qwen4)
- H100/H200: Qwen4 on H200 under vLLM (HF blog): about 330 tok/s single, about 2,660 tok/s at 64 concurrent ([HF blog](https://huggingface.co/blog/qwen4)). No Inkling H100/H200 throughput figure found.

### Inferences
- The fairest single sentence for the video: on the same Mac or the same mainstream engine, Qwen4 is about 1.5–4× faster at generating and about 1.7–1.9× faster at reading long prompts. Inkling's best speed numbers come from newer specialised engines (Basalt), which are not yet in llama.cpp or Ollama.
- Qwen4's decode barely drops at long context (110 → 120 tok/s from short to more than 128K on the Mac mini; 121 tok/s at 128K on the 4070). This matches its design: only 10 of 40 layers keep a KV cache. Inkling on a 4090 fell from 119 to 72 tok/s at 160K ([Aayush Garg](https://aayushgarg.dev/posts/2026-11-23-inkling2-mini-llamacpp/)).

### Gaps
- No same-machine comparison on an RTX 3090/4090, an H100/H200, or an M-series Max/Ultra in llama.cpp with both at the same quant level.
- No YouTube video with a same-machine benchmark of both was found.

## 3. Tokens used per task, time to finish, and thinking levels

### Takeaway
On Artificial Analysis's long agentic index, Qwen4 writes more tokens than Inkling: 205k vs 152k per task at its highest setting, both taking about 15 minutes and costing about $0.55–0.59 per task. On short jobs on a Mac, Qwen4 wrote about 35% fewer tokens than Inkling. Inkling's reasoning-to-answer ratio is much higher in one lab test (about 25× vs about 3.5×). Lowering the thinking level helps both models, and in two tests the lower setting scored as well or better.

### Cited Findings
- AA (xhigh for Qwen4): Qwen4 205k tokens per task, 78% reasoning, 15 min, $0.55. Inkling 2 Mini 152k, 61% reasoning, 15 min, $0.587. — [BenchLeader tokens-per-task (AA data)](https://www.benchleader.com/leaderboards/tokens-per-task); AA's own post: "Qwen4 35B A3B costs $0.55 per Intelligence Index task, about the same as Inkling 2 Mini ($0.59)" — [Artificial Analysis on X](https://x.com/ArtificialAnlys/status/2128682941895319958)
- Short jobs (Mac Studio, default effort): Qwen4 10,530 vs Inkling 16,166 tokens for 12 jobs, 55 s vs 143 s — [Novel Cognition](https://qwen4.novcog.us.com/)
- Warren's cyber-t23 suite, per case: Inkling 80 characters of answer to 2,024 of reasoning (about 25×), 28 s; stock Qwen4 338 to 1,185 (about 3.5×), 37 s. On the hardest case "stock Qwen4 used all 8,192 tokens inside its reasoning channel and emitted no answer." — [Warren](https://joshuawarren.com/blog/inkling-vs-qwen4-harness-and-hardware-guide/)
- Real coding agent on an RTX 3090 (Qwen4 only): 2.3 minutes and 11.9k output tokens for a 24-turn bug fix; "On hard programming tasks Qwen4 thinks for 13,000-29,000 tokens before writing any code" — [Pillitteri](https://pasqualepillitteri.it/en/news/39173/qwen4-35b-a3b-local-speed-vram-pc-mac)
- Base Qwen4 on SWE-bench Verified under vLLM: 436.7 s and 34,666 output tokens per task, with 211 timeouts of 500 (self-reported baseline) — [omp-lora](https://github.com/wolfiesch/omp-lora)
- Coding agent tasks on an RTX 5090: "Hard" average 18.7 min for Qwen4 (llama.cpp) vs 9.8 min for Inkling (Basalt); benchmark-v3 63.0 min vs 34.1 min; scores 99.9/100 vs 94.3/100 — [akitaonrails](https://github.com/akitaonrails/llm-opensource-benchmark)
- Defaults and levels:
  - Qwen4 defaults to `reasoning_effort="high"`; levels are xhigh/high/low/off ([Qwen model card](https://huggingface.co/Qwen/Qwen4-35B-A3B)). In vLLM "`none` (not `off`) disables thinking" ([vLLM recipe](https://recipes.vllm.ai/Qwen/Qwen4-35B-A3B)).
  - Inkling's chat template defaults to 0.9 ("high"), with levels none/minimal/low/medium/high/xhigh/max ([chat_template.jinja](https://huggingface.co/thinkingmachines/Inkling-2-Mini/blob/main/chat_template.jinja)).
- What happens at lower settings:
  - Qwen4 low vs high: 351 vs 480 thinking tokens per answer; high vs xhigh barely differs (538). Accuracy was 47/48 at low and 42/48 at high — [Novel Cognition](https://qwen4.novcog.us.com/)
  - Inkling at low effort beat Qwen4 at high on a 512-task extraction benchmark: F1 93.84% vs 92.17%, zero-scores 5 vs 15. "Qwen4 at high effort is slightly faster and more token-efficient, mostly due to tokenizer behavior." (Inkling on self-hosted vLLM, Qwen4 via OpenRouter FP8.) — [LiTianleli via AGI Hunt, 8 Dec](https://agihunt.info/en/p/1a252743a95d16209dc863fd597)
  - Qwen's own warning: "In multi-turn agentic tasks, lower reasoning effort does not always reduce overall task completion time… it can also lead to insufficient analysis, more failures, and repeated retries" — [Qwen model card](https://huggingface.co/Qwen/Qwen4-35B-A3B)
  - Inkling at low: "it appears to accept correction much more quickly" (dofm, [launch week]) — [HN](https://news.ycombinator.com/item?id=50581260)
  - Harness effect on agent scores (cited by Warren from Joel Niklaus's leaderboard): Qwen4 FP8 at high effort scored 62.1% in Claude Code down to 48.3% in Mistral Vibe; Inkling at max scored 48.5% in OpenCode down to 12.6% in Mistral Vibe — [Warren](https://joshuawarren.com/blog/inkling-vs-qwen4-harness-and-hardware-guide/)

### Inferences
- Per-task cost is a wash on AA's numbers ($0.55 vs $0.59). Locally, the faster-per-token model (usually Qwen4) wins on time, unless the engine favours Inkling.
- For a script: "turn the thinking down" is the shared advice. Neither vendor's default is the best local setting in the spot checks found.

### Gaps
- No controlled measurement of either model at every effort level on the same local hardware.
- AA has not published Qwen4 at its default "high" effort.

## 4. Software status today (llama.cpp, MLX/LM Studio, Ollama, vLLM, SGLang)

### Takeaway
Inkling's first-week llama.cpp failures (gibberish with about 130 perplexity, CPU-offload corruption, the tool-call grammar crash #32818) were all fixed between 21 and 23 November, and Unsloth re-uploaded its quants for mainline llama.cpp on 23 November. Still unfinished: Inkling on mlx-lm (draft PR, no tool calling, as of 6 Dec) and Inkling on vLLM (nightly only, release 0.35.0 pending). Qwen4 has mainline llama.cpp support (merged 3 Dec) and a fixed MTP bug, but on 5 Dec it was in vLLM main only, it needs `trust_remote_code` for its tokenizer, and one llama.cpp crash was still open.

### Cited Findings

**Inkling 2 Mini**
- llama.cpp support merged in PR #32694 (20 Nov) and first shipped in b12600. The loop-scale fix PR #32704 took perplexity from "130.43" to the expected "7.65" (21 Nov). The fix for corruption when looped-expert weights sat in system RAM (#32807) merged 22 Nov, with `--no-op-offload` as the interim workaround — [search summary of guides](https://computingforgeeks.com/run-inkling-2-mini-locally/); [Ollama #19826](https://github.com/ollama/ollama/issues/19826)
- Tool-call crash #32818 ("Unexpected empty grammar stack"): "Closed as completed on November 23, 2026, by ggerganov, 'in #32833'". There are no comments after 22 Nov, so there are no reports of it persisting — [llama.cpp #32818](https://github.com/ggml-org/llama.cpp/issues/32818)
- Unsloth, 23 Nov: "all quants were updated so mainline llama.cpp can load them"; Unsloth's own build gives about 1.9× faster decode than mainline (B200 110.77 vs 68.00 tok/s). The Q8_0 KV bug was fixed 23 Nov — [Unsloth Inkling](https://unsloth.ai/docs/models/inkling-2-mini)
- One still-open llama.cpp issue (#32744, memory-cache accounting) was listed in a guide; current status unverified — [search summary](https://oneaiapikey.com/resources/blog/inkling-2-mini-local-setup)
- MLX: mlx-lm PR #2086 is still a **Draft**. On 26 Nov: "Inkling 2 needs an mlx-lm with ml-explore/mlx-lm#2086, which no release has yet." Tool-call parser PR #2115 is separate and open. On 6 Dec mijuny reported 8.46 → 18.69 tok/s on an M1 Ultra from fused Metal kernels, offered as a follow-up "once #2086 lands" — [mlx-lm PR #2086](https://github.com/ml-explore/mlx-lm/pull/2086)
- Ollama: 0.40.18 (llama.cpp b12651) added PC support; old builds error with `unknown model architecture: 'inkling2_loop'` — [Ollama #19826](https://github.com/ollama/ollama/issues/19826)
- vLLM: "Requires vLLM 0.35.0 or later", which is not released yet, so it needs `vllm/vllm-openai:nightly`. Verified on GB200, B300, GB300, H100, H200 and DGX Spark. Context is capped at 262,144 on H100 and DGX Spark. Tool calling is opt-in — [vLLM recipe](https://recipes.vllm.ai/thinkingmachines/Inkling-2-Mini.md). This resolves the earlier launch-week report that the published image lacked H100/H200 code, at least in the recipe's claim.
- Still biting in agent use [post-fix]: Warren's multi-turn agent pack gave Inkling 0/10 "because it never emitted the tool-call format" (engine not specified for that run) — [Warren](https://joshuawarren.com/blog/inkling-vs-qwen4-harness-and-hardware-guide/)
- SGLang: no Inkling 2 Mini SGLang support or issues found.

**Qwen4-35B-A3B**
- llama.cpp: support starts at PR #33626, "merged on 3 December 2026" — [Unsloth](https://unsloth.ai/docs/models/qwen4); [Artificial Ignorance](https://www.artificialignorance.net/run-qwen4-35b-a3b-mac-apple-silicon/). The MTP norm bug #33723 was fixed 5 Dec. #33673 (CUDA crash with MTP draft depth ≥2 and two slots) was open as of 6 Dec — [llama.cpp #33673](https://github.com/ggml-org/llama.cpp/issues/33673)
- vLLM: "is not yet part of any official vLLM release" (5 Dec) — [OPAIRS](https://opairs-systems.com/en/insights/qwen4-35b-a3b-test-inkling-gpt-oss-sprachtreue). Dedicated `qwen4` Docker images for vLLM and SGLang exist — [HF blog](https://huggingface.co/blog/qwen4). For JSON output with thinking you need `--reasoning-parser qwen4` — [Plank](https://joinplank.com/fde-founder/benchmarking-qwen4-35b-a3b-against-inkling-2-mini-on-a-b300)
- `trust_remote_code`: the tokenizer "depends on `tiktoken`, and `trust_remote_code=True` is required"; the Jinja fallback can produce different token IDs — [Qwen model card](https://huggingface.co/Qwen/Qwen4-35B-A3B)
- n-gram table support: llama.cpp, oMLX and Strata keep it on SSD/NVMe; vLLM keeps it in host RAM by default — [Unsloth](https://unsloth.ai/docs/models/qwen4); [vLLM recipe](https://recipes.vllm.ai/Qwen/Qwen4-35B-A3B). Strata streams a Q8_0 table "via direct I/O and never touches VRAM or system RAM" — [carteakey](https://carteakey.dev/blog/local-inference/running-qwen4-35b-a3b-on-an-rtx-4070/)
- MLX: "mlx-lm support for the language model is on its way to the official repository"; oMLX has it — [HF blog](https://huggingface.co/blog/qwen4). The Unsloth MLX quant needs `patch_qwen4_moe()` and is text only — [Unsloth](https://unsloth.ai/docs/models/qwen4). No LM Studio Qwen4 documentation found.
- Ollama: v0.40.21 reportedly added Qwen4 (`qwen4_moe`), with a 24 GB footprint on Apple silicon (single blog, unverified) — [flaviocopes](https://flaviocopes.com/qwen4-35b-a3b/)
- Language drift (a model issue, not a plumbing issue): 5–10% of German answers contained Chinese characters, 12 of 192 with official FP8 in vLLM; reasoning raised the rate from 5% to 11%; Qwen3.6-35B-A3B produced 0 of 336. The issue is open with "no response from the maker yet" — [OPAIRS](https://opairs-systems.com/en/insights/qwen4-35b-a3b-test-inkling-gpt-oss-sprachtreue)
- LoRA in llama.cpp: a Heretic-v2 GGUF LoRA ran at about 23–25 tok/s in llama.cpp b13023 on an 8 GB card, and at 7.5 tok/s in RustingStrata 1.5.2, rising to 34.4 in v1.7.0 — [HF #57](https://huggingface.co/unsloth/Qwen4-35B-A3B-GGUF/discussions/57)

### Inferences
- In llama.cpp, Inkling now has about 2.5 weeks of fixes behind it; Qwen4 has under a week. On Macs, neither has official mlx-lm support; oMLX and Splash are the working paths. For servers, both need non-release vLLM builds as of early December.

### Gaps
- Could not confirm whether vLLM 0.35.0 has shipped since 6 Dec, or whether llama.cpp #33673 has been closed.
- No LM Studio-specific Qwen4 status found.

## 5. Serving many users: batch throughput, many agents, cost per million tokens

### Takeaway
On the one same-card test, Qwen4 serves 21–33% more total tokens than Inkling at 4–16 concurrent requests. By 30 requests the two tie on throughput and Qwen4's time to first token is about 9× worse. One self-report says Qwen4's sparse-expert advantage disappears beyond about 10 parallel agents. On a datacenter card Qwen4 reaches 2,660–4,400 tok/s aggregate. No self-hosted cost per million tokens was found for either model.

### Cited Findings
- Same card, vLLM (OPAIRS): see the concurrency table in section 2. At 30 concurrent, Qwen4 "queues requests"; at 60 short requests Inkling dropped to 786 tok/s (Qwen4 not measured) — [OPAIRS](https://opairs-systems.com/en/insights/qwen4-35b-a3b-test-inkling-gpt-oss-sprachtreue)
- u/grumd (self-report), 2× modded RTX 3080 20 GB, vLLM, NVFP4 + MTP: aggregate decode at 1/4/8/16 parallel requests was 120/400/700/1,100 tok/s without MTP and 190/537/910/1,480 with MTP n=1. Rule given as a paraphrase on the page: "beyond ~10 parallel agents this behaves like a dense 35B" — [Thomas Wilde Tech](https://thomaswildetech.com/software-development/ai-agents/hardware-comparison/qwen4-35b-a3b/)
- Qwen4 on datacenter cards:
  - H200 BF16 + MTP: about 2,660 tok/s at 64 concurrent (vLLM), about 2,180 (SGLang) — [HF blog](https://huggingface.co/blog/qwen4)
  - H200 FP8 + MTP-3: 354 tok/s single, 1,642 at 8 concurrent, against 50 / 329 for Qwen3.8-27B on the same card (u/RobertVanZandt) — [Thomas Wilde Tech](https://thomaswildetech.com/software-development/ai-agents/hardware-comparison/qwen4-35b-a3b/)
  - B300: 3,800–4,400 output tok/s "under heavy concurrency" using 5–7% of KV cache — [Plank](https://joinplank.com/fde-founder/benchmarking-qwen4-35b-a3b-against-inkling-2-mini-on-a-b300)
- Inkling serving:
  - vLLM recipe: on one GPU, "about 45, 32, and 20 sessions of 32K, 64K, and 128K tokens respectively run at 100 tokens/s per user"; GPU type not stated; a GB200 holds about 1.8 concurrent 1M-token requests — [vLLM recipe](https://recipes.vllm.ai/thinkingmachines/Inkling-2-Mini.md)
  - RTX 5090: 740 tok/s at 8 concurrent ([launch week], Blixild) — [dev.to](https://dev.to/jacek_garbuliski/inkling-2-mini-vs-qwen38-27b-and-arete-27b-on-agent-tasks-54ii)
- Prefix caching: Qwen4's hybrid linear-attention layers need vLLM's "align" mode, and LMCache is disabled in HF's recipe — [HF blog](https://huggingface.co/blog/qwen4); [vLLM-Ascend tutorial](https://github.com/vllm-project/vllm-ascend/blob/main/docs/source/tutorials/models/Qwen4-35B-A3B.md). Inkling on mlx-lm showed no prefix-cache hit when only the last message changed — [mlx-lm PR #2086](https://github.com/ml-explore/mlx-lm/pull/2086)
- API prices for reference (not self-hosted): Qwen4 $0.06 in / $0.36 out per million tokens; Inkling $0.15 / $0.50 — [vandatateam](https://vandatateam.com/blog/qwen4-35b-a3b-vs-inkling-2-mini-vs-glm-5-3-flash)

### Inferences
- For a team serving roughly 4–16 users from one card, Qwen4 gives more total tokens. For latency-sensitive serving at high concurrency, Inkling held time to first token far better in the only same-card test.

### Gaps
- **Self-hosted cost per million tokens: not found for either model.** It could be derived from rental price ÷ the aggregate tok/s above, but nobody has published that calculation.
- No Inkling vs Qwen4 batch comparison on H100/H200/B200.

## 6. Fine-tuning: LoRA today (Unsloth, Axolotl, TRL, Tinker, NeMo), memory, real results

### Takeaway
Both models can be LoRA fine-tuned today. Inkling is far easier on small hardware: Unsloth QLoRA peaks at 21.1 GB, so it fits a 24 GB card or free Kaggle 2×T4. Unsloth also documents 16-bit LoRA, full fine-tuning and export to GGUF and merged weights, and Thinking Machines' Tinker API supports it. Qwen4 fine-tuning is documented only as attention-only LoRA on 16-bit weights, with the routed experts and the 20B n-gram table frozen. It needs a datacenter GPU or several (NVIDIA's LoRA recipe uses 4×H100 at about 46 GiB each). Qwen4 has the more striking community result, though: a self-reported $12 LoRA run gave +14.6 points on SWE-bench Verified. No Tinker support for Qwen4 and no Axolotl recipe for either model was found.

### Cited Findings

**Inkling 2 Mini**
- Unsloth: "Local training with Unsloth works on 22GB VRAM"; "On 24 GB GPUs, Unsloth peaks at 21.1 GB, while TRL needs over 40 GB."
  - A100 80 GB at 2,048 tokens: 29.4 GiB vs 58.3 GiB (TRL); 9.09 vs 16.49 s per step.
  - 96 GB GPU, QLoRA: 25 GB peak, 3.05 s per step.
  - 96 GB GPU, 16-bit LoRA: 59 GB peak, 2.54 s per step.
  - 96 GB GPU, full fine-tune with experts frozen: 62 GB.
  - 96 GB GPU, full fine-tune of all 26B: "fits only with `optim = "lomo"` (peak 59 GB)".
  - Kaggle 2×T4: about 27 s per step. One T4 is not enough (4-bit weights are about 14.4 GB).
  - Loop pitfall: "with plain transformers 4-bit, the looped layers' message gates are quantized too and the first losses are 3.4-3.9 instead of 0.4-1.2"; Unsloth keeps `message_gate.down_proj` in 16-bit.
  - Export: merged 16-bit about 53 GB; GGUF export "needs about 150 GB of free disk"; a q4_k_m export produced 17.48 GB in about 21 min on Colab A100.
  - "vLLM fast inference is not supported for Inkling 2 training yet."
  - Fine-tuning support added 24 Nov.
  - [Unsloth Inkling fine-tuning](https://unsloth.ai/docs/models/inkling-2-mini/fine-tuning); [Unsloth Inkling](https://unsloth.ai/docs/models/inkling-2-mini)
- Tinker: available "for inference and customization" ([Thinking Machines](https://thinkingmachines.ai/news/inkling-2-mini/)); "LoRA trains one adapter per layer, shared by all three passes" ([tinker-cookbook](https://github.com/thinking-machines-lab/tinker-cookbook/blob/main/skills/inkling/SKILL.md)). No user report of Tinker fine-tune results was found.
- NVIDIA NeMo AutoModel, 4× GB200 (EP4): LoRA (rank 8, attention + routed experts) at 4.5 s per step and 44 GiB per GPU; full SFT at 6.3 s and 94 GiB; 128K packed SFT at 18.9 s and 116 GiB. "Pipeline parallelism and tensor parallelism greater than one are not available for this model." First step takes 11–14 min while FlexAttention compiles — [NVIDIA NeMo](https://docs.nvidia.com/nemo/automodel/model-coverage/vision-language-models/thinkingmachines/Inkling-2-Mini)
- **Real fine-tune report** (ai-muninn, 2–3 Dec):
  - Setup: one RTX 5090 (32 GB) under WSL2; Unsloth 2026.11.13; QLoRA NF4, rank 16 on attention Q/K/V/O plus the output gate, about 8.75M trainable parameters; 1,253 examples, 2 epochs.
  - Time and memory: 1.1 h; peak 25.6 GiB at 2,048 tokens, 34.9 GiB at 4,096.
  - Results: the deployed adapter passed 116/144 (corrected from 117) vs DeepSeek V4.1 Flash's 111/144. Translation regressed from 13 to 9 of 25. Scores fell from 125 (corrected to 120) on NF4 to 117 after moving to vLLM with the official NVFP4/MXFP8 checkpoint. Adapter tensor names had to be remapped for the serving engine. Right-truncating prompts removed the answer tokens from 470 examples, which needed a fix.
  - [ai-muninn](https://ai-muninn.com/en/blog/inkling-own-work-sft)

**Qwen4-35B-A3B**
- Unsloth guide: attention-only LoRA "keeps the vision layers, routed experts and engram frozen"; r=16, alpha=16, lr 2e-4; `load_in_4bit = False`. No Qwen4-specific VRAM figure: "Check how much VRAM the run uses before raising the context length." Keep `packing = False`; use the reference tokenizer (`trust_remote_code=True`), because the Jinja template "can yield different IDs". Conversations over 1,024 tokens are skipped — [Unsloth Qwen4 train](https://unsloth.ai/docs/models/qwen4/train)
- Unsloth release notes: a Qwen4 LoRA saved as a GGUF adapter now loads on the Qwen4 GGUF in llama.cpp; `finetune_mlp_modules = False` no longer puts LoRA on the experts — [Unsloth releases](https://github.com/unslothai/unsloth/releases) (via [vibeleaderboard summary](https://www.vibeleaderboard.ai/intel/73d6fb1b-71ed-4627-9f7a-d489acf535a2))
- NVIDIA NeMo AutoModel, H100 80 GB: LoRA on 4 GPUs (EP4) at 1.21 s per step, 46.3 GiB peak per GPU; full SFT on 16 GPUs (2 nodes) at 1.18 s, 53.0 GiB per GPU. The 20.5B Engram table is sharded across ranks in full SFT, and the "55.5B trainable parameters" count implies it is trained there — [NVIDIA NeMo Qwen4](https://docs.nvidia.com/nemo/automodel/model-coverage/vision-language-models/qwen/Qwen4-35B-A3B)
- Base size: about 114 GB in bf16, "mostly because of that frozen table" — [rico03 LoRA card](https://huggingface.co/rico03/Qwen4-35B-A3B-Claude-Opus-Reasoning-Distilled)
- **Real fine-tune report** (omp-lora, self-reported, undated):
  - Setup: PEFT LoRA SFT on an H200, "~$12 LoRA H200"; teacher DeepSeek-V4.1-Flash; "~$50 end-to-end".
  - SWE-bench Verified (500 tasks, vLLM): 299 → 372 (59.8% → 74.4%, +14.6 pts, 95% CI +10.8 to +18.4).
  - Per task: wall time 436.7 → 189.0 s; output tokens 34,666 → 13,765; timeouts 211 → 33.
  - The shipped MTP draft head lost agreement after the LoRA, so the author retuned it: acceptance 0.511 → 0.753, decode 41.4 → 51.5 tok/s.
  - [omp-lora](https://github.com/wolfiesch/omp-lora)
- Other community LoRAs, all freezing the engram and experts: an RL LoRA reporting +6.3 to +41.6 pp on agent suites, served via vLLM multi-LoRA ([rdsm](https://huggingface.co/rdsm/qwen4_hermes_tune-qwen4-35b-a3b-rl-lora)); a rank-16 QLoRA "German fix" on attention and Gated-DeltaNet projections ([Max77788990](https://huggingface.co/Max77788990/Qwen4-35B-A3B-German-Fix-LoRA)); a EuroPolyglot LoRA ([RheinIndustries](https://huggingface.co/RheinIndustries/Qwen4-35B-A3B-EuroPolyglot-LoRA)). Search summaries only; cards not read in full.

### Inferences
- For a company fine-tuning for clients: Inkling is the cheaper experiment. It trains on one 24–32 GB card, exports to GGUF and NVFP4, and the vendor's Tinker API is a hosted option. Qwen4 needs H200-class or multi-GPU hardware and freezes about 55% of its parameters (experts plus table). Its fine-tunes travel well, though: GGUF LoRA adapters work in llama.cpp, and vLLM supports multi-LoRA.
- Two traps specific to these architectures: Inkling's loop message gates break under naive 4-bit (Unsloth handles it); Qwen4's MTP draft head loses speed after a LoRA unless it is retuned.
- The language-drift LoRAs appearing within days ("German fix", "EuroPolyglot") are themselves evidence that Qwen4's Chinese-character leakage is a real problem for European deployments.

### Gaps
- No Tinker support for Qwen4 found; no Axolotl recipe found for either model; no TRL-specific Qwen4 report.
- No Qwen4 QLoRA (4-bit base) VRAM figure published by Unsloth.
- No report of fine-tuning the n-gram table itself (beyond NeMo's full SFT implying it), or of fine-tuning Inkling's loop count.
- No first-hand Tinker fine-tune outcome for Inkling 2 Mini.

## 7. Energy per task

### Takeaway
Nobody has measured energy per task for both models. The closest thing is board power on the same card under vLLM: 176–191 W for Inkling and 166–189 W for Qwen4. Since Qwen4 delivered more tokens per second at 4–16 users on that card, it likely uses less energy per token there, but this has not been measured.

### Cited Findings
- Same card (RTX PRO 4500, 200 W cap) under load: Inkling 176–191 W, Qwen4 166–189 W — [OPAIRS](https://opairs-systems.com/en/insights/qwen4-35b-a3b-test-inkling-gpt-oss-sprachtreue)
- Qwen4 alone, M5 Max, oMLX + MTP, 8-bit: 0.41 J/token vs Flash-Next 0.60–0.72, but "at its default High thinking it generated roughly twice as many tokens, so the full 30-cell run cost about the same… the thinking level is the power switch" (u/trim-turner-shah) — [Thomas Wilde Tech](https://thomaswildetech.com/software-development/ai-agents/hardware-comparison/qwen4-35b-a3b/)
- Inkling alone: Stanford Hazy Research / Scaling Intelligence on a DGX Spark scored 0.703 intelligence-per-joule vs 0.430 for Qwen3.6-35B-A3B (not Qwen4) — [dev.to (search summary)](https://dev.to/paullovelace/inkling-2-mini-loops-its-way-past-bigger-models-on-your-laptop-32g0)

### Inferences
- On the measured per-token powers and speeds, energy per task will track tokens per task. On AA's long tasks Qwen4 writes about 35% more tokens (205k vs 152k); on short Mac jobs it writes about 35% fewer. The sign of the energy difference therefore depends on the workload.

### Gaps
- No same-machine J/token or Wh-per-task measurement of both models.
