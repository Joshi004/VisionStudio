# What would actually happen if SHA-256 and/or elliptic curve cryptography were broken (as of December 4, 2026)

Context the report writer needs first: on **December 2, 2026**, the White House Office of the National Cyber Director (ONCD), NSA and CISA issued a joint statement saying US "Super Intelligence" (SI) companies "have disclosed discoveries that impact the security of some cryptography currently in use", while assessing that these advances "do not present an immediate and widespread threat to that cryptography" — [CISA joint statement](https://www.cisa.gov/news-events/news/joint-statement-recent-advances-cryptographic-and-cybersecurity-capabilities); [White House PDF](https://www.whitehouse.gov/wp-content/uploads/2026/12/Encryption-Statement.pdf). Neither the statement nor NSA's same-day advisory names which algorithm is affected or says any algorithm is broken — [The Record](https://therecord.media/cisa-oncd-nsa-cryptography-warnings-quantum-resistance-guidance). Everything below about a "practical break" is therefore a **hypothetical-impact analysis**, not a description of something that has happened. No public source found states that full SHA-256, ECDSA, ECDH, secp256k1, P-256 or Curve25519 has been broken.

## 1. Where elliptic curve cryptography (ECC) is used, and what a practical ECC break would do

### Takeaway
ECC is the default for almost all web key exchange (ECDHE, mostly X25519) and a large share of web signatures (ECDSA P-256), plus Bitcoin/Ethereum (secp256k1), WhatsApp/Signal (Curve25519) and iMessage (P-256). A practical ECC break would let an attacker impersonate servers and forge signatures immediately, decrypt any recorded traffic that used ECDH alone, and spend coins from any crypto address whose public key is visible — but ~73% of human web traffic to Cloudflare is already protected against the decryption part by hybrid post-quantum key exchange.

### Cited Findings
**Web/TLS (adoption numbers)**
- Firefox telemetry (June 3, 2024, connection-weighted): key exchange was **ECDHE 99.21%**, RSA 0.76%; of ECDHE, **X25519 84.50%**, P-256 14.03%. Authentication: RSA signatures 70.10%, **ECDSA 29.14%**; ECDSA curve P-256 99.69% — [Martin Thomson (Mozilla) on IETF TLS list](https://www.mail-archive.com/tls@ietf.org/msg17687.html). Note: the search tool summary called this "Chrome telemetry"; the post itself says "our telemetry" from a Mozilla engineer — treat as Firefox data.
- A 2026 server scan of 70,000 IPv4 targets across seven TLS services found classical **ecdh_x25519 in 49.33%** of successful TLS 1.3 handshakes, secp256r1 (P-256) 3.82%, hybrid X25519MLKEM768 only 2.60%, and 43.18% not supporting TLS 1.3 at all; only 9.11% of HTTPS IPs supported PQC — [arXiv 2611.09707](https://arxiv.org/abs/2611.09707v1). (Server-side scan; very different from Cloudflare's client-traffic numbers below.)
- Applications where Curve25519 is the only curve include WhatsApp and WireGuard; iMessage PQ3 is "probably the biggest P-256 application" (opinion of D. J. Bernstein, quoted in the same thread) — [IETF TLS list](https://www.mail-archive.com/tls@ietf.org/msg17687.html).

**Messaging**
- WhatsApp: identity key, signed prekey and one-time prekeys are all Curve25519; client–server transport uses Noise Pipes with Curve25519, AES-GCM and SHA256 — [WhatsApp Encryption Overview (Feb 2026 version, mirrored copy)](https://codigocero.com/wp-content/uploads/2016/04/WhatsApp-Security-Whitepaper-64b.pdf). (Mirror on a third-party host; content matches WhatsApp's whitepaper format but not fetched from whatsapp.com.)
- Signal PQXDH uses Curve25519/Curve448 plus a post-quantum KEM; it "still relies on the hardness of the discrete log problem for mutual authentication" — [Signal PQXDH spec](https://signal.org/docs/specifications/pqxdh/).
- Signal announced SPQR (Sparse Post-Quantum Ratchet, ML-KEM based) on **Oct 2, 2025**, mixed with the existing ECC Double Ratchet into a "Triple Ratchet" — [Signal blog](https://signal.org/blog/spqr/).
- Apple iMessage PQ3 (announced **Feb 21, 2024**, iOS 17.4): each device registers a Kyber-1024 (ML-KEM) key and a **P-256** ECDH key; "defeating PQ3 security requires defeating both" — [Apple Security Research](https://security.apple.com/blog/imessage-pq3/).

**What breaks if ECC breaks (encryption vs. authentication)**
- Cloudflare (Dec 3, 2026): "Encryption protects what you send. Authentication proves who you're talking to." Recorded traffic can be decrypted later, so encryption was upgraded first; connections to Cloudflare "still use classical certificates to prove who's on the other end" — [Cloudflare blog](https://blog.cloudflare.com/project-quantum-leap/).
- NSA (Dec 2, 2026): "Adversaries are already collecting encrypted information to decrypt once the capabilities become available"; firmware signatures and hardware roots of trust "may be difficult to update throughout a device's operational lifetime" — [NSA press release](https://www.nsa.gov/Press-Room/Press-Releases-Statements/Press-Release-View/Article/4662430/nsa-advises-immediate-transition-to-post-quantum-cryptography-to-protect-nation/).
- NSA's accompanying guidance tells national-security-system operators to find and remove several non-approved algorithms "including some widely used to secure websites and sign software, and in cryptocurrencies"; it "does not say those algorithms have been broken or weakened" and suggests larger classical keys (e.g., RSA-3072) as a stopgap — [The Record](https://therecord.media/cisa-oncd-nsa-cryptography-warnings-quantum-resistance-guidance).

**How hard is a quantum ECC break (best published estimate)**
- Google Quantum AI (arXiv March 2026; PRX Quantum): Shor's algorithm for 256-bit ECDLP on secp256k1 needs **≤1,200 logical qubits and ≤90M Toffoli gates**, or ≤1,450 logical qubits and ≤70M Toffoli gates; on assumed superconducting hardware this is **fewer than 500,000 physical qubits**, running in about **18–23 minutes** — "close to the 10 minute average Bitcoin block time" — [arXiv 2603.28846](https://arxiv.org/html/2603.28846); [PRX Quantum](https://journals.aps.org/prxquantum/abstract/10.1103/j3xf-bw18); [Google Research blog](https://research.google/blog/safeguarding-cryptocurrency-by-disclosing-quantum-vulnerabilities-responsibly/). This is a resource estimate; no such machine exists.

### Inferences
- A practical ECC break would hit **authentication immediately** (fake HTTPS sites, forged software/firmware signatures on ECDSA, forged crypto transactions), while **confidentiality damage is mostly retroactive** (recorded ECDH-only sessions). Hybrid PQ key exchange (X25519+ML-KEM) blunts the retroactive part for traffic that used it.
- Because P-256 dominates ECDSA certificates and X25519 dominates key exchange, "ECC broken" in practice means "both web identity and most non-PQ web confidentiality broken."

### Gaps
- No sourced adoption figures found this session for ECC in passports (ePassport chip authentication), EMV payment cards, SSH defaults, or Apple/Google device security (Secure Enclave, Android attestation). Do not put numbers on screen for these.
- No authoritative breakdown of how many web certificates are ECDSA vs RSA in 2026 (only the 2024 Firefox telemetry: ~29% ECDSA by connections).

## 2. Where SHA-256 is used, and collision vs. preimage impact

### Takeaway
A **collision** break (two attacker-made inputs with the same hash) mainly threatens things where someone signs or commits to content another party prepared — certificates, code signing, shared scripts — exactly how MD5 was exploited by Flame. A **preimage** break (finding an input for a given hash) is far more severe and would undermine Bitcoin mining and anything that relies on "you can't reverse the hash." Today the best real attacks reach only 38 of SHA-256's 64 steps (collision) and ~47 steps (preimage, at near brute-force cost).

### Cited Findings
**State of SHA-256 cryptanalysis (dated)**
- Dec 2024 (ASIACRYPT 2024): first practical collision for **31-step** SHA-256, found in 1.2 hours on 64 threads; authors say it is "still far from threatening the security of SHA-256 since it has 64 steps in total" — [ACM DL](https://dl.acm.org/doi/10.1007/978-981-96-0941-3_8); earlier 31-step cost 2^49.8 and first practical 39-step **semi-free-start** collision — [IACR ePrint 2024/349](https://eprint.iacr.org/2024/349.pdf).
- **Nov 15, 2026**: "A Collision for 38-Step SHA-256" (Omer Goldzweig), first collision from the standard IV at 38 steps; expected cost 2^54.8 compression calls; found after 53 GPU-hours; self-designated "Predominantly AI-generated work… by Anthropic Claude agents, mainly Claude Opus 5.5" — [IACR ePrint 2026/2913 (mirror)](https://eprint.iacr.asia/2026/2913.pdf). Unreviewed preprint.
- An independent rerun found the two messages collide at 38 steps only; at full 64 steps their hashes differ (`4c42ae94...` vs `879f2967...`); search cost reported as ~US$95 of rented GPU time — [808bits, Nov 22, 2026](https://808bits.com/articles/sha-256-38-step-collision-bitcoin/) (independent blog, not peer-reviewed).
- Same source: preimage record stood at 45 steps (2012) until a EUROCRYPT 2026 paper reached 47; the 45-step attack costs 2^255.5 vs 2^256 brute force; "No such attack has been published for SHA-256 at any cost below 2^128" — [808bits](https://808bits.com/articles/sha-256-38-step-collision-bitcoin/). (Secondary; the EUROCRYPT 2026 paper was not fetched.)
- Ideal 256-bit hash: ~2^256 work for a preimage, ~2^128 for a collision — [Bitcoin StackExchange](https://bitcoin.stackexchange.com/questions/30668/what-would-happen-if-sha256s-pre-image-or-collision-resistance-would-be-broken).

**Collision vs. preimage — what each breaks**
- NIST (2006, on SHA-1): a collision attack "primarily affects some digital signature applications, including timestamping and certificate signing… keyed hash applications, such as HMAC or key derivation… do not seem to be affected" — [NIST CSRC](https://csrc.nist.gov/News/2006/NIST-Comments-on-Cryptanalytic-Attacks-on-SHA-1).
- Git: if its hash "were to be truly broken… we could not trust that a given hash value represented the known good version of content"; Git requires collision and second-preimage resistance; picked SHA-256 as successor in late 2018; SHA-256 repos cannot be read by older Git — [Git docs](https://git-scm.com/docs/hash-function-transition).
- Bitcoin (2016 academic analysis): main-hash **collision** → can split the network on new blocks/transactions but "cannot alter existing blocks"; **second preimage** → "double spend and steal coins"; **preimage/bounded preimage** → "complete failure of the blockchain" — [Giechaskiel, Cremers, Rasmussen, IACR ePrint 2016/167](https://eprint.iacr.org/2016/167.pdf).
- WhatsApp's transport uses SHA256 inside the Noise framework (example of SHA-256 in everyday messaging) — [WhatsApp Encryption Overview](https://codigocero.com/wp-content/uploads/2016/04/WhatsApp-Security-Whitepaper-64b.pdf).

### Inferences
- A full-SHA-256 collision break would look like the MD5/SHA-1 history: forged certificates and code-signing, poisoned Git objects, multi-party contract tricks — serious but targeted. A preimage break would be a much bigger, systemic event.
- HMAC-SHA-256 and SHA-256-based key derivation (used in TLS and password pipelines) would likely survive a pure collision attack, per NIST's reasoning on SHA-1.

### Gaps
- No sourced 2026 figures for share of TLS certificates / code-signing using SHA-256, or for password-storage use (password hashing should use slow KDFs; no source pulled this session).
- No source fetched on the status/adoption of Git's SHA-256 object format on GitHub/GitLab in 2026.

## 3. Bitcoin: how many coins sit behind exposed public keys, and what an ECDSA break would do

### Takeaway
Roughly **6–7 million BTC (about 30–36% of supply)** sit in outputs whose public keys are already on-chain, per multiple 2025–2026 counts; ~1.7M of that is in early P2PK outputs, including ~1.1M BTC attributed (unproven) to Satoshi. If ECDSA/Schnorr on secp256k1 broke, those coins could be stolen at leisure; other coins could be raced while their spending transaction sits in the mempool.

### Cited Findings
**Exposure counts (always state date and method)**
- Project Eleven, Feb 2026 (block 936,882): **6,909,255 BTC ≈ 33% of circulating supply across 13.9M addresses**; by mechanism: address reuse 4,994,044 BTC (72.3%), P2PK 1,716,814 (24.8%), Taproot 198,106 (2.9%), bare multisig 291 — [Project Eleven report](https://report.projecteleven.com/section-2/elliptic-curve-digital-signatures).
- Comparison table compiled Oct 10, 2026: Deloitte (undated) >4M BTC (~25%): ~2M P2PK + 2.5M reused P2PKH; Project Eleven Jan 2025 ~6.26M BTC; Chaincode Labs May 2025 range **4–10M BTC (20–50%)**; Human Rights Foundation Oct 31, 2025 ~6.51M; CoinShares Feb 6, 2026 P2PK only ~1.6M (~8%), of which only 10,200 BTC in large outputs; BIP-361 (Mar 1, 2026) "over 34% of all bitcoin"; Google/Babbush Mar 2026 ~6.9M; Glassnode May 20, 2026 **6.04M BTC, 30.2%** — [qdaycountdown.com](https://qdaycountdown.com/crypto/exposed-bitcoin/) (aggregator; links to each primary).
- Daily tracker, Dec 2, 2026: **7.23M BTC (35.9%)** behind a visible key; 1.93M "exposed by design" (P2PK + Taproot), 5.29M exposed by past spending; P2PK 1,714,469 BTC in 38,071 keys; exposed share low of 28.9% in 2021, 34.0% a year ago — [bitcoinyears.com Quantum Ledger](https://bitcoinyears.com/quantum/) (independent site using Bitview data; not an established research firm — use with caveat).

**Satoshi / Patoshi coins**
- Sergio Demian Lerner's 2013 "Patoshi" ExtraNonce analysis: one miner produced ~22,000 of the first ~50,000 blocks ≈ 1.1M BTC; attribution to Satoshi is circumstantial — [ChainQuery](https://chainquery.com/sources/patoshi).
- Of 21,953 Patoshi block rewards, **21,922 unspent = 1,096,100 BTC** (checked Dec 2, 2026), ≈64% of the P2PK balance — [bitcoinyears.com](https://bitcoinyears.com/quantum/).
- Bitquery's rebuild of the fingerprint gives a range of just under 0.9M (strict) to ~1.17M BTC (loose), per a Sept 2026 Cointelegraph Magazine review — [Bakas Media, Oct 22, 2026](https://bakas.media/quantum/satoshi-bitcoin-quantum/) (secondary).

**Attack mechanics**
- Exposure routes: on-chain (P2PK, multisig, Taproot, reuse), mempool (pubkey revealed when spending; attacker must derive key before confirmation, ~10 min), off-chain (signed messages) — [Project Eleven blog](https://www.projecteleven.com/blog/quantum-vulnerability-of-bitcoin-addresses).
- Google estimates a quantum attack in 18–23 minutes; abstract also cites a "primed" on-spend attack (search summary said ~9–12 minutes; not verified in the fetched text) — [arXiv 2603.28846](https://arxiv.org/html/2603.28846).
- Chaincode Labs: reused-address exposure is "a manageable quantum vulnerability, as owners retain the ability to transfer these funds"; lost-key early coins are "permanently exposed" — quoted in [qdaycountdown.com](https://qdaycountdown.com/crypto/exposed-bitcoin/).
- BIP-361 offers no rescue path for P2PK coins and is compatible with a separate "Hourglass" draft that would rate-limit spending of those coins — [ShorWatch, Oct 26, 2026](https://shorwatch.com/blog/p2pk-satoshis-coins-and-quantum-computers.html) (secondary).

**Harvest now, decrypt later**
- Project Eleven applies the "Harvest-Now, Decrypt-Later" framing to exposed Bitcoin keys: collect public keys now, derive private keys once hardware exists — [Project Eleven blog](https://www.projecteleven.com/blog/quantum-vulnerability-of-bitcoin-addresses).
- For encrypted traffic: NSA says adversaries are already collecting it — [NSA, Dec 2, 2026](https://www.nsa.gov/Press-Room/Press-Releases-Statements/Press-Release-View/Article/4662430/nsa-advises-immediate-transition-to-post-quantum-cryptography-to-protect-nation/).

### Inferences
- On-screen safe line: "About a third of all bitcoin — roughly 6 to 7 million coins — already has its lock's 'public half' on the blockchain." Always say "estimates vary by method."
- The Satoshi coins are the clearest test case: they cannot be moved by anyone else to safety, so the community would face a choice between letting them be stolen or freezing/rate-limiting them (the BIP-361 / Hourglass debate).

### Gaps
- No sourced 2026 figure for Ethereum accounts with exposed public keys (every Ethereum account that has sent a transaction exposes its key; no count fetched).
- Deloitte's original page was not fetched directly; its figures are cited via the aggregator and it is undated.

## 4. SHA-256 break vs. ECDSA break for Bitcoin: mining shortcut vs. stealing coins

### Takeaway
An ECDSA break means **theft** (forge signatures, spend others' coins). A SHA-256 break mostly means **mining/consensus disruption**, and only a preimage-type break would give a mining shortcut; a collision break would not help mining and cannot rewrite existing blocks.

### Cited Findings
- Bitcoin proof-of-work "relies only on the hash partial preimage resistance property" (Bitcoin wiki, quoted) — collisions are "of no use" for mining — [808bits](https://808bits.com/articles/sha-256-38-step-collision-bitcoin/).
- Even a full preimage attack might not transfer to mining: the header's second compression block leaves the attacker control of "less than 128 bits of the 512-bit message block" — Dmitry Khovratovich, [Crypto StackExchange](https://crypto.stackexchange.com/questions/8786/sha-256-probabilistic-partial-preimage-possible).
- Breaking mining "may result in completely breaking the security of the blockchain" via deep forks, reversals and double spends; collisions "cannot alter existing blocks" but could split the network with two blocks/transactions sharing one ID — [IACR ePrint 2016/167](https://eprint.iacr.org/2016/167.pdf).
- Real collision risk is in multi-party scripts (P2SH 160-bit hash ≈ 2^80 work; miners now do 2^80 hashes in ~19 minutes; P2WSH moved to 256-bit for 2^128); total network ≈ 10^21 header hashes/s (mempool.space, Nov 22, 2026) — [808bits](https://808bits.com/articles/sha-256-38-step-collision-bitcoin/).
- On-chain canary: Peter Todd's 2013 hash-collision bounties — the SHA-1 bounty (2.48 BTC) was claimed Feb 23, 2017 (SHAttered day); the SHA-256 bounty still holds 0.27734251 BTC unspent as of block 977,036 — [808bits](https://808bits.com/articles/sha-256-38-step-collision-bitcoin/).

### Inferences
- Video framing: "Break the signature math → someone can take your coins. Break the hash → someone may out-mine everyone or confuse the network, but your coins' locks still hold unless it's a preimage break."
- The unclaimed SHA-256 collision bounty is a visual, checkable "canary" showing no public full SHA-256 collision exists as of late Nov 2026.

### Gaps
- No primary 2026 mempool.space hashrate figure fetched directly; the 10^21 H/s number is via 808bits.

## 5. Mitigations and migration status (as of Dec 2026)

### Takeaway
Post-quantum key exchange is already mainstream for browser traffic (~73% of human connections to Cloudflare, Dec 3, 2026), but post-quantum **authentication** (certificates, signatures) is just starting, and Bitcoin's main proposal (BIP-360) is still a draft that doesn't add PQ signatures.

### Cited Findings
**Standards**
- NIST published FIPS 203 (ML-KEM) on **Aug 13, 2024** — [TechnologyChecker, Nov 29, 2026](https://technologychecker.io/blog/post-quantum-encryption-statistics). FIPS 204 (ML-DSA) and FIPS 205 (SLH-DSA) were released the same day — [NIST news release, Aug 2024](https://www.nist.gov/news-events/news/2024/08/nist-releases-first-3-finalized-post-quantum-encryption-standards) (URL from prior knowledge; not re-fetched this session — verify before quoting).
- CNSA 2.0 specifies ML-KEM-1024, ML-DSA-87, AES-256, SHA-384/SHA-512, LMS and XMSS — [PKI Consortium, Dec 3, 2026](https://pkic.org/2026/12/03/nsa-says-move-to-post-quantum-cryptography-now-what-it-means-for-pki/).

**Government timelines**
- CNSSP 15 / CNSA 2.0: from **Jan 1, 2027** CNSA 2.0 required in new national-security-system products; non-updatable gear replaced by **Dec 31, 2030**; CNSA 2.0 mandated for all protocol use by **Dec 31, 2031**; overall goal **2035** (NSM-10). The Dec 2, 2026 NSA advisory did not change these dates — [cipher.law, Dec 2, 2026](https://www.cipher.law/research/cnsa-2-0-requirements-timeline-compliance); [NSA, Oct 1, 2026](https://www.nsa.gov/Press-Room/Press-Releases-Statements/Press-Release-View/Article/4616296/post-quantum-cryptography-a-digital-armor/).
- Executive Order 14412 ("Securing the Nation Against Advanced Cryptographic Attacks", June 2026) — [CISA joint statement](https://www.cisa.gov/news-events/news/joint-statement-recent-advances-cryptographic-and-cybersecurity-capabilities); gives agencies until 2035, with high-value systems on PQC for key exchange by 2030 and signatures by 2031 — [The Record](https://therecord.media/cisa-oncd-nsa-cryptography-warnings-quantum-resistance-guidance).
- Amazon, Anthropic, Apple, Cloudflare, Google, Microsoft, OpenAI and Oracle jointly said they "strongly support" moving to NIST PQ standards "as soon as possible" (Dec 2, 2026) — [The Record](https://therecord.media/cisa-oncd-nsa-cryptography-warnings-quantum-resistance-guidance).

**Deployment (web)**
- Cloudflare, **Dec 3, 2026**: **73%** of human/browser connections to Cloudflare are post-quantum encrypted; Cloudflare moved its "fully post-quantum" target from 2029 to **2027**, citing "AI-accelerated research" and the joint statement; first post-quantum Merkle Tree Certificates planned early 2027 — [Cloudflare blog](https://blog.cloudflare.com/project-quantum-leap/); [Cloudflare "PQ is still safe", Dec 1, 2026](https://blog.cloudflare.com/pq-is-still-safe).
- Cloudflare Radar monthly (pulled Nov 29, 2026): human requests with PQ key agreement **46.64% (Oct 2025) → 71.22% (Oct 2026)**; all requests 39.26% → 59.55%; iOS human 20.72% → 83.02% (iOS 26 effect); origin servers supporting X25519MLKEM768 only 7.57% → **18.32%** — [TechnologyChecker](https://technologychecker.io/blog/post-quantum-encryption-statistics). Week to Nov 25, 2026: 72.5% human, 64.4% all — [recatools](https://recatools.com/guides/post-quantum-encryption-share-of-web-traffic-check-a-connection/). Caveat: Radar measures only traffic to Cloudflare's edge.
- Chrome 131 (Nov 6, 2024) switched to hybrid ML-KEM (X25519MLKEM768, codepoint 0x11EC) by default — [Google Security Blog](https://security.googleblog.com/2024/09/a-new-path-for-kyber-on-web.html); [BleepingComputer](https://www.bleepingcomputer.com/news/security/chrome-switching-to-nist-approved-ml-kem-quantum-encryption/); Android since Chrome 133 — [David Adrian talk, June 2, 2026](https://dadrian.io/srv/talks/pqc-pki.pdf).
- Messaging: iMessage PQ3 (Feb 2024), Signal PQXDH then SPQR/Triple Ratchet (Oct 2025) — see section 1.

**Caveat on PQ confidence**
- Days before Dec 2, Anthropic published theoretical research on new quantum attack methods against lattice cryptography (the basis of ML-KEM/ML-DSA), saying results "do not have practical, real-world consequences for today's security systems" but "lower our long-term confidence in structured lattices"; NSA guidance left lattice standards unchanged — [The Record](https://therecord.media/cisa-oncd-nsa-cryptography-warnings-quantum-resistance-guidance). Cloudflare's Dec 1 post is titled "Post-quantum cryptography is still safe" — [Cloudflare](https://blog.cloudflare.com/pq-is-still-safe).

**Bitcoin**
- BIP-360 is now **Pay-to-Merkle-Root (P2MR)**, status **Draft**, v0.12.1 (July 24, 2026); renamed from P2QRH → P2TSH (Sept 2025) → P2MR (Feb 2026); it removes Taproot's key-path spend, protects only against "long exposure" attacks and **does not add post-quantum signatures** — [bitcoin.org BIP 360](https://bitcoin.org/bip/360/); [The Quantum State, Nov 23, 2026](https://quantumstate.news/topic/bip-360). The BIP text was merged into the bitcoin/bips repo Feb 11, 2026 (PR #1670) — [GitHub](https://github.com/bitcoin/bips/pull/1670/files?short_path=917a32a); merging a draft ≠ activation — [Economic Times](https://economictimes.indiatimes.com/world/business/bitcoins-price-now-depends-on-whether-its-developers-upgrade-in-time-the-main-fix-bip-360-is-still-only-a-draft/articleshow/136422574.cms).

### Inferences
- On-screen safe line: "About 3 in 4 human web connections through Cloudflare are already quantum-resistant for encryption — but the certificates proving who you're talking to are still classical."
- The gap between client support (~71–73%) and origin-server support (~18–27%) is the honest "migration is half done" visual.

### Gaps
- No primary Cloudflare Radar page fetched directly (figures via Cloudflare blog and two secondary sites that pulled Radar data).
- No source fetched on OpenSSH's PQ default or on Ethereum's PQ roadmap.

## 6. Historical analogies: MD5 and SHA-1 breaks and how long migration took

### Takeaway
Hash breaks are exploited years after theory warns, and migration takes a decade-plus: SHA-1's practical collision attack was accepted by NIST in 2005, browsers stopped trusting SHA-1 certs in early 2017 (same month as SHAttered), and NIST's final SHA-1 retirement date is Dec 31, 2030 — ~25 years end to end.

### Cited Findings
- **MD5 / Flame (2012):** Flame used a then-secret chosen-prefix MD5 collision to forge a Microsoft code-signing certificate valid on Vista+ and spread via a man-in-the-middle on Windows Update; Microsoft revoked the certificates (Security Advisory 2718704, June 2012) — [Microsoft MSRC, June 6, 2012](https://www.microsoft.com/en-us/msrc/blog/2012/06/flame-malware-collision-attack-explained); [SHAttered paper](https://marc-stevens.nl/research/papers/SBKAM17-SHAttered.pdf).
- First full MD5 collision Aug 2004; X.509 certificate collision less than seven months later — [EFF](https://www.eff.org/deeplinks/2017/02/cryptographers-demonstrate-collision-popular-sha-1-algorithm); rogue CA forgery in 2008 "completely undermined HTTPS security" in principle — [SHAttered paper](https://marc-stevens.nl/research/papers/SBKAM17-SHAttered.pdf).
- **SHA-1 timeline:** 2005 Wang attack at ~2^63 accepted as practical by NIST; federal agencies to stop SHA-1 signatures by end-2010 — [NIST CSRC](https://csrc.nist.gov/News/2006/NIST-Comments-on-Cryptanalytic-Attacks-on-SHA-1). CA/Browser Forum deprecated in 2011; Chrome began sunsetting Sept 2014 — [Chromium blog](https://blog.chromium.org/2014/09/gradually-sunsetting-sha-1.html). Browsers stopped trusting SHA-1 TLS certs in early 2017 (Chrome 56, Firefox 51/52) — [Has it been Pwned timeline](https://hasitbeenpwned.com/timeline/).
- **SHAttered (Feb 23, 2017):** 9,223,372,036,854,775,808 SHA-1 computations; 6,500 CPU-years + 110 GPU-years; >100,000× faster than brute force — [Google Security Blog](https://security.googleblog.com/2017/02/announcing-first-sha1-collision.html).
- NIST: SHA-1 to be phased out by **Dec 31, 2030** — [NIST, Dec 2022](https://www.nist.gov/news-events/news/2022/12/nist-retires-sha-1-cryptographic-algorithm).
- Git moved to hardened SHA-1 (v2.13.0) after SHAttered and chose SHA-256 in late 2018 — [Git docs](https://git-scm.com/docs/hash-function-transition).
- Contrast: SHA-1 had a full-80-step attack published in 2005 at 2^69, twelve years before an actual collision; no full-SHA-256 attack below 2^128 has been published — [808bits](https://808bits.com/articles/sha-256-38-step-collision-bitcoin/).

### Inferences
- Theory-to-exploit for SHA-1: ~12 years (2005 → 2017). Exploit-to-full-retirement: another ~13 years (2017 → 2030). A sudden practical break of SHA-256 or ECC would compress that into weeks, which is why agencies are pushing migration now.

### Gaps
- No exact figure found for what share of certificates still used SHA-1 at the 2017 cutoff.
