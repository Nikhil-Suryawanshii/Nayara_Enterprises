import { Router } from 'express';
import { apiAccessGuard } from '../../middlewares/apiAccessGuard.js';
import categoryRoutes from './category.routes.js';
import healthRoutes from './health.routes.js';
import invoiceRoutes from './invoice.routes.js';
import paymentRoutes from './payment.routes.js';
import productRoutes from './product.routes.js';
import reportRoutes from './report.routes.js';
import settingsRoutes from './settings.routes.js';

const router = Router();

// Public health check for uptime/Render probes
router.use('/health', healthRoutes);

// Protect all business API routes below with X-API-Key (Option A)
router.use(apiAccessGuard);

router.use('/settings', settingsRoutes);
router.use('/categories', categoryRoutes);
router.use('/products', productRoutes);
router.use('/invoices', invoiceRoutes);
router.use('/payments', paymentRoutes);
router.use('/reports', reportRoutes);

export default router;
