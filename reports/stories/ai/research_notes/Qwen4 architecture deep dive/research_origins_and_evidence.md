# Research origins and published evidence for each building block of Qwen4-35B-A3B (notes as of 6 Dec 2026)

Evidence labels used in every bullet: **[Peer-reviewed]** = accepted conference paper; **[Preprint]** = arXiv/Zenodo, not peer-reviewed; **[Lab claim]** = self-reported by the lab that built the method or model (tech reports, blogs); **[Engineering]** = serving-framework benchmark or pull request; **[Expert opinion]** = blog, newsletter or interview analysis; **[Secondary]** = aggregator or third-party summary. The Qwen4 component descriptions come from the brief (model card) and were not re-verified, per scope.

## 1. Gated DeltaNet linear attention (3 of every 4 layers): origin, core idea, the exact-recall weakness, and the hybrid fix

### Takeaway
Gated DeltaNet (Songlin Yang, Jan Kautz, Ali Hatamizadeh; NVIDIA and MIT; arXiv December 2024, ICLR 2025) combines Mamba-2's "forget" gate with DeltaNet's "erase-then-write" delta rule. The result is a fixed-size memory that beats Mamba-2 and DeltaNet at matched scale. But a fixed-size memory cannot copy or exactly retrieve arbitrary long context. A theory proof (ICML 2024) and recall studies from 2023–2026 show this, so every production use mixes in some attention layers. Controlled studies point to roughly 3:1 to 6:1 linear-to-attention ratios for near-Transformer recall. Qwen3-Next (September 2025) adopted 3:1, and Qwen3.5, Kimi Linear and Olmo Hybrid all converged on the same ratio.

### Cited Findings

**Lineage (who invented what, when)**
- The delta rule dates to Widrow et al. (1960); DeltaNet is the linear Transformer that uses it (Schlag et al., 2021). In the Gated DeltaNet paper's words: "the linear Transformer with the delta rule (Widrow et al., 1960), known as DeltaNet (Schlag et al., 2021a; Yang et al., 2024b), selectively updates memory by (softly) replacing an old key-value pair with the incoming one in a sequential manner." [Peer-reviewed] — [Gated DeltaNet, arXiv 2412.06464](https://arxiv.org/abs/2412.06464)
- DeltaNet's weakness before gating: "since this process only modifies a single key-value pair at a time, the model lacks the ability to rapidly clear outdated or irrelevant information... DeltaNet has been found to perform moderately on real-world tasks." [Peer-reviewed] — [Gated DeltaNet](https://arxiv.org/abs/2412.06464)
- Songlin Yang's NeurIPS 2024 paper made DeltaNet trainable in parallel ("Parallelizing Linear Transformers with the Delta Rule over Sequence Length", with Bailin Wang, Yu Zhang, Yikang Shen, Yoon Kim). She notes DeltaNet "was initially designed to improve associative recall performance but remained largely overlooked until this work." [Expert opinion, author's blog, 2024] — [Songlin Yang, "DeltaNet Explained (Part I)"](https://sustcsonglin.github.io/blog/2024/deltanet-1/)
- Mamba-2 (Tri Dao and Albert Gu, arXiv May 2024; ICML 2024): "Our state space duality (SSD) framework allows us to design a new architecture (Mamba-2) whose core layer is an a refinement of Mamba's selective SSM that is 2-8× faster, while continuing to be competitive with Transformers on language modeling." [Peer-reviewed] — [arXiv 2405.21060](https://arxiv.org/abs/2405.21060). The ICML 2024 listing comes from an aggregator. [Secondary] — [ICML 2024 accepted list](https://aiconfpaper.com/conferences/icml-2024)
- Gated DeltaNet authors and affiliations: Songlin Yang (MIT CSAIL; "Work done during SY's internship at NVIDIA"), Jan Kautz and Ali Hatamizadeh (NVIDIA). [Peer-reviewed] — [arXiv 2412.06464](https://arxiv.org/abs/2412.06464). Kimi Linear's reference list gives the venue as "In Proceedings of ICLR, 2025". — [Kimi Linear paper](https://arxiv.org/html/2510.26692v2)

**Core idea (exact quotes)**
- "We observe that these mechanisms are complementary—gating enables rapid memory erasure while the delta rule facilitates targeted updates." [Peer-reviewed] — [Gated DeltaNet abstract](https://arxiv.org/abs/2412.06464)
- "it can promptly clear memory by setting α_t→0, while selectively updating specific content without affecting other information by setting α_t→1 (effectively switching to the pure delta rule)." [Peer-reviewed] — [Gated DeltaNet](https://arxiv.org/abs/2412.06464)
- Results at matched scale (1.3B parameters, 100B FineWeb-Edu tokens): "Gated DeltaNet consistently outperforms other linear models, including RetNet, HGRN2, Mamba, Mamba2, and DeltaNet, at both scales." On needle-in-a-haystack, "Mamba2 degrades significantly beyond 2K sequences since it decays historical information too quickly." [Peer-reviewed] — [Gated DeltaNet](https://arxiv.org/abs/2412.06464)
- Speed cost: "Gated DeltaNet achieving essentially the same throughput as DeltaNet. Both are slightly slower than Mamba2 (2-3K tokens/sec) due to their more expressive transition matrices." [Peer-reviewed] — [Gated DeltaNet](https://arxiv.org/abs/2412.06464)
- The authors flag the limit themselves: "Linear transformers have limitations in modeling local shifts and comparisons, and their fixed state size makes it hard for retrieval tasks." This is why they also built hybrids with sliding-window attention (GatedDeltaNet-H1 and H2). [Peer-reviewed] — [Gated DeltaNet](https://arxiv.org/abs/2412.06464)
- Plain-language version: "α (alpha) regulates how much of the old memory to forget (decay). β (beta) regulates how much the current token at time step t updates the memory." [Expert opinion, 4 Nov 2025] — [Raschka, "Beyond Standard LLMs"](https://magazine.sebastianraschka.com/p/beyond-standard-llms)

**The known weakness: exact recall, associative recall and copying**
- Theory, "Repeat After Me" (Jelassi, Brandfonbrener, Kakade, Malach; arXiv 1 Feb 2024; ICML 2024): "we... prove that a two layer transformer can copy strings of exponential length while GSSMs are fundamentally limited by their fixed-size latent state." They also found that "transformer models dramatically outperform state space models at copying and retrieving information from context." [Peer-reviewed] — [arXiv 2402.01032](https://arxiv.org/abs/2402.01032); venue per [ICML 2024 list](https://aiconfpaper.com/conferences/icml-2024) [Secondary]
- Same paper, the hard limit: "GSSMs cannot accurately copy strings with more bits than the size of the latent state." Perplexity hides the gap: "This is especially notable since the Mamba models achieve lower perplexity than the Pythia models." [Peer-reviewed] — [arXiv 2402.01032](https://arxiv.org/abs/2402.01032)
- Zoology (Arora et al., arXiv Dec 2023): "82% of the gap is explained by each model's ability to recall information that is previously mentioned in-context". Also: "a 70M parameter attention model outperforms a 1.4 billion parameter gated-convolution model on associative recall." These recall events are "only representing 6.4% of all tokens in the Pile." [Preprint; venue not verified] — [arXiv 2312.04927](https://arxiv.org/abs/2312.04927)
- Based (Arora et al., arXiv Feb 2024; ICML 2024 spotlight): "we identify a key tradeoff between a model's state size and recall ability... efficient alternatives to attention (e.g. H3, Mamba, RWKV) maintain a fixed-size recurrent state, but struggle at recall." On recall-intensive tasks, attention beats Mamba "by 32.2 accuracy points". Based itself enables "up to 24× higher throughput than ... FlashAttention-2." [Peer-reviewed] — [arXiv 2402.18668](https://arxiv.org/abs/2402.18668); venue per [ICML 2024 list](https://aiconfpaper.com/conferences/icml-2024)
- NVIDIA 8B study (Waleffe et al., arXiv June 2024): pure Mamba and Mamba-2 "lag behind Transformer models when it comes to in-context learning and recalling information from the context." After 1.1T tokens they were "nearly 15 points lower" on MMLU, and "Phonebook and standard long-context benchmark tasks remain challenging for SSM models regardless of the number of training tokens." [Preprint / lab tech report] — [arXiv 2406.07887](https://arxiv.org/abs/2406.07887)
- Plain-language version: "Unfortunately, there is no free lunch. The fixed-size state matrix in linear attention means it cannot perfectly preserve all historical information, making exact retrieval particularly challenging." Quoting David Eagleman: "The enemy of memory is not time; it's other memories." [Expert opinion] — [Songlin Yang blog](https://sustcsonglin.github.io/blog/2024/deltanet-1/)
- 2026, Retrievit (arXiv March 2026): hybrids "match or exceed Transformers in data efficiency and extrapolation for information-dense context retrieval. However, Transformers maintain superiority in position retrieval tasks." [Preprint; synthetic tasks] — [arXiv 2603.02874](https://arxiv.org/abs/2603.02874)
- 2026, "Competing Learning in Hybrid Architectures" (Shen, Chen, Qiao, Xiao, Han, Liu; October 2026): "modern recurrence learns retrieval functions faster than softmax attention, causing attention to fail to learn retrieval in most cases." Their fix is staged training, tested "on models up to 1B parameters". [Preprint] — [HF paper page, arXiv 2610.26830](https://huggingface.co/papers/2610.26830)
- 2026, HydraHead (arXiv June 2026): "While most hybrid models degrade to near-zero performance at 256K, HydraHead sustains 94.53% (Single) and 52.70% (Multi-Key)" on RULER. The setup is Qwen3-1.7B-based with 15B tokens of transfer training; Jet-Nemotron-2B "falls behind HydraHead by more than 50 percentage points at context lengths ≥ 64K". [Preprint; small scale] — [arXiv 2606.20097](https://arxiv.org/html/2606.20097)

**How hybrids are argued to fix it, and with what ratio**
- NVIDIA 2024: the best 8B hybrid was "43% Mamba-2, 7% self-attention, and 50% MLP layers" (24 Mamba-2, 4 attention, 28 MLP layers). It "exceeds a corresponding Transformer on all 12 short-context benchmarks", scored 3.5 points higher on MMLU, and at 128K "can perform the Phonebook lookup task perfectly even when the phone book contains more than 150K tokens". However, "three multi-document question answering tasks... challenged the long-context hybrid models." [Preprint / lab tech report] — [arXiv 2406.07887](https://arxiv.org/abs/2406.07887)
- "A Systematic Analysis of Hybrid Linear Attention" (Dustin Wang, Rui-Jie Zhu, Taylor Kergan et al.; arXiv July 2025) trained 72 models (340M parameters on 20B tokens, and 1.3B on 100B tokens). Key finding: "While language modeling remains stable across linear-to-full attention ratios, recall significantly improves with increased full attention layers, particularly below a 3:1 ratio." Recommendation: "HGRN-2 or GatedDeltaNet with a linear-to-full ratio between 3:1 and 6:1." [Preprint] — [arXiv 2507.06457](https://arxiv.org/html/2507.06457v2)
- Same study, RULER averages: GatedDeltaNet hybrid 3:1 = 0.440, HGRN2 hybrid 6:1 = 0.434, Transformer = 0.423. Averaged across linear families, recall is 0.256 for pure linear vs 0.397 at 3:1. Also, "superior standalone linear models do not necessarily excel in hybrids." [Preprint] — [arXiv 2507.06457](https://arxiv.org/html/2507.06457v2)
- Qwen3-Next (Qwen, September 2025): "linear attention is fast but weak at recall; standard attention is expensive and slow during inference... Gated DeltaNet offers stronger in-context learning ability than commonly used methods like Sliding Window Attention or Mamba2. When we mix Gated DeltaNet with standard attention at a 3:1 ratio (75% layers use Gated DeltaNet, 25% keep standard attention), the model consistently outperforms any monolithic architecture." [Lab claim] — [Qwen3-Next blog (Alibaba Cloud repost, 14 Oct 2025)](https://www.alibabacloud.com/blog/qwen3-next-towards-ultimate-training-%26-inference-efficiency_602580)
- Qwen3-Next efficiency and costs: the base model matches dense Qwen3-32B "while using less than 10% of its training cost (GPU hours)" and delivers "more than 10x higher throughput" beyond 32K context. Qwen also had to "solve the long-standing stability and efficiency issues in reinforcement learning (RL) training caused by the hybrid attention + high-sparsity MoE architecture." [Lab claim] — [Qwen3-Next blog](https://www.alibabacloud.com/blog/qwen3-next-towards-ultimate-training-%26-inference-efficiency_602580). Layer layout: 48 layers = 36 Gated DeltaNet + 12 gated attention. — [Raschka model gallery](https://sebastianraschka.com/llm-architecture-gallery/models/qwen3-next-80b-a3b/)
- Kimi Linear (Moonshot, arXiv Oct 2025) extends Gated DeltaNet with finer gating ("Kimi Delta Attention") at a 3:1 ratio. Claim: "for the first time, outperforms full attention under fair comparisons", "reducing KV cache usage by up to 75% and achieving up to 6× decoding throughput for a 1M context." Their own caveat: "Long-context retrieval remains the primary bottleneck for pure linear attention." [Lab claim] — [arXiv 2510.26692](https://arxiv.org/html/2510.26692v2)
- Olmo Hybrid (AI2, March 2026), as reported by Lambert: "hybrid GDN (3:1 ratio of layers) > pure GDN (all RNN layers) > standard transformer (all attention) > hybrid Mamba2 > pure Mamba2. The crucial point was that these gaps maintained when scaling to more parameters and compute." [Lab claim via expert newsletter, 5 Mar 2026] — [Interconnects](https://www.interconnects.ai/p/olmo-hybrid-and-future-llm-architectures)
- Qwen3.5 kept the 3:1 backbone; for example, the 60-layer Qwen3.5 397B-A17B "repeats the four-layer group 15 times". [Expert opinion, 2026] — [Raschka, Hybrid Attention gallery page](https://sebastianraschka.com/llm-architecture-gallery/hybrid-attention/)
- 2026 work argues layer-level 3:1 may not be optimal. A head-level hybrid "With an overall FA-to-LA ratio less than 1:3... retains strong language modeling... while improving retrieval and substantially strengthening zero-shot long-context extrapolation over Transformer, LA, and a 1:3 layer-wise hybrid baseline." [Preprint, Sept 2026] — [arXiv 2609.02986](https://doi.org/10.48550/arxiv.2609.02986)

**What independent researchers said about Qwen3-Next (2025)**
- Raschka: "The downside of this recurrent state update is that, compared to regular (or gated) attention, it sacrifices the global context modeling ability that comes from full pairwise attention." He adds that the memory "is a fixed size and thus more efficient, but it compresses past context into a single hidden state similar to RNNs." [Expert opinion, 4 Nov 2025] — [Beyond Standard LLMs](https://magazine.sebastianraschka.com/p/beyond-standard-llms)
- Lambert and Brand: Qwen3-Next "could be the groundwork for the next generation of Qwen models". They quote Junyang Lin: "we have been doing experiments on hybrid models and linear attention for about a year. We believe that our solution should be at least a stable and solid solution to new model architecture for super long context!" [Expert opinion, 18 Oct 2025] — [Interconnects, Latest open artifacts #15](https://www.interconnects.ai/p/latest-open-models-15-its-qwens-world)
- NVIDIA on the engineering cost: "Less mature software stacks lack pre-optimized primitives for novel architectures or the specific fusions required to make the constant switching between attention types efficient." [Vendor blog, 15 Sep 2025] — [NVIDIA Technical Blog](https://developer.nvidia.com/blog/new-open-source-qwen3-next-models-preview-hybrid-moe-architecture-delivering-improved-accuracy-and-accelerated-parallel-processing-across-nvidia-platform/)
- Caution on attribution: "Model-level results include many other choices, including training data, MoE design, numerical precision, and optimized kernels. Without matched ablations, a throughput or quality comparison cannot be assigned to the hybrid schedule alone." [Expert opinion, 2026] — [Raschka, Hybrid Attention page](https://sebastianraschka.com/llm-architecture-gallery/hybrid-attention/)
- Date conflict: Raschka's November 2025 article says Qwen3-Next came "in August". His model gallery dates it 2025-09-09, and NVIDIA's blog is dated 15 Sep 2025. — [Beyond Standard LLMs](https://magazine.sebastianraschka.com/p/beyond-standard-llms); [Raschka gallery](https://sebastianraschka.com/llm-architecture-gallery/models/qwen3-next-80b-a3b/)

### Inferences
- Qwen4's 3:1 schedule is the ratio the field converged on: Qwen3-Next, Qwen3.5, Kimi Linear and Olmo Hybrid. It sits at the recall-friendly end of the 3:1–6:1 range from the systematic study. What is new in Qwen4 (per the brief) is that the 1-in-4 "exact recall" layers are themselves sparse (QSA), not full attention.
- The copying limit applies to every Gated DeltaNet layer. In Qwen4, the only lossless path back to arbitrary earlier tokens therefore runs through the QSA layers, and each of those sees at most 2,048 selected tokens per query. This stacks two kinds of compression, which no public study has tested at scale (see Gaps).
- Most hybrid-ratio evidence comes from models of 1.3B–8B parameters and from synthetic recall or RULER tests. The production-scale "hybrid ≥ full attention" claims (Qwen, Moonshot, AI2) are lab-reported.

### Gaps
- I found no public controlled study of a Gated DeltaNet hybrid whose attention layers are sparse (DSA/QSA-like) rather than full. The closest is a NeurIPS 2026 slide deck showing that Qwen3.5's attention layers tolerate training-free 50× sparsity (see Section 2). I could not read the underlying paper.
- Qwen did not publish ablation numbers behind its 3:1 choice; the blog gives only the claim.
- I did not collect independent long-context evaluations of Qwen3-Next (e.g., Fiction.liveBench, AA-LCR).

## 2. Sparse attention with a learned indexer: QSA vs DeepSeek Sparse Attention, Native Sparse Attention and MoBA

### Takeaway
As described in the brief, QSA borrows from three 2025 lines of work: MoBA's "score a block by the average of its keys", DeepSeek Sparse Attention's "lightning indexer + top-2,048 tokens", and DeepSeek-V4's 2026 "compress every 4 tokens, then index". Lab evidence from DeepSeek, Moonshot and MiniMax says sparse attention trained into the model ("native") roughly matches full attention while cutting long-context cost severalfold. NSA won an ACL 2025 Best Paper award. Independent evidence (Sparse Frontier, ACL Findings 2026, on training-free methods) shows quality loss is task-dependent. Known failure modes:
- sparse gradients during supervised fine-tuning (MoBA)
- retrieval heads pruned when sparsity is added after pretraining (NSA's argument)
- irreversible selection when discarded tokens later matter

### Cited Findings

**DeepSeek Sparse Attention (DSA): DeepSeek-V3.2-Exp (Sept 2025), DeepSeek-V3.2 paper (Dec 2025)**
- "The prototype of DSA primarily consists of two components: a lightning indexer and a fine-grained token selection mechanism." On the indexer: "Given that the lightning indexer has a small number of heads and can be implemented in FP8, its computational efficiency is remarkable." [Lab claim] — [DeepSeek-V3.2, arXiv 2512.02556](https://arxiv.org/abs/2512.02556)
- Budget and training: DeepSeek "select[s] 2048 key-value tokens for each query token". The indexer is first warmed up with dense attention and a KL loss to mimic the main attention, then sparse training runs for 943.7B tokens. "we detach the indexer input from the computational graph for separate optimization." [Lab claim] — [DeepSeek-V3.2](https://arxiv.org/abs/2512.02556)
- Cost: DSA reduces core attention "from O(L²) to O(Lk)... Although the lightning indexer still has a complexity of O(L²), it requires much less computation compared with MLA." [Lab claim] — [DeepSeek-V3.2](https://arxiv.org/abs/2512.02556)
- Quality: "we do not observe substantial performance degradation compared with DeepSeek-V3.1-Terminus, on both short- and long-context tasks". ChatbotArena Elo scores (10 Nov 2025) were "closely matched". DeepSeek cites independent evaluations: AA-LCR "four points higher" and Fiction.liveBench "consistently outperforms". DSA was "the only architectural modification", added "through continued training". [Lab claim citing third-party evals] — [DeepSeek-V3.2](https://arxiv.org/abs/2512.02556)

**Native Sparse Attention (NSA): Yuan et al., DeepSeek + Peking University + University of Washington; arXiv Feb 2025; ACL 2025 Best Paper**
- Design: "three attention paths: compressed coarse-grained tokens, selectively retained fine-grained tokens, and sliding windows for local contextual information." [Peer-reviewed] — [arXiv 2502.11089](https://arxiv.org/abs/2502.11089)
- Result: "experiments show the model pretrained with NSA maintains or exceeds Full Attention models across general benchmarks, long-context tasks, and instruction-based reasoning" (27B backbone, 260B tokens). [Peer-reviewed] — [ACL Anthology PDF](https://aclanthology.org/2025.acl-long.1126.pdf)
- Speed: Peking University reports up to 9× training speedup and 11× decoding speedup on 64K sequences. [Lab/university claim, 1 Aug 2025] — [PKU CS news](https://cs.pku.edu.cn/info/1263/3901.htm). The Best Paper award is confirmed by the [South China Morning Post, 31 Jul 2025](https://www.scmp.com/tech/big-tech/article/3320255/deepseek-founder-shares-best-paper-award-top-global-ai-research-conference).
- Why bolting sparsity onto an already-trained dense model fails: "top 20% attention can only cover 70% of the total attention scores, rendering structures like retrieval heads in pretrained models vulnerable to pruning during inference." [Peer-reviewed] — [arXiv 2502.11089](https://arxiv.org/abs/2502.11089)
- A hardware pitfall with grouped-query attention: "the memory access volume of KV-cache corresponds to the union of selections from all query heads within the same GQA group." [Peer-reviewed] — [arXiv 2502.11089](https://arxiv.org/abs/2502.11089)

**MoBA: Moonshot AI, arXiv Feb 2025**
- Block scoring: "the score s_i is computed by the inner product between q and the mean pooling of K[I_i] along the sequence dimension". Each query then picks the top-k blocks, as in mixture-of-experts routing. [Lab claim / preprint] — [arXiv 2502.13189](https://arxiv.org/abs/2502.13189)
- Deployment and speed: "MoBA has already been deployed to support Kimi's long-context requests." It gives "a speedup ratio of up to 6.5x when prefilling 1M tokens" and 16× at 10M tokens. RULER: 0.7818 (MoBA) vs 0.7849 (full attention). [Lab claim] — [arXiv 2502.13189](https://arxiv.org/abs/2502.13189)
- Failure modes: "MoBA sometimes results in suboptimal performance during SFT". The authors suspect a "sparse gradient challenge" from loss masking. Their fix is "switching the last several Transformer layers from MoBA to full attention". In evaluation, "MoBA is used for prefill only, while we switch to full attention during generation for better performance." [Lab claim] — [arXiv 2502.13189](https://arxiv.org/abs/2502.13189)

**2026 descendants (the closest relatives of QSA)**
- DeepSeek-V4 "Compressed Sparse Attention" (arXiv June 2026): "it first compresses the Key-Value (KV) cache of every m tokens into one entry, and then applies DeepSeek Sparse Attention (DSA) where each query token attends to only k compressed KV entries." It is interleaved with "Heavily Compressed Attention" (dense attention over heavier compression) plus a sliding-window branch. The paper says "a smaller attention top-k is chosen in DeepSeek-V4 series" and runs the lightning indexer in FP4. [Lab claim] — [DeepSeek-V4 paper](https://arxiv.org/html/2606.19348)
- The Hugging Face implementation lists the compression rate as "compress_rate_csa, default m=4" with a "Lightning Indexer... that... gathers the top index_topk blocks per query". [Secondary / implementation docs] — [HF Transformers DeepSeek-V4 docs](https://huggingface.co/docs/transformers/model_doc/deepseek_v4)
- Efficiency: at 1M context, "DeepSeek-V4-Pro... attains only 27% of the single-token FLOPs... and 10% of the KV cache size relative to DeepSeek-V3.2." [Lab claim] — [DeepSeek-V4 paper](https://arxiv.org/html/2606.19348)
- MiniMax Sparse Attention (arXiv June 2026; used in MiniMax-M3) is block-sparse over grouped-query attention with a separate index branch: "MSA performs on par with GQA while reducing per-token attention compute by 28.4× at 1M context... 14.2× prefill and 7.6× decoding wall-clock speedups on H800." [Lab claim] — [arXiv 2606.13392](https://arxiv.org/html/2606.13392v2). A secondary write-up puts the configuration at block size 128 × k = 16 = 2,048 tokens per query per group. [Secondary] — [Ziyang blog](https://weiziyang.wiki/posts/model-architecture/llm-attention-architecture-linear-vs-sparse)
- MiniMax compares itself directly to DSA and MoBA: "MSA can partition the KV into blocks more precisely, achieving higher effective context coverage"; "across multiple ablations, MSA matched full attention on the vast majority of capabilities." [Lab claim, 2026] — [MiniMax M3 blog](https://www.minimax.io/blog/minimax-m3)

**Independent evidence on quality loss and failure modes**
- The Sparse Frontier (Nawrot et al.; arXiv Apr 2025; ACL Findings 2026) tested training-free methods on Qwen2.5, Llama 3.1 and Gemma 3 (4B–72B), 16K–128K tokens, at up to 0.95 sparsity. Findings: "larger sparse models outperform smaller dense ones at equivalent cost, improving the Pareto frontier"; "Neither strategy dominates—the optimal choice is task-dependent." [Peer-reviewed] — [arXiv 2504.17768](https://arxiv.org/abs/2504.17768); [ACL Anthology](https://aclanthology.org/2026.findings-acl.1926/)
- Same study, where it breaks: for Qwen at 128K prefilling, "sparsity 0.8–0.93 (i.e., 1/5 to 1/15 attention budget) remain optimal, while sparsity 0.95 (1/20 budget) falls below the optimal boundary." Also, "irreversible compression is detrimental when discarded tokens become relevant later." [Peer-reviewed] — [arXiv 2504.17768](https://arxiv.org/abs/2504.17768)
- Survey framing: sparse attention "reduces score computation and memory traffic, but its effectiveness depends on retaining the evidence relevant to each query." [Preprint, Sept 2026] — [The Evolution of Attention in LLMs, arXiv 2609.39661](https://arxiv.org/abs/2609.39661)
- NeurIPS 2026 slides ("Long-Context Language Models Require Extreme Sparsity in Context Dimension"): training-free 50× sparsity kept hybrids near dense (Qwen3.5-27B 92.8 → 91.0; Gemma3-27B 85.9 → 85.2 on RULER-HARD 32K). Dense Llama3-8B dropped from 87.9 to 74.1, and to 8.6 from 29.6 at 128K. [Conference slides; underlying paper not read] — [NeurIPS 2026 slides](https://neurips.cc/media/neurips-2026/Slides/140121.pdf)

### Inferences
- QSA as described ("average keys over groups of 4 tokens; pick up to 512 groups = 2,048 tokens") is closest to a combination of:
  - MoBA's mean-pooled block scoring, at a much smaller block size (4 tokens vs MoBA's 4,096)
  - DeepSeek's 2,048-token budget (DSA) and its 4-token compression (V4)
  - MiniMax's 2,048-token budget (MSA)

  The 2,048-token budget recurs across DSA, MSA and QSA.
- At 128K context, 2,048 selected tokens is 1/64 of the context (about 98.4% sparsity; my arithmetic). Training-free methods start falling off at 1/20, so QSA's quality must come from training the indexer into the model, as with DSA, NSA and MSA.
- Scoring 4-token groups instead of single tokens cuts the indexer's quadratic scoring work about 4× versus DSA's per-token indexer (my arithmetic, assuming one score per group). The trade-off is that averaging can blur a single crucial token inside its group. NSA and DeepSeek-V4 keep a sliding-window branch to protect local detail; the brief does not say whether QSA has one.

### Gaps
- I found no independent, non-lab controlled evaluation of a natively trained indexer (DSA-, MSA- or QSA-style) at frontier scale. DSA's "no degradation" claim is DeepSeek's, citing third-party leaderboards.
- The exact DeepSeek-V4 top-k value was not captured.
- I don't know whether QSA includes a sliding/local window or attention sink.

## 3. The counter-evidence: MiniMax's move away from linear/hybrid attention, what happened next, and 2026 critiques of hybrids

### Takeaway
MiniMax's pre-training lead, Haohai Sun, explained on 29 Oct 2025 why MiniMax-M2 went back to full attention. His reasons:
- **Evaluation blind spots:** hybrids looked equal on saturated benchmarks but showed "clear deficits in complex, multi-hop reasoning tasks" at scale.
- **The compute cost of detecting such deficits.**
- **RL precision problems.**
- **Immature infrastructure:** memory-bound kernels, low-precision state, prefix caching, speculative decoding.

MiniMax's May 2026 technical report quantified the long-context loss for sliding-window hybrids (RULER 128K: 90 vs 72). Two caveats matter for fairness. MiniMax's direct evidence covers Lightning-attention and sliding-window hybrids, not Gated DeltaNet. And in 2026 MiniMax moved to *sparse* attention (M3), not back to linear. Meanwhile Qwen3.5, Kimi Linear, Nemotron 3, Granite 4 and Olmo Hybrid all shipped hybrids. The 2026 critiques are small-scale or synthetic; I found no frontier-scale controlled study showing Gated DeltaNet hybrids losing on real agentic tasks.

### Cited Findings

**MiniMax's explanation (Haohai Sun, pre-training lead, 29 Oct 2025)** [Lab statement / opinion] — [MiniMax News](https://www.minimax.io/news/why-did-m2-end-up-as-a-full-attention-model)
- Headline: "We are always working on it. But in a real-world, industrial-grade system, the truth is that efficient attention still has some way to go before it can definitively beat full attention."
- On evaluation: "The biggest challenge here isn't the architecture design — the real bottleneck is the limitations of evaluation."
- The hidden deficit: "From the perspective of a year ago, a hybrid of Lightning Attention and Full Attention looked just as good as pure full attention... The price paid became obvious at a larger scale: the model had clear deficits in complex, multi-hop reasoning tasks."
- Proxy metrics: "does that proxy metric still correlate with real-world downstream performance at an even larger scale? Are there other hidden weaknesses? Who knows."
- Cost of finding out: "As tasks get harder, the amount of experiment compute required just to get a statistically significant signal on your metric grows astronomically — which is ironic, since we study efficient attention because compute is limited."
- RL precision: "Anyone who read our M1 paper will recall the serious precision issues we hit during RL training."
- Infrastructure: "many of them are memory-bound — even during training". The theoretical crossover point "lies at a few thousand tokens". Open problems: "Low-Precision State Storage: Linear attention is currently far more sensitive to numerical precision than full attention", "Prefix Caching", and "Speculative Decoding". He adds: "Well fortunately, all of these seem solvable."
- The sliding-window hybrid attempt: "Performance degraded noticeably as context length grew — which is unacceptable in agentic scenarios." His explanation: "many global attention patterns (like retrieval head and induction head) were already established early during pre-training. CPT can hardly adjust those patterns afterwards."

**MiniMax's later numbers and outside commentary**
- MiniMax-M2 technical report (arXiv May 2026): "we found no variant that reliably matches full attention quality in production settings spanning reasoning, coding, and agent tasks." Table 2, full attention vs sliding-window hybrid: RULER 128K common-word extraction 90.0 vs 72.0; RULER 128K multi-query 99.0 vs 93.0; MTOB translation 60.0 vs 45.0 and 44.8 vs 27.2; HELMET in-context learning 75.8 vs 72.7. MMLU (85.5 vs 85.6) and RULER 32K (99 vs 99) were unchanged. [Lab claim] — [arXiv 2605.26494](https://arxiv.org/abs/2605.26494)
- Same report, outlook: "As context lengths grow and GPU compute scaling slows, sub-quadratic attention will become increasingly relevant." Within 32K, "differences were mixed and small". [Lab claim] — [arXiv 2605.26494](https://arxiv.org/abs/2605.26494)
- Raschka on the report: "The result is more nuanced than a simple win for full attention." He also notes: "These are implementation constraints rather than inherent limits of every efficient-attention method, but they help explain MiniMax's decision." [Expert opinion, 27 May 2026] — [Raschka, MiniMax M2 Technical Report Notes](https://sebastianraschka.com/blog/2026/minimax-m2-technical-report.html)
- Raschka at the time: MiniMax said "linear attention is tricky in production LLMs. It seemed to work fine with regular prompts, but it had poor accuracy in reasoning and multi-turn tasks." Then: "This could have been a turning point where linear attention may not be worth pursuing after all. However... In October, the Kimi team released their new Kimi Linear model with linear attention." [Expert opinion, 4 Nov 2025] — [Beyond Standard LLMs](https://magazine.sebastianraschka.com/p/beyond-standard-llms)
- Kaitchup (paywalled; snippet only): "To reach the theoretical crossover point where they're clearly better, you still need: low-precision state that doesn't nuke stability, ... speculative decoding paths that work with nonstandard attention." [Expert opinion; date not captured, about Nov 2025] — [Kaitchup](https://kaitchup.substack.com/p/minimax-m2-and-kimi-linear-why-full)

**Where labs went next**
- MiniMax-M3 (2026) went sparse, not hybrid-linear. Its goal was to "avoid the 'inherent flaw' of full attention: quadratic computational complexity growth"; "at a context length of 1 million, M3's per-token compute is just 1/20 that of the previous-generation model." [Lab claim] — [MiniMax M3 blog](https://www.minimax.io/blog/minimax-m3); [MSA paper, arXiv 2606.13392](https://arxiv.org/html/2606.13392v2)
- DeepSeek-V4 (June 2026) chose compressed + sparse attention (CSA/HCA with a sliding window), not linear recurrence. [Lab claim] — [DeepSeek-V4 paper](https://arxiv.org/html/2606.19348)
- Hybrid adoption elsewhere: "We now have the recent Qwen 3.5 (previewed by Qwen3-Next), Kimi Linear last fall..., Nvidia's Nemotron 3 Nano..., IBM Granite 4, and other less notable models. This is one of those times when a research trend looks like it's getting adopted everywhere at once." [Expert opinion, 5 Mar 2026] — [Interconnects](https://www.interconnects.ai/p/olmo-hybrid-and-future-llm-architectures)

**2026 critiques of hybrids**
- The 2026 critiques covered in Section 1 (Retrievit; Competing Learning; HydraHead's "most hybrid models degrade to near-zero performance at 256K") are synthetic or ≤2B-scale studies. [Preprint] — [arXiv 2603.02874](https://arxiv.org/abs/2603.02874); [arXiv 2610.26830](https://huggingface.co/papers/2610.26830); [arXiv 2606.20097](https://arxiv.org/html/2606.20097)
- Survey caution that applies to every long-context design: "a longer nominal context window does not by itself ensure reliable use of distant evidence: an expanding candidate set can increase retrieval interference and weaken long-range recall." [Preprint, Sept 2026] — [arXiv 2609.39661](https://arxiv.org/abs/2609.39661)
- Counterpoint: the NeurIPS 2026 slides used the hybrid Qwen3.5-27B as an agent on SWE-Bench Lite. They report resolve rates of 68.6% (sparse) vs 66.3% (dense), plus AIME 2025 at 90 vs 86.67. [Conference slides] — [NeurIPS 2026 slides](https://neurips.cc/media/neurips-2026/Slides/140121.pdf)

### Inferences
- MiniMax's case is the strongest public "against" evidence, with three limits. It is self-reported. It tests Lightning attention (no delta rule) and sliding-window hybrids, not Gated DeltaNet, which Qwen claims beats both on in-context learning. And the sliding-window result comes from retrofitting an already-trained model (continued pretraining). It is best read as a warning about evaluation methods and infrastructure, not a refutation of Gated DeltaNet hybrids.
- By late 2026 the field had split into two camps:
  - a linear-hybrid camp: Qwen, Moonshot, NVIDIA, AI2, IBM
  - a sparse/compressed-attention camp: DeepSeek V3.2/V4, MiniMax M3

  Per the brief, Qwen4 straddles both: Gated DeltaNet plus a sparse-attention layer.
- MiniMax's infrastructure checklist (prefix caching, speculative decoding, low-precision recurrent state) maps directly onto Qwen4's features: MTP speculative decoding and recurrent Gated DeltaNet state. These are the places to probe for weaknesses.

### Gaps
- I found no MiniMax statement testing Gated DeltaNet specifically, and no lab that moved from hybrid-linear back to full attention after October 2025.
- I found no frontier-scale, controlled, independent 2026 study showing Gated DeltaNet hybrids underperform full attention on real agentic or retrieval workloads. The available critiques are synthetic or small-scale.
- The Kaitchup analysis is paywalled; only a snippet was available.

## 4. Hyper-connections and mHC (Qwen4's 4-branch "gated residual")

### Takeaway
Hyper-Connections (ByteDance Seed; arXiv Sept 2024; ICLR 2025) split the single residual stream into n parallel copies with learnable read, write and mixing weights. They target the "seesaw" between vanishing gradients (Post-Norm) and representation collapse (Pre-Norm), and showed 1.8× faster convergence on OLMoE. DeepSeek's mHC (arXiv Dec 2025) showed that unconstrained Hyper-Connections become unstable at 27B, with signal gains peaking around 3,000×. mHC fixes this by forcing the mixing matrix to be "doubly stochastic" via Sinkhorn-Knopp, at a claimed 6.7% training overhead with n=4. DeepSeek-V4 (2026) uses mHC in production. Independent 2026 work questions mHC's approximation (a finite number of Sinkhorn iterations), whether the 6.7% overhead carries over to other hardware and software, and its benefit at small scale.

### Cited Findings

**Hyper-Connections (ByteDance Seed, 2024)**
- "This approach specifically addresses common drawbacks observed in residual connection variants, such as the seesaw effect between gradient vanishing and representation collapse." Authors: Defa Zhu et al., "Seed-Foundation-Model Team, ByteDance". [Peer-reviewed, ICLR 2025] — [arXiv 2409.19606](https://arxiv.org/abs/2409.19606). Venue per the Engram paper's references ("ICLR 2025, Singapore"). — [Engram paper](https://arxiv.org/abs/2601.07372)
- The problem in plain words: Pre-Norm "can also lead to the issue of collapse in deep representations..., where hidden features in deeper layers become highly similar". Post-Norm "reintroduces the problem of vanishing gradients". "The vanishing gradient and the representation collapse are like two ends of a seesaw." [Peer-reviewed] — [arXiv 2409.19606](https://arxiv.org/abs/2409.19606)
- Evidence: "The model utilizing DHC converges 1.8 times faster and shows an improvement of 6 points on ARC-Challenge compared to the baseline trained with 500 B tokens" (OLMoE). [Peer-reviewed] — [arXiv 2409.19606](https://arxiv.org/abs/2409.19606)

**mHC (DeepSeek: Xie et al., arXiv late Dec 2025; cited as 2026)**
- The diagnosis: "this diversification fundamentally compromises the identity mapping property intrinsic to the residual connection, which causes severe training instability and restricted scalability, and additionally incurs notable memory access overhead." [Preprint / lab] — [arXiv 2512.24880](https://arxiv.org/abs/2512.24880)
- Instability evidence at 27B: "HC exhibits an unexpected loss surge around the 12k step"; "the Amax Gain Magnitude yields extreme values with peaks of 3000, a stark divergence from 1." [Preprint / lab] — [arXiv 2512.24880](https://arxiv.org/abs/2512.24880)
- Hardware cost of plain Hyper-Connections: "HC increases the memory access cost by a factor approximately proportional to n", and "HC requires n-fold more communication cost in pipeline parallelism." [Preprint / lab] — [arXiv 2512.24880](https://arxiv.org/abs/2512.24880)
- The fix: "mHC utilizes the Sinkhorn-Knopp algorithm to entropically project H_res onto the Birkhoff polytope." Why it is stable: "The spectral norm of a doubly stochastic matrix is bounded by 1", and the set is "closed under matrix multiplication". They use 20 iterations: "We choose t_max=20". [Preprint / lab] — [arXiv 2512.24880](https://arxiv.org/abs/2512.24880)
- Cost: "introduces only a 6.7% additional time overhead when expansion rate n=4." [Lab claim] — [arXiv 2512.24880](https://arxiv.org/abs/2512.24880)
- 27B results (baseline / HC / mHC): BBH 43.8 / 48.9 / 51.0; DROP 47.0 / 51.6 / 53.9; GSM8K 46.7 / 53.2 / 53.8; MATH 22.0 / 26.4 / 26.0; MMLU 59.0 / 63.0 / 63.4. "mHC... achieving a final loss reduction of 0.021 compared to the baseline." [Lab claim] — [arXiv 2512.24880](https://arxiv.org/abs/2512.24880)

**Production use**
- DeepSeek-V4 (June 2026): with plain Hyper-Connections, "we find that the training will frequently exhibit numerical instability when stacking multiple layers, which hinders the scaling of HC". V4 adopts mHC, with the read and write maps "constrained to be non-negative and bounded via a Sigmoid function to avoid the risk of signal cancellation." [Lab claim] — [DeepSeek-V4 paper](https://arxiv.org/html/2606.19348)
- DeepSeek's Engram experiments all use mHC with 4 streams ("mHC... with an expansion rate of 4"). Removing branch-specific Engram fusion was among the largest regressions. [Preprint / lab] — [Engram paper](https://arxiv.org/abs/2601.07372)

**Independent critiques (2026)**
- mHC-lite (arXiv Jan 2026): "finite SK iterations do not guarantee exact doubly stochasticity, leaving an approximation gap that can accumulate through network depth", and "efficient SK implementation requires highly specialized CUDA kernels". Measured column sums deviate "by up to 100%" for one layer and "up to 220% in a 24-layer network". [Preprint] — [arXiv 2601.05732](https://arxiv.org/html/2601.05732v1)
- Reproducibility study (3 Mar 2026; 124M model on one consumer GPU): "mHC introducing 208.2% per-step overhead under standard execution compared to the claimed 6.7%", with "the baseline outperforming both HC and mHC on validation perplexity at this scale." [Preprint, small-scale] — [Zenodo](https://doi.org/10.5281/zenodo.18852695)
- Poisson Labs reproduction at 1.7B: unconstrained Hyper-Connections showed up to 14,765× amplification, but "None of the unconstrained runs diverged, went to NaN, or stopped learning", likely thanks to gradient clipping. "Whether it would hold over more steps, or at 100B parameters, these runs can't say." [Expert blog, 2026] — [Poisson Labs](https://poissonlabs.ai/research/mhc-reproduction-part-2/)
- Technical review: "Table 4 provides point estimates rather than repeated-seed confidence intervals", and "Inference latency and serving memory are separate questions not settled by the training number." [Expert opinion, 20 Sep 2026] — [Zhongzhu Zhou blog](https://www.zhongzhuzhou.org/blog/2026-09-20-mhc-technical-review-en/)

### Inferences
- Qwen4's "residual stream widened into 4 branches with learned read/write gates" is Hyper-Connections / mHC with expansion rate n=4, the same n used in mHC and DeepSeek's Engram stack. The brief does not say whether Qwen constrains the mixing matrix (mHC-style Sinkhorn or mHC-lite-style) or uses unconstrained Hyper-Connections.
- The stability mechanism is independently confirmed: the gain stays at about 1 under the constraint. The size of the quality gain rests mainly on DeepSeek's single-seed 27B runs and ByteDance's own experiments.

### Gaps
- I found no independent large-scale (>10B) replication of mHC's quality gains.
- The decode-time memory-traffic cost of 4 residual streams is not quantified in any source found.
- Qwen4's exact residual-gate formulation was not verified.

## 5. N-gram / Engram embeddings ("memory you look up instead of compute")

### Takeaway
The idea builds on three 2025 precursors: Over-Tokenized Transformers (January), SCONE / "Scaling Embedding Layers" (February) and Gemma 3n's Per-Layer Embeddings. DeepSeek's Engram paper (January 2026) formalized it. Engram uses hashed 2-gram and 3-gram lookups with several hash heads, gated by the current hidden state, and injected early (layer 2 was optimal). DeepSeek reports, at equal parameters and equal compute:
- gains of MMLU +3.4 and BBH +5.0
- a U-shaped optimum where about 20–25% of sparse parameters go to memory
- under 3% throughput loss with a 100B-parameter table held in host DRAM

Caveats:
- the SSD tier is a proposal, not a measurement (SCONE measured a "minor slowdown" on NVMe)
- throughput was measured at large batch on dense models
- hash collisions and gating credit assignment are open questions
- tables get huge (DeepSeek-V4.1-Flash: 196B parameters, as reported), which motivates 4-bit storage (keeps >99% of the benefit); 2-bit is a floor

### Cited Findings

**Precursors (2025)**
- Over-Tokenized Transformers (Huang et al., arXiv Jan 2025): "we uncover a log-linear relationship between input vocabulary size and training loss... Using a large input vocabulary, we achieve performance comparable to double-sized baselines with no additional cost." Also: "OE-12.8M with 400M parameters matches the baseline with 1B parameters." [Preprint; venue not verified] — [arXiv 2501.16975](https://arxiv.org/abs/2501.16975)
- Same paper, a caveat: scaling the output vocabulary "may be harmful to smaller models". They treat multi-token prediction as an approximation of "over-decoding". [Preprint] — [arXiv 2501.16975](https://arxiv.org/abs/2501.16975)
- SCONE, "Scaling Embedding Layers in Language Models" (Yu et al., arXiv Feb 2025): "embeddings are precomputed and stored in off-accelerator memory; during inference, querying them has minimal impact on latency". Result: "a model with 1B accelerator-resident parameters to outperform a 1.9B-parameter baseline." On storage: "Storing f-gram embeddings in main memory adds negligible latency, while using NVMe storage introduces a minor slowdown without causing a bottleneck" (single A100). [Preprint] — [arXiv 2502.01637](https://arxiv.org/abs/2502.01637)
- Gemma 3n Per-Layer Embeddings (Google, 2025): "PLE allows a significant portion of these parameters (the embeddings associated with each layer) to be loaded and computed efficiently on the CPU. This means only the core transformer weights (approximately 2B for E2B and 4B for E4B) need to sit in the typically more constrained accelerator memory (VRAM)." [Lab claim] — [Google Developers Blog](https://developers.googleblog.com/en/introducing-gemma-3n-developer-guide/)
- Gemma docs: "The PLE data can be generated separately, outside the operating memory of the model, cached to fast storage, and then added to the model inference process as each layer runs." [Lab docs] — [Gemma 3n overview](https://gemma.ai/models/gemma-3n/)

**Engram (DeepSeek, arXiv Jan 2026; code at github.com/deepseek-ai/Engram)** [Preprint / lab] — [arXiv 2601.07372](https://arxiv.org/abs/2601.07372)
- The problem: "Transformers lack a native primitive for knowledge lookup, forcing them to inefficiently simulate retrieval through computation."
- The idea: "conditional memory as a complementary sparsity axis, instantiated via Engram, a module that modernizes classic N-gram embedding for O(1) lookup."
- Hashing: "To mitigate collisions, we employ K distinct hash heads for each N-gram order n," using a "lightweight multiplicative-XOR hash". Normalizing token IDs cuts the effective vocabulary by 23%.
- The authors' own caveat: retrieved embeddings, "Being static, however, they inherently lack contextual adaptability and may suffer from noise due to hash collisions or polysemy". Hence a context-aware gate that uses the current hidden state as the query.
- Allocation law: "reallocating roughly 20%–25% of the sparse parameter budget to Engram yields the best performance" (validation loss 1.7248 → 1.7109 at the 10B scale).
- Headline result, Engram-27B vs MoE-27B (equal parameters, equal FLOPs, 262B tokens, 3.8B active): MMLU +3.4, CMMLU +4.0, BBH +5.0, ARC-Challenge +3.7, HumanEval +3.0, MATH +2.4. Long context: Multi-Query needle-in-a-haystack 97.0 vs 84.2; Variable Tracking 89.0 vs 77.0.
- Mechanism: "Engram relieves the backbone from reconstructing static knowledge in early layers, thereby increasing effective depth available for complex reasoning."
- Placement: "early injection (Layer 2) is optimal". On n-gram order: "Allocating capacity to 4-grams is slightly suboptimal under a fixed 1.6B budget—likely because it dilutes capacity from the more frequent 2/3-gram patterns."
- Host memory: "offloading a 100B-parameter table to host memory incurs negligible overhead (<3%)". Table 4 (H800, 512 sequences): 4B dense 9,031.62 → 8,858.28 tok/s; 8B dense 6,315.52 → 6,140.02 tok/s, "peaking at only 2.8% on the 8B backbone". This works because lookups are deterministic and can be prefetched: "the effective communication volume per step scales with the number of activated slots rather than the total embedding table size."
- SSD (proposed, not measured): "frequently accessed embeddings can be cached in faster storage tiers (e.g., GPU HBM or Host DRAM), while the long tail of rare patterns resides in slower, high-capacity media (e.g., NVMe SSD)."
- Training setup: all Engram models were "optimized using Muon" and connected "via mHC... with an expansion rate of 4".

**Critiques and follow-ups (2026)**
- Collision-free hot tier (arXiv Jan 2026): "Under a strictly iso-parameter setup, the collision-free design does not consistently improve validation loss"; "collisions act as implicit regularization"; "The dominant limitation may lie in gating credit assignment rather than index accuracy." [Preprint, small scale ~314M] — [arXiv 2601.16531](https://arxiv.org/html/2601.16531)
- Low-bit n-gram embeddings (arXiv Oct 2026): "DeepSeek-V4.1-Flash, for example, allocates 196 billion parameters to its Engram n-gram memory." Results: "four-bit tables save approximately 75% of table memory while preserving more than 99% of the validation-loss improvement", but "Two-bit tables save 86–87% of table memory but retain only 85.9–91.0% of the original improvement." On DeepSeek-V4.1-Flash and "Qwen3.8-Flash-Next", "low-bit tables save 47–55% of table memory, with perplexity increases of less than 1.2%." [Preprint] — [arXiv 2610.31646](https://arxiv.org/html/2610.31646)
- Critical review: "Weaknesses include limited exploration of hashing collisions, generalizability to non-multi-branch architectures." [Preprint / opinion, 2026] — [Zenodo](https://zenodo.org/records/22994045)

### Inferences
- Qwen4's described design closely mirrors Engram's published recipe: a 20.5B table at layer 2, 8 hashed bigram + 8 hashed trigram lookups per token, and host/SSD placement. Engram's recipe is layer 2 optimal, 2- and 3-grams, K hash heads per order, and deterministic prefetch. It also pairs with 4-stream Hyper-Connections and Muon, as Qwen4 does.
- Storage arithmetic (mine, excluding quantization scales): 20.5B parameters ≈ 41 GB in BF16, ≈ 20.5 GB in FP8, ≈ 10 GB in 4-bit. That is far larger than the ~3B-parameter active compute path, which is why off-GPU placement matters.
- Can the lookup run from host memory or SSD without slowing generation?
  - For host DRAM, the best evidence (DeepSeek) says yes, but it was measured as batch-512 throughput on dense models.
  - SCONE suggests NVMe works with a "minor slowdown" on a single GPU.
  - Single-user, latency-bound decoding from SSD on consumer hardware is not directly measured for Engram. The prefetch window is only one or two layers of compute, which is short at batch size 1.

### Gaps
- I found no independent replication of Engram's headline benchmark gains at ≥10B scale.
- I found no published batch-size-1 latency measurement for Engram-style lookups served from SSD.
- Qwen4's per-lookup embedding size, precision and caching policy are unknown, so its per-token I/O cannot be computed.
- I could not verify what "Qwen3.8-Flash-Next" (named in the low-bit paper) is, or whether it preceded Qwen4.

## 6. Fine-grained mixture of experts with a shared expert (256 experts, 8 routed + 1 shared)

### Takeaway
DeepSeekMoE (January 2024) introduced both ideas Qwen4 uses: many small experts, and an always-on shared expert to hold "common knowledge". Fine-grained MoE has scaling-law support (ICML 2024), but routing cost caps how fine experts can usefully get. Qwen dropped the shared expert in Qwen3 (May 2025) for lack of "significant enough improvement" and over inference-optimization worries. Qwen3-Next (September 2025) restored one without publishing an ablation. Qwen4's configuration (256 experts, 8 routed + 1 shared) matches DeepSeek-V3's.

### Cited Findings

**Origin and scaling evidence**
- DeepSeekMoE (Dai et al., arXiv Jan 2024): "(1) finely segmenting the experts into mN ones and activating mK from them, allowing for a more flexible combination of activated experts; (2) isolating Ks experts as shared ones, aiming at capturing common knowledge and mitigating redundancy in routed experts." [Preprint; venue not verified] — [arXiv 2401.06066](https://arxiv.org/abs/2401.06066)
- DeepSeekMoE results: "DeepSeekMoE 2B achieves comparable performance with GShard 2.9B, which has 1.5× expert parameters and computation". Also: "with only about 40% of computations, DeepSeekMoE 16B achieves comparable performance with DeepSeek 7B." The problems it targets are named "Knowledge Hybridity" and "Knowledge Redundancy". [Preprint] — [arXiv 2401.06066](https://arxiv.org/abs/2401.06066)
- "Scaling Laws for Fine-Grained Mixture of Experts" (Krajewski, Ludziejewski et al.; ICML 2024): granularity G means "a token is routed to G fine-grained experts, thereby keeping the number of active parameters constant." The ceiling: "G=8 leads to the best performance, as for G=16 the routing cost dominates gains from granularity", and "increasing granularity can lead to some challenges..., namely higher computational and communication costs and a larger memory footprint." [Peer-reviewed] — [arXiv 2402.07871](https://arxiv.org/abs/2402.07871); [PMLR v235](https://proceedings.mlr.press/v235/ludziejewski24a.html)
- Controlled ablation in MiniMax's M2 report: at fixed 17.8B total / 2B active / 500B tokens, moving from 32 experts top-2 to 128 experts top-8 raised MATH 19.6 → 24.1 and HumanEval 29.7 → 32.5, with much smaller changes on MMLU and ARC-Challenge. [Lab claim via expert, 27 May 2026] — [Raschka notes](https://sebastianraschka.com/blog/2026/minimax-m2-technical-report.html)

**DeepSeek's configuration**
- DeepSeek-V3 has "256 experts per MoE module... only 9 experts are active at a time (1 shared expert plus 8 selected by the router)". [Expert opinion, 19 Jul 2025, updated 2 Apr 2026] — [Raschka, The Big LLM Architecture Comparison](https://magazine.sebastianraschka.com/p/the-big-llm-architecture-comparison)
- Serving trick: "During decoding, we treat the shared expert as a routed one... each token will select 9 experts during routing, where the shared expert is regarded as a heavy-load one that will always be selected." [Lab claim, Dec 2024] — [DeepSeek-V3, arXiv 2412.19437](https://arxiv.org/abs/2412.19437)
- DeepSeek still used shared experts in 2026: the Engram paper's MoE-27B baseline has "72 routed experts and 2 shared experts (activating the top-k=6 routed experts per token)". [Preprint / lab] — [Engram paper](https://arxiv.org/abs/2601.07372)

**Qwen's back-and-forth**
- Qwen3 technical report: "Unlike Qwen2.5-MoE, the Qwen3-MoE design excludes shared experts". It adopts global-batch load balancing "to encourage expert specialization". [Lab claim, May 2025] — [arXiv 2505.09388](https://arxiv.org/html/2505.09388)
- Junyang Lin (Qwen), replying to Raschka: "At that moment we did not find significant enough improvement on shared expert and we were worrying about the optimization for inference caused by shared expert. No straight answer to this question honestly." [Lab statement via expert, 2025] — [Raschka](https://magazine.sebastianraschka.com/p/the-big-llm-architecture-comparison)
- Raschka on why shared experts help: they boost "overall modeling performance compared to no shared experts... likely because common or repeated patterns don't have to be learned by multiple individual experts". He also wrote: "it will be interesting to see if that changes with Qwen4 and later models." [Expert opinion] — [Raschka](https://magazine.sebastianraschka.com/p/the-big-llm-architecture-comparison)
- Qwen3-Next: "Compared to Qwen3's MoE (128 total experts, 8 routed), Qwen3-Next expands to 512 total experts, combining 10 routed experts + 1 shared expert — maximizing resource usage without hurting performance." On scaling: "increasing total expert parameters while keeping activated experts fixed steadily reduces training loss." [Lab claim, Sept 2025] — [Qwen3-Next blog](https://www.alibabacloud.com/blog/qwen3-next-towards-ultimate-training-%26-inference-efficiency_602580)
- A secondary explainer offers one hypothesis, explicitly flagged by its author as "interpretation, not a published finding": global-batch balancing may let routed experts specialize, so a shared expert matters less. [Secondary] — [Compile N Run](https://www.compilenrun.com/docs/ai/llm/llm-mixture-of-experts/llm-moe-architectures/)

### Inferences
- Qwen4's 256 experts with 8 routed + 1 shared is configured exactly like DeepSeek-V3 (256 routed + 1 shared, top-8).
- Plausible but unpublished reasons for bringing back a shared expert, all speculative:
  - DeepSeekMoE's "common knowledge" rationale strengthens as experts get smaller and more numerous.
  - Serving engines now treat the shared expert as an always-selected routed expert (DeepSeek-V3's approach), which eases Lin's 2025 inference concern.
  - An always-on path may steady training under very sparse routing.

### Gaps
- Qwen has not published an ablation of shared expert vs no shared expert; the Qwen3-Next blog gives only the claim.
- I found no independent 2025–2026 study isolating the shared-expert benefit at frontier scale.

## 7. Multi-token prediction (MTP): training objective and speculative-decoding drafter

### Takeaway
Meta FAIR (Gloeckle et al., ICML 2024) showed that predicting several future tokens is a useful extra training loss for larger models: their 13B model solved 12% more HumanEval and 17% more MBPP problems. It also enables self-speculative decoding at up to 3× speed. It hurts small models and gave mixed results on multiple-choice and math. DeepSeek-V3 (December 2024) made sequential MTP modules standard, reporting 85–90% acceptance of the second token and 1.8× tokens per second. Real serving gains are about 1.25–2.1× and shrink as concurrency rises. For Qwen3-Next (a Gated DeltaNet hybrid), SGLang measured about 1.7–1.9× at batch size 1, which needed special handling of the recurrent state.

### Cited Findings

**Meta FAIR (Gloeckle et al., arXiv 30 Apr 2024; ICML 2024)** — [arXiv 2404.19737](https://arxiv.org/abs/2404.19737); venue per [ICML 2024 list](https://aiconfpaper.com/conferences/icml-2024) [Secondary]
- Method: "at each position in the training corpus, we ask the model to predict the following n tokens using n independent output heads, operating on top of a shared model trunk." [Peer-reviewed]
- Gains: "Our 13B parameter models solves 12 % more problems on HumanEval and 17 % more on MBPP than comparable next-token models"; "The method is increasingly useful for larger model sizes." [Peer-reviewed]
- Speed: self-speculative decoding is "up to 3 times faster", with "a speedup of 3.0× on code with an average of 2.5 accepted tokens out of 3 suggestions on code, and of 2.7× on text." [Peer-reviewed]
- Weaknesses: "Multi-token prediction models are worse than the baseline for small model sizes, but outperform the baseline at scale." [Peer-reviewed]
- 7B on multiple-choice tasks: "The 2 future token model has the same performance as the baseline and the 4 future token model regresses a bit." [Peer-reviewed]
- GSM8K: "For 200B training tokens, the n=2 model clearly outperforms the next-token prediction baseline, while the pattern reverses after 500B tokens and n=4 is worse throughout." [Peer-reviewed]

**DeepSeek's adoption**
- DeepSeek-V3: "Our MTP strategy mainly aims to improve the performance of the main model, so during inference, we can directly discard the MTP modules." On speculative decoding: "the acceptance rate of the second token prediction ranges between 85% and 90% across various generation topics... delivering 1.8 times TPS." [Lab claim, Dec 2024] — [arXiv 2412.19437](https://arxiv.org/abs/2412.19437)
- DeepSeek-V4: "The Multi-Token Prediction (MTP) configuration remains identical to that of DeepSeek-V3." [Lab claim, June 2026] — [DeepSeek-V4 paper](https://arxiv.org/html/2606.19348)

**Measured serving speedups**
- SGLang on Qwen3-Next-80B-A3B (4 H100s, batch 1, Sept 2025): 180.20 tok/s without MTP vs 304.56 tok/s with MTP (acceptance length 3.32). After caching "the causal states during target verify", 336.77 tok/s (acceptance length 3.41). [Engineering] — [SGLang PR #10335](https://github.com/sgl-project/sglang/pull/10335); [SGLang PR #10233](https://github.com/sgl-project/sglang/pull/10233)
- SGLang v0.5.5 on Qwen3-Next FP8 (H200, batch 1): an MTP window of 2 gave 257.20 tok/s (acceptance 2.709); window 3 gave 306.94 tok/s (3.413); window 4 with top-k 4 gave 324.57 tok/s (4.231). [Engineering] — [Alibaba Cloud blog on SGLang hybrid support](https://www.alibabacloud.com/blog/hybrid-model-support-%7C-sglangs-support-scheme-for-hybrid-architecture-models-like-mamba-transformer_602857)
- AMD + SGLang on DeepSeek-V3 (11 Sep 2025): "a 1.25-2.11x speedup", and "the speedup ratio decreases as the max concurrency increases": 2.11× at concurrency 1, 1.25× at 64. On ShareGPT dialogues: 1.80× → 1.36×. [Engineering] — [AMD ROCm blog](https://rocm.blogs.amd.com/software-tools-optimization/mtp/README.html)

**Open problems**
- MiniMax lists speculative decoding as unsolved for linear attention: "How do you optimize speculative decoding with linear attention backbone?" [Lab statement, 29 Oct 2025] — [MiniMax News](https://www.minimax.io/news/why-did-m2-end-up-as-a-full-attention-model)
- MiniMax M2.5/M2.7 expanded to three MTP modules, but "The serving stack still needs explicit support to realize the resulting speedup." [Expert opinion, 27 May 2026] — [Raschka notes](https://sebastianraschka.com/blog/2026/minimax-m2-technical-report.html)

### Inferences
- For Qwen4, the MTP payoff should be largest for single-user, low-concurrency decoding. At high batch the GPU is already busy, and published gains fall toward about 1.25–1.4×.
- Gated DeltaNet layers carry a recurrent state, so rejected draft tokens require rolling back or caching that state. SGLang's Qwen3-Next work shows this is solvable in practice, which partly answers MiniMax's concern.

### Gaps
- No public numbers on Qwen4's own MTP acceptance rates (out of scope).
- No source isolates MTP's training-time benefit at ~3B-active scale specifically.

## 8. Muon optimizer: orthogonalized updates and the split with AdamW

### Takeaway
Muon (Keller Jordan, 8 Dec 2024) replaces each 2D weight update with its nearest "semi-orthogonal" matrix via Newton-Schulz iterations. It set NanoGPT speed records, and from the start left embeddings, the output head and scalar parameters to AdamW. Moonshot made it scale (February 2025) by adding weight decay and matching update sizes, claiming about 2× compute efficiency. Kimi K2 added QK-Clip to stop attention-logit explosions (15.5T tokens with zero loss spikes). DeepSeek-V4 (2026) adopted Muon with a two-stage "hybrid" Newton-Schulz schedule and an explicit AdamW split. Independent benchmarking (Wen et al., September 2025) found the speedup over a well-tuned AdamW is smaller: about 1.3–1.4× for small models, falling to about 1.1× at 1.2B parameters with heavy overtraining.

### Cited Findings

**Origin: Keller Jordan's blog (8 Dec 2024)** [Expert blog + competitive benchmark] — [Keller Jordan blog](https://kellerjordan.github.io/posts/muon/)
- Definition: "Muon is an optimizer for 2D parameters of neural network hidden layers"; "the NS iteration effectively replaces SGD-momentum's update matrix with the nearest semi-orthogonal matrix to it."
- Why it helps: typical updates "have very high condition number. That is, they are almost low-rank matrices". "We speculate that orthogonalization effectively increases the scale of other 'rare directions'."
- Evidence: improved the NanoGPT speed record "by a factor of 1.35x"; FLOP overhead "below 1%".
- The AdamW split: "AdamW should be used for the embedding and final classifier head layers in order to attain the best performance."
- Open questions he listed: "Will Muon scale to larger trainings? (e.g., 20B+ parameters for 1T+ tokens)", and whether Newton-Schulz can be distributed across a cluster.
- His critique of the optimizer literature: "Papers often don't sufficiently tune their AdamW baseline before comparing it to a newly proposed optimizer."

**Scaling it up: Moonshot, "Muon is Scalable for LLM Training" (arXiv Feb 2025)** [Lab claim / preprint] — [arXiv 2502.16982](https://arxiv.org/abs/2502.16982)
- Premise: "the scalability to larger models has not been proven. We identify two crucial techniques...: (1) adding weight decay and (2) carefully adjusting the per-parameter update scale."
- Claim: "Muon achieves ∼2× computational efficiency compared to AdamW with compute optimal training", "requiring only approximately 52% of the training FLOPs". Demonstrated on Moonlight (3B active / 16B total MoE, 5.7T tokens).
- Problems found: "both the weight and the layer output's RMS keep growing to a large scale, exceeding the high-precision range of bf16."
- The split: "AdamW is used in couple with Muon to handle non-matrix based parameters, like RMSNorm, LM head, and embedding parameters."
- Fine-tuning mismatch: "when the SFT optimizer differs from the pretraining optimizer, SFT with Muon does not show a significant advantage over AdamW."

**Kimi K2 and MuonClip (arXiv July 2025)** [Lab claim] — [arXiv 2507.20534](https://arxiv.org/abs/2507.20534)
- The failure mode: "training instability due to exploding attention logits, an issue that occurs more frequently with Muon but less with AdamW in our experiments." In a mid-scale run, "attention logits rapidly exceed 1000".
- The fix: QK-Clip works by "rescaling the query and key projection weights post-update". K2 was "pre-trained on 15.5 trillion tokens with zero loss spike."

**Independent check: Wen et al., "Fantastic Pretraining Optimizers and Where to Find Them" (arXiv Sept 2025)** [Preprint] — [arXiv 2509.02046](https://arxiv.org/abs/2509.02046)
- "numerous claims that alternative optimizers offer 1.4 to 2× speedup"; against a well-tuned AdamW, "the speedup of alternative optimizers does not exceed 1.4×".
- Scale effect: "while new optimizers such as Muon and Soap show 1.3× speedups for small models (0.1B), the speedups diminish to around 1.1× for 1.2B parameter models at 8× Chinchilla Ratio."
- On Moonshot's study: "Kimi's paper on Muon... only considers 1× Chinchilla regime."

**DeepSeek-V4's refinements (June 2026)** [Lab claim] — [DeepSeek-V4 paper](https://arxiv.org/html/2606.19348)
- The split: "We maintain the AdamW optimizer for the embedding module, the prediction head module, the static biases and gating factors of mHC modules, and the weights of all RMSNorm modules. All other modules are updated with Muon."
- Hybrid Newton-Schulz: "10 iterations over two distinct stages. During the first 8 steps, we use coefficients (3.4445, −4.7750, 2.0315) to drive rapid convergence... In the final 2 steps, we switch to coefficients (2, −1.5, 0.5), which stabilize the singular values precisely at 1."
- No QK-Clip needed: applying RMSNorm to queries and KV entries "effectively prevents attention logits from exploding. Consequently, we do not employ the QK-Clip technique."

**Adoption signals**
- DeepSeek's Engram experiments all used Muon. [Preprint / lab] — [Engram paper](https://arxiv.org/abs/2601.07372)
- Lambert on hybrids spreading everywhere at once: "(maybe the Muon optimizer too, soon?)" [Expert opinion, 5 Mar 2026] — [Interconnects](https://www.interconnects.ai/p/olmo-hybrid-and-future-llm-architectures)

### Inferences
- "Refined around orthogonalization and the split with AdamW" (from the brief) matches the 2026 consensus recipe: Muon for hidden 2D matrices, AdamW for embeddings, output head, norms and gates, plus a tuned Newton-Schulz schedule. The 20.5B n-gram table is an embedding, so it would naturally fall on the AdamW (or a sparse-optimizer) side; this is my inference.
- The size of Muon's savings at Qwen4 scale is genuinely uncertain. Lab claims are about 2× (tested at 1× Chinchilla); independent tests find about 1.1× at 1.2B parameters with 8× overtraining.

### Gaps
- I found no independent, matched-tuning test of Muon above 10B parameters.
- How Qwen4 optimizes its n-gram table is unknown.

## 9. Expert explainers and the clearest plain-language framings

### Takeaway
The best plain-language material comes from:
- **Songlin Yang:** linear attention's "no free lunch"; "the enemy of memory is... other memories"; the delta rule as error correction.
- **Sebastian Raschka:** a fixed-size memory "compresses past context into a single hidden state"; the layer ratio matters more than the "hybrid" label; matched ablations are needed.
- **Nathan Lambert:** hybrids "adopted everywhere at once"; "more complex numerically, but the upside on downstream RL and inference is so high".
- **MiniMax's Haohai Sun:** "a vast difference between the promise on paper and its payoff in production".
- **The September 2026 attention survey:** a one-line taxonomy of what each mechanism gives up.

### Cited Findings

**Songlin Yang ("DeltaNet Explained", 2024)** — [Songlin Yang blog](https://sustcsonglin.github.io/blog/2024/deltanet-1/)
- On the delta rule: "Its core idea is beautifully simple: adjust the model's parameters based on the difference (delta) between what we want (target) and what we actually get (prediction)." [Expert opinion]
- Her analogy: "imagine teaching a child to aim at a target. If they shoot too far to the left, you'd tell them to adjust right." [Expert opinion]
- Erase-then-write intuition: "Think of S_{t−1}k_t as retrieving the 'old value' associated with the current key k_t from memory. When we encounter a newly associated value v_t for the same key, rather than blindly overwriting, we make a careful update." [Expert opinion]

**Sebastian Raschka**
- Why keep attention layers: "Keeping some full-attention layers gives the model periodic access to individual cached tokens. The recurrent layers handle most of the sequence at lower cost. For this reason, I find the layer ratio more informative than the label 'hybrid attention' alone." [Expert opinion, 2026] — [Raschka, Hybrid Attention](https://sebastianraschka.com/llm-architecture-gallery/hybrid-attention/)
- What the fixed memory gives up: "A recurrent state has fixed size, so it cannot preserve every earlier token as a separate entry. The state must decide what to retain as new tokens arrive." [Expert opinion, 2026] — [Raschka, Hybrid Attention](https://sebastianraschka.com/llm-architecture-gallery/hybrid-attention/)
- "That hybrid interpretation is more useful than thinking of Gated DeltaNet as a drop-in replacement for standard attention." [Expert opinion; date not captured] — [Raschka, LLMs-from-scratch Gated DeltaNet page](https://sebastianraschka.com/llms-from-scratch/ch04/08_deltanet/)
- Looking ahead: "I expect that the next wave of attention hybrids will focus on further improving long-context stability and reasoning accuracy so that they get closer to the full-attention state-of-the-art." [Expert opinion, 4 Nov 2025] — [Beyond Standard LLMs](https://magazine.sebastianraschka.com/p/beyond-standard-llms)

**Nathan Lambert**
- "The RNN layers keep part of the computation compressed in a hidden state to be used for the next token in the prediction — a summary of all information that came before." [Expert opinion, 5 Mar 2026] — [Interconnects](https://www.interconnects.ai/p/olmo-hybrid-and-future-llm-architectures)
- Why 2023's Mamba wave faded: "These early models fizzled out, partially for the same reasons they're hard today — tricky implementations, open-source tool problems, more headaches in training — but also because the models fell over a bit when scaled up." [Expert opinion, 5 Mar 2026] — [Interconnects](https://www.interconnects.ai/p/olmo-hybrid-and-future-llm-architectures)
- On hybrids: "They're more complex numerically, but the upside on downstream RL and inference is so high." On Mamba: "Mamba models did well on pre-training benchmarks, but actual text generation wasn't nice." [Expert opinion, interview, 7 Feb 2026] — [Turing Post](https://www.turingpost.com/p/nathanlambert)

**Lab voices**
- MiniMax: "there's a vast difference between the promise on paper and its payoff in production. You only get to claim that payoff after satisfying Condition 1...n and solving Problem 1...n." [Lab statement, 29 Oct 2025] — [MiniMax News](https://www.minimax.io/news/why-did-m2-end-up-as-a-full-attention-model)
- NVIDIA's marketing-style description of Gated DeltaNet: it lets "the model process super long text efficiently without drifting off or forgetting what matters." [Vendor blog, 15 Sep 2025] — [NVIDIA Technical Blog](https://developer.nvidia.com/blog/new-open-source-qwen3-next-models-preview-hybrid-moe-architecture-delivering-improved-accuracy-and-accelerated-parallel-processing-across-nvidia-platform/)

**Survey and community explainers**
- The September 2026 survey's one-liners. Linear attention: "This avoids a token-growing KV cache during decoding, but individual past tokens are no longer directly retrievable." Sparse attention: "its effectiveness depends on retaining the evidence relevant to each query." Hybrids "distribute fine-grained token retrieval, local modeling, compressed long-term memory, and computation across different parts of a model." [Preprint] — [arXiv 2609.39661](https://arxiv.org/abs/2609.39661)
- Hugging Face community blog on why block-sparse attention is hardware-friendly: "one group of queries loads one set of KV blocks, fits into SRAM in a single pass, and FlashAttention-style kernels can be reused." [Expert opinion; 2026, exact date not captured] — [HF blog, "MiniMax Goes Sparse"](https://huggingface.co/blog/AtlasCloud-AI/minimax-goes-sparse)

### Inferences
- A fair framing for the video: each block trades something for efficiency.

  | Block | What it trades away |
  | --- | --- |
  | Gated DeltaNet | exact recall |
  | QSA | coverage of the full context |
  | Hyper-connections | stability and memory traffic (unless constrained) |
  | Engram | storage, I/O and collision noise |
  | MTP | gains shrink under load |
  | Muon | tuning sensitivity and contested savings |

- An evidence-quality pattern that is worth saying out loud: most "it works at scale" evidence is lab-reported (Qwen, DeepSeek, Moonshot, MiniMax). Most independent "it breaks" evidence is small-scale or synthetic.

### Gaps
- I did not capture an official Hugging Face staff blog post explaining hybrids or Engram, nor Raschka's or Lambert's commentary on Engram or mHC specifically.
- I found no single 2026 survey that covers all seven Qwen4 components together; the attention survey covers only attention and hybrids.
- I did not verify NVIDIA's naming ("HyperConnection streams", "Engram") for Qwen4's components, or Qwen4's own documentation (out of scope).
