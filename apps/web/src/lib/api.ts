import type {
  CreateRunRequest,
  CreateRunResponse,
  CreateSnippetRequest,
  CreateSnippetResponse,
  LanguageSpec,
  RunStatusResponse,
  SnippetResponse,
} from "@/types/api";

const API_BASE = import.meta.env.VITE_API_BASE ?? "/api/v1";

const request = async <T>(endpoint: string, init?: RequestInit): Promise<T> => {
  const response = await fetch(`${API_BASE}${endpoint}`, {
    headers: {
      "Content-Type": "application/json",
      ...(init?.headers ?? {}),
    },
    ...init,
  });
  const payload = await response.json().catch(() => null);
  if (!response.ok) {
    const message = (payload as { message?: string } | null)?.message ?? "Request failed";
    throw new Error(message);
  }
  return payload as T;
};

export const getLanguages = async (): Promise<LanguageSpec[]> => request<LanguageSpec[]>("/languages");

export const createRun = async (body: CreateRunRequest): Promise<CreateRunResponse> =>
  request<CreateRunResponse>("/runs", {
    method: "POST",
    body: JSON.stringify(body),
  });

export const getRun = async (runId: string): Promise<RunStatusResponse> =>
  request<RunStatusResponse>(`/runs/${runId}`);

export const createSnippet = async (body: CreateSnippetRequest): Promise<CreateSnippetResponse> =>
  request<CreateSnippetResponse>("/snippets", {
    method: "POST",
    body: JSON.stringify(body),
  });

export const getSnippet = async (snippetId: string): Promise<SnippetResponse> =>
  request<SnippetResponse>(`/snippets/${snippetId}`);
