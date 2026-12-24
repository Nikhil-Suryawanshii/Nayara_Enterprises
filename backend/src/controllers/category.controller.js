import { Category, Product } from '../models/index.js';
import { AppError } from '../utils/AppError.js';
import { sendSuccess } from '../utils/apiResponse.js';
import { buildPaginationMeta, escapeRegex, getPagination } from '../utils/pagination.js';

export async function listCategories(req, res) {
  const query = req.validated.query;
  const { page, limit, skip } = getPagination(query);

  const filter = {};
  if (typeof query.isActive === 'boolean') {
    filter.isActive = query.isActive;
  }
  if (query.search) {
    const pattern = new RegExp(escapeRegex(query.search), 'i');
    filter.$or = [{ categoryName: pattern }, { description: pattern }];
  }

  const sort = { [query.sortBy]: query.sortOrder === 'asc' ? 1 : -1 };
  const findQuery = Category.find(filter).sort(sort).skip(skip).limit(limit);
  if (query.sortBy === 'categoryName') {
    findQuery.collation({ locale: 'en', strength: 2 });
  }

  const [items, total] = await Promise.all([
    findQuery.lean(),
    Category.countDocuments(filter),
  ]);

  return sendSuccess(res, {
    data: items,
    meta: buildPaginationMeta(total, page, limit),
  });
}

export async function createCategory(req, res) {
  const category = await Category.create(req.validated.body);
  return sendSuccess(res, {
    statusCode: 201,
    message: 'Category created successfully',
    data: category,
  });
}

export async function updateCategory(req, res) {
  const { id } = req.validated.params;
  const category = await Category.findByIdAndUpdate(
    id,
    { $set: req.validated.body },
    { returnDocument: 'after', runValidators: true }
  ).lean();

  if (!category) {
    throw new AppError(404, 'CATEGORY_NOT_FOUND', 'Category not found');
  }

  return sendSuccess(res, {
    message: 'Category updated successfully',
    data: category,
  });
}

export async function deleteCategory(req, res) {
  const { id } = req.validated.params;
  const existing = await Category.findById(id);
  if (!existing) {
    throw new AppError(404, 'CATEGORY_NOT_FOUND', 'Category not found');
  }

  const referencedProducts = await Product.countDocuments({ categoryId: id });
  if (referencedProducts > 0) {
    existing.isActive = false;
    await existing.save();

    return sendSuccess(res, {
      message: 'Category deactivated because products reference it',
      data: { category: existing, deleted: false, deactivated: true, referencedProducts },
    });
  }

  await Category.deleteOne({ _id: id });
  return sendSuccess(res, {
    message: 'Category deleted successfully',
    data: { category: existing, deleted: true, deactivated: false, referencedProducts: 0 },
  });
}
