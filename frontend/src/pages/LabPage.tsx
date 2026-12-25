import { Fragment, useEffect, useState } from "react";
import { Button, Stack, Tabs } from "@mantine/core";
import { Navigate, useLocation, useNavigate, useParams } from "react-router";

import { CharacterLabPanel } from "../components/characterLab/CharacterLabPanel";
import { EnvironmentLabPanel } from "../components/environmentLab/EnvironmentLabPanel";
import { ChatLabPanel } from "../components/lab/ChatLabPanel";
import { GraphicsLabPanel } from "../components/lab/GraphicsLabPanel";
import { ImageLabPanel } from "../components/lab/ImageLabPanel";
import { LabLibraryDrawer, type LibraryActions } from "../components/lab/LabLibraryDrawer";
import { VideoLabPanel } from "../components/lab/VideoLabPanel";
import { MusicLabPanel } from "../components/lab/MusicLabPanel";
import { VoiceLabPanel } from "../components/lab/VoiceLabPanel";
import { SoundKitPanel } from "../components/soundKit/SoundKitPanel";
import { VoicesLibrary } from "../components/voiceLab/VoicesLibrary";
import { DEFAULT_FORM as DEFAULT_GRAPHICS_FORM } from "../components/graphicsLab/graphicsLabView";
import { DEFAULT_EDIT_FORM } from "../components/musicLab/musicEditView";
import { DEFAULT_FORM as DEFAULT_MUSIC_FORM } from "../components/musicLab/musicLabView";
import { DEFAULT_FORM as DEFAULT_IMAGE_FORM } from "../components/imageLab/labView";
import { DEFAULT_FORM as DEFAULT_VIDEO_FORM, stateFromRuns } from "../components/videoLab/videoLabView";
import { DEFAULT_FORM as DEFAULT_VOICE_FORM, stateFromRun } from "../components/voiceLab/voiceLabView";
import { useRememberedForm } from "../components/lab/playground";
import { labTabAddress, rememberTabSearch } from "../components/lab/labTabMemory";
import { usePageTitle } from "../hooks/usePageTitle";
import { DEFAULT_LAB_TAB, LAB_GROUPS, LAB_TABS, isLabTab, labTabLabel, type LabTab } from "../components/lab/labTabs";
import { PageHeader } from "../ui/PageHeader";
import classes from "../components/lab/playground/playground.module.css";

const LAB_INFO = `Everything here is tried by hand and belongs to no project.

- **Libraries** keep what is reused: characters with their looks, environments, the saved voices, and the sound kit of the graphics.
- **Playgrounds** try one kind of model at a time: pictures, clips, speech, music and sound, graphics drawn by code, and a chat with a language model.

The **Media library** holds every picture, voice, speech and clip, and can send one to a playground's form. Each playground remembers its form in this browser, and the open run, sub-tab and filters stay in the address.`;

/**
 * One place for everything that is tried by hand and belongs to no project (§4.16). The tabs are
 * in two groups: Libraries (Characters, Environments, Voices, Sound kit) and Playgrounds (Image, Video,
 * Voice, Music, Graphics, Text).
 *
 * The tab is in the address (`/lab/image`), and so is each tab's state (the open run, the
 * sub-tab, the filters). Switching tabs remembers a tab's address and coming back restores it.
 * Only the visible tab is mounted, so hidden labs make no requests. The playgrounds' forms are
 * kept here, remembered in this browser, so the Media library can fill a form of another tab: a
 * picture becomes a clip's first frame, a speech or a clip is loaded back into its form.
 */
export function LabPage() {
  const { tab } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const [libraryOpen, setLibraryOpen] = useState(false);
  const [imageForm, setImageForm] = useRememberedForm("image", DEFAULT_IMAGE_FORM);
  const [videoForm, setVideoForm] = useRememberedForm("video", DEFAULT_VIDEO_FORM);
  const [voiceForm, setVoiceForm] = useRememberedForm("voice", DEFAULT_VOICE_FORM);
  const [musicForm, setMusicForm] = useRememberedForm("music", DEFAULT_MUSIC_FORM);
  const [musicEditForm, setMusicEditForm] = useRememberedForm("music-edit", DEFAULT_EDIT_FORM);
  const [graphicsForm, setGraphicsForm] = useRememberedForm("graphics", DEFAULT_GRAPHICS_FORM);
  usePageTitle(labTabLabel(tab), "Lab");

  const current = isLabTab(tab) ? tab : null;
  // Each tab's address parameters are remembered, so coming back to it restores them.
  useEffect(() => {
    if (current !== null) {
      rememberTabSearch(current, location.search);
    }
  }, [current, location.search]);

  if (current === null) {
    return <Navigate to={`/lab/${DEFAULT_LAB_TAB}`} replace />;
  }

  function switchTo(target: LabTab) {
    if (target !== current) {
      void navigate(labTabAddress(target));
    }
  }

  /** Shows a tab with the form the library just filled in. */
  function show(target: LabTab) {
    setLibraryOpen(false);
    switchTo(target);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  const actions: LibraryActions = {
    firstFrameForVideo: (item) => {
      // A first frame belongs to the "generate" mode: the reference mode has none.
      setVideoForm((form) => ({
        ...form,
        kind: "generate",
        models: form.kind === "h3_reference" ? DEFAULT_VIDEO_FORM.models : form.models,
        firstFrame: item,
      }));
      show("video");
    },
    loadSpeech: (run) => {
      setVoiceForm(stateFromRun(run));
      show("voice");
    },
    loadClip: (run) => {
      setVideoForm(stateFromRuns([run]));
      show("video");
    },
  };

  return (
    <Stack gap="md">
      <PageHeader
        title="Lab"
        description="Try models by hand and keep libraries. Nothing here belongs to a project."
        info={LAB_INFO}
        actions={
          <Button variant="default" onClick={() => setLibraryOpen(true)}>
            Media library
          </Button>
        }
      />

      {/* Only the visible tab is mounted: a hidden lab makes no requests (§4.16). */}
      <Tabs value={current} onChange={(value) => isLabTab(value ?? undefined) && switchTo(value as LabTab)} keepMounted={false}>
        <Tabs.List>
          {LAB_GROUPS.map((group, index) => (
            <Fragment key={group.value}>
              {index > 0 && <span className={classes.groupGap} aria-hidden />}
              <span className={classes.groupLabel} aria-hidden>
                {group.label}
              </span>
              {LAB_TABS.filter((item) => item.group === group.value).map((item) => (
                <Tabs.Tab key={item.value} value={item.value} aria-label={`${item.label} (${group.label.toLowerCase()})`}>
                  {item.label}
                </Tabs.Tab>
              ))}
            </Fragment>
          ))}
        </Tabs.List>

        <Tabs.Panel value="characters" pt="md">
          <CharacterLabPanel />
        </Tabs.Panel>
        <Tabs.Panel value="environments" pt="md">
          <EnvironmentLabPanel />
        </Tabs.Panel>
        <Tabs.Panel value="voices" pt="md">
          <VoicesLibrary />
        </Tabs.Panel>
        <Tabs.Panel value="sounds" pt="md">
          <SoundKitPanel />
        </Tabs.Panel>
        <Tabs.Panel value="image" pt="md">
          <ImageLabPanel form={imageForm} onFormChange={setImageForm} onUseAsFirstFrame={actions.firstFrameForVideo} />
        </Tabs.Panel>
        <Tabs.Panel value="video" pt="md">
          <VideoLabPanel form={videoForm} onFormChange={setVideoForm} />
        </Tabs.Panel>
        <Tabs.Panel value="voice" pt="md">
          <VoiceLabPanel form={voiceForm} onFormChange={setVoiceForm} />
        </Tabs.Panel>
        <Tabs.Panel value="music" pt="md">
          <MusicLabPanel
            form={musicForm}
            onFormChange={setMusicForm}
            editForm={musicEditForm}
            onEditFormChange={setMusicEditForm}
          />
        </Tabs.Panel>
        <Tabs.Panel value="graphics" pt="md">
          <GraphicsLabPanel form={graphicsForm} onFormChange={setGraphicsForm} />
        </Tabs.Panel>
        <Tabs.Panel value="text" pt="md">
          <ChatLabPanel />
        </Tabs.Panel>
      </Tabs>

      <LabLibraryDrawer opened={libraryOpen} onClose={() => setLibraryOpen(false)} actions={actions} />
    </Stack>
  );
}
