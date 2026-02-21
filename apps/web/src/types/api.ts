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
  template: string;
}

export interface CreateRunRequest {
  languageId: string;
  code: string;
  stdin: string;
}

export interface CreateRunResponse {
  runId: string;
  status: RunStatus;
  pollUrl: string;
}

export interface RunStatusResponse {
  runId: string;
  status: RunStatus;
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

export interface CreateSnippetRequest {
  languageId: string;
  code: string;
  stdin: string;
}

export interface CreateSnippetResponse {
  snippetId: string;
  url: string;
  expiresAt: string;
}

export interface SnippetResponse {
  snippetId: string;
  languageId: string;
  code: string;
  stdin: string;
  expiresAt: string;
}
