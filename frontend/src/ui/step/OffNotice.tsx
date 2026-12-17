import type { ReactNode } from "react";
import { Button } from "@mantine/core";
import { Link } from "react-router";

import { EmptyState } from "../EmptyState";
import { Icons } from "../icons";

export type OffNoticeProps = {
  /** What is off, as the subject of the sentence: "Music", "Sound effects", "Graphics". */
  what: string;
  /** Say "are off" rather than "is off" ("Sound effects are off"). */
  plural?: boolean;
  /** Where it is turned on: the project's settings page. Without it no button is drawn. */
  settingsTo?: string;
  /** What turning it on lets this step do, after "Turn it on in the project settings": "to plan it". */
  purpose?: string;
  /** Replaces the second line entirely, for a step that is off for another reason. */
  description?: ReactNode;
  /** `md` where the step's content would be (default), `sm` inside a section. */
  size?: "sm" | "md";
};

/**
 * The one "switched off" notice (§4.9, UX-015): the step has nothing to do because the project
 * is made without it. It says so once, with the way to turn it on, in place of the step's
 * content. It replaces the copies each music and graphics panel had.
 */
export function OffNotice({
  what,
  plural = false,
  settingsTo,
  purpose,
  description,
  size = "md",
}: OffNoticeProps) {
  const pronoun = plural ? "them" : "it";
  return (
    <EmptyState
      icon={Icons.off}
      size={size}
      title={`${what} ${plural ? "are" : "is"} off for this project`}
      description={
        description ??
        `This step is skipped. Turn ${pronoun} on in the project settings${purpose ? ` ${purpose}` : ""}.`
      }
      action={
        settingsTo !== undefined ? (
          <Button
            component={Link}
            to={settingsTo}
            variant="default"
            size="xs"
            leftSection={<Icons.settings size={14} />}
          >
            Project settings
          </Button>
        ) : undefined
      }
    />
  );
}
