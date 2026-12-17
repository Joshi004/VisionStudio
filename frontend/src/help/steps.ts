/**
 * The help of every step and project item (UI/UX revamp §4.9, D-7, UX-015). The step header shows
 * the summary (at most 100 characters) on its second line and the "about" text (Markdown) behind
 * "About this step". Panels take their help only from here; a panel that stands alone (the classic
 * view, or a section of a step made of two panels) shows the same entry, or one of `panels.ts`.
 *
 * Every text is written for the board: no "above", "below" or "classic page".
 */
import type { PanelHelp } from "../ui/step";

/** The steps and project items the board knows (Appendix B.2 and B.3). */
export const STEP_KEYS = [
  // Project items
  "story_text", "cast", "characters", "environments", "run", "out_of_date", "thumbnail", "youtube",
  // Story
  "story_bible", "character_discovery", "environment_discovery", "scene_discovery", "links", "evidence_claims", "graphic_suggestions", "footage_marks", "evidence", "footage",
  // Characters
  "relations", "character_definitions", "character_images", "voices",
  // Environments
  "environment_definitions", "environment_views",
  // Scenes
  "scene_definitions", "events", "resolution", "scene_staging", "look_state_images",
  // Speech
  "speech_units", "speech_synthesis", "word_timings", "callout_plan",
  // Music
  "music_bible", "music_themes", "sound_effects", "music_plan", "music_cues", "music_generation", "music_placement",
  // Shots
  "shot_plans", "shot_definitions", "shot_continuity", "references", "generation_requests", "prompts", "shot_generation",
  // Graphics
  "graphic_theme", "callout_graphics", "graphic_briefs", "graphics", "evidence_clips", "footage_clips",
  // Render
  "scene_render", "render",
] as const;

export type StepKey = (typeof STEP_KEYS)[number];

/** Every key must have an entry: the type check is the registry's first check. */
export const STEP_HELP: Record<StepKey, PanelHelp> = {
  // --- Project items ---
  story_text: {
    summary: "The story the whole video is made from: write or paste it, save it, then mark it up.",
    about:
      "**Write**: paste or type the story and press **Save story**. Its length is estimated from the words, at the pace set in Settings under Story; a story longer than the limit can still be saved, but the planning steps are designed for stories of about that length or shorter.\n\n**Mark up** (an explainer with graphics, evidence or footage on): select words of the saved story and mark them as evidence, a graphic or footage.\n\nSaving a changed story makes the steps made from it out of date: before it saves, it asks first and names those steps, the graphics that are removed because their words are gone, and the marks that lose their words. **Save story** also works with ⌘S. Leaving with unsaved changes asks first.",
  },
  cast: {
    summary: "The library characters and places this project reuses, or the explainer's presenter and set.",
    about:
      "**A story**: choose characters and environments you already made in the lab. When the story's characters and environments are found, the model may say one of them is a cast member, and it is then linked to it instead of a new one being made.\n\n- **Use as is** keeps its definition, look and voice (or picture).\n- **Keep look, rewrite text** keeps its look and voice (or picture) and writes the text again for this story.\n\nChanging the cast makes the found characters and environments out of date, so they are found again.\n\n**An explainer**: the presenter speaks on camera, and its voice is also the narrator's, so the voice-over and the presenter sound alike. The presenter and the set were chosen when the project was created and cannot be changed.",
  },
  characters: {
    summary: "Every character of the story on one list: link, definition, pictures, voice and relations.",
    about:
      "One row per character found in the story, with its picture and where each part stands: the link to the Character Lab, the definition, the pictures and the voice. Press a row to open its card, which holds all of it on one screen, with the looks and the relations; every picture opens whole.\n\nThe character steps (links, definitions, pictures, voices) show the same characters, one part at a time.\n\nTick rows to act on several at once: **Define**, **Draw pictures**, **Make voices**, **Retry failed** and **Create in the library**. Each asks first and says what it costs. A character chosen from the library is never part of a bulk action: change it on its own card, where it asks first.",
  },
  environments: {
    summary: "Every place of the story on one list: link, definition, picture, views and states.",
    about:
      "One row per place found in the story, with its reference picture, whole, and where each part stands: the link to the Environment library, the definition, the picture and the views. Press a row to open its card, with the views and the states.\n\nThe environment steps (links, definitions, views) show the same places, one part at a time.\n\nTick rows to act on several at once: **Define**, **Plan views**, **Draw missing views**, **Retry failed** and **Create in the library**. Each asks first and says what it costs.",
  },
  run: {
    summary: "Takes the story from its text to a rendered video, skipping whatever is up to date.",
    about:
      "The run goes through every stage in order, makes the same jobs the steps' own buttons make, skips whatever is already up to date, and stops when nothing can go on. A failed step is tried a few more times, the paid calls included. Earlier clips, speech and renders stay until a new one replaces them.\n\n- **Everything** makes whatever is missing or out of date.\n- **Only what is out of date** regenerates only what exists and is out of date, with what that makes necessary (and the render), and leaves everything else as it is.\n- **Choosing scenes** limits the run to them: it makes only their work (and the story-wide work that is missing), no music and no full video, and ends with a render of each scene. **Regenerate from** makes a step of those scenes again, with everything after it.\n\n**Start a run…** opens the choices: what to run, the steps to pause after (for this run only) and the **review points** (saved with the project), which stop the run so you can look, edit or reject first. This page follows the run: one line per stage, the job going on now, and the scenes.",
  },
  out_of_date: {
    summary: "Everything made from inputs that changed since, by step, with the reasons.",
    about:
      "Something is out of date when what it was made from has changed since. Each item shows why.\n\n**Accept as is** keeps an item and records that it was made from what is current now. It regenerates nothing, calls no model, and what was made from it stays as it is. Work from the top: a step that needs an earlier one to be current is refused until that one is.\n\n**Accept as is** cannot be undone, so it asks first.\n\n**Regenerate selected** opens the run with only what is out of date in the scenes of the chosen items (or in the whole story, for an item of the whole story), and nothing starts until you confirm. **Run only what is out of date** does the same for everything.",
  },
  thumbnail: {
    summary: "An optional picture for the video, from an idea or from your own picture.",
    about:
      "The picture in use is shown first, at the sizes YouTube shows it, with the video's title and length, so you can judge whether the headline reads small.\n\n**New idea…** asks for an idea, with a hint if you like and with or without the presenter; its image prompt is written next, and the picture is drawn from it unless you leave **Draw the picture too** off. **4 ideas…** (under ⋯) asks for four. The headline is drawn on top by the app, so the letters are always correct.\n\nEvery picture is in the gallery: press one to see it full size, tick two to four to compare them side by side, and press **Use this** to put one in use (Undo puts the one before back). Or use your own picture: upload, drop or paste it, place the crop, and the app makes it the right size. Nothing is deleted when the story changes: old ideas and pictures stay and are marked out of date.",
  },
  youtube: {
    summary: "Check the draft, answer YouTube's two questions, choose the channel and upload.",
    about:
      "Four steps: the render, the text, the thumbnail, and the settings. The app drafts the title, description, hashtags, tags and four thumbnails for a render, starting when Render is pressed. **Regenerate the draft…** writes a new one, with your note if you give one; with no thumbnail in use it also draws four pictures, and says so.\n\nYou check and edit everything, answer the two questions YouTube asks (made for kids, realistic AI content; your answers are kept for that render), and choose the channel and the visibility. The summary on the right lists what still stops the upload. Nothing is uploaded unless you press **Upload…** and confirm. Each upload is followed on the **Uploads** tab.",
  },
  // --- Story ---
  story_bible: {
    summary: "The story's world, tone and rules, written once and shared by every later step.",
    about:
      "The model writes the Story Bible from the saved story, one paid job. **Edit** saves a version written by you; regenerating over your own version asks first. Earlier versions stay, and **Version** opens any of them.\n\nWhen the story changes, the Story Bible is out of date: regenerate it to write a new one.",
  },
  character_discovery: {
    summary: "The people and presences the story needs, with a short note on each.",
    about:
      "One model call reads the saved story, with the Story Bible's help, and lists its characters: an id, a name and a one-line note each. It needs a saved story and an up-to-date Story Bible.\n\n**Edit** saves a list written by you. Earlier versions stay, and **Version** opens any of them. When the story or the Story Bible changes, the list is out of date.",
  },
  environment_discovery: {
    summary: "The places the story happens in, with a short note on each.",
    about:
      "One model call reads the saved story, with the Story Bible's help, and lists the places it happens in: an id, a name and a one-line note each. It needs a saved story and an up-to-date Story Bible.\n\n**Edit** saves a list written by you. Earlier versions stay, and **Version** opens any of them. When the story or the Story Bible changes, the list is out of date.",
  },
  scene_discovery: {
    summary: "The story divided into scenes; each scene owns one slice of the text.",
    about:
      "The model divides the saved story into its scenes, one paid job, with the Story Bible's help. Each scene has a title, an id, a description and the exact slice of the story it owns; joined in order, the slices are the whole story. **Show the text** opens a scene's slice.\n\n**Edit** saves scenes written by you. Earlier versions stay, and **Version** opens any of them. When the story or the Story Bible changes, the scenes are out of date.",
  },
  links: {
    summary: "Back each character and place found in the story with a library item, at one version.",
    about:
      "Every character found in the story is backed by a Character Lab character, and every environment by an Environment library environment. The project pins one version of each, so an edit in the lab never changes this project by itself.\n\n**Link all** creates the missing ones in the lab; each entry can instead use an item that already exists, so characters and places can be reused across projects. Choose a version on an entry to move its pin.",
  },
  evidence_claims: {
    summary: "Mark the words that need proof on screen: a price, a figure, something a person said.",
    about:
      "Select words in the story and choose **Evidence** (key E) in the bar that appears, with an optional hint for the research. A quote written as whole sentences in quotation marks can be made a **sound bite**: a clip of the person saying it.\n\nThe list beside the story opens on the evidence; select several marks to keep, dismiss or remove them together. With AI suggestions on, **Suggest claims…** asks GLM to suggest more (one paid call); it replaces only the suggestions you have not decided on, and you keep or dismiss each one. The claims marked here are what Gather the evidence researches.",
  },
  graphic_suggestions: {
    summary: "Mark the words that would work well as a chart, a diagram or a text card.",
    about:
      "Select words in the story and choose **Graphic** (key G) in the bar that appears, with an optional note on what the graphic should show; press Enter to mark. A graphic is drawn over the shots under its words, which are not planned again.\n\nThe list beside the story opens on the graphics. With AI suggestions on, **Suggest graphics…** asks GLM for more (one paid call): each shows as a dashed yellow line, and keeping it makes it one of the graphics.",
  },
  footage_marks: {
    summary: "Mark the words that real footage is shown over while the narrator keeps talking.",
    about:
      "Select words in the story and choose **Footage** (key F) in the bar that appears, with a note on what the viewer should see. Footage is shown over the shots under the words.\n\nThe list beside the story opens on the footage. With AI suggestions on, **Suggest footage…** asks GLM for more (one paid call); you keep or dismiss each one. You can also attach your own files to a mark. The marks are what Gather the footage researches.",
  },
  evidence: {
    summary: "Research the claims outside the app, import what was found and review it claim by claim.",
    about:
      "**Write the brief** puts the claims into a research round in the files folder. A new round lists only the claims that are new or changed, with the sentences around them; claims already reviewed stay on video.\n\nResearch happens outside the app: paste the round's prompt into Cursor or Claude, in the round's folder. When the agent has finished, **Import** checks every piece of evidence and copies the files that pass into the app. Then review each claim; the pipeline waits until the review is done.",
  },
  footage: {
    summary: "Research footage for the marks outside the app, import it and review it.",
    about:
      "**Write the brief** puts the marks that have no footage yet into a research round in the files folder, with the sentences around them.\n\nResearch happens outside the app: paste the round's prompt into Cursor or Claude, in the round's folder. When the agent has finished, **Import** checks every piece of footage and copies the files that pass into the app; then review it. Only the video render waits for footage, and **Continue without footage** lets it go on with the shots already planned.",
  },
  // --- Characters ---
  relations: {
    summary: "How the characters are related: one person at another age, twins, parents, siblings.",
    about:
      "One model call reads the story and the characters and lists how they are related: the same person at another age, identical twins, parents, brothers and sisters, grandparents.\n\nThe definitions read the relations, and the character images use them: two versions of one person are drawn from the main version's picture, so both have the same face (**Same face**), and a relative is drawn with the family's skin tone, eyes and face shape (**Family**).\n\n**Edit** changes the list by hand; an edit is saved as a new version. Saving an empty list says the characters are not related.",
  },
  character_definitions: {
    summary: "Each character's looks, clothes, voice and behaviour, saved to its Character Lab character.",
    about:
      "One model call per linked character writes its looks, default clothes, voice and behaviour. The definition is saved onto the character's Character Lab profile as a new version, and this project pins that version.\n\n**Generate all** covers the characters made for this project. A character chosen from the library is generated on its own, after you agree that its profile will be overwritten; what it had stays readable in its version history.",
  },
  character_images: {
    summary: "Each character drawn on a white backdrop: a master picture, then four more angles.",
    about:
      "For each defined character, the Character Lab's look pipeline runs: the model writes the look's prompt, the remote server draws a master picture, then the three-quarter, side, back and face views. When the five pictures exist the character gets a new version, and this project pins it.\n\n**Generate missing** covers the characters made for this project without up-to-date images. A character chosen from the library is done on its own, after you agree to change its current look; earlier looks stay in the lab. A single angle can be regenerated from the master picture.",
  },
  voices: {
    summary: "The voices of the characters and of the narrator, each with a sample to listen to.",
    about:
      "Each defined character gets a voice: the model describes it from the character's definition, and the remote server makes a sample that is saved as a voice. In a story with narration, the narrator's voice is described from the Story Bible's storytelling style, or chosen from your saved voices.\n\nWhich voices this step has depends on the project's speech: characters' voices when they speak lines, the narrator's when the story is narrated.",
  },
  // --- Environments ---
  environment_definitions: {
    summary: "Each place's architecture, layout, look and mood, with its reference picture.",
    about:
      "One model call per linked environment writes its architecture, layout, look, landmarks and mood. The definition is saved to its Environment library environment as a new version that this project pins, and its reference picture is drawn.\n\n**Generate missing** covers the environments made for this project that are not defined or are out of date. One chosen from the library is generated on its own, after you agree that its profile will be overwritten. A picture can be retried after a failure, or replaced: the project then uses a new version, and the shots and state pictures made from the old picture read as out of date.",
  },
  environment_views: {
    summary: "Each place drawn from the directions its scenes need, as edits of its reference picture.",
    about:
      "Once every scene is staged, one model call per place plans which views of it the scenes need. Each view is made by editing the place's reference picture, so a character with the stove behind them and one with the window behind them do not share a wall.\n\n**Generate missing** plans every place whose plan is missing or out of date; the pictures of one plan are drawn separately, from that place's row. A view can be regenerated on its own; the earlier picture stays with the environment's older version.",
  },
  // --- Scenes ---
  scene_definitions: {
    summary: "Each scene's context, place, time, characters, mood and goal, written by the model.",
    about:
      "One model call per scene writes its story context, where and when it happens, who is in it, the mood, the dramatic goal, and where each character starts and ends. The place's condition and the looks a scene asks for are settled later, in **Resolve looks and states**.\n\nIt can run only once every character and environment is defined, because each scene chooses among them. **Generate missing** covers every scene that is not defined or is out of date (one paid call each). **Edit** saves a definition written by you; regenerating one you wrote asks first. Earlier versions stay.",
  },
  events: {
    summary: "What happens in each scene, in order: narration, dialogue, actions, sounds and pauses.",
    about:
      "One model call per scene lists what happens in it, in story order: narration, dialogue, actions, sounds and pauses. The spoken words are checked against the scene's text, so nothing is said that the story does not say.\n\nA scene can be done once it is defined. **Generate missing** covers every defined scene whose events are missing or out of date (one paid call each). **Edit** saves events written by you; regenerating them asks first. Earlier versions stay.",
  },
  resolution: {
    summary: "Settles the looks and place conditions the scenes asked for, so each is drawn only once.",
    about:
      "After every scene is defined, one model call maps each look (an outfit) and each place condition (such as night) the scenes asked for in their own words to one of three things: the default, an existing named look or state from the library, or one new entry that every scene with the same need shares.\n\nThe pictures of the new ones are made in the next step, **Draw the looks and states**. **Regenerate** settles them again (one paid call); earlier versions stay.",
  },
  scene_staging: {
    summary: "Where each character stands, faces and sits on screen in each scene; every shot follows it.",
    about:
      "One model call per scene decides where each character stands in the place, which way they face, which side of the screen they are on and what is behind them, so two people in one room keep their own backgrounds. Every shot of the scene follows it.\n\nA scene can be staged once it is defined and its events are done. **Generate missing** covers every scene whose staging is missing or out of date (one paid call each). **Edit** saves a staging written by you; regenerating one you wrote asks first. Earlier versions stay.",
  },
  look_state_images: {
    summary: "Pictures of each new look and place condition, edited from the picture in use.",
    about:
      "Draws the new looks and place conditions that **Resolve looks and states** created. A new look is the character's front picture in use, edited into the new outfit and then turned to the other angles; a new condition is the place's picture in use, edited into it, so the face and the room stay the same. Each view of a place is drawn in each condition a scene needs.\n\nEach is made once and shared by every scene that uses it, and the finished pictures are saved as a new version of the character or environment this project pins. **Generate missing** draws only what has no pictures yet; pictures already made stay.",
  },
  // --- Speech ---
  speech_units: {
    summary: "Cuts each scene's narration and dialogue into units, each with an estimated length.",
    about:
      "Each scene's narration and dialogue is cut into units that can each be turned into speech, with an estimated length. Long narration is cut at sentences and clauses; dialogue only when it would not fit one shot. The pace and the limits are in **Settings**, under Speech.\n\nPlanning is plain code: it is instant, costs nothing and uses no model. A scene can be planned once its events are done. **Generate missing** covers every scene whose units are missing or out of date. **Edit** saves units cut by you; planning them again asks first.",
  },
  speech_synthesis: {
    summary: "Speaks each unit, or each scene as one take, in its voice; the real length is measured.",
    about:
      "Each unit is spoken on the remote server in its character's saved voice (or the narrator's), and its real length is measured from the speech. A continuous explainer speaks each scene as one take instead, in the presenter's voice with one delivery, so its pace is even.\n\nWith recorded voice, you record the whole video in one go, or each scene on its own, in the browser or from a file, reading the text word for word. A whole recording is cut into the scenes at your pauses. Any scene can instead be spoken by the speech model in the presenter's voice, and you can switch each scene between its recording and its generated take at any time: both are kept.\n\n**Generate missing speech** speaks only what has no current speech. Earlier speech stays.",
  },
  word_timings: {
    summary: "Times each spoken word in the takes, for the captions and the cuts.",
    about:
      "When a take is made, the words heard in it are matched to the script, and each word gets its start and end. The captions and the cuts between shots follow these times.\n\nA take whose words matched too little is **estimated**: each word gets its share of the take's length, and it cannot be cut on, so record it again or regenerate the take. A take that matched less than expected still uses the words that were heard; check the captions around misheard words. The takes that need a look are listed in the warnings.",
  },
  callout_plan: {
    summary: "Short texts on the picture that keep the viewer watching: a hook, the key idea, a number.",
    about:
      "Callouts are short pieces of text shown on the picture: a hook question, the key idea, the big number. The plan gives the accent colour, and each callout in order with its type, text, colour role, the line it sits on, whether it is on, and any warning. Only the callouts that are on go to the render.\n\n**Regenerate** writes a new version from the script (one paid call). **Edit** saves a version written by you (text, type, colour, on or off). An out-of-date plan cannot be edited until it is regenerated. Earlier versions stay, and you can open any of them. The callout look and the callout graphics are made from the plan.",
  },
  // --- Music ---
  music_bible: {
    summary: "Four musical directions, the one chosen and why, and the rules the later music steps follow.",
    about:
      "The music is planned once, from the saved story. The model writes four directions, chooses one and expands it into the Music Bible: for a story, its themes, arc and restraint; for an explainer, the underscore's shared palette, section arc and restraint. Every later music step follows it.\n\n**Regenerate** writes all three again (three paid calls). **Use this direction\u2026** on another direction writes only the Bible for it (one call). **Edit** saves a version written by you. Earlier versions stay, and you can open any of them.",
  },
  music_themes: {
    summary: "Each theme is recorded as a few candidates; the one in use gets a version for each emotion.",
    about:
      "Each theme of the Music Bible is recorded as a few candidates on the remote server, from a prompt the model writes. The one you or the checks pick is the recording in use, and a version of it is then made for each emotion the story needs.\n\nRecording starts only from these buttons or from a pipeline run. The number of candidates and their length are set in the settings. Earlier recordings stay in the Music lab.",
  },
  sound_effects: {
    summary: "One soft sound for every piece of evidence, made once for the project.",
    about:
      "The project's sound effect plays at every piece of evidence. The model writes the prompt, several takes are recorded and checked, and the first that passes is used. You can use another take, reject one with a note (the model then rewrites the prompt), lock the take in use, or make the sound again.\n\nThe graphics need nothing made here: they sound from the sound kit in the Lab, planned from each graphic's motion. The number of takes and retries is set in the settings.",
  },
  music_plan: {
    summary: "Where the score, ambience, hits and silence go across the whole story.",
    about:
      "The plan is written once for the whole story, then four critics review it in rounds and a reviser improves it, all before any music is made. Each cue says what it is for, where it starts and ends, and how it joins the next.\n\n**Regenerate** writes a new version with the model (several paid calls). **Edit** saves a version written by you. Earlier versions stay, and you can open any of them.",
  },
  music_cues: {
    summary: "Each cue of the plan, detailed against the story and written as prompts for its music model.",
    about:
      "Each cue of the music plan is detailed against the story: the order of its moods, its anchors in seconds, its fades, its mix notes and the hits it asks for. It is then written as several prompts for its music model, with their warnings. A cue that cannot work as planned says so, and a run of the story pipeline revises the plan from those objections.\n\nOnce every cue is detailed, **Audit** has the model read every prompt together against the Music Bible and fix what clashes (one paid call).",
  },
  music_generation: {
    summary: "Each cue and hit, recorded once for every prompt wording; the first take that passes is used.",
    about:
      "Each cue and hit is recorded on the remote server once for every prompt wording. Every take is checked, and the first that passes is used. A take that fails its check is regenerated with a new seed, up to the limit in the settings.\n\nYou can use another take, reject one with a note so its prompt is rewritten, or lock the take in use. Recording starts only from these buttons or from a pipeline run.",
  },
  music_placement: {
    summary: "The exact second of every music take on the finished video, with its fades and joins.",
    about:
      "Every music take in use is placed on the finished video's timeline: where each one starts and stops, its fades, how one cue meets the next, and what was done where nothing fitted. The model places every anchor of the plan on the real moments of the video, in one paid call.\n\nNothing here is edited by hand: **Regenerate** places the music again. Earlier versions stay, and you can open any of them.",
  },
  // --- Shots ---
  shot_plans: {
    summary: "Decides how each scene is seen: its shots, what each shows and the speech it carries.",
    about:
      "Each scene gets a list of shots. A shot names the events it shows, the speech heard while it plays and a target length.\n\nThe plan is built on the measured length of the speech, so every unit of a scene must be spoken first. Shots are asked to stay within the shot lengths set in Settings, and a scene whose timeline has a problem is planned again by itself, a few times at most.\n\n**Generate missing** plans every scene that has no plan or an out-of-date one; plans you wrote are left alone. Each scene can also be regenerated, with or without a note, or edited by hand. Its row shows the timeline, the shots, the evidence the plan shows and the sound bites left to the narrator.",
  },
  shot_definitions: {
    summary: "Describes each planned shot: what is seen, the framing, the action and the sound.",
    about:
      "Each planned shot is described in detail: what is visible, how the characters look, stand and gaze, the framing and the camera, the action, where it starts and ends, and the ambience and sounds. The length and the dialogue come from the timeline, not from the model.\n\nA scene's shots can be defined once its timeline is ready for generation and its looks and states are resolved. **Generate missing** describes every shot that has no definition or an out-of-date one, one model call per shot; shots you wrote are left alone.\n\nOnce every shot of a scene is defined, the scene's continuity is checked (see **Check shot continuity**).",
  },
  shot_continuity: {
    summary: "Checks that each shot starts where the one before it ends, and repairs the cuts that do not.",
    about:
      "Once every shot of a scene is defined, its continuity is checked: where each shot ends must be where the next one starts, and the looks must match.\n\nA cut that does not line up shows between its two shots. The repair sees both shots and changes the one that needs it, a few rounds at most; a cut can also be fixed with **Fix the cut**, or by editing a shot by hand.\n\nThe list opens on the scenes that are not consistent; **All scenes** lists every one. **Check all continuity** checks every scene that can be checked and is not consistent.",
  },
  references: {
    summary: "Chooses the pictures each shot is made from: the characters, their looks and the place.",
    about:
      "Each shot gets the pictures it is generated from: the visible characters, shown from the angles that suit the shot, in the look the scene uses, and the place. The fewest that are enough, never more than nine, and never the narration.\n\nThe language model chooses and says why. When its answer cannot be used, the fixed rule for the shot's framing chooses instead; the setting **How shot references are chosen** can turn the model off, and then choosing costs nothing.\n\nThis is done by itself when a shot is defined. Choices you made are left alone by **Generate missing**.",
  },
  generation_requests: {
    summary: "Works out the exact request each clip is made from, by rule and at no cost.",
    about:
      "For each shot with its references chosen, this works out the request the video model is given: the kind of clip, the number of frames (never shorter than the shot), the size, the reference pictures in order and the speech of the shot's dialogue. Narration is never sent.\n\nIt is done by rule, not by a model, and by itself when a shot's references are chosen.",
  },
  prompts: {
    summary: "Writes the final prompt each shot's clip is made from, one model call per shot.",
    about:
      "The model writes the creative pieces of each prompt: the style, the descriptions of the subjects, the shot and the soundscape. The labels, the lines that say how each picture and speech is used, who does not speak, and the music line (always off) are written by rule.\n\nA shot's prompt is generated by itself when its request is planned. Prompts can be edited by hand or regenerated with a note; **Generate missing** leaves the ones you wrote alone.",
  },
  shot_generation: {
    summary: "Makes each shot's clip on the remote server and keeps every take.",
    about:
      "Each shot's prompt, pictures and dialogue speech are sent to the video model, and the clip is kept as a take of the shot. Shots run side by side when the remote server has room, and each clip takes minutes.\n\nEach press adds a take; the take that finished or was chosen last is the one in use. Every clip gets a technical check (it decodes, has sound, and has the size and frames asked for). For a shot with dialogue, the speech in the clip is transcribed and must match the lines.\n\nA clip that fails either check is made again by itself with another seed, up to the limit in Settings. You can still use a failed clip with **Use anyway**; choosing a take stops the shot's automatic retries. Nothing else starts by itself.",
  },
  // --- Graphics ---
  graphic_theme: {
    summary: "The one look every chart, diagram and text card of this video shares.",
    about:
      "The graphics look sets the colours, the background, how fast things move and the mood that every chart, diagram and text card of the video shares. The model writes it from the Story Bible, one paid call.\n\n**Regenerate** writes a new version; **Regenerate with a note…** tells the model what to change. Earlier versions stay, and you can open any of them from the version list. When the look changes, the graphics drawn with the old one are out of date.",
  },
  callout_graphics: {
    summary: "The look every motion callout shares, and the graphic of each callout.",
    about:
      "A motion explainer draws its callouts as small generated graphics instead of plain text boxes.\n\n- **Callout look**: the one look every callout shares (the panel behind it, the corners, how it enters and how a number stands out), written by the model from the graphics look and the Story Bible.\n- **Callout graphics**: each callout that is turned on gets a component the model writes in that look, with a preview on a grey backdrop. Every callout costs one paid model call. A callout whose component fails for good is drawn as a text box.\n\nWhich callouts there are, and which are on, is decided in **Plan the callouts**.",
  },
  graphic_briefs: {
    summary: "What each graphic shows, the numbers it uses and the words each part appears on.",
    about:
      "Each graphic shot, and each graphic you suggested over some words, gets a brief: what it shows, the numbers it uses and the words each part appears on. The model writes it from the shot's words and the sentences around them, one paid call for each.\n\nA number on a graphic must be said in its words or in the sentences around them, so the graphic never shows a figure the narrator does not say.\n\n**Edit the brief…** changes it by hand. **Regenerate** writes a new version; the graphics of the earlier brief stay and can still be used. The reviewed marks come from **Make the graphics**: a brief whose graphic is reviewed folds to one line, and **To review** shows only the others.",
  },
  graphics: {
    summary: "Each graphic is drawn as code from its brief and the project's theme.",
    about:
      "Each graphic shot, and each graphic you suggested over some words, is made as a component the model writes as code, drawn from its brief and the project's graphics look, with the words on the beats they were spoken at. The clips have no sound: the voice take plays with them.\n\nA graphic can have more than one version, one for each engine. Pick the one the video uses with **Use this**, ask for a new try with **Regenerate** (one paid call), or say what to change with a note.\n\nWhen a graphic looks right, **Mark reviewed**: it folds to one line at the end of its scene and opens again with **Changed since review** if the video it uses changes. **Next to review** goes to the first one left; **To review** hides the reviewed ones.",
  },
  evidence_clips: {
    summary: "Draws the evidence shots that each scene's shot plan places.",
    about:
      "The shot plan places each piece of evidence you accepted as a shot of its own, or leaves it as a card when there is no room. This step draws those shots.\n\nThe list opens on the scenes that show evidence. Each says how many pieces it shows and why any were left out; its shots are in the scene's plan. **All scenes** lists every plan. The notes name the claims that show fewer pieces than they have.",
  },
  footage_clips: {
    summary: "Draws the footage pieces that each scene's shot plan places over the speech.",
    about:
      "Each footage piece you accepted is cut to the words it covers and drawn as a clip over the scene's shots. A shot that footage or a graphic covers completely is not made: its plan marks it **Hidden**.\n\nThe list opens on the scenes with covered shots; **All scenes** lists every plan. The notes say where footage found no room, or was left out or cut short.",
  },
  // --- Render ---
  scene_render: {
    summary: "Each scene rendered on its own, to watch it before the whole video is made.",
    about:
      "A scene render joins the clips of one scene with its narration and music, so the scene can be checked before the whole video is rendered. A scene is rendered from its row in **Generate the clips**; shots without a clip yet get a placeholder, and the music may be placed for now on the planned times.\n\nEach scene shows here with the poster, length and state of its newest render. Press a scene to open it in Generate the clips, where it plays and is rendered again. A scene render is not the final video: Render the video makes that.",
  },
  render: {
    summary: "Joins every shot, the narration and the music into the finished video.",
    about:
      "**Render** trims the clip in use of each shot to its length on the timeline, puts the narration on top (the clips' own sound is lowered under it), mixes in the placed music and ambience, brings the finished sound to the target loudness, and joins everything into one video. Nothing starts by itself.\n\nThe newest render plays here at full width, with a mark where each scene starts, and one notice when something it was made from changed since. The other notes fold above it. Earlier renders are listed under it: press one to watch it on the same stage. An explainer's caption files are in each render's Download menu.",
  },
};
