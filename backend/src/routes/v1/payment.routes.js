import { Router } from 'express';
import { createPaymentHandler, listPaymentsHandler } from '../../controllers/payment.controller.js';
import { validate } from '../../middlewares/validate.js';
import {
  createPaymentBodySchema,
  listPaymentsQuerySchema,
} from '../../validators/payment.validator.js';

const router = Router();

router.post('/', validate({ body: createPaymentBodySchema }), createPaymentHandler);
router.get('/', validate({ query: listPaymentsQuerySchema }), listPaymentsHandler);

export default router;
