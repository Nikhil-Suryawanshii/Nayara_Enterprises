import { Router } from 'express';
import {
  createCategory,
  deleteCategory,
  listCategories,
  updateCategory,
} from '../../controllers/category.controller.js';
import { validate } from '../../middlewares/validate.js';
import {
  createCategoryBodySchema,
  listCategoriesQuerySchema,
  updateCategoryBodySchema,
} from '../../validators/category.validator.js';
import { idParamSchema } from '../../validators/common.validator.js';

const router = Router();

router.get('/', validate({ query: listCategoriesQuerySchema }), listCategories);
router.post('/', validate({ body: createCategoryBodySchema }), createCategory);
router.put(
  '/:id',
  validate({ params: idParamSchema, body: updateCategoryBodySchema }),
  updateCategory
);
router.delete('/:id', validate({ params: idParamSchema }), deleteCategory);

export default router;
