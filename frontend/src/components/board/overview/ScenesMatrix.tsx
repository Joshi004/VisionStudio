import { Fragment, useMemo, useState, type CSSProperties, type KeyboardEvent } from "react";
import { Tooltip, VisuallyHidden } from "@mantine/core";
import { Link } from "react-router";

import type { PipelineBoard } from "../../../api/pipelineBoard";
import type { OverviewCell, OverviewScene } from "../../../api/projectOverview";
import { SectionHeader } from "../../../ui/PageHeader";
import { SkeletonRows } from "../../../ui/Skeletons";
import { STATUS, type StatusKey } from "../../../ui/status";
import { cellStatus, matrixGroups, sceneLabel, sceneStepPath, type MatrixGroup } from "./overviewModel";
import classes from "./overview.module.css";

/** The order of the legend: the statuses a cell can have, most pressing first. */
const LEGEND_ORDER: readonly StatusKey[] = [
  "problem",
  "needs_you",
  "running",
  "out_of_date",
  "ready",
  "waiting",
  "done",
];

type ScenesMatrixProps = {
  projectId: number;
  board: PipelineBoard;
  /** Undefined while the overview answer is first loading. */
  scenes: readonly OverviewScene[] | undefined;
};

/**
 * Where each scene stands (§4.8, B-4): a row per scene and a dot per step that has work in that
 * scene, under its stage. A dot's tooltip says the step, the status and how much is done; a dot
 * opens that step for that scene. The matrix is one stop for Tab: the arrow keys move between
 * the dots, Home and End go to the ends of a row.
 */
export function ScenesMatrix({ projectId, board, scenes }: ScenesMatrixProps) {
  const groups = useMemo(() => (scenes ? matrixGroups(board, scenes) : []), [board, scenes]);
  const columns = useMemo(() => groups.flatMap((group) => group.columns), [groups]);
  const [focus, setFocus] = useState<{ row: number; col: number }>({ row: 0, col: 0 });

  if (scenes === undefined) {
    return (
      <section className={classes.card} aria-label="Scenes">
        <SectionHeader level="card" title="Scenes" />
        <SkeletonRows count={4} />
      </section>
    );
  }
  if (scenes.length === 0 || columns.length === 0) {
    return (
      <section className={classes.card} aria-labelledby="overview-scenes">
        <SectionHeader level="card" title={<span id="overview-scenes">Scenes</span>} />
        <div className={classes.calm}>
          {scenes.length === 0
            ? "The scenes show here once Find the scenes has divided the story."
            : "No scene has work of its own yet."}
        </div>
      </section>
    );
  }

  const used = new Set<StatusKey>(scenes.flatMap((scene) => scene.cells.map((cell) => cellStatus(cell.status))));
  const legend = LEGEND_ORDER.filter((status) => used.has(status));
  const rowCount = scenes.length;
  const row = Math.min(focus.row, rowCount - 1);
  const col = Math.min(focus.col, columns.length - 1);

  function moveFocus(event: KeyboardEvent<HTMLTableElement>) {
    const moves: Record<string, [number, number]> = {
      ArrowLeft: [0, -1],
      ArrowRight: [0, 1],
      ArrowUp: [-1, 0],
      ArrowDown: [1, 0],
    };
    let next: { row: number; col: number } | null = null;
    if (event.key in moves) {
      const [dr, dc] = moves[event.key];
      next = {
        row: Math.max(0, Math.min(rowCount - 1, row + dr)),
        col: Math.max(0, Math.min(columns.length - 1, col + dc)),
      };
    } else if (event.key === "Home") {
      next = { row, col: 0 };
    } else if (event.key === "End") {
      next = { row, col: columns.length - 1 };
    }
    if (next === null) {
      return;
    }
    event.preventDefault();
    setFocus(next);
    const target = event.currentTarget.querySelector<HTMLElement>(
      `[data-cell="${next.row}:${next.col}"]`,
    );
    target?.focus();
  }

  return (
    <section className={classes.card} aria-labelledby="overview-scenes">
      <SectionHeader level="card" title={<span id="overview-scenes">Scenes</span>} count={scenes.length} />
      <div className={classes.matrixScroll}>
        <table className={classes.matrix} onKeyDown={moveFocus} aria-label="Where each scene stands, step by step">
          <thead>
            <tr>
              <th className={classes.sceneCell} scope="col">
                <VisuallyHidden>Scene</VisuallyHidden>
              </th>
              {groups.map((group) => (
                <th key={group.key} colSpan={group.columns.length} scope="colgroup" className={classes.groupHead}>
                  {group.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {scenes.map((scene, rowIndex) => (
              <SceneRow
                key={scene.id}
                projectId={projectId}
                scene={scene}
                rowIndex={rowIndex}
                groups={groups}
                focused={rowIndex === row ? col : null}
                onFocusCell={(colIndex) => setFocus({ row: rowIndex, col: colIndex })}
              />
            ))}
          </tbody>
        </table>
      </div>
      {legend.length > 1 && (
        <div className={classes.legend} aria-hidden>
          {legend.map((status) => (
            <span key={status} className={classes.legendItem}>
              <Dot status={status} />
              {STATUS[status].label}
            </span>
          ))}
          <span className={classes.legendItem}>
            <span className={classes.none} />
            Nothing for this scene
          </span>
        </div>
      )}
    </section>
  );
}

function SceneRow({
  projectId,
  scene,
  rowIndex,
  groups,
  focused,
  onFocusCell,
}: {
  projectId: number;
  scene: OverviewScene;
  rowIndex: number;
  groups: MatrixGroup[];
  /** The column that takes Tab in this row, or null when another row has it. */
  focused: number | null;
  onFocusCell: (col: number) => void;
}) {
  const byKey = new Map(scene.cells.map((cell) => [cell.key, cell]));
  const name = sceneLabel(scene);
  let colIndex = 0;
  return (
    <tr>
      <th scope="row" className={classes.sceneCell}>
        <span className={classes.sceneName} title={name}>
          <span className={classes.sceneIndex}>{scene.index ?? ""}</span>
          <span className={classes.sceneTitle}>{scene.title}</span>
        </span>
      </th>
      {groups.map((group) => (
        <Fragment key={group.key}>
          {group.columns.map((column, inGroup) => {
            const index = colIndex++;
            const cell = byKey.get(column.key);
            return (
              <td key={column.key} className={inGroup === 0 ? classes.groupStart : undefined}>
                <MatrixCell
                  projectId={projectId}
                  sceneId={scene.id}
                  sceneName={name}
                  stepKey={column.key}
                  stepLabel={column.label}
                  cell={cell}
                  address={`${rowIndex}:${index}`}
                  tabbable={focused === index}
                  onFocus={() => onFocusCell(index)}
                />
              </td>
            );
          })}
        </Fragment>
      ))}
    </tr>
  );
}

function MatrixCell({
  projectId,
  sceneId,
  sceneName,
  stepKey,
  stepLabel,
  cell,
  address,
  tabbable,
  onFocus,
}: {
  projectId: number;
  sceneId: string;
  sceneName: string;
  stepKey: string;
  stepLabel: string;
  cell: OverviewCell | undefined;
  address: string;
  tabbable: boolean;
  onFocus: () => void;
}) {
  const status = cell ? cellStatus(cell.status) : null;
  const state =
    cell && status
      ? [
          STATUS[status].label,
          cell.total > 1 && status !== "done" ? `${cell.done} of ${cell.total} done` : null,
        ]
          .filter(Boolean)
          .join(" · ")
      : "Nothing for this scene";
  const label = `${sceneName} · ${stepLabel}: ${state}`;
  return (
    <Tooltip
      label={
        <>
          <div style={{ fontWeight: 600 }}>{stepLabel}</div>
          <div>{state}</div>
          {cell?.reason && <div style={{ opacity: 0.8 }}>{cell.reason}</div>}
        </>
      }
      multiline
      maw={280}
      openDelay={150}
    >
      <Link
        to={sceneStepPath(projectId, stepKey, sceneId)}
        className={classes.cell}
        data-cell={address}
        tabIndex={tabbable ? 0 : -1}
        onFocus={onFocus}
        aria-label={label}
      >
        {status ? <Dot status={status} /> : <span className={classes.none} />}
      </Link>
    </Tooltip>
  );
}

function Dot({ status }: { status: StatusKey }) {
  const spec = STATUS[status];
  // A step that waits for another is drawn hollow, so only work done or wanted fills a dot.
  const tone = status === "waiting" ? "outline" : spec.tone;
  return (
    <span
      className={classes.dot}
      data-tone={tone}
      data-animated={spec.animated || undefined}
      style={{ "--dot-color": `var(--mantine-color-${spec.color}-filled)` } as CSSProperties}
    />
  );
}
