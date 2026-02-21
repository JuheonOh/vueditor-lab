import { nanoid } from "nanoid";
import type { CreateRunRequest, CreateSnippetRequest, RunRecord, SnippetRecord } from "./types.js";

interface InMemoryStoreOptions {
  snippetTtlMs: number;
  now?: () => Date;
}

export class InMemoryStore {
  private readonly runs = new Map<string, RunRecord>();
  private readonly snippets = new Map<string, SnippetRecord>();
  private readonly snippetTtlMs: number;
  private readonly now: () => Date;

  constructor(options: InMemoryStoreOptions) {
    this.snippetTtlMs = options.snippetTtlMs;
    this.now = options.now ?? (() => new Date());
  }

  createRun(input: CreateRunRequest): RunRecord {
    const runId = nanoid(12);
    const nowIso = this.now().toISOString();
    const run: RunRecord = {
      runId,
      languageId: input.languageId,
      code: input.code,
      stdin: input.stdin,
      status: "queued",
      createdAt: nowIso,
      startedAt: null,
      finishedAt: null,
      exitCode: null,
      stdout: "",
      stderr: "",
      compileOutput: "",
      timeMs: null,
      memoryKb: null,
      errorType: null,
    };
    this.runs.set(runId, run);
    return run;
  }

  getRun(runId: string): RunRecord | undefined {
    return this.runs.get(runId);
  }

  updateRun(runId: string, patch: Partial<RunRecord>): RunRecord | undefined {
    const current = this.runs.get(runId);
    if (!current) {
      return undefined;
    }
    const updated: RunRecord = { ...current, ...patch };
    this.runs.set(runId, updated);
    return updated;
  }

  createSnippet(input: CreateSnippetRequest): SnippetRecord {
    const snippetId = nanoid(10);
    const createdAt = this.now();
    const expiresAt = new Date(createdAt.getTime() + this.snippetTtlMs);
    const snippet: SnippetRecord = {
      snippetId,
      languageId: input.languageId,
      code: input.code,
      stdin: input.stdin,
      createdAt: createdAt.toISOString(),
      expiresAt: expiresAt.toISOString(),
    };
    this.snippets.set(snippetId, snippet);
    return snippet;
  }

  getSnippet(snippetId: string): SnippetRecord | undefined {
    const snippet = this.snippets.get(snippetId);
    if (!snippet) {
      return undefined;
    }
    const nowMs = this.now().getTime();
    if (new Date(snippet.expiresAt).getTime() <= nowMs) {
      this.snippets.delete(snippetId);
      return undefined;
    }
    return snippet;
  }

  cleanupExpired(): void {
    const nowMs = this.now().getTime();
    for (const [snippetId, snippet] of this.snippets.entries()) {
      if (new Date(snippet.expiresAt).getTime() <= nowMs) {
        this.snippets.delete(snippetId);
      }
    }
  }
}
