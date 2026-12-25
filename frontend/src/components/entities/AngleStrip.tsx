import { Group, Loader, SimpleGrid, Stack, Text } from "@mantine/core";

import type { Angle, CharacterReference } from "../../api/characterLab";
import { CostIcon } from "../../ui/CostLine";
import { IconAction } from "../../ui/IconAction";
import { Icons } from "../../ui/icons";
import { ImageThumb } from "../../ui/media";
import { ANGLE_LABELS, ANGLES, referencePicture } from "../characterLab/characterLabView";
import { ANGLE_COST, angleGallery } from "./pictures";
import classes from "./entities.module.css";

type AngleStripProps = {
  references: readonly CharacterReference[];
  name: string;
  /** Small pictures under a row, or the inspector's larger ones. */
  size?: "compact" | "full";
  /** Regenerates one angle (not the front, which the others are made from). */
  onRedo?: (angle: Angle) => void;
  redoingAngle?: Angle | null;
  /** What is shown while an angle has no picture yet. */
  pending?: boolean;
};

/**
 * The five angles of a character's look, whole on the stage (never cropped), each opening the
 * Lightbox, which steps through all five. The front is the master the others are drawn from.
 */
export function AngleStrip({ references, name, size = "full", onRedo, redoingAngle = null, pending = false }: AngleStripProps) {
  const byAngle = new Map(references.map((reference) => [reference.angle, reference]));
  const gallery = angleGallery(references, name);
  const compact = size === "compact";

  return (
    <SimpleGrid cols={5} spacing={compact ? 6 : "xs"} maw={compact ? 360 : undefined}>
      {ANGLES.map((angle) => {
        const reference = byAngle.get(angle);
        const src = reference ? referencePicture(reference) : null;
        const index = src ? gallery.findIndex((item) => item.src === src) : -1;
        return (
          <Stack key={angle} gap={4} align="stretch">
            {src ? (
              <ImageThumb
                src={src}
                alt={`${name}, ${ANGLE_LABELS[angle].toLowerCase()}`}
                ratio="2:3"
                gallery={gallery}
                galleryIndex={Math.max(index, 0)}
              />
            ) : (
              <EmptyAngle pending={pending} />
            )}
            <Group gap={2} justify="space-between" wrap="nowrap" mih={22}>
              <Text
                size="xs"
                c="dimmed"
                truncate
                title={angle === "front" ? "The master picture: the other angles are drawn from it" : ANGLE_LABELS[angle]}
                fw={angle === "front" && !compact ? 600 : undefined}
              >
                {ANGLE_LABELS[angle]}
              </Text>
              {onRedo !== undefined &&
                angle !== "front" &&
                src !== null && (
                  <IconAction
                    icon={Icons.regenerate}
                    label={`Regenerate the ${ANGLE_LABELS[angle].toLowerCase()} view`}
                    tooltip={
                      <Group gap={6} wrap="nowrap">
                        <span>Regenerate this angle</span>
                        <CostIcon cost={ANGLE_COST} size={12} />
                      </Group>
                    }
                    size="sm"
                    loading={redoingAngle === angle}
                    onClick={() => onRedo(angle)}
                  />
                )}
            </Group>
          </Stack>
        );
      })}
    </SimpleGrid>
  );
}

function EmptyAngle({ pending }: { pending: boolean }) {
  return (
    <div className={classes.emptyPicture} data-shape="portrait" aria-hidden>
      {pending ? <Loader size="xs" /> : <Icons.empty size={16} />}
    </div>
  );
}
