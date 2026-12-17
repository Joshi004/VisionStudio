import { useState } from "react";
import { SimpleGrid } from "@mantine/core";

import { FilterMenu, type FilterMenuOption } from "../FilterMenu";
import { GallerySection, Specimen } from "./GallerySection";

const PROJECTS: FilterMenuOption<string>[] = [
  { value: "lab", label: "Labs (no project)" },
  ...["Gema4VsQwen4", "DeepSeek4.1Flash", "AI Simplified", "How LLMs work", "Seedance review", "Qwen3.8 deep dive", "Robots at home", "The GPU shortage"].map(
    (name, index) => ({ value: String(index + 1), label: name, group: "Projects" }),
  ),
];

const TYPES: FilterMenuOption<string>[] = [
  { value: "generate_shot", label: "Shot clip", aside: "remote" },
  { value: "render_story", label: "Story video", aside: "local" },
  { value: "write_story_bible", label: "Story Bible", aside: "paid" },
  { value: "design_voice", label: "Voice design", aside: "paid" },
];

/** FilterMenu (UX-027): a filter chip with a searchable list, in every state. */
export function FilterMenuSection() {
  const [project, setProject] = useState<string | null>(null);
  const [chosenProject, setChosenProject] = useState<string | null>("3");
  const [types, setTypes] = useState<string[]>(["generate_shot", "render_story"]);
  const [type, setType] = useState<string[]>(["write_story_bible"]);

  return (
    <GallerySection
      id="filter-menus"
      title="Filter menus"
      description="FilterMenu: a chip for a filter with too many values for a row of chips (Activity's project and job type). It opens a list with a search from eight options; × clears it. Keep the value in the address with useUrlState."
    >
      <SimpleGrid cols={{ base: 1, md: 3 }} spacing="lg">
        <Specimen label="Off" note="grouped, searchable">
          <FilterMenu name="Project" options={PROJECTS} value={project} onChange={setProject} />
        </Specimen>
        <Specimen label="One chosen">
          <FilterMenu name="Project" options={PROJECTS} value={chosenProject} onChange={setChosenProject} />
        </Specimen>
        <Specimen label="Several chosen" note="multiple, with an aside">
          <FilterMenu name="Job type" multiple options={TYPES} value={types} onChange={setTypes} />
        </Specimen>
        <Specimen label="One of several chosen">
          <FilterMenu name="Job type" multiple options={TYPES} value={type} onChange={setType} />
        </Specimen>
        <Specimen label="Loading" note="open it: skeleton rows">
          <FilterMenu name="Project" options={[]} loading value={null} onChange={() => undefined} />
        </Specimen>
        <Specimen label="Empty" note="open it: nothing to choose">
          <FilterMenu name="Project" options={[]} nothingFound="No projects yet" value={null} onChange={() => undefined} />
        </Specimen>
        <Specimen label="Disabled">
          <FilterMenu name="Project" options={PROJECTS} disabled value="2" onChange={() => undefined} />
        </Specimen>
      </SimpleGrid>
    </GallerySection>
  );
}
