import { describe, expect, test } from "vitest";
import { AsyncQueue } from "../src/queue.js";
import { RunService } from "../src/run-service.js";
import { InMemoryStore } from "../src/store.js";
import type { Runner } from "../src/types.js";

const waitForStatus = async (
  store: InMemoryStore,
  runId: string,
  expected: string,
  timeoutMs = 1_000,
) => {
  const started = Date.now();
  while (Date.now() - started < timeoutMs) {
    const run = store.getRun(runId);
    if (run?.status === expected) {
      return run;
    }
    await new Promise((resolve) => setTimeout(resolve, 10));
  }
  return store.getRun(runId);
};

describe("RunService", () => {
  test("stores compile_error from runner", async () => {
    const runner: Runner = {
      async executeRun() {
        return {
          status: "compile_error",
          stdout: "",
          stderr: "",
          compileOutput: "error: expected ;",
          exitCode: null,
          timeMs: 6,
          memoryKb: null,
          errorType: "compile_error",
        };
      },
    };

    const store = new InMemoryStore({ snippetTtlMs: 1000 });
    const queue = new AsyncQueue(1);
    const service = new RunService(
      store,
      queue,
      runner,
      { timeoutMs: 5000, memoryMb: 256, outputLimitBytes: 64 * 1024 },
      () => new Date(),
    );

    const created = service.createRun({
      languageId: "cpp",
      code: "int main(){ return ; }",
      stdin: "",
    });

    if ("error" in created) {
      throw new Error("run creation failed");
    }

    expect(created.run.status).toBe("queued");
    const finalRun = await waitForStatus(store, created.run.runId, "compile_error");
    expect(finalRun?.status).toBe("compile_error");
    expect(finalRun?.compileOutput).toContain("expected");
  });
});
