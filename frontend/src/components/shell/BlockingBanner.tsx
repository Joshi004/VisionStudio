import { useEffect, useState } from "react";
import { Button, Text } from "@mantine/core";
import { Link } from "react-router";

import { IconAction } from "../../ui/IconAction";
import { ICON_SIZE, Icons } from "../../ui/icons";
import type { Blocker } from "./systemStatus";
import classes from "./shell.module.css";

const DISMISSED_KEY = "visionaistd.dismissedBlocker";

function readDismissed(): string | null {
  try {
    return sessionStorage.getItem(DISMISSED_KEY);
  } catch {
    return null;
  }
}

function writeDismissed(signature: string | null) {
  try {
    if (signature === null) {
      sessionStorage.removeItem(DISMISSED_KEY);
    } else {
      sessionStorage.setItem(DISMISSED_KEY, signature);
    }
  } catch {
    // Without storage the banner is dismissed for this page view only.
  }
}

export type BlockingBannerViewProps = {
  blocker: Blocker;
  /** How many other states block work too (they are in the status popover). */
  others?: number;
  onDetails: () => void;
  onRetry?: () => void;
  retrying?: boolean;
  onDismiss: () => void;
};

/** The banner itself: one line, Details, the action and a close button. Also on /dev/ui. */
export function BlockingBannerView({ blocker, others = 0, onDetails, onRetry, retrying, onDismiss }: BlockingBannerViewProps) {
  const action = blocker.action;
  return (
    <div className={classes.banner} role="alert">
      <span className={classes.bannerIcon}>
        <Icons.problem size={ICON_SIZE.button} aria-hidden />
      </span>
      <Text size="sm" className={classes.bannerText} title={`${blocker.title}. ${blocker.message}`}>
        <span className={classes.bannerTitle}>{blocker.title}.</span>{" "}
        <span className={classes.bannerMessage}>
          {blocker.message}
          {others > 0 && ` And ${others} more.`}
        </span>
      </Text>
      <div className={classes.bannerActions}>
        <Button variant="subtle" color="gray" size="xs" onClick={onDetails}>
          Details
        </Button>
        {action && "retry" in action && onRetry && (
          <Button variant="default" size="xs" onClick={onRetry} loading={retrying} leftSection={<Icons.retry size={ICON_SIZE.inline} />}>
            {action.label}
          </Button>
        )}
        {action && "to" in action && (
          <Button variant="default" size="xs" component={Link} to={action.to}>
            {action.label}
          </Button>
        )}
        <IconAction icon={Icons.close} label="Dismiss until this changes" size="md" onClick={onDismiss} />
      </div>
    </div>
  );
}

export type BlockingBannerProps = {
  blockers: Blocker[];
  onDetails: () => void;
  onRetry: () => void;
  retrying: boolean;
  /** Every status read has answered (or failed): "nothing blocks" is known, not just not loaded yet. */
  settled: boolean;
};

/**
 * The one banner of the shell (§4.4): shown only while work is blocked (the backend does not
 * answer or has a problem, the remote server does not answer, or remote server jobs wait for the
 * API to be approved). Dismissed, it stays away in this tab until the state changes.
 */
export function BlockingBanner({ blockers, onDetails, onRetry, retrying, settled }: BlockingBannerProps) {
  const [dismissed, setDismissed] = useState<string | null>(readDismissed);
  const blocker = blockers[0];
  const signature = blocker?.signature ?? null;

  // Once nothing blocks, a later block shows again even if it looks the same.
  const cleared = settled && signature === null;
  if (cleared && dismissed !== null) {
    setDismissed(null);
  }
  useEffect(() => {
    if (cleared && readDismissed() !== null) {
      writeDismissed(null);
    }
  }, [cleared]);

  if (!blocker || dismissed === signature) {
    return null;
  }
  return (
    <BlockingBannerView
      blocker={blocker}
      others={blockers.length - 1}
      onDetails={onDetails}
      onRetry={onRetry}
      retrying={retrying}
      onDismiss={() => {
        writeDismissed(blocker.signature);
        setDismissed(blocker.signature);
      }}
    />
  );
}
