import type { RunnerLimits } from "./types.js";

export const API_HOST = process.env.API_HOST ?? "0.0.0.0";
export const API_PORT = Number(process.env.API_PORT ?? "3000");

export const RUNNER_LIMITS: RunnerLimits = {
  timeoutMs: Number(process.env.RUN_TIMEOUT_MS ?? "10000"),
  memoryMb: Number(process.env.RUN_MEMORY_MB ?? "256"),
  outputLimitBytes: Number(process.env.RUN_OUTPUT_LIMIT_BYTES ?? String(64 * 1024)),
};

export const RUN_QUEUE_CONCURRENCY = Number(process.env.RUN_QUEUE_CONCURRENCY ?? "1");
export const SNIPPET_TTL_MS = Number(process.env.SNIPPET_TTL_MS ?? String(24 * 60 * 60 * 1000));
export const CLEANUP_INTERVAL_MS = Number(process.env.CLEANUP_INTERVAL_MS ?? "60000");
