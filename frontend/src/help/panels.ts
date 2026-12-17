/**
 * Help for the sections inside step panels (UI/UX revamp §4.9, UX-015): a panel that shows two
 * things (the character and the environment links, the voices and the narrator, the callout look
 * and the callout graphics), and the larger sections inside one panel. The same shape as
 * `steps.ts`: a summary of at most 100 characters and an "about" text in Markdown.
 */
import type { PanelHelp } from "../ui/step";

export const PANEL_HELP = {
  // Add entries by panel or section key, one per section: `character_links: { summary, about }`.
  story_markup: {
    summary: "Select words in the story to mark evidence, graphics or footage.",
    about:
      "Select words in the saved story, then choose in the bar that appears:\n\n- **Evidence** (key E): words that need proof on screen, such as a price, a figure or something a person said. A quote written as whole sentences in quotation marks can be made a **sound bite**: a clip of the person saying it.\n- **Graphic** (key G): words that would work well as a chart, a diagram or a text card, with an optional note on what it should show. Press Enter to mark.\n- **Both** (key B): evidence and a graphic on the same words.\n- **Footage** (key F): words that real footage is shown over while the narrator keeps talking, with a note on what the viewer should see.\n\nEvidence is a background, a graphic an underline and footage a line over the words. Graphics and footage are drawn over the shots under the words, which are not planned again. The list beside the story shows every mark; open one to change it. With AI suggestions on, **Suggest…** asks GLM for more (a dashed yellow line), which you keep or dismiss.",
  },
  callout_look: {
    summary: "The one look every motion callout shares: its panel, corners, entrance and numbers.",
    about:
      "The callout look sets the panel behind each callout, its corners, how it enters and how a number stands out. The model writes it from the graphics look and the Story Bible, one paid call. **Regenerate with a note…** tells it what to change; earlier versions stay.",
  },
  callout_graphics_list: {
    summary: "Each callout that is on gets a generated component in the callout look, with a preview.",
    about:
      "Each callout that is turned on gets a component the model writes in the callout look, drawn as a preview on a grey backdrop. Every callout costs one paid model call. **Generate missing** writes only the ones not made yet. A callout whose component fails for good is drawn as a text box; **Regenerate** tries a new one.",
  },
  character_links: {
    summary: "Each character found in the story, backed by a Character Lab character at one version.",
    about:
      "Each character found in the story is backed by a character of the Character Lab, and the project pins one version of it. **Create in lab** makes a new lab character from the name and the one-line description; **Use an existing character** maps it to one already in the lab, so a character can be reused across projects. **Link all** creates every character that is not linked yet.\n\nA change made in the lab never moves the pin: the lab having a newer version is only shown, and choosing a version here (or **Adopt** in the lab) moves it. Links of characters that are not in the newest list are kept, and apply again if a later run brings the same id back.",
  },
  environment_links: {
    summary: "Each place found in the story, backed by an Environment library place at one version.",
    about:
      "Each environment found in the story is backed by an environment of the Environment library, and the project pins one version of it. **Create in lab** makes a new one from the name and the one-line description; **Use an existing environment** maps it to one already in the library, so a place can be reused across projects. **Link all** creates every environment that is not linked yet.\n\nA change made in the library never moves the pin: the library having a newer version is only shown, and choosing a version here (or **Adopt** in the library) moves it. Links of environments that are not in the newest list are kept, and apply again if a later run brings the same id back.",
  },
  character_voices: {
    summary: "A voice for each defined character, described by the model and saved as a sample.",
    about:
      "Each defined character gets a voice: the model describes it from the character's definition, the remote server makes one sample, and the sample is saved as a voice. The character is then saved as a new version that this project pins.\n\n**Generate missing** covers the characters made for this project with no up-to-date voice, and derives the narrator's voice too when it has none. A character chosen from the Character Lab is done on its own, after you agree to replace its voice; the earlier voice stays in the saved voices and in the character's version history.",
  },
  narrator_voice: {
    summary: "The voice that reads the narration: made from the Story Bible, or a saved voice.",
    about:
      "The narrator's voice is described by the model from the Story Bible's storytelling style, and the remote server makes a sample of it. You can instead choose one of your saved voices and press **Use this**.\n\nRegenerating a voice you chose by hand asks first. Earlier voices stay in the saved voices.",
  },
  run_review_points: {
    summary: "Saved with the project. A review point stops the run once so you can look first.",
    about:
      "Review points are saved with this project, and none is on by default. A review point stops the run once, after its whole stage is made, so you can look at it, edit it, or reject what you want made again.\n\nThe points about single scenes (scene definition and events, staging, shot planning, generated shots) stop one scene at a time: the other scenes go on. Whatever you change goes through the usual out-of-date rules. A run keeps the review points it started with.",
  },
} satisfies Record<string, PanelHelp>;

export type PanelHelpKey = keyof typeof PANEL_HELP;
