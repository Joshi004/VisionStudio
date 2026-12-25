import { Tooltip } from "@mantine/core";

import { ICON_SIZE } from "../../ui/icons";
import { StatusIcon } from "../../ui/StatusBadge";
import type { Aspect } from "./entityData";
import classes from "./entities.module.css";

/** Where each part of a character or place stands, in one line: "✓ Link  ✓ Definition  ↻ Pictures". */
export function AspectLine({ aspects }: { aspects: readonly Aspect[] }) {
  return (
    <div className={classes.aspects}>
      {aspects.map((aspect) => (
        <Tooltip key={aspect.label} label={`${aspect.label}: ${aspect.detail}`} withArrow>
          <span className={classes.aspect} tabIndex={0}>
            <StatusIcon status={aspect.status} size={ICON_SIZE.inline} />
            {aspect.label}
          </span>
        </Tooltip>
      ))}
    </div>
  );
}
