import { Category, Product } from '../models/index.js';
import { AppError } from '../utils/AppError.js';
import { sendSuccess } from '../utils/apiResponse.js';
import { buildPaginationMeta, escapeRegex, getPagination } from '../utils/pagination.js';

async function ensureCategoryExists(categoryId) {
  if (!categoryId) return;
  const exists = await Category.exists({ _id: categoryId });
  if (!exists) {
    throw new AppError(400, 'CATEGORY_NOT_FOUND', 'Selected category does not exist');
  }
}

export async function listProducts(req, res) {
  const query = req.validated.query;
  const { page, limit, skip } = getPagination(query);

  const filter = {};
  if (typeof query.isActive === 'boolean') {
    filter.isActive = query.isActive;
  }
  if (query.categoryId) {
    filter.categoryId = query.categoryId;
  }
  if (query.search) {
    const pattern = new RegExp(escapeRegex(query.search), 'i');
    filter.$or = [
      { productName: pattern },
      { description: pattern },
      { hsnSacCode: pattern },
    ];
  }

  const sort = { [query.sortBy]: query.sortOrder === 'asc' ? 1 : -1 };

  const [items, total] = await Promise.all([
    Product.find(filter)
      .populate('categoryId', 'categoryName isActive')
      .sort(sort)
      .skip(skip)
      .limit(limit)
      .lean(),
    Product.countDocuments(filter),
  ]);

  return sendSuccess(res, {
    data: items,
    meta: buildPaginationMeta(total, page, limit),
  });
}

export async function getProductById(req, res) {
  const { id } = req.validated.params;
  const product = await Product.findById(id)
    .populate('categoryId', 'categoryName isActive')
    .lean();

  if (!product) {
    throw new AppError(404, 'PRODUCT_NOT_FOUND', 'Product not found');
  }

  return sendSuccess(res, { data: product });
}

export async function createProduct(req, res) {
  const payload = req.validated.body;
  await ensureCategoryExists(payload.categoryId);

  const created = await Product.create(payload);
  const product = await Product.findById(created._id)
    .populate('categoryId', 'categoryName isActive')
    .lean();

  return sendSuccess(res, {
    statusCode: 201,
    message: 'Product created successfully',
    data: product,
  });
}

export async function updateProduct(req, res) {
  const { id } = req.validated.params;
  const payload = req.validated.body;

  if (payload.categoryId !== undefined) {
    await ensureCategoryExists(payload.categoryId);
  }

  const product = await Product.findByIdAndUpdate(
    id,
    { $set: payload },
    { returnDocument: 'after', runValidators: true }
  )
    .populate('categoryId', 'categoryName isActive')
    .lean();

  if (!product) {
    throw new AppError(404, 'PRODUCT_NOT_FOUND', 'Product not found');
  }

  return sendSuccess(res, {
    message: 'Product updated successfully',
    data: product,
  });
}

export async function deleteProduct(req, res) {
  const { id } = req.validated.params;
  const product = await Product.findByIdAndUpdate(
    id,
    { $set: { isActive: false } },
    { returnDocument: 'after' }
  )
    .populate('categoryId', 'categoryName isActive')
    .lean();

  if (!product) {
    throw new AppError(404, 'PRODUCT_NOT_FOUND', 'Product not found');
  }

  return sendSuccess(res, {
    message: 'Product deactivated successfully',
    data: product,
  });
}
