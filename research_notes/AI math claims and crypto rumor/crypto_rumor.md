# Rumors that AI broke SHA-256 / elliptic-curve cryptography (research as of Dec 4, 2026)

Scope note: all sources below were read on Dec 3–4, 2026 via web search/fetch. Several of the most detailed explainers (pasqualepillitteri.it, dbggr.dev, hackernoon) are secondary roundups; where they quote primary documents (CISA, NSA, CIRG, papers) I cite the primary page where I could open it. Some secondary roundups (dbggr.dev) state they were written by AI agents; treat their own analysis with care, their quotes were cross-checked against primary pages where possible.

## 1. What rumors circulated in 2026, who started them, where, and what "equation" is named?

### Takeaway
There was no single "equation" rumor. A cluster of rumors (Nov 15 – Dec 3, 2026, mostly on X and Scott Aaronson's blog) claimed frontier AI labs (OpenAI / Anthropic) had "Factoring in P", had broken elliptic curves (ECC/ECDSA), and/or had broken Ring-LWE. None named a specific equation or algorithm. A separate October 2026 viral post about ChatGPT attacking SHA-256 was satire. The rumors gained real weight on Dec 2, when the NSA said frontier AI companies had disclosed undisclosed "discoveries" affecting cryptography in use.

### Cited Findings
**October 2026 precursors**
- Oct 8, 2026: Matthew Green replied "I think we might lose public key cryptography" (over 1.9M views), then posted a 15-tweet thread saying he knew of no imminent cryptanalysis results; his worry was that standardized public-key crypto rests on very few problems (MLWE, ECDLP) studied mostly by humans — [Pillitteri, Oct 10](https://pasqualepillitteri.it/en/news/22363/chatgpt-sha-256-birthday-attack-satire)
- Oct 6, 2026: OpenAI posted 722 math manuscripts produced by an unreleased internal model on GitHub; Green noted they contained no relevant cryptanalysis result — [Pillitteri, Oct 10](https://pasqualepillitteri.it/en/news/22363/chatgpt-sha-256-birthday-attack-satire)
- Oct 9, 2026: X account @slimer48484 ("deckard") posted a fake "BREAKING" claim that ChatGPT instances had been running a distributed birthday attack on SHA-256. ~1.02M views; an X Community Note labeled it satire (a SHA-256 birthday attack needs ~2^128 hashes) — [nitter mirror of the post](https://nitter.rdrama.net/slimer48484/status/2108482247049334902); [Pillitteri](https://pasqualepillitteri.it/en/news/22363/chatgpt-sha-256-birthday-attack-satire); [AGI Hunt](https://agihunt.info/en/p/1a121029586756bba169929fb2d)
- Bitcoin News labeled the SHA-256 post "satire playing off AI hysteria" the same day — [Pillitteri](https://pasqualepillitteri.it/en/news/22363/chatgpt-sha-256-birthday-attack-satire)

**November 2026 rumor wave**
- Galaxy Digital research head Alex Thorn traced the speculation to posts beginning Nov 15, which evolved from an alleged attack on crypto digital signatures into claims that labs could efficiently factor large numbers (RSA) — [CoinDesk, Nov 29](https://www.coindesk.com/tech/2026/11/29/top-cryptographers-form-review-group-as-rumors-swirl-over-ai-breakthroughs-in-encryption)
- Nov 24 (evening): Scott Aaronson, in a blog comment, said he had heard "many, many rumors" that one or both labs are sitting on Factoring in P, adding "I don't know how much to credit this", and called it "virtually certain" the labs have "one or more bombshells for cryptography". On Nov 25 he repeated being "virtually certain, from multiple reliable sources" but "much, much less confident about the specific nature". The acronym "RSA" appears in neither — [Pillitteri, Nov 26–28](https://pasqualepillitteri.it/en/news/36835/rsa-broken-by-ai-no-proof-openai-omega-9-4)
- Nov 25: Ledger CTO Charles Guillemet (@P3b7_) posted "I'm hearing several rumors that frontier labs have broken some major cryptographic primitives…", listing three: Factoring in P, ECC (would break ECDH/ECDSA used by Bitcoin and Ethereum), and Ring-LWE. He named no companies or sources and said he was skeptical — [Pillitteri](https://pasqualepillitteri.it/en/news/36835/rsa-broken-by-ai-no-proof-openai-omega-9-4)
- Nov 27: Aaronson wrote in a mock interview: "I have specific information that the labs will soon release a major breakthrough in theoretical cryptanalysis—which breakthrough, however, will not lead to imminent danger for any currently deployed cryptosystems" — [CoinDesk, Nov 29](https://www.coindesk.com/tech/2026/11/29/top-cryptographers-form-review-group-as-rumors-swirl-over-ai-breakthroughs-in-encryption)
- Elon Musk replied "I've heard this from a few people" to an X post claiming a leading lab might have cracked 2,048-bit RSA, with no evidence — [CoinDesk, Nov 29](https://www.coindesk.com/tech/2026/11/29/top-cryptographers-form-review-group-as-rumors-swirl-over-ai-breakthroughs-in-encryption)
- Chamath Palihapitiya warned AI could crack Bitcoin around Nov 29 — [Bitcoin.com News, Dec 1](https://news.bitcoin.com/market-updates/anthropic-claude-lattice-papers-bitcoin-58k/)
- Nov 29: Anthropic engineer Steve Weis shared the new Cryptography Incident Review Group (CIRG) site on X with no context, which fueled speculation; he later clarified CIRG is independent of Anthropic and the post was "not ... any sort of announcement" — [CoinDesk, Nov 29](https://www.coindesk.com/tech/2026/11/29/top-cryptographers-form-review-group-as-rumors-swirl-over-ai-breakthroughs-in-encryption)
- As of Nov 28, there was "no paper, algorithm or factored number" behind the factoring rumor and no OpenAI/Anthropic confirmation or denial — [Pillitteri](https://pasqualepillitteri.it/en/news/36835/rsa-broken-by-ai-no-proof-openai-omega-9-4)

**What actually came out (Nov 30 – Dec 3)**
- Nov 30: Anthropic published four lattice papers: a *quantum*, quasi-polynomial-time algorithm for certain module-lattice problems (some Ring-/Module-LWE versions). Anthropic: "The results do not have practical, real-world consequences for today's security systems." This concerns post-quantum lattices, not RSA, ECC or SHA-256 — [CIRG Statement 1, Nov 30](https://cirg.org/statements/1/); [Bitcoin.com News](https://news.bitcoin.com/market-updates/anthropic-claude-lattice-papers-bitcoin-58k/)
- Nick Sullivan summarized: "No RSA break, no ECC break, no classical improvements to lattice-based crypto, no new attacks on ML-KEM/ML-DSA at claimed security levels" — [Bitcoin.com News](https://news.bitcoin.com/market-updates/anthropic-claude-lattice-papers-bitcoin-58k/)
- Dec 2: NSA press release: "Frontier SI companies have engaged with the U.S. government to responsibly disclose recent discoveries that impact the security of some cryptographic systems currently in use. This threat, alongside the existing concerns about quantum computing, presents a significant threat..." It named no company or algorithm — [NSA press release, Dec 2](https://www.nsa.gov/Press-Room/Press-Releases-Statements/Press-Release-View/Article/4662430/nsa-advises-immediate-transition-to-post-quantum-cryptography-to-protect-nation/)
- Dec 2: Joint ONCD/NSA/CISA statement: AI companies "have disclosed discoveries that impact the security of some cryptography currently in use. Our current assessment ... is that recent SI advances do not present an immediate and widespread threat to that cryptography" — [CISA joint statement, Dec 2](https://www.cisa.gov/news-events/news/joint-statement-recent-advances-cryptographic-and-cybersecurity-capabilities)
- Reuters could not reconcile the NSA's "significant threat" with the joint "not immediate and widespread" wording — [Reuters via Investing.com, Dec 2](https://www.investing.com/news/stock-market-news/us-says-ai-advances-do-not-pose-immediate-and-widespread-threat-to-encryption-5062122)
- An unnamed person told NBC the NSA warning responded to non-public findings from a frontier lab that "significantly shortens the timeline" for breaking curve25519 and P-256 — [NBC News, Dec 3](https://www.nbcnews.com/tech/tech-news/tech-giants-statement-upgrade-encryption-ai-advances-anthropic-nsa-rcna612556) (single anonymous source; unverified)

### Inferences
- The "equation" framing is loose: the math results being conflated are the claimed Riemann Hypothesis proof (Anthropic's Levent Alpöge + Claude, Nov 20), OpenAI's claimed refutation of the Exponential Time Hypothesis (Oct 2026), OpenAI's ω = 9/4 papers, and a "Boolean tensor contraction" theorem. None of these is a SHA-256 or ECDLP break.
- The rumor went from "anonymous speculation" (Nov 15–29) to "confirmed but unspecified" (Dec 2). As of Dec 4 the existence of some undisclosed finding is officially confirmed; its content is not public.
- No source names secp256k1 (Bitcoin's curve) as affected. The anonymous NBC source and Valsorda's reading both point to P-256 / Curve25519.

### Gaps
- I could not find the original Nov 15 posts Thorn referred to, or who wrote them.
- I could not open Aaronson's blog (Shtetl-Optimized) directly; his quotes come via Pillitteri and CoinDesk.
- I found no rumor naming a specific "equation" said to break SHA-256.

## 2. Is the rumor tied to the wave of AI-solved math (ω = 9/4, Riemann, ETH)? Does ω = 9/4 break crypto?

### Takeaway
Yes, the rumors fed on a run of AI math announcements in Oct–Nov 2026, but the ω = 9/4 result is about matrix multiplication cost and has no bearing on SHA-256, ECC or RSA. The real link to cryptography runs through OpenAI's claimed ETH refutation, whose counting engine was reused in *conditional, galactic* elliptic-curve discrete-log algorithms.

### Cited Findings
- Oct 2, 2026 OpenAI preprint brought the ω upper bound to 9/4 over the complex numbers (from ~2.371177); Amanov, van den Berg and Zuiddam extended it to every field. Nov 24, 2026: OpenAI's 111-page preprint claims the matching lower bound, so ω = 9/4 exactly — [Pillitteri](https://pasqualepillitteri.it/en/news/36835/rsa-broken-by-ai-no-proof-openai-omega-9-4); [OpenAI preprint](https://raw.githubusercontent.com/openai/math/main/preprints/The-matrix-multiplication-exponent-is-nine-fourths-November-24-2026/paper.pdf)
- Lean covers ω = 9/4 for division-free programs; the explicit n^(9/4)/2 per-size bound is "unformalized"; OpenAI's README says some unformalized results "could have issues" — [Vibe Math Lab, Nov 24–25](https://vibemathlab.com/news/openai-matrix-multiplication-exponent-2026-11)
- The ω paper never mentions RSA or cryptography; GNFS's linear-algebra step uses sparse matrices with roughly quadratic iterative methods, so a dense-matrix exponent of 2.25 gives no savings — [Pillitteri](https://pasqualepillitteri.it/en/news/36835/rsa-broken-by-ai-no-proof-openai-omega-9-4)
- The result says nothing about wall-clock speed or practical sizes; constants are "galactic" — [Vibe Math Lab](https://vibemathlab.com/news/openai-matrix-multiplication-exponent-2026-11); [Scientific American](https://www.scientificamerican.com/article/openais-new-math-breakthrough-might-yield-better-ai-someday/)
- Nov 20: Anthropic mathematician Levent Alpöge announced he and Claude developed a proof of the Riemann Hypothesis. CoinDesk: proving RH "does not provide a method for breaking RSA encryption or Bitcoin's digital signatures" — [CoinDesk, Nov 29](https://www.coindesk.com/tech/2026/11/29/top-cryptographers-form-review-group-as-rumors-swirl-over-ai-breakthroughs-in-encryption). Mint Security says the proof passed a formal check Nov 21 and K33 noted it offers no method for attacking Bitcoin signatures — [Mint Security](https://www.mint.security/blog/ai-didnt-break-your-encryption-this-week)
- Oct 17–26: OpenAI claimed the Exponential Time Hypothesis is false (#k-SAT counting in 2^(n/(log n)^(1/2+o(1)))); only a weaker bound is Lean-formalized; an independent review led by Impagliazzo, Paturi and Williams is under way. Anthropic posted its own Lean-checked ETH refutation Oct 26, calling it "purely asymptotic" — [Dbggr, Dec 3](https://dbggr.dev/articles/ai-cryptography-breaks-what-to-do/)
- Stefan Szeider (Zenodo, Oct 27) calculated from OpenAI's parameters that its algorithm is exhaustive search for every input with fewer than 2^131071 variables — [OnchainBeat](https://onchainbeat.com/news/2026/11/bitcoin-key-math-faces-a-theoretical-shortcut/). Dias & Lima: with a hidden constant of 3, it only beats brute force above ~10^126 variables — [Fathom](https://www.fathom.news/bitcoin-elliptic-curve-attack/); [arXiv 2611.00517](https://doi.org/10.48550/arxiv.2611.00517)
- Nov 25: Google Research's Cogentic (Gemini 4) posted factoring papers: a proven L_N[1/3, 105] bound and a deterministic subexponential method; neither reaches polynomial time. Aaronson called them weighty theory "with no practical relevance to cryptography"; Guillemet suggested such papers were likely a source of the rumors — [Pillitteri](https://pasqualepillitteri.it/en/news/36835/rsa-broken-by-ai-no-proof-openai-omega-9-4)

### Inferences
- The timing overlap (ω lower bound Nov 24, Aaronson comment Nov 24, Google factoring Nov 25, Guillemet Nov 25) is the most plausible reason the stories fused into "AI broke RSA/Bitcoin".

### Gaps
- No peer-reviewed confirmation yet of the ω lower bound, the RH proof, or OpenAI's ETH refutation.
- I did not find a named outside expert assessing the ω lower bound in a primary source.

## 3. Is there any credible 2026 paper showing a practical break of SHA-256 or a subexponential classical attack on secp256k1 / P-256 / Curve25519? What is the state of the art?

### Takeaway
No public practical break exists of full SHA-256, secp256k1, P-256 or Curve25519 as of Dec 4, 2026. SHA-256's record moved to a real 38-of-64-step collision (AI-assisted, Nov 21). For ECDLP, several 2026 preprints claim *asymptotically* subexponential classical algorithms, but all are conditional on OpenAI's unreviewed theorem and only beat Pollard's rho at absurd sizes. Pollard's rho (~2^128 for 256-bit curves) remains the best real attack.

### Cited Findings
**SHA-256**
- Nov 21, 2026 (IACR ePrint, dated Nov 15): Omer Goldzweig, "A Collision for 38-Step SHA-256", the first collision at 38 steps from the standard IV; labeled "Predominantly AI-generated work" from Claude agents (mainly Claude Opus 5.5) directed by Goldzweig. Two 128-byte messages; full 64-step hashes differ — [Pillitteri, Nov 27](https://pasqualepillitteri.it/en/news/37022/sha-256-first-38-step-collision-claude)
- Cost: final search 53.3 rented GPU-hours (~$95) plus 52,300 vCPU-hours (~$290) precomputation; claimed complexity 2^54.8 (2^57.6 with table lookups); lucky run at ~10% of expected work. The paper says its trail breaks at step 39 — [Pillitteri](https://pasqualepillitteri.it/en/news/37022/sha-256-first-38-step-collision-claude)
- Prior practical records: 31 steps before 2026; Yingxin Li, Fukang Liu et al. reached 35, then 36 steps in 2026; semi-free-start collisions were known at 38–39 steps — [Pillitteri](https://pasqualepillitteri.it/en/news/37022/sha-256-first-38-step-collision-claude)
- Full SHA-256 has lost 0 bits; 128-bit collision resistance holds — [AI Socratic, Dec 3](https://aisocratic.org/news/state-of-cryptography-post-the-first-ai-iteration)
- Ethereum Foundation blog (Nov 24) recommended Keccak-256 for future hash-based crypto, citing the 38-step result among other factors — [Pillitteri](https://pasqualepillitteri.it/en/news/37022/sha-256-first-38-step-collision-claude)

**ECDLP**
- Oct 28 – Dec 2 (v1.0): Akshima, Bacho, Huang, Kiltz et al. (Ruhr University Bochum / MPI-SP), "A Subexponential Time Algorithm for Elliptic Curve Discrete Logarithm": expected time 2^O(b/(log b)^(1/4)); uses OpenAI's contraction algorithm (Theorem D.1) as a black box; "Our estimated crossover with Pollard's rho lies far beyond the group sizes of deployed curves such as NIST P-256, NIST P-521, and Ed25519" — [paper PDF](https://raw.githubusercontent.com/bochum-crypto/subexponential-ecdl/main/subexponential-ecdl.pdf). The paper notes Anthropic's ETH machinery gives the same bound independently of OpenAI's theorem — [paper PDF](https://raw.githubusercontent.com/bochum-crypto/subexponential-ecdl/main/subexponential-ecdl.pdf)
- Their crossover estimate: log₂ b ≈ 10^15 (P-256 has b = 256) — [Dbggr](https://dbggr.dev/articles/ai-cryptography-breaks-what-to-do/)
- Oct 29: Steven Galbraith (ellipticnews) wrote the method has no effect on real systems, noting he hadn't checked details — [Pillitteri](https://pasqualepillitteri.it/en/news/36835/rsa-broken-by-ai-no-proof-openai-omega-9-4)
- Oct 31 – Nov 1: Kaarel Kaarelson (independent, with Claude Opus 5.5): expected time p^(2/m+o(1)); "does not affect any elliptic curve in use" — [Dbggr](https://dbggr.dev/articles/ai-cryptography-breaks-what-to-do/)
- Nov 24/27: Liu, Zhang, Ren (Zhejiang University), ePrint 2026/3020, deterministic 2^O(b/√(log log b)) for prime-order curves and F_p*, conditional on an OpenAI construction; used OpenAI's Astra and Google's Gemini 4; gives no key size at which it beats known attacks — [OnchainBeat](https://onchainbeat.com/news/2026/11/bitcoin-key-math-faces-a-theoretical-shortcut/); [ZJU announcement](https://bcds.zju.edu.cn/2026/1123/c84892a3230318/page.htm)
- Guillemet (Nov 27): "This is a very small crack. It's barely subexponential ... Impact on real-world ECC: exactly zero ... rho is still the best attack, and it still takes the age of the universe." Adam Back: it only becomes "marginally better at key sizes over 66,000 bits", is "a million times worse" than rho at 256 bits, and would need "3000x the mass of our solar system in RAM chips" — [Fathom](https://www.fathom.news/bitcoin-elliptic-curve-attack/)

**RSA (context)**
- 2026 RSA records used known GNFS plus compute: RSA-260 (862-bit) by Eric Lu/Cognition Sep 3; RSA-896 by Stephen Weis with Claude, Sep 19 — [Pillitteri](https://pasqualepillitteri.it/en/news/36835/rsa-broken-by-ai-no-proof-openai-omega-9-4)

### Inferences
- The undisclosed finding the NSA referenced may be different from all of the above (Valsorda thinks it is a classical attack on 256-bit curves). If it exists, it is not public and cannot be assessed.
- Even a practical break of P-256 / Curve25519 would not automatically mean secp256k1 falls, though it would be very worrying; no source addresses secp256k1 specifically.

### Gaps
- I could not open IACR ePrint directly (bot check reported by Dbggr), so ePrint details come via secondary sources.
- No independent check of Goldzweig's stated 2^54.8 cost (the message pair itself is verifiable and was verified by Pillitteri).
- No public second-preimage or preimage advance on SHA-256 found in 2026.

## 4. Have similar rumors happened before and been debunked?

### Takeaway
Yes, repeatedly; all prior "crypto is broken" claims (Schnorr 2021, Chinese quantum claims 2022–2024, the 2023 Q* AES leak) collapsed under scrutiny. The 2026 episode differs because government agencies have now confirmed that *some* undisclosed discovery exists.

### Cited Findings
- Schnorr, March 2021, "Fast Factoring Integers by SVP Algorithms" (ePrint 2021/232; abstract claimed "This destroys the RSA cryptosystem"). Léo Ducas implemented it: 0 factoring relations in 1,000 trials at Schnorr's 400-bit settings — [lducas/SchnorrGate](https://github.com/lducas/SchnorrGate). The ePrint was withdrawn June 5, 2021; a July version kept the claim without a factored benchmark — [Has it been Pwned](https://hasitbeenpwned.com/myth-busting/schnorr-rsa-2021/)
- Dec 2022 / Jan 2023: Chinese researchers claimed a path to breaking RSA-2048 with a quantum computer; Schneier: "It might not be correct, but it's not obviously wrong" — [Schneier, Jan 2023](https://www.schneier.com/blog/archives/2023/01/breaking-rsa-with-a-quantum-computer.html). It relied on Schnorr's debunked algorithm and was debunked too — [Ars Technica, Oct 2024](https://arstechnica.com/information-technology/2024/10/the-sad-bizarre-tale-of-hype-fueling-fears-that-modern-cryptography-is-dead/)
- Oct 2024: South China Morning Post reported a D-Wave "threat" to "military-grade encryption"; the actual paper found 9-round integral distinguishers for PRESENT, GIFT-64 and RECTANGLE, never mentioned AES or RSA, and matched classical methods — [Ars Technica, Oct 2024](https://arstechnica.com/information-technology/2024/10/the-sad-bizarre-tale-of-hype-fueling-fears-that-modern-cryptography-is-dead/)
- Nov 2023: a 4chan "leak" claimed OpenAI's Q* broke AES-192 with a ciphertext-only attack using Kendall's tau; widely debunked — [Reddit r/singularity, Nov 28, 2023](https://www.reddit.com/r/singularity/comments/1869khc/a_basic_explanation_of_why_the_4chan_q_leak_is/); prediction markets on it resolved NO — [Manifold](https://manifold.markets/TychonNotos/will-credible-evidence-of-4chans-op). Q* was most likely LLM + search/RL reasoning research — [Ars Technica, Dec 8, 2023](https://arstechnica.com/ai/2023/12/the-real-research-behind-the-wild-rumors-about-openais-q-project/)
- Oct 9, 2026: the "ChatGPT birthday attack on SHA-256" satire (see section 1).
- 2015 precedent: NSA dropped P-256 from Suite B, and Matthew Green speculated then about a "major advance in classical cryptanalysis"; it was never confirmed — [Tokenstrom](https://tokenstrom.com/posts/nsa-warns-on-256-bit-curves-what-s-already-quantum-safe-and-where-the/)

### Inferences
- The common pattern: an authoritative-sounding claim, no checkable artifact (no factored challenge number, no broken key), and media amplification. Factoring claims are especially easy to prove by factoring an RSA challenge number; no 2026 rumor came with one.

### Gaps
- Did not separately verify the Dec 2022 Chinese paper title/authors (Yan et al.) beyond Schneier and Ars.

## 5. Real quantum threat timeline and NIST post-quantum standards

### Takeaway
Shor's algorithm on a large fault-tolerant quantum computer would break RSA and ECC (including secp256k1); 2025–2026 estimates dropped sharply (RSA-2048 with <1M noisy qubits in under a week; secp256k1 with ~1,200–1,450 logical qubits, under 500k physical qubits, in minutes). No such machine exists. NIST's PQC standards (ML-KEM, ML-DSA, SLH-DSA) have been final since Aug 2024, and every authority in Dec 2026 said to keep migrating.

### Cited Findings
- Gidney (arXiv 2505.15917, May 2025): RSA-2048 factored "in less than a week by a quantum computer with less than a million noisy qubits", assuming 0.1% gate error, 1 µs surface-code cycle, 10 µs reaction time; down from 20M qubits / 8 hours (Gidney–Ekerå 2019) — [arXiv](https://arxiv.org/abs/2505.15917); [Google blog](https://blog.google/security/tracking-cost-of-quantum-factori/)
- PRX Quantum (received Apr 8, published Aug 21, 2026; Babbush et al. per a review): secp256k1 ECDLP with ≤1,200 logical qubits and ≤90M Toffoli gates, or ≤1,450 logical qubits and ≤70M Toffoli; "can execute in minutes using fewer than half a million physical qubits"; validated with a zero-knowledge proof for responsible disclosure — [PRX Quantum](https://journals.aps.org/prxquantum/abstract/10.1103/j3xf-bw18); [Frontiers review](https://www.frontiersin.org/journals/computer-science/articles/10.3389/fcomp.2026.1914634/full)
- Chevignard et al. (ePrint 2026/280): 1,193 logical qubits for 256-bit curves at the cost of many more Toffoli gates — [IACR ePrint 2026/280](https://eprint.iacr.org/2026/280)
- Oct 16, 2026: Initio reported (via autonomous AI research) 27.5M Toffoli gates at 1,457 logical qubits for secp256k1/P-256 — [Initio](https://www.initiointelligence.com/research/shor-secp256k1-frontier) (company blog; not peer reviewed)
- NIST finalized FIPS 203 (ML-KEM), FIPS 204 (ML-DSA), FIPS 205 (SLH-DSA, hash-based backup) on Aug 13, 2024, effective Aug 14, 2024 — [NIST](https://www.nist.gov/news-events/news/2024/08/nist-releases-first-3-finalized-post-quantum-encryption-standards); [Federal Register](https://www.federalregister.gov/documents/2024/08/14/2024-17956/announcing-issuance-of-federal-information-processing-standards-fips-fips-203-module-lattice-based)
- NIST IR 8547 (final Oct 27, 2026) deprecates RSA after 2030 and disallows it after 2035; HQC chosen March 2025 as an ML-KEM backup — [Pillitteri](https://pasqualepillitteri.it/en/news/36835/rsa-broken-by-ai-no-proof-openai-omega-9-4)
- Executive Order 14412 (signed June 22, 2026) sets Dec 31, 2030 for PQ key establishment and Dec 31, 2031 for signatures on high-value federal systems — [HackerNoon, Dec 3](https://hackernoon.com/nsa-flags-p-256-and-x25519-after-ai-labs-disclose-cryptography-discoveries)
- Anthropic's Nov 30 quantum lattice attack: CIRG says even 2^1000 quantum operations "would be far below its cost" for ML-KEM-512/ML-DSA-44; "the scale of the new attack is galactic"; recommends continuing PQC migration, highest security levels, hybrids, and more diverse NIST standards — [CIRG Statement 1](https://cirg.org/statements/1/)
- Cloudflare (Dec 1): a straightforward implementation needs "at least billions of logical quantum bits"; "quantum computers are far more likely to break elliptic curves and RSA before lattices" — [Dbggr](https://dbggr.dev/articles/ai-cryptography-breaks-what-to-do/)
- UK NCSC (Dec 1): the lattice work "does not represent a threat to the standardised and deployed ... ML-KEM and ML-DSA"; keep 2031 target for high-priority systems — [P.K. Sharma briefing](https://www.pk-sharma.com/briefing/cirg-anthropic-quantum-lattice-attack-ml-kem-ml-dsa-keep-migrating)
- Hybrid X25519MLKEM768 is default in recent major browsers, OpenSSL 3.5, Go 1.24, OpenSSH 10.0+ — [Dbggr](https://dbggr.dev/articles/ai-cryptography-breaks-what-to-do/); [Pillitteri](https://pasqualepillitteri.it/en/news/36835/rsa-broken-by-ai-no-proof-openai-omega-9-4)

### Inferences
- Standard background (not separately sourced this round): Grover's algorithm only gives a square-root speedup on preimage search, so it weakens rather than breaks SHA-256; Bitcoin mining/hashing is far less exposed to quantum than its ECDSA/Schnorr signatures.
- Bitcoin's exposure is concentrated in coins whose public keys are already on-chain (reused addresses, P2PK, Taproot) — consistent with CoinDesk's Dec 3 reporting on BIP-360.

### Gaps
- I did not find a 2026 consensus date for a cryptographically relevant quantum computer.
- Could not confirm the full author list/affiliation of the PRX Quantum secp256k1 paper.

## 6. Responses from markets, exchanges, NIST, NSA and prominent cryptographers

### Takeaway
Markets reacted twice: a dip to ~$57,860 on Nov 30 (rumor weekend) and a much bigger fall to ~$50,800 on Dec 3 after the NSA statement. Exchanges and Bitcoin figures stressed no demonstrated attack; cryptographers formed CIRG, and named experts split between "hype" (Back, Martin, Forbes) and "something real but unspecified" (Valsorda, Ptacek).

### Cited Findings
**Markets**
- Nov 30: BTC low ~$57,860–57,873 (Binance), recovering to ~$60,500 by Dec 1 after Anthropic's papers — [Bitcoin.com News](https://news.bitcoin.com/market-updates/anthropic-claude-lattice-papers-bitcoin-58k/). November overall: $78,354 → $59,379 (≈ −24%), with a decline that began before the rumors; US spot BTC ETFs had a record $5.78B net outflow — [BTC Republic](https://btcrepublic.com/anthropic-bitcoin-encryption-panic/)
- Dec 3: BTC fell as low as $50,800, lowest since Aug 2024; >$1B of levered longs liquidated (Wintermute); Strategy (MSTR) shares down 13%; some Satoshi-era coins (~800 BTC) moved — [CoinDesk, Dec 3](https://www.coindesk.com/business/2026/12/03/bitcoin-slid-on-a-cryptography-warning-that-never-said-which-systems-were-at-risk)
- Post-quantum chip vendor SEALSQ rose 35.59% on Dec 2 — [HackerNoon](https://hackernoon.com/nsa-flags-p-256-and-x25519-after-ai-labs-disclose-cryptography-discoveries)

**Exchanges / industry**
- Coinbase (Nov 28): "we do not currently believe that there is an AI breakthrough that poses an immediate and practical threat to the cryptography that modern systems rely on today"; "no one has publicly demonstrated a practical break of any major blockchain's signature scheme" — [CoinDesk, Nov 29](https://www.coindesk.com/tech/2026/11/29/top-cryptographers-form-review-group-as-rumors-swirl-over-ai-breakthroughs-in-encryption)
- Coinbase head of cryptography Yehuda Lindell (Dec 3): "This is not a panic moment, but neither is it a time for complacency"; Binance co-CEO Yi He: current quantum computers far from a threat; Michael Saylor: "No practical AI or quantum attack on Bitcoin's cryptography has been publicly demonstrated"; CoinShares' James Butterfill: "no demonstrated attack that compromises Bitcoin" — [CoinDesk, Dec 3](https://www.coindesk.com/business/2026/12/03/bitcoin-slid-on-a-cryptography-warning-that-never-said-which-systems-were-at-risk)
- Dec 2: Amazon, Anthropic, Apple, Cloudflare, Google, Microsoft, OpenAI and Oracle said they "strongly support" moving to NIST PQC standards "as soon as possible", without saying who made the disclosures — [The Record](https://therecord.media/cisa-oncd-nsa-cryptography-warnings-quantum-resistance-guidance). Cloudflare CEO Matthew Prince: "Assume anything that uses RSA or Elliptic Curve cryptography" [is affected]; Swan's Cory Klippsten called it "fear-based marketing" — [CoinDesk, Dec 3](https://www.coindesk.com/business/2026/12/03/bitcoin-slid-on-a-cryptography-warning-that-never-said-which-systems-were-at-risk); [NBC](https://www.nbcnews.com/tech/tech-news/tech-giants-statement-upgrade-encryption-ai-advances-anthropic-nsa-rcna612556)

**Government**
- NSA advisory "Immediate Actions to Push Toward Post-Quantum" (PP-26-4956) tells organizations to flag algorithms outside CNSA 2.0/1.0, including "elliptic curves other than P-384 or P-521 for ECDH or ECDSA, EdDSA ... pairing-based cryptography"; RSA-3072 or P-384 as interim roots. It does not say these are broken — [Dbggr](https://dbggr.dev/articles/ai-cryptography-breaks-what-to-do/); [Gizmodo](https://gizmodo.com/nsa-urges-immediate-encryption-upgrades-following-discoveries-by-ai-companies-2000848325)
- Germany's BSI (Dec 3): no immediate large-scale threat on current information, but a threat "can't be reliably ruled out in the foreseeable future" — [Dbggr](https://dbggr.dev/articles/ai-cryptography-breaks-what-to-do/)
- UK NCSC CTO Ollie Whitehouse (Dec 3): "Our advice to organisations remains unchanged" — [CoinDesk, Dec 3](https://www.coindesk.com/business/2026/12/03/bitcoin-slid-on-a-cryptography-warning-that-never-said-which-systems-were-at-risk); *conflicting:* Science reports the NCSC "confirmed at least one cryptographic algorithm in use today has a flaw" — [Science, updated Dec 3](https://www.science.org/content/article/does-ai-threaten-cryptography-here-s-what-you-need-know). I could not find the NCSC primary text to resolve this.
- No NIST statement found as of Dec 3 — [Dbggr](https://dbggr.dev/articles/ai-cryptography-breaks-what-to-do/)

**Cryptographers**
- CIRG (formed ~Nov 28–29): 21 cryptographers incl. Dan Boneh, Matthew Green, Yael Tauman Kalai, Vinod Vaikuntanathan, Nadia Heninger, Chris Peikert. Vaikuntanathan: "Some are blown up, others flat out wrong ... Have Plan B and Plan C ready before Plan A breaks" — [CoinDesk, Nov 29](https://www.coindesk.com/tech/2026/11/29/top-cryptographers-form-review-group-as-rumors-swirl-over-ai-breakthroughs-in-encryption); [Dbggr](https://dbggr.dev/articles/ai-cryptography-breaks-what-to-do/)
- Filippo Valsorda (Dec 2, "What to Make of the NSA Advisory"): "256-bit elliptic curves (P-256 and Curve25519/X25519/Ed25519) are likely broken or significantly weaker than we thought; RSA and P-384 might be fine as an interim solution ... ML-DSA and ML-KEM are doing fine"; thinks it is a classical attack. This is his inference. PKI veteran Ryan Hurst notes NSA already required P-384/RSA-3072, so the list may not signal anything new — [Dbggr](https://dbggr.dev/articles/ai-cryptography-breaks-what-to-do/); [HackerNoon](https://hackernoon.com/nsa-flags-p-256-and-x25519-after-ai-labs-disclose-cryptography-discoveries)
- Matthew Green said nothing on the advisory beyond resharing it (per HackerNoon) — [HackerNoon](https://hackernoon.com/nsa-flags-p-256-and-x25519-after-ai-labs-disclose-cryptography-discoveries)
- Thomas Ptacek: "It's all tea leaves at this point except that some subset of serious cryptographers have apparently seen something very specific"; Nadim Kobeissi: "None of this precludes the possibility of an undisclosed advance against 256-bit curves. But nothing published today substantiates that conclusion"; Jonas Nick (Bitcoin Schnorr co-author): "I think that evidence is very thin" — [CoinDesk, Dec 3](https://www.coindesk.com/business/2026/12/03/bitcoin-slid-on-a-cryptography-warning-that-never-said-which-systems-were-at-risk)
- Adam Back (Nov 29): "The cryptography sky is not falling!" — [CoinDesk, Nov 29](https://www.coindesk.com/tech/2026/11/29/top-cryptographers-form-review-group-as-rumors-swirl-over-ai-breakthroughs-in-encryption). Later questioned rushing ML-DSA over ECC signatures in replies to Green — [Gizmodo](https://gizmodo.com/nsa-urges-immediate-encryption-upgrades-following-discoveries-by-ai-companies-2000848325)
- Ciaran Martin (founding NCSC CEO): "a masterclass in how not to do a cyber security disclosure"; Forbes' Thomas Brewster: "The Big AI Cryptography Scare Was Pure Hype" — [HackerNoon](https://hackernoon.com/nsa-flags-p-256-and-x25519-after-ai-labs-disclose-cryptography-discoveries)
- Practitioner responses: age v1.4.0 (Dec 1) defaults to PQ keys and tells users to re-encrypt; WireGuard's Jason Donenfeld (Dec 2) pointed users to the 256-bit pre-shared key and is investigating WireGuard v2 — [Dbggr](https://dbggr.dev/articles/ai-cryptography-breaks-what-to-do/)

### Inferences
- Bitcoin-specific risk statements all say "no demonstrated attack"; nobody with first-hand knowledge has said secp256k1 is affected.

### Gaps
- No Bruce Schneier post on the 2026 episode found.
- Could not open Valsorda's post directly; quotes come via Dbggr/HackerNoon.
- Could not find a Bitcoin Core / bitcoin-dev mailing list response beyond BIP-360 references.
- Forbes and Ciaran Martin quotes are second-hand via HackerNoon.
