import cors from "@fastify/cors";
import Fastify from "fastify";
import { CLEANUP_INTERVAL_MS, RUNNER_LIMITS, RUN_QUEUE_CONCURRENCY, SNIPPET_TTL_MS } from "./config.js";
import { AsyncQueue } from "./queue.js";
import { registerHealthRoutes } from "./routes/health.js";
import { registerLanguageRoutes } from "./routes/languages.js";
import { registerRunRoutes } from "./routes/runs.js";
import { registerSnippetRoutes } from "./routes/snippets.js";
import { DockerRunner } from "./runner/docker-runner.js";
import { RunService } from "./run-service.js";
import { InMemoryStore } from "./store.js";
import type { Runner } from "./types.js";

export interface BuildAppOptions {
  runner?: Runner;
  now?: () => Date;
}

export const buildApp = async (options: BuildAppOptions = {}) => {
  const app = Fastify({
    logger: true,
  });

  await app.register(cors, { origin: true });

  const now = options.now ?? (() => new Date());
  const store = new InMemoryStore({ snippetTtlMs: SNIPPET_TTL_MS, now });
  const queue = new AsyncQueue(RUN_QUEUE_CONCURRENCY);
  const runner = options.runner ?? new DockerRunner();
  const runService = new RunService(store, queue, runner, RUNNER_LIMITS, now);

  registerHealthRoutes(app);
  registerLanguageRoutes(app);
  registerRunRoutes(app, { runService, store });
  registerSnippetRoutes(app, store);

  const cleanupTimer = setInterval(() => {
    store.cleanupExpired();
  }, CLEANUP_INTERVAL_MS);
  cleanupTimer.unref();

  app.addHook("onClose", async () => {
    clearInterval(cleanupTimer);
  });

  return app;
};
