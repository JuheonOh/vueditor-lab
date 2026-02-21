import type { FastifyInstance } from "fastify";
import type { FastifyRequest } from "fastify";
import { z } from "zod";
import { getLanguageById } from "../languages.js";
import { InMemoryStore } from "../store.js";

const createSnippetSchema = z.object({
  languageId: z.string().min(1),
  code: z.string().min(1).max(100_000),
  stdin: z.string().max(20_000).default(""),
});

const parseOrigin = (value: string | undefined): string | null => {
  if (!value) {
    return null;
  }
  try {
    return new URL(value).origin;
  } catch {
    return null;
  }
};

const firstHeaderValue = (
  value: string | string[] | undefined,
): string | undefined => {
  if (typeof value === "string") {
    return value.split(",")[0]?.trim();
  }
  if (Array.isArray(value)) {
    return value[0];
  }
  return undefined;
};

const resolveBaseUrl = (request: FastifyRequest): string => {
  const configuredBase = parseOrigin(process.env.PUBLIC_WEB_BASE_URL);
  if (configuredBase) {
    return configuredBase;
  }

  const originHeader = parseOrigin(firstHeaderValue(request.headers.origin));
  if (originHeader) {
    return originHeader;
  }

  const proto = firstHeaderValue(request.headers["x-forwarded-proto"]) ?? "http";
  const host =
    firstHeaderValue(request.headers["x-forwarded-host"]) ??
    firstHeaderValue(request.headers.host) ??
    request.hostname;
  return `${proto}://${host}`;
};

export const registerSnippetRoutes = (app: FastifyInstance, store: InMemoryStore): void => {
  app.post("/api/v1/snippets", async (request, reply) => {
    const parsed = createSnippetSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.status(400).send({
        message: "Invalid request body",
        issues: parsed.error.issues,
      });
    }

    if (!getLanguageById(parsed.data.languageId)) {
      return reply.status(400).send({ message: "Unsupported languageId" });
    }

    const snippet = store.createSnippet({
      languageId: parsed.data.languageId,
      code: parsed.data.code,
      stdin: parsed.data.stdin,
    });

    const baseUrl = resolveBaseUrl(request);
    return reply.status(201).send({
      snippetId: snippet.snippetId,
      url: `${baseUrl}/s/${snippet.snippetId}`,
      expiresAt: snippet.expiresAt,
    });
  });

  app.get("/api/v1/snippets/:snippetId", async (request, reply) => {
    const params = z.object({ snippetId: z.string().min(1) }).safeParse(request.params);
    if (!params.success) {
      return reply.status(400).send({ message: "Invalid snippetId" });
    }

    const snippet = store.getSnippet(params.data.snippetId);
    if (!snippet) {
      return reply.status(404).send({ message: "Snippet not found or expired" });
    }
    return snippet;
  });
};
