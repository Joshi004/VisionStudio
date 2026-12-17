import type { MouseEvent, ReactNode, Ref } from "react";
import { Alert, Badge, Loader, Menu, Tooltip, UnstyledButton } from "@mantine/core";

import { IconAction } from "./IconAction";
import { Icons, ICON_SIZE, type AppIcon } from "./icons";
import { ImageThumb } from "./media/ImageThumb";
import type { LightboxItem } from "./media/Lightbox";
import type { MediaRatio } from "./media/ratio";
import { SelectionCheckbox } from "./selection/SelectableRow";
import { selectableRowProps } from "./selection/selectableRowProps";
import type { SelectionKey, SelectionOf } from "./selection/useSelection";
import { StatusBadge } from "./StatusBadge";
import type { StatusKey } from "./status";
import classes from "./entityRow.module.css";

/** The shape of a row's picture: a character stands (2:3), a place is wide (16:9). */
export type EntityShape = "portrait" | "landscape" | "square";

const RATIO: Record<EntityShape, MediaRatio> = { portrait: "2:3", landscape: "16:9", square: "1:1" };

export type EntityPicture = {
  src: string;
  alt: string;
  /** The pictures the Lightbox steps through (every angle), and this one's place in them. */
  gallery?: readonly LightboxItem[];
  galleryIndex?: number;
};

export type EntityRowProps<K extends SelectionKey> = {
  /** The item's name; a button that opens it when `onOpen` is given. */
  title: ReactNode;
  /** A short muted tag after the name, such as its id in the story. */
  subtitle?: ReactNode;
  /** The leading picture, shown whole; without one, a placeholder of the same shape. */
  picture?: EntityPicture | null;
  shape?: EntityShape;
  /** The placeholder's icon when there is no picture. */
  placeholderIcon?: AppIcon;
  /** Leave the picture column out (a list without pictures). */
  noPicture?: boolean;
  status?: StatusKey;
  /** The badge's own words instead of the status's label. */
  statusLabel?: string;
  /** The status's tooltip: why, or how far. */
  statusDetail?: string;
  /** The version the project uses ("v9"), with what the number means in its tooltip. */
  version?: number | null;
  versionHint?: string;
  /** More badges after the status (from the library, made from…). */
  badges?: ReactNode;
  /** One or two lines of description. */
  description?: ReactNode;
  /** While it is being made: what is happening now, with a spinner. */
  progress?: string | null;
  /** Why it cannot be made now, or another short note. */
  note?: ReactNode;
  /** Why it is out of date: the first reason, the others in a tooltip. */
  reasons?: readonly string[];
  /** The last failure, as one compact red alert. */
  failure?: { title: string; message: string } | null;
  /** The row's buttons, at the right. */
  actions?: ReactNode;
  /** The rest, as `Menu.Item`s behind ⋯. */
  more?: ReactNode;
  /** Makes the row selectable: its checkbox shows on hover and once anything is selected. */
  selection?: { selection: SelectionOf<K>; itemKey: K; label: string };
  /** Opens the item (in the inspector). The row's click and its name both open it. */
  onOpen?: () => void;
  /** The item the inspector shows now. */
  active?: boolean;
  /** The row the keyboard is on (J/K). */
  focused?: boolean;
  /** What hangs under the row, aligned with the text: an angle strip, a list of views. */
  children?: ReactNode;
  ref?: Ref<HTMLDivElement>;
};

/** Clicks on these keep their own meaning: they never open the row. */
const OWN_CLICK = "button, a[href], input, textarea, select, label, [role='menuitem'], [data-selection-check]";

/**
 * One character, place, look or state in a list (UX-025): its picture (whole, with the
 * Lightbox), name, status, version, badges and description; how far it has got, why it cannot
 * run, why it is out of date and its last failure; its buttons and ⋯ at the right. The six
 * lists of the character and environment steps all use it, so they read the same way.
 *
 * A click on the row (outside its buttons) or on its name opens the item; ⌘-click and
 * Shift-click select, as everywhere (§4.10).
 */
export function EntityRow<K extends SelectionKey>({
  title,
  subtitle,
  picture,
  shape = "portrait",
  placeholderIcon,
  noPicture = false,
  status,
  statusLabel,
  statusDetail,
  version,
  versionHint,
  badges,
  description,
  progress,
  note,
  reasons,
  failure,
  actions,
  more,
  selection,
  onOpen,
  active,
  focused,
  children,
  ref,
}: EntityRowProps<K>) {
  const rowProps = selection
    ? selectableRowProps(selection.selection, selection.itemKey, { focused, className: classes.row })
    : { className: classes.row, "data-focused": focused || undefined };
  const PlaceholderIcon = placeholderIcon ?? Icons.empty;
  const shownReasons = reasons ?? [];

  function openOnClick(event: MouseEvent<HTMLDivElement>) {
    if (!onOpen || event.defaultPrevented) {
      return;
    }
    if ((event.target as HTMLElement).closest(OWN_CLICK)) {
      return;
    }
    // Selecting text in the row is not a click.
    if (window.getSelection()?.toString()) {
      return;
    }
    onOpen();
  }

  return (
    <div
      ref={ref}
      {...rowProps}
      data-opens={onOpen ? true : undefined}
      data-active={active || undefined}
      role="listitem"
      onClick={openOnClick}
    >
      <div className={classes.checkCell}>
        {selection && (
          <SelectionCheckbox selection={selection.selection} itemKey={selection.itemKey} label={selection.label} />
        )}
      </div>

      {noPicture ? (
        <span />
      ) : (
        <div className={classes.picture} data-shape={shape}>
          {picture ? (
            <ImageThumb
              src={picture.src}
              alt={picture.alt}
              ratio={RATIO[shape]}
              gallery={picture.gallery}
              galleryIndex={picture.galleryIndex}
            />
          ) : (
            <div className={classes.placeholder} data-shape={shape} aria-hidden>
              <PlaceholderIcon size={ICON_SIZE.button} />
            </div>
          )}
        </div>
      )}

      <div className={classes.body}>
        <div className={classes.headLine}>
          {onOpen ? (
            <UnstyledButton className={classes.title} onClick={onOpen}>
              {title}
            </UnstyledButton>
          ) : (
            <span className={classes.title}>{title}</span>
          )}
          {subtitle !== undefined && subtitle !== null && <span className={classes.subtitle}>{subtitle}</span>}
          {status && <StatusBadge status={status} label={statusLabel} detail={statusDetail} />}
          {version !== undefined && version !== null && (
            <Tooltip label={versionHint ?? "The version this project uses"} withArrow disabled={versionHint === ""}>
              <Badge variant="light" color="gray" style={{ textTransform: "none" }}>
                v{version}
              </Badge>
            </Tooltip>
          )}
          {badges}
        </div>
        {description !== undefined && description !== null && description !== "" && (
          <div className={classes.description}>{description}</div>
        )}
        {progress && (
          <div className={classes.line}>
            <Loader size={12} />
            <span className={classes.lineText}>{progress}</span>
          </div>
        )}
        {note !== undefined && note !== null && note !== "" && (
          <div className={classes.line}>
            <Icons.info size={ICON_SIZE.inline} />
            <span className={classes.lineText}>{note}</span>
          </div>
        )}
        {shownReasons.length > 0 && (
          <div className={classes.line}>
            <Icons.outOfDate size={ICON_SIZE.inline} />
            <span className={classes.lineText}>
              {shownReasons[0]}
              {shownReasons.length > 1 && (
                <>
                  {" "}
                  <Tooltip
                    multiline
                    w={360}
                    withArrow
                    label={shownReasons.slice(1).map((reason, index) => (
                      <div key={index}>{reason}</div>
                    ))}
                  >
                    <span className={classes.more} tabIndex={0}>
                      and {shownReasons.length - 1} more
                    </span>
                  </Tooltip>
                </>
              )}
            </span>
          </div>
        )}
        {failure && (
          <Alert color="red" variant="light" p="xs" title={failure.title} icon={<Icons.failed size={ICON_SIZE.button} />}>
            {failure.message}
          </Alert>
        )}
      </div>

      <div className={classes.actions}>
        {actions}
        {more && (
          <Menu position="bottom-end" shadow="md" withinPortal>
            <Menu.Target>
              <IconAction icon={Icons.moreActions} label="More actions" size="md" />
            </Menu.Target>
            <Menu.Dropdown>{more}</Menu.Dropdown>
          </Menu>
        )}
      </div>

      {children !== undefined && children !== null && children !== false && <div className={classes.extra}>{children}</div>}
    </div>
  );
}

export type EntityListProps = {
  children: ReactNode;
  /** For `useListKeyboard`. */
  ref?: Ref<HTMLDivElement>;
  "aria-label"?: string;
};

/** The frame of a list of `EntityRow`s: one border, rows divided by lines. */
export function EntityList({ children, ref, ...rest }: EntityListProps) {
  return (
    <div ref={ref} className={classes.list} role="list" aria-label={rest["aria-label"]}>
      {children}
    </div>
  );
}
