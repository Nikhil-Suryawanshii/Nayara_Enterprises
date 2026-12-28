import { Router } from 'express';
import {
  getCreditSummaryHandler,
  listActivePackagesHandler,
  listCreditLedgerHandler,
  listCreditUsageHandler,
  listMyPaymentRequestsHandler,
  submitPaymentRequestHandler,
} from '../../controllers/credit.controller.js';
import { validate } from '../../middlewares/validate.js';
import {
  listCreditLedgerQuerySchema,
  listPaymentRequestsQuerySchema,
  submitPaymentRequestBodySchema,
} from '../../validators/credit.validator.js';

const router = Router();

router.get('/summary', getCreditSummaryHandler);
router.get('/packages', listActivePackagesHandler);
router.post(
  '/payment-requests',
  validate({ body: submitPaymentRequestBodySchema }),
  submitPaymentRequestHandler
);
router.get(
  '/payment-requests',
  validate({ query: listPaymentRequestsQuerySchema }),
  listMyPaymentRequestsHandler
);
router.get('/usage', validate({ query: listCreditLedgerQuerySchema }), listCreditUsageHandler);
router.get('/ledger', validate({ query: listCreditLedgerQuerySchema }), listCreditLedgerHandler);

export default router;
