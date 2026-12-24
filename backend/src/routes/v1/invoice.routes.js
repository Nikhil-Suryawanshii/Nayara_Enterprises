import { Router } from 'express';
import {
  calculateInvoiceHandler,
  cancelInvoiceHandler,
  createInvoiceHandler,
  getInvoiceHandler,
  getInvoicePaymentsHandler,
  getInvoicePdfHandler,
  issueInvoiceHandler,
  listInvoicesHandler,
  updateInvoiceHandler,
} from '../../controllers/invoice.controller.js';
import { validate } from '../../middlewares/validate.js';
import { idParamSchema } from '../../validators/common.validator.js';
import {
  calculateInvoiceBodySchema,
  cancelInvoiceBodySchema,
  createInvoiceBodySchema,
  listInvoicesQuerySchema,
  updateInvoiceBodySchema,
} from '../../validators/invoice.validator.js';

const router = Router();

// Stateless preview endpoint (register before /:id so Express doesn't treat "calculate" as an id)
router.post('/calculate', validate({ body: calculateInvoiceBodySchema }), calculateInvoiceHandler);

router.post('/', validate({ body: createInvoiceBodySchema }), createInvoiceHandler);
router.get('/', validate({ query: listInvoicesQuerySchema }), listInvoicesHandler);
router.get('/:id', validate({ params: idParamSchema }), getInvoiceHandler);
router.put(
  '/:id',
  validate({ params: idParamSchema, body: updateInvoiceBodySchema }),
  updateInvoiceHandler
);
router.post('/:id/issue', validate({ params: idParamSchema }), issueInvoiceHandler);
router.post(
  '/:id/cancel',
  validate({ params: idParamSchema, body: cancelInvoiceBodySchema }),
  cancelInvoiceHandler
);
router.get('/:id/payments', validate({ params: idParamSchema }), getInvoicePaymentsHandler);
router.get('/:id/pdf', validate({ params: idParamSchema }), getInvoicePdfHandler);

export default router;
