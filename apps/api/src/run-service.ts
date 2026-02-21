import { getLanguageById } from "./languages.js";
import type { Runner } from "./types.js";
import type { RunnerLimits } from "./types.js";
import type { CreateRunRequest } from "./types.js";
import { AsyncQueue } from "./queue.js";
import { InMemoryStore } from "./store.js";

export class RunService {
  constructor(
    private readonly store: InMemoryStore,
    private readonly queue: AsyncQueue,
    private readonly runner: Runner,
    private readonly limits: RunnerLimits,
    private readonly now: () => Date,
  ) {}

  createRun(input: CreateRunRequest) {
    const language = getLanguageById(input.languageId);
    if (!language) {
      return { error: "unsupported_language" as const };
    }

    const run = this.store.createRun(input);
    this.queue.enqueue(async () => {
      this.store.updateRun(run.runId, {
        status: "running",
        startedAt: this.now().toISOString(),
      });

      try {
        const result = await this.runner.executeRun(language, input.code, input.stdin, this.limits);
        this.store.updateRun(run.runId, {
          status: result.status,
          stdout: result.stdout,
          stderr: result.stderr,
          compileOutput: result.compileOutput,
          exitCode: result.exitCode,
          timeMs: result.timeMs,
          memoryKb: result.memoryKb,
          errorType: result.errorType,
          finishedAt: this.now().toISOString(),
        });
      } catch (error) {
        this.store.updateRun(run.runId, {
          status: "failed",
          stderr: error instanceof Error ? error.message : "unknown runner error",
          errorType: "runner_exception",
          finishedAt: this.now().toISOString(),
        });
      }
    });

    return { run };
  }
}
