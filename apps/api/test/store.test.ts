import { describe, expect, test } from "vitest";
import { InMemoryStore } from "../src/store.js";

describe("InMemoryStore", () => {
  test("expires snippets after TTL", () => {
    let now = new Date("2026-01-01T00:00:00.000Z");
    const store = new InMemoryStore({
      snippetTtlMs: 1_000,
      now: () => now,
    });

    const snippet = store.createSnippet({
      languageId: "javascript",
      code: "console.log('x')",
      stdin: "",
    });

    expect(store.getSnippet(snippet.snippetId)).toBeTruthy();

    now = new Date("2026-01-01T00:00:02.000Z");
    store.cleanupExpired();

    expect(store.getSnippet(snippet.snippetId)).toBeUndefined();
  });
});
