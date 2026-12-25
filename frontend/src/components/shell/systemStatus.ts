import type { GpuStatus } from "../../api/gpu";
import type { HealthResponse } from "../../api/health";
import { capitalise } from "../../format";
import type { StatusKey } from "../../ui/status";

/**
 * What the top bar's status dot and its popover say (UI/UX revamp §4.4), worked out from the two
 * status reads the app already polls: `GET /api/health` (backend, database, files folder, FFmpeg,
 * snapshots) and `GET /api/gpu/status` (remote server and its API, stored state only). Pure, so
 * the gallery can draw every state from made-up answers.
 */

/** The dictionary keys a check can have (§4.11): fine, a caveat, a block, switched off, unknown. */
export type CheckStatus = Extract<StatusKey, "done" | "warning" | "problem" | "off" | "not_started">;

export type CheckKey =
  | "backend"
  | "database"
  | "files"
  | "ffmpeg"
  | "snapshots"
  | "remoteServer"
  | "contract";

export type FixLink = { label: string; to: string };

export type SystemCheck = {
  key: CheckKey;
  /** What is checked: "Files folder". */
  name: string;
  status: CheckStatus;
  /** Its state in a few words: "OK", "Not answering". */
  summary: string;
  /** One more line when it helps: the error, the version, what happens meanwhile. */
  detail?: string | null;
  /** A time to show relative to now: "checked 5 min ago". */
  time?: { at: string; prefix: string } | null;
  /** Where to fix it or look closer. */
  fix?: FixLink | null;
};

/** Work is blocked: the one-line banner under the top bar. */
export type Blocker = {
  /** Stable while the state is the same: a dismissed banner comes back when it changes. */
  signature: string;
  title: string;
  message: string;
  /** The action next to Details: a link, or asking the backend again. */
  action?: FixLink | { label: string; retry: true } | null;
};

export type BackendState =
  /** No answer yet. */
  | "loading"
  /** The last check answered. */
  | "answering"
  /** The last check failed; `health` is the last answer that came, if any. */
  | "not_responding";

export type SystemInput = {
  backend: BackendState;
  health?: HealthResponse | null;
  gpu?: GpuStatus | null;
  /** The remote server status could not be loaded (the backend answers otherwise). */
  gpuError?: boolean;
};

export type SystemSummary = {
  /** The dot: the worst check, or `loading` before the first answer. */
  overall: CheckStatus | "loading";
  checks: SystemCheck[];
  /** Every state that blocks work, the most important first. The banner shows the first. */
  blockers: Blocker[];
};

/** The Settings tabs the checks link to (`/settings?tab=`). */
export const REMOTE_SERVER_SETTINGS = "/settings?tab=Remote+server";
export const BACKUPS_SETTINGS = "/settings?tab=Backups";

/** The System page (UX-027) and its sections: the connection test and the API approval. */
export const SYSTEM_PAGE = "/system";
export const SYSTEM_REMOTE_SERVER = "/system#remote-server";
export const SYSTEM_REMOTE_SERVER_API = "/system#remote-server-api";

const SEVERITY: Record<CheckStatus, number> = {
  problem: 3,
  warning: 2,
  done: 1,
  off: 0,
  not_started: 0,
};

function plural(count: number, one: string, many: string): string {
  return `${count} ${count === 1 ? one : many}`;
}

function healthChecks(health: HealthResponse): SystemCheck[] {
  const { database, files, ffmpeg, ffprobe, snapshots } = health;
  const databaseProblems: string[] = [];
  if (database.journal_mode !== null && database.journal_mode !== undefined && database.journal_mode !== "wal") {
    databaseProblems.push(`the journal mode is ${database.journal_mode}, not WAL`);
  }
  if (database.foreign_keys === 0) {
    databaseProblems.push("foreign keys are off");
  }
  if (database.ok === false && database.revision == null) {
    databaseProblems.push("no migration has run");
  }

  let ffmpegCheck: SystemCheck;
  if (ffmpeg.ok && ffprobe.ok) {
    ffmpegCheck = {
      key: "ffmpeg",
      name: "FFmpeg",
      status: "done",
      summary: "OK",
      detail: ffmpeg.version ? `Version ${ffmpeg.version}` : null,
    };
  } else {
    const missing = [!ffmpeg.ok && "FFmpeg", !ffprobe.ok && "ffprobe"].filter(Boolean).join(" and ");
    ffmpegCheck = {
      key: "ffmpeg",
      name: "FFmpeg",
      status: "problem",
      summary: `${missing} not found`,
      detail: "Pictures, sound and video cannot be read or made until it is installed in the backend.",
    };
  }

  let snapshotCheck: SystemCheck;
  if (!snapshots.enabled) {
    snapshotCheck = {
      key: "snapshots",
      name: "Database snapshot",
      status: "off",
      summary: "Off",
      fix: { label: "Backups", to: BACKUPS_SETTINGS },
    };
  } else if (snapshots.stale) {
    snapshotCheck = {
      key: "snapshots",
      name: "Database snapshot",
      status: "warning",
      summary: snapshots.last_made_at ? "Over 3 days old" : "None yet",
      time: snapshots.last_made_at ? { at: snapshots.last_made_at, prefix: "made" } : null,
      fix: { label: "Backups", to: BACKUPS_SETTINGS },
    };
  } else {
    snapshotCheck = {
      key: "snapshots",
      name: "Database snapshot",
      status: "done",
      summary: "OK",
      time: snapshots.last_made_at ? { at: snapshots.last_made_at, prefix: "made" } : null,
      fix: { label: "Backups", to: BACKUPS_SETTINGS },
    };
  }

  return [
    database.ok
      ? { key: "database", name: "Database", status: "done", summary: "OK" }
      : {
          key: "database",
          name: "Database",
          status: "problem",
          summary: "Not usable",
          detail: databaseProblems.length > 0 ? `${capitalise(databaseProblems.join("; "))}.` : "It could not be read.",
        },
    files.ok
      ? {
          key: "files",
          name: "Files folder",
          status: "done",
          summary: "OK",
          detail: files.separate ? "A folder of its own on this computer" : "Inside the Docker volume",
        }
      : {
          key: "files",
          name: "Files folder",
          status: "problem",
          summary: "Not usable",
          detail: files.problem ?? "It cannot be written.",
        },
    ffmpegCheck,
    snapshotCheck,
  ];
}

function remoteServerCheck(gpu: GpuStatus): SystemCheck {
  const { server } = gpu;
  const time = server.checked_at ? { at: server.checked_at, prefix: "checked" } : null;
  const fix = { label: "Test", to: SYSTEM_REMOTE_SERVER };
  switch (server.state) {
    case "reachable":
      return { key: "remoteServer", name: "Remote server", status: "done", summary: "Answering", time, fix };
    case "busy":
      return {
        key: "remoteServer",
        name: "Remote server",
        status: "warning",
        summary: "Busy",
        detail: "Slow to answer, not down. Jobs keep going.",
        time,
        fix,
      };
    case "unreachable":
      return {
        key: "remoteServer",
        name: "Remote server",
        status: "problem",
        summary: "Not answering",
        detail: [server.called_url, server.error ?? "No answer."].filter(Boolean).join(": "),
        time,
        fix,
      };
    default:
      return {
        key: "remoteServer",
        name: "Remote server",
        status: "not_started",
        summary: "Not tested yet",
        fix,
      };
  }
}

function contractCheck(gpu: GpuStatus): SystemCheck {
  const { contract, waiting_jobs: waiting } = gpu;
  const time = contract.checked_at ? { at: contract.checked_at, prefix: "checked" } : null;
  const fix = { label: "Review", to: SYSTEM_REMOTE_SERVER_API };
  const waitingLine = waiting > 0 ? `${plural(waiting, "job waits", "jobs wait")} for it.` : null;
  switch (contract.state) {
    case "ok":
      return { key: "contract", name: "Remote server API", status: "done", summary: "Approved", time, fix };
    case "changed":
      return {
        key: "contract",
        name: "Remote server API",
        status: waiting > 0 ? "problem" : "warning",
        summary: "Changed",
        detail: [contract.message, waitingLine ?? "New remote server jobs wait until you approve the change."]
          .filter(Boolean)
          .join(" "),
        time,
        fix,
      };
    case "not_approved":
      return {
        key: "contract",
        name: "Remote server API",
        status: waiting > 0 ? "problem" : "warning",
        summary: "Not approved yet",
        detail: waitingLine ?? "Remote server jobs cannot start until you approve it.",
        fix,
      };
    case "unreachable":
      return {
        key: "contract",
        name: "Remote server API",
        status: waiting > 0 ? "problem" : "warning",
        summary: "Could not be checked",
        detail: [contract.message, waitingLine].filter(Boolean).join(" "),
        time,
        fix,
      };
    default:
      return {
        key: "contract",
        name: "Remote server API",
        status: waiting > 0 ? "problem" : "not_started",
        summary: "Not checked yet",
        detail: waitingLine,
        fix,
      };
  }
}

function blockersOf(input: SystemInput, checks: SystemCheck[]): Blocker[] {
  const blockers: Blocker[] = [];
  if (input.backend === "not_responding") {
    blockers.push({
      signature: "backend-not-responding",
      title: "The backend is not responding",
      message: "Nothing can be loaded or saved until it answers. The app keeps asking.",
      action: { label: "Retry", retry: true },
    });
    // What else the backend said is old news: only this one blocks now.
    return blockers;
  }

  const inLine: Partial<Record<CheckKey, string>> = {
    database: "the database",
    files: "the files folder",
    ffmpeg: "FFmpeg",
  };
  const broken = checks.filter((check) => check.status === "problem" && inLine[check.key] !== undefined);
  if (broken.length > 0) {
    blockers.push({
      signature: `backend-degraded:${broken.map((check) => check.key).join(",")}`,
      title: `The backend has a problem with ${broken.map((check) => inLine[check.key]).join(", ")}`,
      message: broken[0].detail ?? "Saving and making media may fail until it is fixed.",
    });
  }

  const gpu = input.gpu;
  if (gpu?.server.state === "unreachable") {
    blockers.push({
      signature: "remote-server-unreachable",
      title: "The remote server is not answering",
      message: "Jobs that need it wait until it answers.",
      action: { label: "Open System", to: SYSTEM_REMOTE_SERVER },
    });
  }
  if (gpu && gpu.waiting_jobs > 0 && gpu.contract.state !== "ok") {
    const waiting = plural(gpu.waiting_jobs, "remote server job waits", "remote server jobs wait");
    const titles: Record<GpuStatus["contract"]["state"], string> = {
      ok: "",
      changed: "The remote server API changed",
      not_approved: "The remote server API is not approved yet",
      unreachable: "The remote server API could not be checked",
      unknown: "The remote server API has not been checked",
    };
    blockers.push({
      signature: `contract:${gpu.contract.state}`,
      title: titles[gpu.contract.state],
      message:
        gpu.contract.state === "changed" || gpu.contract.state === "not_approved"
          ? `${waiting} until you review and approve it.`
          : `${waiting} until it is checked and approved.`,
      action: { label: "Review the API", to: SYSTEM_REMOTE_SERVER_API },
    });
  }
  return blockers;
}

/** Every check, the dot's colour and what blocks work, from the latest status answers. */
export function summarizeSystem(input: SystemInput): SystemSummary {
  const checks: SystemCheck[] = [];

  if (input.backend === "loading") {
    checks.push({ key: "backend", name: "Backend", status: "not_started", summary: "Checking…" });
  } else if (input.backend === "not_responding") {
    checks.push({
      key: "backend",
      name: "Backend",
      status: "problem",
      summary: "Not responding",
      detail: input.health ? "The rows below are its last known status." : "It has not answered since the page opened.",
    });
  } else {
    checks.push({ key: "backend", name: "Backend", status: "done", summary: "Answering" });
  }

  if (input.health) {
    checks.push(...healthChecks(input.health));
  }

  if (input.gpu) {
    checks.push(remoteServerCheck(input.gpu), contractCheck(input.gpu));
  } else if (input.gpuError && input.backend === "answering") {
    checks.push({
      key: "remoteServer",
      name: "Remote server",
      status: "not_started",
      summary: "Status could not be loaded",
      fix: { label: "Test", to: SYSTEM_REMOTE_SERVER },
    });
  }

  const blockers = blockersOf(input, checks);
  let overall: SystemSummary["overall"] = "loading";
  if (input.backend !== "loading") {
    overall = checks.reduce<CheckStatus>(
      (worst, check) => (SEVERITY[check.status] > SEVERITY[worst] ? check.status : worst),
      "done",
    );
  }
  return { overall, checks, blockers };
}

/** The dot's words, for its tooltip and screen readers. */
export function overallLabel(summary: SystemSummary): string {
  switch (summary.overall) {
    case "loading":
      return "System status: checking";
    case "problem": {
      const count = summary.checks.filter((check) => check.status === "problem").length;
      return `System status: ${plural(count, "problem", "problems")}`;
    }
    case "warning": {
      const count = summary.checks.filter((check) => check.status === "warning").length;
      return `System status: ${plural(count, "warning", "warnings")}`;
    }
    default:
      return "System status: all good";
  }
}
