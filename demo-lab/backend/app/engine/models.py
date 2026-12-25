"""The models the MVP compares (CD-10), with each one's context window and where it was read.

The CUAD import leaves out contracts that would not fit the smallest window, minus room for the
prompt and the answer (Demo_lab_mvp_implementation_phases.md CL-002). A model Bitdeer renames or
retires is changed here.
"""

from __future__ import annotations

from dataclasses import dataclass

# Kept free in the window for the system prompt (about 1,000 tokens) and the answer
# (max_tokens 16,000, CD-11).
CONTEXT_RESERVE_TOKENS = 20_000


@dataclass(frozen=True)
class ModelInfo:
    provider: str
    model: str
    label: str
    context_tokens: int
    source_url: str
    read_on: str  # YYYY-MM-DD
    # False when no source gives the figure and it is an assumption to confirm.
    confirmed: bool = True
    note: str = ""

    def as_dict(self) -> dict[str, str | int | bool]:
        return {
            "provider": self.provider,
            "model": self.model,
            "label": self.label,
            "context_tokens": self.context_tokens,
            "source_url": self.source_url,
            "read_on": self.read_on,
            "confirmed": self.confirmed,
            "note": self.note,
        }


# Bitdeer's own pages (developers.bitdeer.ai: the model catalog, the LLM guide, the model list
# API) give no context windows, read 2026-12-17. Artificial Analysis's Bitdeer page gives 1M for
# four of the five; Qwen3.8 27B is not on it, so its window is an assumption, to confirm with
# the longest contract in CL-004's one-call check.
_AA_BITDEER = "https://artificialanalysis.ai/providers/bitdeer"
_BITDEER_CATALOG = "https://developers.bitdeer.ai/docs/api/models-catalog"

MVP_MODELS: tuple[ModelInfo, ...] = (
    ModelInfo(
        "bitdeer",
        "deepseek-ai/DeepSeek-V4.1-Flash-1017",
        "DeepSeek V4.1 Flash 1017",
        1_000_000,
        _AA_BITDEER,
        "2026-12-17",
        note='Artificial Analysis, Bitdeer page: "1M".',
    ),
    ModelInfo(
        "bitdeer",
        "deepseek-ai/DeepSeek-V4.1-Flash-1214",
        "DeepSeek V4.1 Flash 1214",
        1_000_000,
        _AA_BITDEER,
        "2026-12-17",
        note='Artificial Analysis, Bitdeer page: "1M". Not yet in Bitdeer\'s own catalog.',
    ),
    ModelInfo(
        "bitdeer",
        "zai-org/GLM-5.3",
        "GLM-5.3",
        1_000_000,
        _AA_BITDEER,
        "2026-12-17",
        note='Artificial Analysis, Bitdeer page: "1M".',
    ),
    ModelInfo(
        "bitdeer",
        "zai-org/GLM-5.3-Flash",
        "GLM-5.3 Flash",
        1_000_000,
        _AA_BITDEER,
        "2026-12-17",
        note='Artificial Analysis, Bitdeer page: "1M".',
    ),
    ModelInfo(
        "bitdeer",
        "Qwen/Qwen3.8-27B",
        "Qwen3.8 27B",
        131_072,
        _BITDEER_CATALOG,
        "2026-12-17",
        confirmed=False,
        note="No source gives this window. Assumed 128K (131,072); confirm in CL-004.",
    ),
)


# Can be added to a run, but are not part of the MVP's five (CD-10) and never limit the import's
# contract length: no source gives their windows on Bitdeer.
OPTIONAL_MODELS: tuple[ModelInfo, ...] = (
    ModelInfo(
        "bitdeer",
        "zai-org/GLM-5.4",
        "GLM-5.4",
        1_000_000,
        "https://docs.z.ai/guides/llm/glm-5.4",
        "2026-12-24",
        confirmed=False,
        note="Z.ai gives 1M for the model. Its context window on Bitdeer is not known.",
    ),
    ModelInfo(
        "bitdeer",
        "nvidia/NVIDIA-Nemotron-3.5-Super-VL-120B-A12B",
        "Nemotron 3.5 Super VL",
        0,
        _BITDEER_CATALOG,
        "2026-12-18",
        confirmed=False,
        note="Optional extra (CD-10). Its context window on Bitdeer is not known.",
    ),
)


def max_contract_tokens(models: tuple[ModelInfo, ...] = MVP_MODELS) -> int:
    """The longest contract, in estimated tokens, that every model can read with room to spare."""
    if not models:
        raise ValueError("No models with a known context window.")
    return min(model.context_tokens for model in models) - CONTEXT_RESERVE_TOKENS
