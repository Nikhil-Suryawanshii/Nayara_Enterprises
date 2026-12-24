import { Router } from 'express';
import {
  createProduct,
  deleteProduct,
  getProductById,
  listProducts,
  updateProduct,
} from '../../controllers/product.controller.js';
import { validate } from '../../middlewares/validate.js';
import { idParamSchema } from '../../validators/common.validator.js';
import {
  createProductBodySchema,
  listProductsQuerySchema,
  updateProductBodySchema,
} from '../../validators/product.validator.js';

const router = Router();

router.get('/', validate({ query: listProductsQuerySchema }), listProducts);
router.post('/', validate({ body: createProductBodySchema }), createProduct);
router.get('/:id', validate({ params: idParamSchema }), getProductById);
router.put(
  '/:id',
  validate({ params: idParamSchema, body: updateProductBodySchema }),
  updateProduct
);
router.delete('/:id', validate({ params: idParamSchema }), deleteProduct);

export default router;
