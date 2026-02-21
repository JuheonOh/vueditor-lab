import { afterAll, beforeAll, describe, expect, test } from "vitest";
import { buildApp } from "../src/app.js";
import type { Runner } from "../src/types.js";

const mockRunner: Runner = {
  async executeRun() {
    return {
      status: "succeeded",
      stdout: "Hello from test",
      stderr: "",
      compileOutput: "",
      exitCode: 0,
      timeMs: 12,
      memoryKb: 256,
      errorType: null,
    };
  },
};

describe("API routes", () => {
  let app: Awaited<ReturnType<typeof buildApp>>;

  beforeAll(async () => {
    app = await buildApp({ runner: mockRunner });
  });

  afterAll(async () => {
    await app.close();
  });

  test("lists languages", async () => {
    const response = await app.inject({ method: "GET", url: "/api/v1/languages" });
    expect(response.statusCode).toBe(200);
    const data = response.json();
    expect(Array.isArray(data)).toBe(true);
    expect(data.length).toBe(6);
  });

  test("creates run and polls result", async () => {
    const create = await app.inject({
      method: "POST",
      url: "/api/v1/runs",
      payload: { languageId: "javascript", code: "console.log('a')", stdin: "" },
    });
    expect(create.statusCode).toBe(202);
    const body = create.json();
    expect(body.status).toBe("queued");

    let runResponse = await app.inject({ method: "GET", url: `/api/v1/runs/${body.runId}` });
    for (let retry = 0; retry < 20; retry += 1) {
      const run = runResponse.json();
      if (run.status === "succeeded") {
        break;
      }
      await new Promise((resolve) => setTimeout(resolve, 10));
      runResponse = await app.inject({ method: "GET", url: `/api/v1/runs/${body.runId}` });
    }

    const finalRun = runResponse.json();
    expect(finalRun.status).toBe("succeeded");
    expect(finalRun.stdout).toContain("Hello");
  });

  test("creates and fetches snippet", async () => {
    const create = await app.inject({
      method: "POST",
      url: "/api/v1/snippets",
      payload: { languageId: "python", code: "print('hello')", stdin: "" },
      headers: {
        host: "localhost:3000",
        origin: "http://localhost:5173",
        "x-forwarded-proto": "http",
      },
    });

    expect(create.statusCode).toBe(201);
    const snippet = create.json();
    expect(snippet.url).toBe(`http://localhost:5173/s/${snippet.snippetId}`);
    expect(snippet.url).toContain(`/s/${snippet.snippetId}`);

    const get = await app.inject({ method: "GET", url: `/api/v1/snippets/${snippet.snippetId}` });
    expect(get.statusCode).toBe(200);
    expect(get.json().languageId).toBe("python");
  });
});
