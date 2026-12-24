import { Router } from 'express';
import { getReportSummaryHandler } from '../../controllers/report.controller.js';
import { validate } from '../../middlewares/validate.js';
import { reportSummaryQuerySchema } from '../../validators/payment.validator.js';

const router = Router();

router.get('/summary', validate({ query: reportSummaryQuerySchema }), getReportSummaryHandler);

export default router;
