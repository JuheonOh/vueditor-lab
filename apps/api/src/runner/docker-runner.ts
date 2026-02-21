import { promises as fs } from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawn } from "node:child_process";
import type { LanguageSpec, RunExecutionResult, Runner, RunnerLimits } from "../types.js";

const COMPILE_ERROR_EXIT = 42;

const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

const truncateOutput = (value: string, maxBytes: number): string => {
  const buffer = Buffer.from(value, "utf8");
  if (buffer.byteLength <= maxBytes) {
    return value;
  }
  return `${buffer.subarray(0, maxBytes).toString("utf8")}\n...[truncated]`;
};

const shellEscapeSingle = (value: string): string => value.replace(/'/g, `'\"'\"'`);

const readTextFile = async (filePath: string): Promise<string> => {
  try {
    return await fs.readFile(filePath, "utf8");
  } catch {
    return "";
  }
};

interface CommandResult {
  exitCode: number | null;
  stdout: string;
  stderr: string;
  timedOut: boolean;
}

const runDocker = async (
  args: string[],
  timeoutMs: number,
): Promise<CommandResult> =>
  new Promise((resolve, reject) => {
    const child = spawn("docker", args, { stdio: ["ignore", "pipe", "pipe"] });
    let stdout = "";
    let stderr = "";
    let timedOut = false;
    let settled = false;

    const timer = setTimeout(() => {
      timedOut = true;
      child.kill("SIGKILL");
    }, timeoutMs);

    child.stdout.on("data", (chunk) => {
      stdout += chunk.toString();
    });

    child.stderr.on("data", (chunk) => {
      stderr += chunk.toString();
    });

    child.on("error", (error) => {
      clearTimeout(timer);
      if (!settled) {
        settled = true;
        reject(error);
      }
    });

    child.on("close", (exitCode) => {
      clearTimeout(timer);
      if (!settled) {
        settled = true;
        resolve({ exitCode, stdout, stderr, timedOut });
      }
    });
  });

const createRunnerScript = (language: LanguageSpec): string => {
  const compileStep = language.compileCommand
    ? `sh -lc '${shellEscapeSingle(language.compileCommand)}' > compile.log 2>&1 || exit ${COMPILE_ERROR_EXIT}`
    : ": > compile.log";
  const runStep = `sh -lc '${shellEscapeSingle(language.runCommand)}'`;

  return `#!/bin/sh
set -eu
cd /workspace
: > stdout.log
: > stderr.log

${compileStep}

set +e
if [ -s stdin.txt ]; then
  ${runStep} < stdin.txt > stdout.log 2> stderr.log
else
  ${runStep} > stdout.log 2> stderr.log
fi
RUN_EXIT=$?
set -e

echo "$RUN_EXIT" > exit.code
exit 0
`;
};

const parseNumericFile = async (filePath: string): Promise<number | null> => {
  const raw = await readTextFile(filePath);
  const trimmed = raw.trim();
  if (!trimmed) {
    return null;
  }
  const value = Number(trimmed);
  return Number.isFinite(value) ? value : null;
};

export class DockerRunner implements Runner {
  async executeRun(
    language: LanguageSpec,
    code: string,
    stdin: string,
    limits: RunnerLimits,
  ): Promise<RunExecutionResult> {
    const startedAt = Date.now();
    const workspace = await fs.mkdtemp(path.join(os.tmpdir(), "vueditor-run-"));

    try {
      const sourcePath = path.join(workspace, language.sourceFile);
      const stdinPath = path.join(workspace, "stdin.txt");
      const scriptPath = path.join(workspace, "runner.sh");
      await fs.writeFile(sourcePath, code, "utf8");
      await fs.writeFile(stdinPath, stdin, "utf8");
      await fs.writeFile(scriptPath, createRunnerScript(language), { encoding: "utf8", mode: 0o700 });

      const args = [
        "run",
        "--rm",
        "--network",
        "none",
        "--memory",
        `${limits.memoryMb}m`,
        "--pids-limit",
        "64",
        "--cpus",
        "1",
        "--read-only",
        "--tmpfs",
        "/tmp:rw,noexec,nosuid,size=64m",
        "-v",
        `${workspace}:/workspace`,
        "-w",
        "/workspace",
        language.image,
        "sh",
        "runner.sh",
      ];

      let commandResult: CommandResult;
      try {
        commandResult = await runDocker(args, limits.timeoutMs);
      } catch (error) {
        return {
          status: "failed",
          stdout: "",
          stderr: error instanceof Error ? error.message : "docker execution failed",
          compileOutput: "",
          exitCode: null,
          timeMs: Date.now() - startedAt,
          memoryKb: null,
          errorType: "infrastructure_error",
        };
      }

      if (commandResult.timedOut) {
        await sleep(100);
        return {
          status: "timeout",
          stdout: "",
          stderr: "Execution exceeded time limit.",
          compileOutput: "",
          exitCode: null,
          timeMs: limits.timeoutMs,
          memoryKb: null,
          errorType: "time_limit_exceeded",
        };
      }

      const compileOutput = truncateOutput(
        await readTextFile(path.join(workspace, "compile.log")),
        limits.outputLimitBytes,
      );
      const stdout = truncateOutput(
        await readTextFile(path.join(workspace, "stdout.log")),
        limits.outputLimitBytes,
      );
      const stderrFromRun = truncateOutput(
        await readTextFile(path.join(workspace, "stderr.log")),
        limits.outputLimitBytes,
      );
      const runExitCode = await parseNumericFile(path.join(workspace, "exit.code"));

      if (commandResult.exitCode === COMPILE_ERROR_EXIT) {
        return {
          status: "compile_error",
          stdout,
          stderr: stderrFromRun,
          compileOutput: compileOutput || "Compilation failed.",
          exitCode: null,
          timeMs: Date.now() - startedAt,
          memoryKb: null,
          errorType: "compile_error",
        };
      }

      if (commandResult.exitCode !== 0 && runExitCode === null) {
        return {
          status: "failed",
          stdout,
          stderr: truncateOutput(commandResult.stderr || stderrFromRun, limits.outputLimitBytes),
          compileOutput,
          exitCode: commandResult.exitCode,
          timeMs: Date.now() - startedAt,
          memoryKb: null,
          errorType: "runtime_infrastructure_error",
        };
      }

      const exitCode = runExitCode ?? 1;
      return {
        status: exitCode === 0 ? "succeeded" : "failed",
        stdout,
        stderr: stderrFromRun,
        compileOutput,
        exitCode,
        timeMs: Date.now() - startedAt,
        memoryKb: null,
        errorType: exitCode === 0 ? null : "runtime_error",
      };
    } finally {
      await fs.rm(workspace, { recursive: true, force: true });
    }
  }
}
