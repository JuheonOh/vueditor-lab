import type { FastifyInstance } from "fastify";

export const registerHealthRoutes = (app: FastifyInstance): void => {
  app.get("/api/v1/health", async () => ({ ok: true }));
};
