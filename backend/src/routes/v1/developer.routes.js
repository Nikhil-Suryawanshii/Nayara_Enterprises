import { Router } from 'express';
import {
  approvePaymentRequestHandler,
  createCreditPackageHandler,
  getDeveloperCreditSummaryHandler,
  listAllPaymentRequestsHandler,
  rejectPaymentRequestHandler,
  updateCreditPackageHandler,
} from '../../controllers/credit.controller.js';
import { validate } from '../../middlewares/validate.js';
import { idParamSchema } from '../../validators/common.validator.js';
import {
  approvePaymentRequestBodySchema,
  createCreditPackageBodySchema,
  listPaymentRequestsQuerySchema,
  rejectPaymentRequestBodySchema,
  requestIdParamSchema,
  updateCreditPackageBodySchema,
} from '../../validators/credit.validator.js';

const router = Router();

router.get('/credit-summary', getDeveloperCreditSummaryHandler);
router.get(
  '/payment-requests',
  validate({ query: listPaymentRequestsQuerySchema }),
  listAllPaymentRequestsHandler
);
router.post(
  '/payment-requests/:requestId/approve',
  validate({ params: requestIdParamSchema, body: approvePaymentRequestBodySchema }),
  approvePaymentRequestHandler
);
router.post(
  '/payment-requests/:requestId/reject',
  validate({ params: requestIdParamSchema, body: rejectPaymentRequestBodySchema }),
  rejectPaymentRequestHandler
);
router.post(
  '/credit-packages',
  validate({ body: createCreditPackageBodySchema }),
  createCreditPackageHandler
);
router.put(
  '/credit-packages/:id',
  validate({ params: idParamSchema, body: updateCreditPackageBodySchema }),
  updateCreditPackageHandler
);

export default router;
