import { Router } from 'express';
import { getDBStatus } from '../../config/db.js';
import { env } from '../../config/env.js';
import { sendSuccess } from '../../utils/apiResponse.js';

const router = Router();

router.get('/', (_req, res) => {
  const db = getDBStatus();
  const statusCode = db.isConnected ? 200 : 503;

  return sendSuccess(res, {
    statusCode,
    message: db.isConnected ? 'Service healthy' : 'Database not connected',
    data: {
      status: db.isConnected ? 'ok' : 'degraded',
      service: 'nayara-invoice-backend',
      environment: env.nodeEnv,
      database: db.status,
      uptimeSeconds: Math.floor(process.uptime()),
      timestamp: new Date().toISOString(),
    },
  });
});

export default router;
