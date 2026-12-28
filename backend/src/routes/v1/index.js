import { Router } from 'express';
import { apiAccessGuard } from '../../middlewares/apiAccessGuard.js';
import { developerAccessGuard } from '../../middlewares/developerAccessGuard.js';
import categoryRoutes from './category.routes.js';
import creditRoutes from './credit.routes.js';
import developerRoutes from './developer.routes.js';
import healthRoutes from './health.routes.js';
import invoiceRoutes from './invoice.routes.js';
import paymentRoutes from './payment.routes.js';
import productRoutes from './product.routes.js';
import reportRoutes from './report.routes.js';
import settingsRoutes from './settings.routes.js';

const router = Router();

// Public health check for uptime/Render/Vercel probes
router.use('/health', healthRoutes);

// Developer Admin Platform routes (strictly separate X-Developer-Key — fails closed if unset)
router.use('/developer', developerAccessGuard, developerRoutes);

// Protect all NAYARA client API routes below with X-API-Key (Option A)
router.use(apiAccessGuard);

router.use('/settings', settingsRoutes);
router.use('/categories', categoryRoutes);
router.use('/products', productRoutes);
router.use('/invoices', invoiceRoutes);
router.use('/payments', paymentRoutes);
router.use('/reports', reportRoutes);
router.use('/credits', creditRoutes);

export default router;
