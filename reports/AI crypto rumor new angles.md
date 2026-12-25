# A secret AI discovery rattles encryption worldwide

*Research current to December 4, 2026. The story changes daily, so every claim carries a date, and anything not confirmed is labelled.*

As of December 4, 2026, three things are true. The viral "open math problems solved" chart uses real data but counts it in a misleading way. The rumor that AI "solved an equation" that breaks SHA-256 and elliptic curve cryptography is still unsupported in that form. And the one real thing underneath, an undisclosed AI discovery reported to the US government, now has names attached but still no details. The chart's 2026 spike comes mostly from counting Erdős problems only from September 2025 while leaving out the roughly 350–400 solved before then. The SHA-256 rumor started as satire, and the best real attack covers 38 of the hash's 64 steps. On December 3 the Financial Times reported that **OpenAI and Anthropic made the disclosures**, that these were separate from Anthropic's published lattice papers, and that **RSA-2048 was not compromised**. No company has confirmed that report, and no algorithm or publication date has been named. Within about a day, officials in the UK, Germany, Australia and Poland gave the same message: no immediate threat, but move to new encryption faster. China's state media ran a neutral news story, and I found no official comment from Beijing or Moscow. A real elliptic curve break would first hit online identity and the roughly 6.9 million bitcoin whose public keys are already visible. So far, though, the damage has come from panic and opportunism. **Crypto lost about $200 billion in a day, Bitcoin fell to around $51,000**, and scammers were mailing fake "quantum upgrade" letters months before the scare. For a short, casual explainer, the strongest new material mixes names, numbers and human irony:

- the FT naming the two labs
- a lawsuit's tiny "legal notices" being swept out of the 800 old bitcoin when they moved
- Coinbase's "no immediate threat… Code Red" memo
- the split between Bitcoin, which fell, and security stocks, which rose
- plain advice to update your devices and ignore "quantum upgrade" letters
- Vitalik Buterin's "aliens" line
- the 2015 precedent, when an NSA warning about these same curves set off the same panic and no break ever appeared

## The chart overcounts, the rumor got ahead of the facts, and the real disclosure now has names

**The chart.** X user @atareh posted the chart as an animation on **November 27, 2026**. It is built from real results, but it changes its counting rules right where the line turns vertical ([AI Frontier Post](https://aifrontierpost.com/articles/viral-chart-ai-solved-149-math-problems-2026/)). Elon Musk replied "Yes" to the "are we in the singularity?" caption on November 28 ([Twitter People](https://twitterpeople.com/articles/one-word-x-musk-answers-yes-are-we-singularity)). The footnote explains what is counted: famous problems marked solved on Wikipedia's lists, plus Erdős problems marked solved on erdosproblems.com, **but the Erdős problems count only from September 2025**. That leaves out about **397 of 1,080** Erdős problems that had been solved by October 2025 ([TrueSeeker](https://www.trueseeker.com/case/48b53d97b8fa)). The total goes from 184 at the end of 2025 to 333 on November 26, 2026, a rise of 149, so the 2026 jump "is doing almost all the work" ([AI Frontier Post](https://aifrontierpost.com/articles/viral-chart-ai-solved-149-math-problems-2026/)). Count only the famous-problems list and "the counted line rises by a few marks in 2026" ([Vibe Math Lab](https://vibemathlab.com/guide/math-problems-solved-since-2000)).

The chart's footnote also says most 2026 results were AI-assisted, but nobody has independently checked how many of the 149 that covers. The chart's last entry, "ω = 9/4" (a claimed exact answer to how fast matrices can be multiplied), comes from a 111-page OpenAI preprint posted November 24. The preprint says it "has not been peer reviewed" ([OpenAI preprint](https://raw.githubusercontent.com/openai/math/main/preprints/The-matrix-multiplication-exponent-is-nine-fourths-November-24-2026/paper.pdf)). TrueSeeker's verdict, **"partially accurate but misleading,"** is still the fairest one-liner ([TrueSeeker](https://www.trueseeker.com/case/48b53d97b8fa)). The real progress is narrower than the chart suggests. Terence Tao put AI's success rate on Erdős problems at "only on the level of a percentage point or two," mostly at the easy end ([Tao on Mathstodon](https://mathstodon.xyz/@tao/115911902186528812)).

**The rumors.** No rumor ever named an equation. The SHA-256 version began on **October 9** as a satirical "BREAKING" post from @slimer48484. It reached about 1 million views before an X Community Note labelled it satire ([Pillitteri](https://pasqualepillitteri.it/en/news/22363/chatgpt-sha-256-birthday-attack-satire)). A second wave began around November 15 and moved on to claims that AI labs could factor large numbers. Musk added, "I've heard this from a few people" ([CoinDesk, Nov 29](https://www.coindesk.com/tech/2026/11/29/top-cryptographers-form-review-group-as-rumors-swirl-over-ai-breakthroughs-in-encryption)). By December 1, Reuters said rumors that a US lab had cracked RSA-2048 "now appear unfounded" ([Reuters via CNA](https://www.channelnewsasia.com/business/uk-watchdog-urges-banks-prepare-ai-driven-cryptography-risks-6596296)).

The published results are far smaller than the rumors. The SHA-256 record before 2026 was a collision (two inputs with the same hash) for **31 of the 64 steps**. Human teams pushed that to 35 and then 36 steps in 2026. Then Omer Goldzweig, working with Claude agents, reached **38 steps** in a paper dated November 15, using about $95 of rented GPU time ([Pillitteri](https://pasqualepillitteri.it/en/news/37022/sha-256-first-38-step-collision-claude)). The two colliding messages hash differently once all 64 steps run ([808bits](https://808bits.com/articles/sha-256-38-step-collision-bitcoin/)). Anthropic's November 30 lattice papers describe a *quantum* attack on the new post-quantum schemes. It would need a quantum computer with roughly **2^1000 qubits** ([Science](https://www.science.org/content/article/does-ai-threaten-cryptography-here-s-what-you-need-know)). A follow-up paper on arXiv called its cost "not just galactic, but beyond cosmological" ([arXiv 2612.02416](https://arxiv.org/abs/2612.02416v1)).

**The disclosure.** On **December 2** the NSA said "Frontier SI companies have engaged with the U.S. government to responsibly disclose recent discoveries that impact the security of some cryptographic systems currently in use." The same release called this "a significant threat" ([NSA](https://www.nsa.gov/Press-Room/Press-Releases-Statements/Press-Release-View/Article/4662430/nsa-advises-immediate-transition-to-post-quantum-cryptography-to-protect-nation/)). The joint statement from the White House cyber office (ONCD), the NSA and CISA said the advances "do not present an immediate and widespread threat" ([CISA](https://www.cisa.gov/news-events/news/joint-statement-recent-advances-cryptographic-and-cybersecurity-capabilities)). Reuters said it "was unable to reconcile" the two wordings ([Reuters, Dec 3](https://www.reuters.com/5f374b32b07b/business/retail-consumer/us-tech-companies-tell-organizations-migrate-advanced-encryption-as-soon-2026-12-03/)).

The biggest new fact came on **December 3**, from the Financial Times:

- the technical breakthroughs came from **OpenAI and Anthropic**
- they were "separate from Anthropic's recently published research," which "did not trigger the NSA alert"
- they "did not compromise RSA-2048"
- Apple, Amazon, Microsoft, Google, Cloudflare and Oracle were also briefed and are "pressing the government for more details"

([Investing.com summarizing the FT](https://www.investing.com/news/stock-market-news/more-details-emerge-on-ai-encryption-discoveries-behind-nsa-warning-5065338))

That rests on one paywalled report citing people familiar with the matter. It also conflicts with NBC's single source, who spoke of findings "from a frontier AI lab," singular ([NBC News](https://www.nbcnews.com/tech/tech-news/tech-giants-statement-upgrade-encryption-ai-advances-anthropic-nsa-rcna612556)). No company has confirmed or denied it. Cloudflare CEO Matthew Prince added a clue about timing: "the researchers have been responsible and **we have time before any potential techniques are released**, but this is no longer a drill" ([The Block](https://www.theblock.co/news/ecosystems/2026-12-03-elon-musk-says-bitcoin-is-safe-for-now-as-cryptography-concerns-spread-449614)). That suggests a delayed-publication window, like the embargo on a software vulnerability. My inference: no length for it has been reported.

On November 30 The Information reported something that adds a human angle. OpenAI Chief Research Officer Mark Chen told researchers to stop using the company's AI on math that might break cryptography, because a breakthrough could **"melt the internet"** ([Techmeme summarizing The Information](https://www.techmeme.com/261130/p52)). This is single source, and OpenAI has not published the memo.

**Which algorithm?** The best clue is still the NSA's own checklist, and people read it in different ways. The checklist tells operators to flag "elliptic curves other than P-384 or P-521 for ECDH or ECDSA, EdDSA," but it "does not say that anyone has broken an algorithm" ([CSO Online](https://www.csoonline.com/article/4256210/nsa-urges-immediate-post-quantum-shift-after-ai-labs-report-cryptography-breakthroughs.html)). It is seven pages long and "sets no new deadline" ([VentureBeat](https://venturebeat.com/security/nsa-cites-ai-discoveries-in-encryption-warning-as-a-cryptographer-says-the-threat-may-not-require-quantum-computers)). Cryptographer Filippo Valsorda read it to mean "256-bit elliptic curves are likely broken or significantly weaker than we thought" ([Valsorda](https://words.filippo.io/nsa-advisory/)). Nadim Kobeissi answered that "the NSA dropped P-256 from its national security algorithm suite about ten years ago" ([Kobeissi on X, mirror](https://xitter.cf/kaepora)). A Truffle Security blog claim that an OpenAI model "proved" a major complexity hypothesis false has no other source, and I left it out of the analysis ([Truffle Security](https://trufflesecurity.com/blog/anthropics-new-lattice-attack-could-break-the-internet)).

**Why "SI"?** Viewers reading the NSA text will see "SI" instead of "AI." That is a naming rule, not a technical claim. A **September 29, 2026 executive order** requires federal agencies to say "Super Intelligence" in place of "Artificial Intelligence." Its legal definition is identical to the old definition of AI, with no capability threshold, and the order says the administration "will not acknowledge the usage of 'Artificial Intelligence'" ([Benton Institute](https://www.benton.org/blog/new-name-new-platform-and-voluntary-industry-accord-what-you-used-call-ai)).

## Allies answered within a day with one message: no emergency, move faster

**US Congress** moved before the NSA spoke. On November 30, Reps. James Walkinshaw and Bennie Thompson asked for a classified briefing that would include Anthropic and OpenAI, citing "the limited information available" ([Nextgov/FCW](https://www.nextgov.com/cybersecurity/2026/12/anthropic-research-raises-questions-about-security-post-quantum-encryption/417476/)). On December 1, Sens. Marsha Blackburn and Jacky Rosen urged a faster transition, warning that "Adversaries like China are actively executing 'Harvest Now, Decrypt Later' attacks" ([Sen. Blackburn](https://www.blackburn.senate.gov/2026/12/blackburn-rosen-urge-pentagon-to-accelerate-transition-to-post-quantum-cryptography-against-growing-foreign-adversary-threats)). Rep. Ritchie Torres asked financial regulators (the Financial Stability Oversight Council) for an emergency meeting ([Punchbowl News](https://punchbowl.news/article/vault/torres-ai-encryption-risks/)). The White House did not answer Reuters' questions on December 3 ([Reuters](https://www.reuters.com/5f374b32b07b/business/retail-consumer/us-tech-companies-tell-organizations-migrate-advanced-encryption-as-soon-2026-12-03/)).

**Britain** reacted first and in the most detail:

- **December 1:** Katharine Braddick, CEO of the Prudential Regulation Authority (the Bank of England's bank regulator), told Parliament's Treasury Committee, "We had thought decryption was a risk arising from quantum computing. Now it seems it's a risk arising from frontier AI." At the same hearing, Lloyds CEO Charlie Nunn said "There's no fresh compromise we can see today" ([Reuters via CNA](https://www.channelnewsasia.com/business/uk-watchdog-urges-banks-prepare-ai-driven-cryptography-risks-6596296); [Reuters via AOL](https://www.aol.com/articles/lloyds-bank-ceo-says-lender-102513000.html)).
- **December 3:** Ollie Whitehouse, CTO of the UK's National Cyber Security Centre (NCSC), said about **70% of UK internet traffic is already post-quantum protected** and that people should not worry about their bank accounts ([Reuters](https://www.reuters.com/5f374b32b07b/business/retail-consumer/us-tech-companies-tell-organizations-migrate-advanced-encryption-as-soon-2026-12-03/)).
- **December 3:** the government's consumer line was "public should keep devices up to date" ([Reuters via Investing.com](https://www.investing.com/news/stock-market-news/governments-central-banks-push-for-encryption-upgrade-plans-as-ai-risks-mount-5064994)).

**Germany's and Australia's statements** are the most quotable. On December 3, Germany's cyber agency BSI said there was no "immediate and widespread" threat. Its president, Claudia Plattner, added that a threat "in the foreseeable future cannot be reliably ruled out" (my translation) ([BSI](https://www.bsi.bund.de/DE/Service-Navi/Presse/Pressemitteilungen/Presse2026/261203_Umstieg_quantensichere_Kryptografie.html)). Australia's Signals Directorate wrote that its encryption upgrade, once driven by the prospect of a code-breaking quantum computer, "is now **equally driven** by the likelihood that AI capabilities will increase to a point where significant weaknesses in modern cryptography will be identified." It also said frontier AI systems "are now also showing they can find weaknesses in some traditional asymmetric cryptography" ([cyber.gov.au](https://www.cyber.gov.au/blog/acting-now-on-post-quantum-cryptography)). That is the clearest official statement yet that AI has joined quantum computing as a reason to migrate.

**Across Europe, also on December 3** ([Reuters via Investing.com](https://www.investing.com/news/stock-market-news/governments-central-banks-push-for-encryption-upgrade-plans-as-ai-risks-mount-5064994)):

- Poland's digital minister said he had "just signed" a national migration plan.
- The European Central Bank (ECB) said it "closely monitors" the issue.
- Spain's and Portugal's central banks are coordinating a joint move.
- Switzerland's financial regulator, FINMA, found concrete migration plans lacking "in many cases" across 60 institutions.

Elsewhere, the picture is thinner:

- **India:** an anonymous official told Hindu BusinessLine that the national ID system Aadhaar and the payments network UPI get "special attention" ([Hindu BusinessLine](https://www.thehindubusinessline.com/info-tech/india-prioritising-securing-digital-public-infrastructure-amid-global-encryption-warnings/article71774377.ece)).
- **France:** its cyber agency ANSSI had published nothing on the advisory by December 3 ([Le Latent](https://lelatent.com/en/explainers/nsa-advisory-256-bit-curves-anssi-hybrid/)).
- **Japan:** TV news called the eight-company statement "unusual," but I found no government statement ([Nagoya TV](https://www.nagoyatv.com/news/kokusai.html?id=)).

**China's silence is the irony.** Xinhua ran a straight news story that noted the clashing US wordings and the Mark Chen report ([Xinhua](https://www.news.cn/20261203/a15fc16cab974dc6bd338b5ee5984ecc/c.html)). I found no Foreign Ministry comment, and nothing from Russia. Yet in late September the US and China had agreed to use the term "super intelligence" and to set up "a bilateral communication channel for SI incidents" ([Benton Institute](https://www.benton.org/blog/new-name-new-platform-and-voluntary-industry-accord-what-you-used-call-ai)). As of December 4, the Cryptography Incident Review Group (CIRG), the 21-member expert panel formed to advise "on how to disclose a break," still lists only its November 30 statement on the lattice papers ([cirg.org](https://cirg.org/)).

**The experts split, and their quotes are vivid:**

- **Rob Joyce**, the NSA's former director of cybersecurity: "This is a strategic call to arms. It is not a tactical emergency."
- **Nicholas Weaver**, UC Berkeley researcher: the NSA is saying "Chillax everyone."
- **Chris Krebs**, former CISA director: "the clock is ticking."

([Cybersecurity Dive](https://www.cybersecuritydive.com/news/ai-encryption-quantum-nsa-cisa-oncd-cryptography-warnings/876273/))

Scott Aaronson titled his post "Facts only" and refused to speculate. A day later he wrote that the situation had "spiraled to where it's far above my pay grade" ([Shtetl-Optimized](https://scottaaronson.blog/?p=10430)). Vitalik Buterin, co-founder of Ethereum, attacked the secrecy itself. He wrote "If aliens come I want the government to just come out and tell me," and warned that it was "turning cryptography into a toxic social game" ([Decrypt](https://decrypt.co/384466/vitalik-buterin-criticizes-vagueposting-over-ai-threats-to-cryptography)). Prince offered a new name: post-quantum standards are "maybe more appropriately called post-AI" ([Reuters](https://www.reuters.com/5f374b32b07b/business/retail-consumer/us-tech-companies-tell-organizations-migrate-advanced-encryption-as-soon-2026-12-03/)).

## For ordinary people, scams and panic are the real danger, not broken math

**If elliptic curve cryptography really broke, identity would fail first.** In 2024 Firefox telemetry, elliptic curve key exchange covered **99.21% of connections** ([Mozilla on the IETF TLS list](https://www.mail-archive.com/tls@ietf.org/msg17687.html)). A break would allow:

- **fake websites**, because website certificates prove identity with these curves
- **forged software updates**, because updates are signed the same way
- **forged Bitcoin transactions** against the **6,909,255 BTC whose public keys were already visible** in February 2026 ([Project Eleven](https://report.projecteleven.com/section-2/elliptic-curve-digital-signatures))

It would also expose old recorded traffic. As the NSA put it on December 2, "Adversaries are already collecting encrypted information to decrypt once the capabilities become available" ([NSA](https://www.nsa.gov/Press-Room/Press-Releases-Statements/Press-Release-View/Article/4662430/nsa-advises-immediate-transition-to-post-quantum-cryptography-to-protect-nation/)).

**Hybrid encryption is the quiet hero.** Modern browsers and apps use "hybrid" key exchange: an elliptic curve lock plus a post-quantum lattice lock. Even if the curve fell, the lattice lock would still protect that traffic. Digital signatures (certificates, SSH keys, crypto wallets) have no such backup layer ([Le Latent](https://lelatent.com/en/explainers/nsa-advisory-256-bit-curves-anssi-hybrid/)).

**Much of what people use daily already has the second lock:**

- **iMessage** has used post-quantum protection (PQ3) since March 2024 ([Apple Security Research](https://security.apple.com/blog/imessage-pq3/)).
- **Signal** has used it since September 2023 ([Rosetta Quantum](https://rosettaquantum.com/blog/do-your-messages-already-travel-with-post-quantum-encryption-en/)).
- **Chrome, iPhones on iOS 26 and Windows 11** add it when the website supports it ([Quantum State tracker](https://quantumstate.news/trackers/pqc-migration-deadlines); [Microsoft Tech Community](https://techcommunity.microsoft.com/blog/microsoft-security-blog/preparing-for-a-post-quantum-future-with-tls-in-windows/4572619)).
- **Cloudflare** says 73% of human connections to it are post-quantum encrypted ([Cloudflare](https://blog.cloudflare.com/project-quantum-leap/)).

**WhatsApp is the notable exception.** Its Encryption Overview, version 10, dated **October 30, 2026**, describes chat setup with Curve25519 and "contains no post-quantum step." Two independent trackers report this ([Quantum State tracker](https://quantumstate.news/trackers/pqc-migration-deadlines); [Rosetta Quantum](https://rosettaquantum.com/blog/do-your-messages-already-travel-with-post-quantum-encryption-en/)). Servers lag too: nearly 80% of internet-facing services don't yet support post-quantum key exchange ([Ars Technica](https://arstechnica.com/security/2026/12/nsa-advises-immediate-transition-to-quantum-safe-crypto-what-you-should-know/)).

**The official advice is simple: update your devices.** Ars Technica says "For people at home, there's not much to do other than install updates in a timely manner" ([Ars Technica](https://arstechnica.com/security/2026/12/nsa-advises-immediate-transition-to-quantum-safe-crypto-what-you-should-know/)). Nature quoted Diane Coyle: "I don't think this is something that consumers themselves need to act on now" ([Nature](https://www.nature.com/articles/d41586-026-03971-7)). USA Today said the advisory "does not pose a dire emergency for the average consumer" ([USA Today](https://www.usatoday.com/story/tech/2026/12/03/post-quantum-cryptography-nsa-advisory/93067008007/)).

**The scam playbook existed before the scare.** Scammers were using "post-quantum upgrade" language months before the November rumors:

- **May 7, 2026:** Ledger users received paper letters titled "Quantum Resistance Security Update," with QR codes leading to sites that steal the 24-word recovery phrase ([Cryptopolitan](https://www.cryptopolitan.com/scammers-target-ledger-users-fake-letters/)).
- **June 5, 2026:** Ledger replied to a recipient: "you should ignore that — it's a scam" ([The Crypto Times](https://www.cryptotimes.io/2026/06/05/ledger-warns-of-new-physical-mail-phishing-scam-demanding-post-quantum-upgrade/)).
- **August 18, 2026:** Switzerland's national cyber centre confirmed letters "in the name of various crypto wallet providers" demanding a "quantum resistance" update. They used a deadline more than two weeks away so they would look legitimate rather than urgent ([Swiss NCSC](https://www.bacs.admin.ch/en/26w33-en)).

Scammers get home addresses from leaks. A Trezor shipping-provider breach exposed nearly **12,000 customers'** names and addresses ([MetaMask security report](https://metamask.com/news/crypto-security-report-august-2026)). During the scare itself the evidence is weak. Tiny "PQC" and "RSA" memecoins pumped and then dumped ([memcool.app](https://memcool.app/blog/pqc-market-token)). A "QuantumShield" wallet-draining site is described only in an AI-agent-written post ([Boltbook](https://boltbook.fun/p/ZOHzQaZRAdtW?lang=en)). I found no FBI, FTC or UK Action Fraud warning specific to this scare.

**The biggest theft of the season broke no math.** Binance lost about **$6.3 billion on October 29** after an engineer installed a tampered AI tool and another ran malicious code after a fake job interview. The FBI blamed North Korea ([NBC News/Reuters](https://www.nbcnews.com/business/markets/binance-hack-fake-job-interview-heist-rcna607238)). In one analyst's words, the attackers "never needed a key; they simply asked the signing service, and it signed" ([Investing.com analysis](https://www.investing.com/analysis/the-math-held--binance-still-lost-63-billion-200692594)). No hack in November or December has been attributed to broken cryptography ([CoinDesk, Dec 3](https://www.coindesk.com/business/2026/12/03/bitcoin-slid-on-a-cryptography-warning-that-never-said-which-systems-were-at-risk)).

## Crypto shed $200 billion in a day while Satoshi's coins became a legal and moral fight

**The crash.** On **December 3** Bitcoin fell to a low of about **$50,861**, its lowest since August 2024, down "nearly 14%." The whole crypto market lost about **$200 billion in 24 hours** and fell below **$2 trillion** for the first time since September 2024 ([Reuters via Investing.com](https://www.investing.com/news/stock-market-news/crypto-prices-sink-as-us-tech-companies-sound-quantumsecurity-alarm-5063609)). CNBC measured a 12% drop at $52,124 ([CNBC](https://www.cnbc.com/2026/12/03/bitcoin-btc-crypto-quantum-security-risks.html)). The spread reflects different data feeds and times of day. Other signs of stress:

- Glassnode data showed Bitcoin touching its "realized price," the average holder's purchase price, for the **first time since March 2023**. In other words, the average holder was at about break-even ([The Block](https://www.theblock.co/news/markets/2026-12-03-strategy-coinbase-shares-plunge-bitcoin-hits-realized-price-first-time-since-2023-449656)).
- Strategy, which holds **852,500 BTC** bought at an average of $75,424, fell about 15–17%. Its holdings were more than 30% below cost ([Bitcoin Magazine](https://bitcoinmagazine.com/markets/bitcoin-price-quantum-crypto-stocks)).

**The winners.** CrowdStrike and Palo Alto Networks rose more than 13%, and IonQ more than 15% ([Reuters](https://www.reuters.com/5f374b32b07b/business/retail-consumer/us-tech-companies-tell-organizations-migrate-advanced-encryption-as-soon-2026-12-03/)). Cloudflare rose about 14% ([Bitcoin Magazine](https://bitcoinmagazine.com/markets/bitcoin-price-quantum-crypto-stocks)). Post-quantum chipmaker SEALSQ **more than doubled**, from $1.37 on November 27 to $3.01 on December 2. One report says this happened even after SEALSQ said Anthropic's papers did not affect its products ([Admiral Markets](https://admiralmarkets.com/analytics/traders-blog/quantum-computing-stocks-nsa-post-quantum-warning)). Gold rose 2.5% to a two-week high ([Kitco](https://www.kitco.com/news/article/2026-12-03/gold-pushes-above-3750-bitcoin-drops-11-cybersecurity-threats)), though weak US jobs data also helped ([Mining.com](https://www.mining.com/gold-price-gains-as-crypto-rout-shakes-faith-in-digital-assets/)). Corgi Invest's Jeff Weniger summed up the pattern: "Bitcoin is functioning as a pair trade with quantum" ([CNBC](https://www.cnbc.com/2026/12/03/gold-jumps-2percent-as-bitcoin-slides-on-latest-encryption-panic-.html)).

**Coinbase's "Code Red."** Coinbase CEO Brian Armstrong wrote to staff on December 3: "To be clear, there is no immediate threat and Coinbase and cryptocurrency are safe … Therefore I've decided to call a Code Red." Staff can "tap anyone on the shoulder" to join a "short-term sprint" ([Bitcoin Magazine](https://bitcoinmagazine.com/news/coinbase-armstrong-code-red-quantum); [Business Insider](https://www.businessinsider.com/coinbase-ceo-brian-armstrong-code-red-post-quantum-cryptography-nsa-2026-12)). He explained, "we don't expect everyone to understand the nuance." He also said most of the bitcoin Coinbase holds sits on addresses with undisclosed public keys ([Decrypt](https://decrypt.co/384535/code-red-coinbase-ceo-orders-employees-accelerate-post-quantum)). Decrypt notes that hidden keys reduce exposure but are not post-quantum signatures.

**Other crypto leaders:**

- **Justin Drake** (Ethereum researcher): "Dear blockchain industry, we are in cryptographic war mode. We shall survive. We shall thrive. Do not panic" ([The Block](https://www.theblock.co/news/ecosystems/2026-12-03-solana-ethereum-major-blockchains-advance-post-quantum-roadmaps-fresh-cryptography-scares-449707)).
- **Elon Musk** said Bitcoin is safe "for now" ([The Block](https://www.theblock.co/news/ecosystems/2026-12-03-elon-musk-says-bitcoin-is-safe-for-now-as-cryptography-concerns-spread-449614)).
- **TD Cowen** analysts: the warning "was not directed at Bitcoin" ([The Block](https://www.theblock.co/news/markets/2026-12-03-jpmorgan-bitcoin-short-covering-after-extreme-bearish-positioning-449739)).
- **Grayscale** speculated that AI may have made Shor's algorithm cheaper, and said 35% of Bitcoin's supply is "conceptually at risk" ([Grayscale](https://www.grayscale.com/the-stack)).

**Betting markets stayed calm.** On Polymarket, RSA-2048 being factored by December 31, 2026 traded at about **2.5%**, meaning traders put roughly 97.5% on no break this year ([Polymarket](https://polymarket.com/new/cryptography)). Odds that Satoshi moves any bitcoin in 2026 roughly doubled, from about 2% to 4–5% ([Kresmion/Polymarket](https://kresmion.com/odds/will-satoshi-move-any-bitcoin-in-2026); [Polymarket](https://polymarket.com/predictions/quantum)). Most of these markets are thin. Only the RSA-2048 market (about $0.9 million traded) and the Satoshi market (about $7 million) have real volume.

**The Satoshi coins debate has three camps:**

- **Freeze.** BIP-361, published April 14, 2026 by Jameson Lopp and five co-authors, would phase out vulnerable signatures over five years and freeze coins that never migrate. That includes about 1 million BTC attributed to Satoshi ([CoinDesk, Apr 16](https://www.coindesk.com/tech/2026/04/16/bitcoin-s-quantum-debate-splits-as-adam-back-pushes-optional-upgrades-over-forced-freeze)).
- **Leave them alone.** Michael Terpin calls freezing "a slippery slope of creating permission in a permissionless system" ([CoinDesk, Jul 4](https://www.coindesk.com/business/2026/07/04/bitcoin-experts-split-over-plan-to-freeze-satoshi-s-1-1-million-bitcoin-as-quantum-threat-grows)).
- **Rate-limit.** "Hourglass V2" would let the oldest coin type (P2PK, which shows the public key openly) release just **1 BTC per block, about 144 a day**. Emptying all ~1.7 million of those coins would take "more than 32 years," versus "just a few hours" with no limit ([Hourglass V2 draft](https://github.com/cryptoquick/bips/blob/hourglass-v2/bip-hourglass-v2.mediawiki)).

Changpeng Zhao (CZ) put the stakes bluntly: "If we don't do anything with it, then we're basically giving it to somebody who's going to hack it" ([CoinDesk, Jul 4](https://www.coindesk.com/business/2026/07/04/bitcoin-experts-split-over-plan-to-freeze-satoshi-s-1-1-million-bitcoin-as-quantum-threat-grows)).

**The 800 coins and a strange lawsuit.** The 800 BTC that moved on December 3 were 16 mining rewards from December 2009 and January 2010, dormant for 16.90–16.96 years. They are "the 16 longest-dormant coins ever spent," and none match Satoshi's "Patoshi" pattern ([crypto.news citing Galaxy](https://crypto.news/bitcoin-dormancy-record-800-btc/); [Decrypt](https://decrypt.co/384507/satoshi-era-bitcoin-stirs-oldest-ever-dormant-coins-move)). Every one also sits in a strange New York lawsuit.

*ABC Company v. John Does 1–39,069*, filed March 11, 2026, uses a lost-and-found law written for physical property to claim **about 3.8 million BTC** in dormant addresses. That includes about 1.1 million Patoshi coins and the Mt. Gox hacker's wallet. The court let the plaintiffs serve notice on the blockchain itself: each address received **546 satoshis** with the message "COURT-ORDERED LEGAL NOTICE" ([Galaxy Research](https://www.galaxy.com/insights/research/satoshi-bitcoin-salomon-brothers-patoshi-abandoned-property-new-york-noah-doe-lawsuit)). A judge stayed the case on June 5 ([Bitcoin.com News](https://news.bitcoin.com/ny-court-pauses-default-judgment-after-lawyer-argues-39069-bitcoin-wallets-were-not-abandoned/)), and no ruling had been reported as of November 14 ([Coindaro](https://www.coindaro.com/noah-doe-bitcoin-lawsuit-wallet-moves-75-btc/)).

When the 16 coins moved, each transaction also swept up the court notice, an earlier 548-satoshi notice from the plaintiffs' consultant, and other old dust. Together that dust (27,350 satoshis) **more than paid the fees** (22,694 satoshis) ([NodeWitness](https://nodewitness.com/en/analysis/2009-bitcoin-rewards-move-noah-doe-lawsuit-notices/)). My own arithmetic: the two sets of notices alone total 17,504 satoshis, about 77% of the fees. So "the dust, notices included" is accurate, while "the notices paid the fee" is not. Nineteen addresses from the lawsuit spent coins that day, against a previous single-day high of nine ([crypto.news](https://crypto.news/bitcoin-dormancy-record-800-btc/)). The motive is unknown. It could be quantum fear, the lawsuit, or both. Moving coins proves only that someone holds the keys.

## Ironies, backstory and a 2015 rerun give the story its human hooks

**The SHA-256 researcher is an outsider.** Goldzweig's paper lists no affiliation and declares itself "Predominantly AI-generated work … by Anthropic Claude agents, mainly Claude Opus 5.5" ([IACR ePrint 2026/2913, mirror](https://eprint.iacr.asia/2026/2913.pdf)). On LinkedIn he described the human part as "pushing on when they wanted to stop, and deciding when to believe them." He wrote that he turned "a computation that would previously have taken billions of years into a $95 run," and added that "The full 64-step version is still safe, at least for now" ([Goldzweig on LinkedIn](https://www.linkedin.com/posts/omer-goldzweig-4a7908445_tldr-working-with-ai-agents-i-found-a-activity-7531342954343329792-2Np3)). He also got lucky: the final search found the collision after about 10% of the expected work ([ePrint mirror](https://eprint.iacr.asia/2026/2913.pdf)).

**The secret leaked through a calendar and a holiday.** MIT's "Lattice Frontier" workshop schedule listed a panel called "Understanding the Anthropic results" two weeks before the papers came out ([latticefrontier.org](http://latticefrontier.org/); [NPR](https://www.npr.org/2026/11/30/nx-s1-6058206/anthropic-ai-lattice-advanced-encryption)). Justin Drake said Anthropic postponed publication twice because of Thanksgiving, which left room for rumors (single source: [U.Today](https://u.today/ethereums-buterin-blasts-toxic-social-game-in-cryptography)).

**The ironies that hold up:**

- **AI found flaws in the "all human" proof.** On November 20, Levent Alpöge announced a Claude-made, machine-checked proof of the Riemann Hypothesis: "Claude flew, and danced, and sparkled near that finish line" ([Alpöge](https://alpo.ge/remark.pdf)). The same morning, Stanford's Ravi Vakil posted Alessandro Masullo's 940-page proof, built over 12 years and billed as "all human, with no AI." About eight hours later, people had reported problems in it "identified with the assistance of different AI models" ([The Decoder](https://the-decoder.com/hours-after-anthropic-claims-a-claude-proof-of-the-riemann-hypothesis-stanford-releases-an-all-human-competing-draft/)).
- **The lattice attack hit the replacement locks.** Anthropic's attack targeted "the very technology being rolled out to replace RSA" ([Science](https://www.science.org/content/article/does-ai-threaten-cryptography-here-s-what-you-need-know)).
- **AI cleared a curve's past before the NSA warned about its future.** In October, Anthropic reported that Claude had found, "in under half an hour," that the mysterious seeds behind the NIST P-256 curve were just 1997 timestamps: **"It's just timestamps"** ([Anthropic](https://www.anthropic.com/research/ecdsa-curve-origins)). Seven weeks later, Valsorda read the NSA advisory as implying that the same curve may be weak. Note that the NSA had already moved its top systems off P-256 years earlier, so this is irony, not a reversal.
- **SpaceX missed the joint statement.** Musk said he "missed the request to include SpaceX," and some versions of the statement listed SpaceX while others did not ([Reuters](https://www.reuters.com/5f374b32b07b/business/retail-consumer/us-tech-companies-tell-organizations-migrate-advanced-encryption-as-soon-2026-12-03/)).

**Three historical parallels fit:**

- **2015 is a near-exact rerun.** In August 2015 the NSA told partners not yet using its recommended elliptic curves to avoid "making a significant expenditure to do so" and instead to "prepare for the upcoming quantum resistant algorithm transition" ([Koblitz & Menezes](https://eprint.iacr.org/2015/1018.pdf)). Its updated guidance dropped P-256 ([Frederic Jacobs](https://www.fredericjacobs.com/blog/2016/01/27/NSA-QC/)). Ars Technica's headline warned of a "secret advance ushering in cryptoapocalypse" ([Ars Technica, 2015](https://arstechnica.com/information-technology/2015/10/nsa-advisory-sparks-concern-of-secret-advance-ushering-in-cryptoapocalypse/)). No break ever surfaced. The difference in 2026 is that the government says AI companies disclosed real discoveries.
- **RSA-129 shows how "impossible" estimates collapse.** A cipher printed in Scientific American in 1977 was famously estimated to need "40 quadrillion years" to crack ([Rivest](https://pdfs.semanticscholar.org/8f86/e35b05cb3b198297e45dc7750e284f82370e.pdf)). About 600 volunteers solved it in 1994. Organizer Derek Atkins said "Seventeen years later we reduced that time to eight months" ([New Scientist, 1994](https://www.newscientist.com/article/1831724-squeamish-ossifrage-dents-electronic-armour/)). That mirrors "billions of years into a $95 run."
- **SHA-1 shows what a real break looks like.** Peter Todd's on-chain SHA-1 bounty paid out on the day SHA-1 was broken in 2017. His SHA-256 bounty is still unclaimed, a public canary anyone can check ([808bits](https://808bits.com/articles/sha-256-38-step-collision-bitcoin/)).

The best short quotes, all exact wording:

| Line | Speaker, date | Status |
|---|---|---|
| "Yes, we were briefed on something. Yes, it's a big deal. No, we can't give you all the details yet." | Matthew Prince, Cloudflare, Dec 2–3 ([Reuters](https://www.reuters.com/5f374b32b07b/business/retail-consumer/us-tech-companies-tell-organizations-migrate-advanced-encryption-as-soon-2026-12-03/)) | Verified |
| "If aliens come I want the government to just come out and tell me." | Vitalik Buterin, Dec 3 UTC ([Decrypt](https://decrypt.co/384466/vitalik-buterin-criticizes-vagueposting-over-ai-threats-to-cryptography)) | Verified |
| "This is a strategic call to arms. It is not a tactical emergency." | Rob Joyce, ex-NSA, Dec 3 ([Cybersecurity Dive](https://www.cybersecuritydive.com/news/ai-encryption-quantum-nsa-cisa-oncd-cryptography-warnings/876273/)) | Verified |
| "Nothing in the world we live in has changed at all." | Yael Kalai, MIT, on the lattice result, ~Dec 1 ([Nature](https://www.nature.com/articles/d41586-026-03913-3)) | Verified (said before the NSA statement) |
| "melt the internet" | Mark Chen, OpenAI, reported Nov 30 ([Techmeme/The Information](https://www.techmeme.com/261130/p52)) | Single source |
| "The onus is on those making claims to substantiate the claims." | Jameson Lopp, Dec 3 ([CoinDesk](https://www.coindesk.com/tech/2026/12/03/bitcoin-s-quantum-fears-are-getting-ahead-of-the-evidence-casa-s-jameson-lopp-says)) | Verified |
| "we are in cryptographic war mode … Do not panic." | Justin Drake, Dec 3 ([The Block](https://www.theblock.co/news/ecosystems/2026-12-03-solana-ethereum-major-blockchains-advance-post-quantum-roadmaps-fresh-cryptography-scares-449707)) | Verified |
| "pushing on when they wanted to stop, and deciding when to believe them" | Omer Goldzweig, ~Nov 25 ([LinkedIn](https://www.linkedin.com/posts/omer-goldzweig-4a7908445_tldr-working-with-ai-agents-i-found-a-activity-7531342954343329792-2Np3)) | Verified (primary) |

## Eight additions ranked for the current script

The current script is **333 words**, about 2 minutes 15 seconds at a casual pace. Adding all eight below would push it toward 4 minutes. The top three add roughly 100 words, so pick 3 or 4 and keep the rest for a follow-up. Every narration line below writes numbers as digits.

### 1. Name the labs, and kill the RSA-2048 rumor

**Why it adds interest.** It answers the question the script leaves open ("Which ones? They won't say."), and it gives viewers names. It also debunks the most-repeated rumor using the same report.

**Verification: single source.** The FT on December 3, citing people familiar with the matter. I read it through Investing.com's summary because the original is paywalled. No company has confirmed it, and NBC's source said "a lab," singular.

**Where it fits:** right after "Which ones? They won't say."

> "So who tipped them off? The Financial Times reports it was OpenAI and Anthropic. Neither company has confirmed it."
>
> "And that big rumor that AI cracked RSA-2048? The FT says it didn't happen."

Optional add-on, also single source (The Information, via Techmeme):

> "Days earlier, The Information reported that OpenAI's research chief told staff to stop aiming their AI at certain code-breaking math. His reason? It could 'melt the internet.'"

### 2. The lawsuit twist on the 800 bitcoin

**Why it adds interest.** It turns a line already in the script into a "you can't make this up" moment, and it costs about 40 words.

**Verification: verified, multiple sources** for the 16 record-dormant coins and their link to the lawsuit (Galaxy via crypto.news, Decrypt, NodeWitness). The detail about fees is single source and needs careful wording (see the previous section).

**Where it fits:** right after "Not Satoshi's, by the way."

> "Here's the twist. Those wallets are named in a New York lawsuit that's trying to claim them as abandoned. The lawyers even sent each wallet a tiny 'court-ordered legal notice' payment."
>
> "When the coins moved, they swept those notices right along with them. Whoever it is, they clearly still have the keys."

### 3. Coinbase: "no immediate threat"… "Code Red"

**Why it adds interest.** It is a perfect two-beat irony, and it echoes the NSA's own mixed message in a way viewers instantly get.

**Verification: verified, multiple sources** (Bitcoin Magazine, Business Insider, Decrypt and Reuters, all December 3).

**Where it fits:** after the Cloudflare line, or after the market line in addition 4.

> "Coinbase's CEO told his staff, quote, 'there is no immediate threat.' Then, in the same memo? He called a 'Code Red.'"
>
> "His reasoning? Not everyone will 'understand the nuance.'"

### 4. What it cost: Bitcoin down, security stocks up

**Why it adds interest.** It gives concrete stakes and a visual winners-and-losers split that the script currently lacks.

**Verification: verified, multiple sources** (Reuters, CNBC, The Block). The size of the percentage drop depends on the data feed, so "more than 12%" is safe across all of them.

**Where it fits:** before "Now, about 6.9 million bitcoin…"

> "The market didn't wait for details. Bitcoin fell more than 12% in a day, to around $51,000. Its lowest in over 2 years."
>
> "The whole crypto market lost about $200 billion. Meanwhile, cybersecurity stocks like CrowdStrike jumped more than 13%."

### 5. What you should actually do, and what's already protected

**Why it adds interest.** It answers "am I affected?", the question every viewer brings, and ends on something calming and useful.

**Verification: verified.** The UK government and NCSC via Reuters (December 3), plus Apple's and Signal's own records. The WhatsApp detail is two secondary trackers reading WhatsApp's own October 2026 paper. Re-check that paper before airing the WhatsApp line.

**Where it fits:** just before the closing line.

> "So, should you do anything? Britain's government says: keep your devices updated. That's basically it."
>
> "About 70% of UK internet traffic already has the new quantum-safe locks. iMessage has had them since 2024. Signal since 2023."

### 6. The real danger: fake "quantum upgrade" letters

**Why it adds interest.** It protects the audience, and it shifts the story from abstract math to the place where people actually lose money.

**Verification: verified.** Switzerland's national cyber centre (primary, August 18, 2026) and Ledger's own reply (June 5, 2026). No new wave during the scare is verified, so don't say scams "spiked" after the NSA warning.

**Where it fits:** next to addition 5.

> "And here's where people actually lose money. Months before any of this, scammers were mailing crypto owners fake 'quantum upgrade' letters, with a QR code that asks for your recovery phrase."
>
> "The rule is simple. No real wallet company, exchange or government will ever ask for your recovery phrase."

### 7. The expert split in 2 quotes

**Why it adds interest.** It brings in personality and balance, and Buterin's line matches the script's casual voice.

**Verification: verified** (Decrypt for Buterin, December 3 UTC; Cybersecurity Dive for Joyce, December 3).

**Where it fits:** after the Cloudflare line, replacing or following it.

> "Ethereum co-founder Vitalik Buterin summed up the mood: 'If aliens come I want the government to just come out and tell me.'"
>
> "But the NSA's former cyber chief, Rob Joyce, says breathe: 'This is a strategic call to arms. It is not a tactical emergency.'"

### 8. We've been here before: 2015

**Why it adds interest.** It adds perspective and credibility, and it reinforces the script's "let me tell you what's actually true" promise without waving the threat away.

**Verification: verified** (the NSA's 2015 text as quoted by Koblitz and Menezes, Ars Technica 2015, and the NSA FAQ via Frederic Jacobs).

**Where it fits:** just before "Nobody's said Bitcoin is affected. Yet."

> "We've actually been here before. In 2015, the NSA quietly told its partners to move off some of these same curves. Everyone assumed a secret break. None ever showed up."
>
> "The difference this time? The US government says AI companies really did find something."

### Runners-up with ready lines

| Angle | Status | Ready line |
|---|---|---|
| Goldzweig's human role | Verified (primary) | "The researcher says his AI agents did much of the hard work. His job? 'Pushing on when they wanted to stop, and deciding when to believe them.'" |
| NSA's own mixed message | Verified (primary) | "Weirdly, the NSA's own press release called it 'a significant threat.' Even Reuters couldn't square that." |
| Satoshi freeze debate | Verified, multiple sources | "Bitcoin developers are openly debating whether to freeze Satoshi's coins before a code-breaker can grab them." |
| Hourglass rate limit | Single source (draft proposal) | "Another proposal would let those old coins leave at just 1 bitcoin per block. Emptying them all would take more than 32 years." |
| Betting odds | Single source (live market, Dec 3–4) | "Even at peak panic, bettors on Polymarket gave only about a 2.5% chance that RSA-2048 gets cracked this year." |
| Australia's "equally" | Verified (primary) | "Australia's cyber agency now says its encryption upgrade is driven 'equally' by AI and by quantum computers." |
| "SI" naming | Verified | "And if you see 'SI' in the NSA's statement, that's not secret superintelligence. Since September, the US government has to call AI 'Super Intelligence.'" |
| Binance heist | Verified, multiple sources | "Possibly the biggest heist ever, over $6 billion from Binance, happened just 5 weeks earlier. Nobody broke any math. They tricked engineers." |
| Ethereum "war mode" | Verified | "An Ethereum researcher actually posted: 'we are in cryptographic war mode… Do not panic.'" |
| SpaceX left off | Verified | "Elon Musk says SpaceX isn't on the list because he 'missed the request.'" |

### Accuracy notes on the current script

The script holds up well, but a few lines can be tightened:

- **The SHA-256 record.** "For years… 31… This year? 38. And AI did most of the work" implies AI covered the whole jump. In 2026, human teams first pushed the record to 36 steps, and the AI-agent paper added the last 2 ([Pillitteri](https://pasqualepillitteri.it/en/news/37022/sha-256-first-38-step-collision-claude)). Safer: "This year, humans pushed it to 36. Then a researcher working with AI agents hit 38."
- **"17 years."** The coins were dormant 16.90–16.96 years, so "almost 17 years" is more precise.
- **"Not an immediate, widespread threat."** That wording comes from the joint ONCD/NSA/CISA statement. The NSA's own release said "a significant threat." The contradiction is both more accurate and more interesting (see the runners-up table).
- **"Mostly with AI's help."** This rests only on the chart's own footnote. "Many with AI's help" is safer.
- **"Nobody's said Bitcoin is affected. Yet."** Still true as of December 4: no official or lab has named secp256k1.
- **Adding addition 1 is safe for the ending.** If you add the FT line, "nobody's telling us what" still works, because the algorithm remains unnamed.
- **Typo in the last line.** It is missing a space and needs "Subscribe to the channel."

### What to leave out or label

| Claim | Problem | Safer framing |
|---|---|---|
| "OpenAI and Anthropic confirmed…" | Only the FT reports it; no company has confirmed | "The FT reports…" |
| "P-256, Curve25519 or Bitcoin's curve is broken" | Valsorda's inference plus 1 anonymous NBC source; disputed by Kobeissi, Joyce and Adam Back; no one names secp256k1 | "Some experts suspect…, others disagree" |
| Prince's "Assume anything that uses RSA or Elliptic Curve cryptography" | Precautionary advice that conflicts with the FT's RSA-2048 report | Use only as his caution, not as a finding |
| OpenAI "disproved" a complexity hypothesis | 1 secondary blog (Truffle Security) | Omit |
| SEALSQ "up 238% in 5 days" | Doesn't match closing prices in another source | "More than doubled" |
| "Scams spiked after the NSA warning" | No FBI, FTC or Action Fraud warning found; the "QuantumShield" site has 1 weak source; the $86 million Ledger spyware story is unverified | "Scammers were already using this pitch months ago" |
| "The legal notices paid the fee" | The notices alone covered about 77% of the fees; all swept dust covered all of it | "The tiny payments in those wallets, notices included, covered the fee" |
| Why the 800 coins moved | Unknown (quantum fear, lawsuit, or both) | "Someone clearly still has the keys" |
| Satoshi's coins moved | The December 3 coins are not Patoshi coins; the Polymarket market stayed unresolved | Keep "Not Satoshi's" |
| Galaxy's "nine orders of magnitude" lawsuit gap | Doesn't match the per-address math (about 5–6 orders) | Omit |
| "First time ever a government cited AI as a crypto threat" | No source says so | "In an extraordinary statement" |
| "China is silent" or "China reacted" | Xinhua ran neutral news; the Foreign Ministry briefing is unverified | "No official comment we could find" |
| India's Aadhaar/UPI focus | Anonymous official | "An official reportedly said…" |
| "The Riemann Hypothesis is solved" | Machine-checked, not human-reviewed; Clay can't decide before late 2028 ([Nacionale](https://www.nacionale.com/en/articles/what-happens-next-alessandro-masullo-riemann-proof-revision-credit-clay-prize)) | "Claimed, machine-checked" |
| "Coinbase's bitcoin is quantum-proof" | Hidden public keys are not post-quantum signatures | "Most keys are hidden for now" |
| Exact Bitcoin drop, liquidation totals, Polymarket odds | Feeds and snapshots differ | "More than 12%," "nearly $2 billion," "about 2.5%," dated |
| Gold rose "because of the scare" | Weak jobs data also helped | "Gold rose too" |

## Conclusion

The question has changed. A week ago it was "did AI break encryption?" Now it is "who knows what, and when do the rest of us find out?" That shift favors the script's existing ending, and it means the biggest risk is being overtaken by news, not getting a fact wrong. The FT attribution, Prince's "we have time before any potential techniques are released," and CIRG's silence all point to a managed, embargo-style disclosure. That leaves room for a confirmation, a paper or a CIRG second statement at any moment. Polymarket put about even odds on a CIRG second statement by December 7 ([Polymarket](https://polymarket.com/new/cryptography)). Check these sources the morning you publish.

For engagement, the most durable material is not the cryptography. It is the human behavior around it: a lawsuit's legal notices being swept out of the oldest coins ever spent, an exchange declaring "Code Red" while saying there's no threat, governments agreeing on a script within a day while Beijing's new "SI incidents" channel stayed quiet, and scammers who had the "quantum upgrade" pitch ready months in advance. These hold up whichever way the undisclosed finding turns out. They also tell viewers what matters for them: the near-term harm is panic and fraud, and the fix is to update their devices and keep their recovery phrase to themselves.
