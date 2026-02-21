import type { FastifyInstance } from "fastify";
import { LANGUAGE_SPECS } from "../languages.js";

export const registerLanguageRoutes = (app: FastifyInstance): void => {
  app.get("/api/v1/languages", async () =>
    LANGUAGE_SPECS.map(({ id, label, monacoLanguage, template }) => ({
      id,
      label,
      monacoLanguage,
      template,
    })),
  );
};
