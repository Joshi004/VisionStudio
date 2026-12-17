import type { ComponentProps, ReactNode } from "react";
import { Alert, Badge, Button, Group, Text, Tooltip } from "@mantine/core";

import type { Cost } from "../../../ui/cost";
import { CostIcon } from "../../../ui/CostLine";
import { ErrorState } from "../../../ui/ErrorState";
import { ICON_SIZE, Icons } from "../../../ui/icons";
import kit from "../../../ui/kit.module.css";
import { SkeletonRows } from "../../../ui/Skeletons";
import { OutOfDateNotice } from "../../../ui/step";
import { CardSection } from "../../entities/CardSection";
import { PromptHoverCard } from "../PromptHoverCard";

/*
 * Small parts every tab of the shot inspector shares (UX-020): the version badge, the buttons
 * that make a part again (each says why it is disabled), and the notes under a part.
 */

type Version = { version: number; source: "ai" | "manual"; job_id?: number | null };

/** "v3": hovering shows the prompt that made it, or who wrote it. */
export function VersionBadge({ version, codeNote }: { version: Version | null; codeNote?: string }) {
  if (version === null) return null;
  return (
    <PromptHoverCard jobId={version.job_id ?? null} source={version.source} codeNote={codeNote}>
      <Badge variant="light" size="sm" style={{ cursor: "help" }}>
        v{version.version}
      </Badge>
    </PromptHoverCard>
  );
}

type ActionButtonProps = {
  children: ReactNode;
  onClick: () => void;
  /** Why it cannot be pressed now; null when it can. Shown as the tooltip. */
  refusal: string | null;
  cost?: Cost;
  loading?: boolean;
  icon?: ReactNode;
  variant?: "default" | "filled";
};

/** A small button that says why it is disabled, with its cost mark. */
export function ActionButton({ children, onClick, refusal, cost, loading = false, icon, variant = "default" }: ActionButtonProps) {
  const button = (
    <Button
      size="compact-sm"
      variant={variant}
      leftSection={icon}
      rightSection={cost ? <CostIcon cost={cost} size={12} /> : undefined}
      loading={loading}
      disabled={refusal !== null}
      onClick={onClick}
    >
      {children}
    </Button>
  );
  return refusal !== null && !loading ? (
    <Tooltip label={refusal} multiline maw={280}>
      <span className={kit.tooltipWrap}>{button}</span>
    </Tooltip>
  ) : (
    button
  );
}

/** **Generate** or **Regenerate** a part, and **Regenerate with a note…** when it has one. */
export function RegenerateButtons({
  made,
  refusal,
  cost,
  loading,
  onRun,
  onNote,
}: {
  made: boolean;
  refusal: string | null;
  cost?: Cost;
  loading: boolean;
  onRun: () => void;
  /** Only for parts the model writes and that exist. */
  onNote?: () => void;
}) {
  return (
    <>
      <ActionButton
        refusal={refusal}
        cost={cost}
        loading={loading}
        onClick={onRun}
        icon={made ? <Icons.regenerate size={ICON_SIZE.inline} /> : <Icons.generate size={ICON_SIZE.inline} />}
      >
        {made ? "Regenerate" : "Generate"}
      </ActionButton>
      {made && onNote && (
        <ActionButton
          refusal={refusal}
          cost={cost}
          onClick={onNote}
          icon={<Icons.regenerateWithNote size={ICON_SIZE.inline} />}
        >
          With a note…
        </ActionButton>
      )}
    </>
  );
}

/** Why a part is blocked, what changed since it was made, and its last job's failure. */
export function PartNotes({
  blocked,
  outOfDate,
  reasons,
  failure,
  failureTitle,
  extra,
}: {
  blocked: string | null;
  outOfDate: boolean;
  reasons: readonly string[];
  failure: string | null;
  failureTitle: string;
  extra?: readonly string[];
}) {
  return (
    <>
      {blocked !== null && (
        <Text size="xs" c="dimmed">
          {blocked}
        </Text>
      )}
      {outOfDate ? (
        <OutOfDateNotice size="item" reasons={reasons} />
      ) : (
        reasons.map((text, index) => (
          <Text key={`${index}:${text}`} size="xs" c="orange">
            {text}
          </Text>
        ))
      )}
      {(extra ?? []).map((text, index) => (
        <Text key={`extra:${index}:${text}`} size="xs" c="dimmed">
          {text}
        </Text>
      ))}
      {failure !== null && (
        <Alert color="red" p="xs" title={failureTitle}>
          {failure}
        </Alert>
      )}
    </>
  );
}

type QueryState = { isLoading: boolean; isError: boolean; error: unknown; refetch: () => unknown; isRefetching: boolean };

/** A tab whose part was not found: the list loading or failing, else the words given. */
export function PartMissing({ query, what, children }: { query: QueryState; what: string; children: ReactNode }) {
  if (query.isLoading) return <SkeletonRows count={4} />;
  if (query.isError) {
    return (
      <ErrorState
        size="sm"
        title={`Could not load ${what}`}
        error={query.error}
        onRetry={() => void query.refetch()}
        retrying={query.isRefetching}
      />
    );
  }
  return <>{children}</>;
}

/**
 * A part of the shot with its status: the inspector is narrow, so the part's buttons sit on
 * their own row under the heading rather than beside it.
 */
export function PartSection({ actions, children, ...section }: ComponentProps<typeof CardSection>) {
  return (
    <CardSection {...section}>
      {actions && (
        <Group gap="xs" wrap="wrap">
          {actions}
        </Group>
      )}
      {children}
    </CardSection>
  );
}
