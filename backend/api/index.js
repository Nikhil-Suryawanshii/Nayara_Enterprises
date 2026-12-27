import { createApp } from '../src/app.js';
import { connectDB, getDBStatus } from '../src/config/db.js';
import { env } from '../src/config/env.js';

const app = createApp();

async function ensureConnected() {
  if (getDBStatus().isConnected) {
    return;
  }

  if (!globalThis.__nayaraDbPromise) {
    globalThis.__nayaraDbPromise = connectDB(env.mongoUri).catch((err) => {
      // Clear cached promise so subsequent requests can retry
      globalThis.__nayaraDbPromise = null;
      throw err;
    });
  }

  await globalThis.__nayaraDbPromise;
}

export default async function handler(req, res) {
  try {
    await ensureConnected();
    return app(req, res);
  } catch (err) {
    console.error('[Vercel Handler] Database connection failed:', err.message);
    res.statusCode = 503;
    res.setHeader('Content-Type', 'application/json');
    return res.end(
      JSON.stringify({
        success: false,
        error: {
          code: 'DATABASE_UNAVAILABLE',
          message: 'Database connection is currently unavailable. Please try again shortly.',
        },
      })
    );
  }
}
