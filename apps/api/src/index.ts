import { API_HOST, API_PORT } from "./config.js";
import { buildApp } from "./app.js";

const start = async () => {
  const app = await buildApp();
  try {
    await app.listen({ host: API_HOST, port: API_PORT });
    app.log.info(`API server is running on http://${API_HOST}:${API_PORT}`);
  } catch (error) {
    app.log.error(error);
    process.exit(1);
  }
};

void start();
