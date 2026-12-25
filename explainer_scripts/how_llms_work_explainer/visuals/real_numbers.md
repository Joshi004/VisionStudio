# Real numbers for the graphics

Worked out on 24 December 2026, so no graphic has to invent a value under Qwen3's name.

## Qwen3-8B, read from the public files (huggingface.co/Qwen/Qwen3-8B)

`model.embed_tokens.weight` in `model-00001-of-00005.safetensors`: bf16, 151,936 rows of 4,096 numbers.

| Token | Id | First 8 of its 4,096 numbers |
|---|---|---|
| Tokyo | 26194 | -0.0001, -0.0193, -0.0072, 0.0106, 0.0258, -0.0566, -0.0403, -0.0129 |
| Paris | 12095 | 0.0201, 0.0097, -0.0026, 0.0074, 0.0129, -0.0287, -0.0037, 0.0052 |
| fluent | 57768 | -0.0096, -0.0349, 0.0253, -0.0219, -0.0344, 0.0476, -0.0031, -0.0306 |
| Japanese | 10769 | 0.0122, 0.0291, 0.0079, 0.0503, 0.0505, -0.0383, -0.0008, -0.0039 |

**How alike the lists are** (cosine, 1 = the same): Japan and Japanese 0.20, tea and coffee 0.16, Tokyo and Paris 0.14, Tokyo and Osaka 0.13. Unrelated pairs are 0.08 or less (Tokyo and spoon 0.05, Tokyo and fluent -0.02). Related words are closer, but nowhere near identical. So the "similar lists" graphic is a schematic map with no model name on it, never 2 near-identical strips labelled Qwen3.

**The Tokyo sentence** is 10 tokens in Qwen3's tokenizer: My | sister | lives | in | Tokyo | , | so | she | speaks | fluent. Every word is whole. Words that split: back|prop|agation, snow|man, book|shelf.

## Our own line-fitting run

Plain gradient descent on (1, 3), (2, 5), (3, 7) from y = 0.5x + 0, average squared error, step size 0.05:

| Nudge | First number | Second number |
|---|---|---|
| 0 | 0.50 | 0.00 |
| 1 | 1.40 | 0.40 |
| 5 | 2.09 | 0.72 |
| 20 | 2.10 | 0.78 |
| 100 | 2.04 | 0.91 |
| 200 | 2.01 | 0.97 |
| 300 | 2.00 | 0.99 |
| 350 | 2.00 | 1.00 |

"A few hundred of these little nudges" holds.
