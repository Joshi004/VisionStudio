import { createReadStream } from "node:fs";
import Fastify from "fastify";

import {
  counts,
  enqueue,
  enqueueTrace,
  fileOf,
  MAX_PARALLEL,
  prepareRenderDir,
  remove,
  statusOf,
  sweep,
} from "./renders.ts";
import type { JobKind } from "./renders.ts";
import { checkComponent, ServiceError } from "./checks.ts";
import {
  checksProblem,
  checksRequestSchema,
  EVIDENCE_BODY_LIMIT_BYTES,
  EVIDENCE_ENGINE,
  FOOTAGE_ENGINE,
  evidenceRenderRequestSchema,
  idParamsSchema,
  renderRequestSchema,
  requestProblem,
  traceRequestSchema,
} from "./schema.ts";
import type { ChecksRequest, RenderRequest, TraceRequest } from "./schema.ts";
import { CALLOUT_VERSION } from "../callout/version.ts";
import { GENERATED_VERSION } from "../generated/version.ts";
import { CATALOGUE_VERSION } from "../templates/spec.ts";
import { readVersions } from "./versions.ts";

const PORT = Number(process.env["PORT"] ?? 8090);
const BODY_LIMIT_BYTES = 1024 * 1024;

const versions = readVersions();
prepareRenderDir();

const app = Fastify({
  // The request log carries the method, address and time only, never a body.
  logger: { level: "info" },
  bodyLimit: BODY_LIMIT_BYTES,
});

// What the service is made of.
app.get("/health", async () => ({
  ok: true,
  remotion: versions.remotion,
  chrome: versions.chrome,
  node: process.version,
  templates: CATALOGUE_VERSION,
  generated: GENERATED_VERSION,
  callout: CALLOUT_VERSION,
  max_parallel: MAX_PARALLEL,
  ...counts(),
}));

app.post<{ Body: RenderRequest }>(
  "/renders",
  { schema: { body: renderRequestSchema } },
  async (request, reply) => {
    if (request.body.engine === EVIDENCE_ENGINE) {
      return reply.code(400).send({ error: "An evidence clip is asked for on /evidence-renders." });
    }
    if (request.body.engine === FOOTAGE_ENGINE) {
      return reply.code(400).send({ error: "A footage clip is asked for on /evidence-renders." });
    }
    const problem = requestProblem(request.body);
    if (problem !== null) return reply.code(400).send({ error: problem });
    const renderId = enqueue(request.body);
    return reply.code(202).send({ render_id: renderId });
  },
);

// An evidence clip (EVD-008): the same render, with the screenshot and its context in the body. Only
// this route takes a body this large; the others keep the 1 MB limit.
app.post<{ Body: RenderRequest }>(
  "/evidence-renders",
  { bodyLimit: EVIDENCE_BODY_LIMIT_BYTES, schema: { body: evidenceRenderRequestSchema } },
  async (request, reply) => {
    const problem = requestProblem(request.body);
    if (problem !== null) return reply.code(400).send({ error: problem });
    const renderId = enqueue(request.body);
    return reply.code(202).send({ render_id: renderId });
  },
);

// Transpiles a generated component and draws still frames of it: three, or the up to 16 the request
// names (GFX-010, EXG-006). A component that
// does not compile or does not draw is a 200 with `ok: false` and the errors; only a service that
// cannot run the check at all answers 422.
app.post<{ Body: ChecksRequest }>(
  "/checks",
  { schema: { body: checksRequestSchema } },
  async (request, reply) => {
    const problem = checksProblem(request.body);
    if (problem !== null) return reply.code(400).send({ error: problem });
    try {
      return await checkComponent(request.body);
    } catch (error) {
      if (!(error instanceof ServiceError)) throw error;
      return reply.code(422).send({ error: error.message });
    }
  },
);

// A motion trace (SND-002): the generated component is played once more and every element of every
// frame is recorded. It waits in the renders' queue, and is read and removed on /traces/:id.
app.post<{ Body: TraceRequest }>(
  "/traces",
  { schema: { body: traceRequestSchema } },
  async (request, reply) => {
    const traceId = enqueueTrace(request.body);
    return reply.code(202).send({ render_id: traceId });
  },
);

// The status, the finished file and the removal of a render (`/renders`) or a trace (`/traces`).
// Each prefix finds only the jobs of its own kind.
function jobRoutes(prefix: string, kind: JobKind, noun: string): void {
  app.get<{ Params: { id: string } }>(
    `${prefix}/:id`,
    { schema: { params: idParamsSchema } },
    async (request, reply) => {
      const status = statusOf(request.params.id, kind);
      return status ?? reply.code(404).send({ error: `No ${noun} has this id.` });
    },
  );

  app.get<{ Params: { id: string } }>(
    `${prefix}/:id/file`,
    { schema: { params: idParamsSchema } },
    async (request, reply) => {
      const file = fileOf(request.params.id, kind);
      if (file === null) return reply.code(404).send({ error: `The ${noun} has no finished file.` });
      return reply
        .header("Content-Type", file.contentType)
        .header("Content-Length", String(file.size))
        .send(createReadStream(file.path));
    },
  );

  app.delete<{ Params: { id: string } }>(
    `${prefix}/:id`,
    { schema: { params: idParamsSchema } },
    async (request, reply) => {
      if (!remove(request.params.id, kind)) return reply.code(404).send({ error: `No ${noun} has this id.` });
      return reply.code(204).send();
    },
  );
}

jobRoutes("/renders", "render", "render");
jobRoutes("/traces", "trace", "trace");

setInterval(() => sweep(), 60_000).unref();

// Closing a browser while Remotion is still closing one of its pages (a component that threw or hung,
// GFX-010) makes Remotion reject a promise nobody awaits, and Node would stop the whole service for
// it. Only that one error is let through; anything else still stops the process.
process.on("unhandledRejection", (reason) => {
  const text = reason instanceof Error ? reason.message : String(reason);
  if (text.includes("Target closed")) {
    app.log.warn("a closing browser page was cut short (ignored)");
    return;
  }
  throw reason;
});

const shutdown = () => {
  void app.close().finally(() => process.exit(0));
};
process.on("SIGTERM", shutdown);
process.on("SIGINT", shutdown);

await app.listen({ host: "0.0.0.0", port: PORT });
