import { SegmentedControl } from "@mantine/core";

type GraphicsSoundsSwitchProps = {
  /** The sound preview's video, or null while the graphic has none. */
  soundsUrl: string | null;
  withSounds: boolean;
  onChange: (withSounds: boolean) => void;
};

/**
 * Plain or **With sounds** (SND-006): which video of a generated graphic its card plays. The
 * sound preview is the same picture with the planned sounds; the card showing it is the one heard.
 */
export function GraphicsSoundsSwitch({ soundsUrl, withSounds, onChange }: GraphicsSoundsSwitchProps) {
  return (
    <SegmentedControl
      size="xs"
      value={withSounds && soundsUrl !== null ? "sounds" : "plain"}
      onChange={(value) => onChange(value === "sounds")}
      data={[
        { label: "Plain", value: "plain" },
        { label: "With sounds", value: "sounds", disabled: soundsUrl === null },
      ]}
      title={
        soundsUrl === null
          ? "No sound preview yet: it is made when the graphic's motion events are found."
          : "Plays the video with the sounds planned from its motion events."
      }
    />
  );
}
