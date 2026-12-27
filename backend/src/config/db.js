import mongoose from 'mongoose';

const READY_STATE_MAP = {
  0: 'disconnected',
  1: 'connected',
  2: 'connecting',
  3: 'disconnecting',
};

export function getDBStatus() {
  const state = mongoose.connection.readyState;
  return {
    readyState: state,
    status: READY_STATE_MAP[state] ?? 'unknown',
    isConnected: state === 1,
  };
}

let listenersAttached = false;

export async function connectDB(mongoUri) {
  mongoose.set('strictQuery', true);

  if (!listenersAttached) {
    mongoose.connection.on('error', (err) => {
      console.error('[MongoDB] Connection error:', err.message);
    });

    mongoose.connection.on('disconnected', () => {
      console.warn('[MongoDB] Disconnected');
    });
    listenersAttached = true;
  }

  await mongoose.connect(mongoUri, {
    serverSelectionTimeoutMS: 10000,
  });

  const { host, name } = mongoose.connection;
  console.log(`[MongoDB] Connected to database "${name}" on host "${host}"`);
}

export async function disconnectDB() {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.connection.close();
    console.log('[MongoDB] Connection closed');
  }
}

/**
 * Serverless-safe cached connection helper (reused across warm Vercel invocations).
 */
export async function ensureDBConnected(mongoUri) {
  if (getDBStatus().isConnected) {
    return;
  }

  if (!globalThis.__nayaraDbPromise) {
    globalThis.__nayaraDbPromise = connectDB(mongoUri).catch((err) => {
      globalThis.__nayaraDbPromise = null;
      throw err;
    });
  }

  await globalThis.__nayaraDbPromise;
}
