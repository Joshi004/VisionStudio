"""Count how many tokens Gemma 4 and Qwen4 need for the same text.

Backs the script line "So we ran our own test" (English tie, Chinese -16%,
Hindi 1.6x). Expected on 13 Dec 2026:

    English  Gemma 1,559  Qwen4 1,571
    Chinese  Gemma 1,496  Qwen4 1,252
    Hindi    Gemma 2,094  Qwen4 3,324

Inputs (download once into one folder, then pass that folder):
  gemma4_tokenizer.json  <- https://huggingface.co/google/gemma-4-26B-A4B-it/resolve/main/tokenizer.json
  qwen4_tokenizer.json   <- https://huggingface.co/Qwen/Qwen4-35B-A3B/resolve/main/tokenizer-compat/tokenizer.json
  udhr_eng.xml, udhr_cmn_hans.xml, udhr_hin.xml  <- https://github.com/eric-muller/udhr
     (the Universal Declaration of Human Rights in parallel translations)

Run:  pip install tokenizers  &&  python3 tokenizer_test.py <folder>

Caveat: Qwen4's official tokenizer goes through tiktoken (trust_remote_code).
This uses the backward-compatible tokenizer-compat file, which has the same
vocabulary; the official path may count a few tokens differently.
"""

import os
import sys
import xml.etree.ElementTree as ET

from tokenizers import Tokenizer

NS = "{http://efele.net/udhr}"


def udhr_articles(folder, lang):
    root = ET.parse(os.path.join(folder, f"udhr_{lang}.xml")).getroot()
    paras = []
    for article in root.iter(f"{NS}article"):
        paras += [p.text.strip() for p in article.iter(f"{NS}para") if p.text]
    return "\n".join(paras)


def main(folder):
    gemma = Tokenizer.from_file(os.path.join(folder, "gemma4_tokenizer.json"))
    qwen = Tokenizer.from_file(os.path.join(folder, "qwen4_tokenizer.json"))
    for label, lang in [("English", "eng"), ("Chinese", "cmn_hans"), ("Hindi", "hin")]:
        text = udhr_articles(folder, lang)
        g = len(gemma.encode(text, add_special_tokens=False).ids)
        q = len(qwen.encode(text, add_special_tokens=False).ids)
        print(f"{label:8} Gemma {g:>6,}  Qwen4 {q:>6,}  Qwen4/Gemma {q / g:.2f}x")


if __name__ == "__main__":
    main(sys.argv[1] if len(sys.argv) > 1 else ".")
