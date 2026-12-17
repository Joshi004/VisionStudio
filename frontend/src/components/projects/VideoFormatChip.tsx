import { Popover, Stack, Text, UnstyledButton } from "@mantine/core";

import { KeyValueList } from "../../ui/KeyValueList";
import { videoFormatText } from "./projectWords";
import classes from "./projectSettings.module.css";

export type VideoFormat = {
  gen_width: number;
  gen_height: number;
  out_width: number;
  out_height: number;
  fps: number;
};

/**
 * The video's format as a chip, "16:9 · 24 fps", with the sizes in its popover (Appendix C.3;
 * it replaces the line "Generation size 1920 x 1088. The final video is…").
 */
export function VideoFormatChip({ format }: { format: VideoFormat }) {
  return (
    <Popover width={300} position="bottom-start" withArrow shadow="md">
      <Popover.Target>
        <UnstyledButton className={classes.formatChip} aria-label={`Video format ${videoFormatText(format)}, show the sizes`}>
          {videoFormatText(format)}
        </UnstyledButton>
      </Popover.Target>
      <Popover.Dropdown>
        <Stack gap="xs">
          <KeyValueList
            labelWidth={130}
            items={[
              { label: "Final video", value: `${format.out_width} × ${format.out_height}` },
              { label: "Generation size", value: `${format.gen_width} × ${format.gen_height}` },
              { label: "Frame rate", value: `${format.fps} fps` },
            ]}
          />
          <Text size="xs" c="dimmed">
            The generation size is what the video model is asked for; the final video is rendered
            at its own size.
          </Text>
        </Stack>
      </Popover.Dropdown>
    </Popover>
  );
}
