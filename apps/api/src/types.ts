export type RunStatus =
  | "queued"
  | "running"
  | "succeeded"
  | "failed"
  | "timeout"
  | "compile_error";

export interface LanguageSpec {
  id: string;
  label: string;
  monacoLanguage: string;
  sourceFile: string;
  image: string;
  runCommand: string;
  compileCommand?: string;
  template: string;
}

export interface CreateRunRequest {
  languageId: string;
  code: string;
  stdin: string;
}

export interface RunRecord {
  runId: string;
  languageId: string;
  code: string;
  stdin: string;
  status: RunStatus;
  createdAt: string;
  startedAt: string | null;
  finishedAt: string | null;
  exitCode: number | null;
  stdout: string;
  stderr: string;
  compileOutput: string;
  timeMs: number | null;
  memoryKb: number | null;
  errorType: string | null;
}

export interface CreateRunResponse {
  runId: string;
  status: RunStatus;
  pollUrl: string;
}

export interface CreateSnippetRequest {
  languageId: string;
  code: string;
  stdin: string;
}

export interface SnippetRecord {
  snippetId: string;
  languageId: string;
  code: string;
  stdin: string;
  createdAt: string;
  expiresAt: string;
}

export interface CreateSnippetResponse {
  snippetId: string;
  url: string;
  expiresAt: string;
}

export interface RunnerLimits {
  timeoutMs: number;
  memoryMb: number;
  outputLimitBytes: number;
}

export interface RunExecutionResult {
  status: Extract<RunStatus, "succeeded" | "failed" | "timeout" | "compile_error">;
  stdout: string;
  stderr: string;
  compileOutput: string;
  exitCode: number | null;
  timeMs: number;
  memoryKb: number | null;
  errorType: string | null;
}

export interface Runner {
  executeRun(
    language: LanguageSpec,
    code: string,
    stdin: string,
    limits: RunnerLimits,
  ): Promise<RunExecutionResult>;
}
