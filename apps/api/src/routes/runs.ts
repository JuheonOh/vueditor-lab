import type { FastifyInstance } from "fastify";
import { z } from "zod";
import type { RunService } from "../run-service.js";
import { InMemoryStore } from "../store.js";

const createRunSchema = z.object({
  languageId: z.string().min(1),
  code: z.string().min(1).max(100_000),
  stdin: z.string().max(20_000).default(""),
});

interface RunsRouteDeps {
  runService: RunService;
  store: InMemoryStore;
}

export const registerRunRoutes = (app: FastifyInstance, deps: RunsRouteDeps): void => {
  app.post("/api/v1/runs", async (request, reply) => {
    const parsed = createRunSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.status(400).send({
        message: "Invalid request body",
        issues: parsed.error.issues,
      });
    }

    const result = deps.runService.createRun({
      languageId: parsed.data.languageId,
      code: parsed.data.code,
      stdin: parsed.data.stdin,
    });

    if ("error" in result) {
      return reply.status(400).send({ message: "Unsupported languageId" });
    }

    return reply.status(202).send({
      runId: result.run.runId,
      status: result.run.status,
      pollUrl: `/api/v1/runs/${result.run.runId}`,
    });
  });

  app.get("/api/v1/runs/:runId", async (request, reply) => {
    const params = z.object({ runId: z.string().min(1) }).safeParse(request.params);
    if (!params.success) {
      return reply.status(400).send({ message: "Invalid runId" });
    }

    const run = deps.store.getRun(params.data.runId);
    if (!run) {
      return reply.status(404).send({ message: "Run not found" });
    }

    return run;
  });
};
