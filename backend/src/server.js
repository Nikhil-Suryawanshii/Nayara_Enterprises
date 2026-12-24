import { createApp } from './app.js';
import { connectDB, disconnectDB } from './config/db.js';
import { env } from './config/env.js';

async function startServer() {
  if (!env.apiAccessKey && !env.isProduction) {
    console.warn(
      '[Security] API_ACCESS_KEY is empty. Running without X-API-Key enforcement in development mode.'
    );
  }

  await connectDB(env.mongoUri);

  const app = createApp();
  const server = app.listen(env.port, () => {
    console.log(
      `[Server] NAYARA Invoice API listening on http://localhost:${env.port} (${env.nodeEnv})`
    );
  });

  const shutdown = async (signal) => {
    console.log(`\n[Server] ${signal} received. Shutting down gracefully...`);
    server.close(async () => {
      await disconnectDB();
      process.exit(0);
    });
  };

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}

startServer().catch((err) => {
  console.error('[Startup Error]', err.message);
  process.exit(1);
});
