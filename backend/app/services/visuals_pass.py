"""The run waits for the visuals pass (VIS-009, `Visuals_agent_implementation_phases.md` VA-9).

With AI suggestions off, GLM proposes nothing, so the evidence claims, footage marks and graphics
come from the visuals agent (`/vision-visuals`) or from the owner. Each of the three layers is
then waiting until it is decided: by the agent's apply (its last call), or by the owner, who
marks it done or chooses "None for this video". A decided layer with items is set; one with none
has none on purpose. Until a layer is decided, its proposal step waits for the owner and no scene
of the project is planned, so no clip is made that the visuals would later change.

With AI suggestions on, nothing here applies: GLM's answer is what lets the run go on, as before.

Pure: reads the project row only.
"""

from __future__ import annotations

from typing import Final, Literal

from app.db.models import Project
from app.services import projects

Layer = Literal["evidence", "footage", "graphics"]

# In the order the visuals agent works and the board shows them.
LAYERS: Final[tuple[Layer, ...]] = ("evidence", "footage", "graphics")
# The project column that says the layer is decided.
DECIDED_FIELDS: Final[dict[Layer, str]] = {
    "evidence": "evidence_decided",
    "footage": "footage_decided",
    "graphics": "graphics_decided",
}

# The scenes of a project whose visuals are not decided yet are not planned (VIS-009).
VISUALS_FIRST_MESSAGE: Final = (
    "Waiting for the visuals pass: the shots are planned once the evidence, footage and graphics "
    "are decided."
)


def layer_on(project: Project, layer: Layer) -> bool:
    """Whether the project has this layer at all: a continuous explainer with it switched on."""
    return (
        project.kind == projects.KIND_EXPLAINER
        and project.voice_track == projects.VOICE_CONTINUOUS
        and bool(getattr(project, layer))
    )


def is_decided(project: Project, layer: Layer) -> bool:
    return bool(getattr(project, DECIDED_FIELDS[layer]))


def waits(project: Project, layer: Layer) -> bool:
    """Whether this layer holds the run: it is on, AI suggestions are off, and it is not
    decided."""
    return (
        layer_on(project, layer) and not project.ai_suggestions and not is_decided(project, layer)
    )


def waiting_layers(project: Project) -> list[Layer]:
    """The layers that hold the run, in `LAYERS` order."""
    return [layer for layer in LAYERS if waits(project, layer)]


def awaiting_text(project: Project, layer: Layer) -> str:
    """What the owner has to do for a layer that waits: the board's waiting text."""
    return (
        f"Waiting for the visuals pass: run /vision-visuals {project.id}, or choose "
        f'"None for this video" for the {layer} on the story markup page.'
    )


def decided_note(layer: Layer) -> str:
    """The board note of a proposal step whose layer is decided (AI suggestions off)."""
    return f"AI suggestions are off, so GLM is not asked. The {layer} are decided."
