import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Pencil, Plus, Search, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { categoriesApi } from '../../api/categories.api.js';
import { getErrorMessage } from '../../api/client.js';
import { productsApi } from '../../api/products.api.js';
import { ConfirmDialog } from '../../components/ConfirmDialog.jsx';
import { Modal } from '../../components/Modal.jsx';
import { Pagination } from '../../components/Pagination.jsx';
import { EmptyState, ErrorBanner, LoadingState, useToast } from '../../components/States.jsx';
import { StatusBadge } from '../../components/StatusBadge.jsx';
import { formatPaise, paiseToRupeeInput, rupeesToPaise } from '../../utils/money.js';

const EMPTY_FORM = {
  productName: '',
  categoryId: '',
  description: '',
  hsnSacCode: '',
  unit: '',
  purchasePrice: '',
  sellingPrice: '',
  gstRate: '',
  isActive: true,
};

export function ProductsPage() {
  const qc = useQueryClient();
  const { showToast } = useToast();
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [page, setPage] = useState(1);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [deleteTarget, setDeleteTarget] = useState(null);

  const categoriesQuery = useQuery({
    queryKey: ['categories', 'dropdown'],
    queryFn: () => categoriesApi.list({ page: 1, limit: 100, sortBy: 'categoryName', sortOrder: 'asc' }),
  });

  const productsQuery = useQuery({
    queryKey: ['products', { search, categoryFilter, statusFilter, page }],
    queryFn: () =>
      productsApi.list({
        page,
        limit: 15,
        search: search || undefined,
        categoryId: categoryFilter || undefined,
        isActive: statusFilter || undefined,
        sortBy: 'createdAt',
        sortOrder: 'desc',
      }),
  });

  const saveMutation = useMutation({
    mutationFn: (payload) =>
      editing ? productsApi.update(editing._id, payload) : productsApi.create(payload),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['products'] });
      showToast(editing ? 'Product updated' : 'Product created');
      setModalOpen(false);
      setEditing(null);
      setForm(EMPTY_FORM);
    },
    onError: (err) => showToast(getErrorMessage(err), 'error'),
  });

  const deleteMutation = useMutation({
    mutationFn: (id) => productsApi.remove(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['products'] });
      showToast('Product deactivated');
      setDeleteTarget(null);
    },
    onError: (err) => showToast(getErrorMessage(err), 'error'),
  });

  const openCreate = () => {
    setEditing(null);
    setForm(EMPTY_FORM);
    setModalOpen(true);
  };

  const openEdit = (p) => {
    setEditing(p);
    setForm({
      productName: p.productName || '',
      categoryId: p.categoryId?._id || p.categoryId || '',
      description: p.description || '',
      hsnSacCode: p.hsnSacCode || '',
      unit: p.unit || '',
      purchasePrice: p.purchasePricePaise !== null && p.purchasePricePaise !== undefined ? paiseToRupeeInput(p.purchasePricePaise) : '',
      sellingPrice: paiseToRupeeInput(p.sellingPricePaise),
      gstRate: p.gstRate !== null && p.gstRate !== undefined ? String(p.gstRate) : '',
      isActive: Boolean(p.isActive),
    });
    setModalOpen(true);
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    const sellingPricePaise = rupeesToPaise(form.sellingPrice);
    if (sellingPricePaise === null) {
      showToast('Please enter a valid selling price', 'error');
      return;
    }

    const purchasePricePaise = form.purchasePrice === '' ? null : rupeesToPaise(form.purchasePrice);
    if (form.purchasePrice !== '' && purchasePricePaise === null) {
      showToast('Please enter a valid purchase price', 'error');
      return;
    }

    const gstRate = form.gstRate === '' ? null : Number(form.gstRate);
    if (gstRate !== null && (!Number.isFinite(gstRate) || gstRate < 0 || gstRate > 100)) {
      showToast('GST rate must be between 0 and 100', 'error');
      return;
    }

    saveMutation.mutate({
      productName: form.productName,
      categoryId: form.categoryId || null,
      description: form.description,
      hsnSacCode: form.hsnSacCode,
      unit: form.unit,
      purchasePricePaise,
      sellingPricePaise,
      gstRate,
      isActive: form.isActive,
    });
  };

  const categories = categoriesQuery.data?.data || [];

  return (
    <div>
      <div className="page-header">
        <div>
          <h1>Products</h1>
          <p>Manage product catalog, HSN/SAC codes, prices, and GST rates. Issued invoice snapshots remain unchanged when products are edited.</p>
        </div>
        <button type="button" className="btn btn-green" onClick={openCreate}>
          <Plus size={16} /> Add Product
        </button>
      </div>

      <div className="card">
        <div className="toolbar">
          <div className="search-box">
            <Search size={16} />
            <input
              placeholder="Search name, description, or HSN/SAC..."
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
            />
          </div>
          <select
            value={categoryFilter}
            onChange={(e) => {
              setCategoryFilter(e.target.value);
              setPage(1);
            }}
          >
            <option value="">All Categories</option>
            {categories.map((c) => (
              <option key={c._id} value={c._id}>
                {c.categoryName}
              </option>
            ))}
          </select>
          <select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
          >
            <option value="">All Statuses</option>
            <option value="true">Active Only</option>
            <option value="false">Inactive Only</option>
          </select>
        </div>

        {productsQuery.isLoading ? (
          <LoadingState />
        ) : productsQuery.error ? (
          <ErrorBanner error={productsQuery.error} onRetry={productsQuery.refetch} />
        ) : productsQuery.data.data.length === 0 ? (
          <EmptyState
            title="No products found"
            description="Add products to quickly load them into new invoices."
            action={
              <button type="button" className="btn btn-green btn-sm" onClick={openCreate}>
                <Plus size={15} /> Add Product
              </button>
            }
          />
        ) : (
          <>
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Product</th>
                    <th>Category</th>
                    <th>HSN/SAC</th>
                    <th>Unit</th>
                    <th className="text-right">Selling Price</th>
                    <th className="text-right">GST Rate</th>
                    <th>Status</th>
                    <th className="text-right">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {productsQuery.data.data.map((p) => (
                    <tr key={p._id}>
                      <td>
                        <strong>{p.productName}</strong>
                        {p.description ? <div className="muted">{p.description}</div> : null}
                      </td>
                      <td>{p.categoryId?.categoryName || '—'}</td>
                      <td className="mono">{p.hsnSacCode || '—'}</td>
                      <td>{p.unit || '—'}</td>
                      <td className="text-right mono">{formatPaise(p.sellingPricePaise)}</td>
                      <td className="text-right mono">
                        {p.gstRate === null || p.gstRate === undefined
                          ? '—'
                          : p.gstRate === 0
                            ? 'Exempt'
                            : `${p.gstRate}%`}
                      </td>
                      <td>
                        <StatusBadge status={p.isActive ? 'active' : 'inactive'} />
                      </td>
                      <td className="text-right">
                        <div className="btn-group" style={{ justifyContent: 'flex-end' }}>
                          <button type="button" className="btn-icon" title="Edit" onClick={() => openEdit(p)}>
                            <Pencil size={16} />
                          </button>
                          {p.isActive ? (
                            <button
                              type="button"
                              className="btn-icon danger"
                              title="Deactivate"
                              onClick={() => setDeleteTarget(p)}
                            >
                              <Trash2 size={16} />
                            </button>
                          ) : null}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Pagination meta={productsQuery.data.meta} onPageChange={setPage} />
          </>
        )}
      </div>

      <Modal
        open={modalOpen}
        title={editing ? 'Edit Product' : 'Add Product'}
        onClose={() => setModalOpen(false)}
        footer={
          <>
            <button type="button" className="btn btn-outline" onClick={() => setModalOpen(false)}>
              Cancel
            </button>
            <button
              type="submit"
              form="product-form"
              className="btn btn-green"
              disabled={saveMutation.isPending}
            >
              {saveMutation.isPending ? 'Saving...' : 'Save Product'}
            </button>
          </>
        }
      >
        <form id="product-form" onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 13 }}>
          <div className="field">
            <label>Product Name *</label>
            <input
              required
              value={form.productName}
              onChange={(e) => setForm({ ...form, productName: e.target.value })}
              placeholder="e.g., Floor Cleaner 1 Ltr"
            />
          </div>
          <div className="grid-2">
            <div className="field">
              <label>Category</label>
              <select
                value={form.categoryId}
                onChange={(e) => setForm({ ...form, categoryId: e.target.value })}
              >
                <option value="">None</option>
                {categories.map((c) => (
                  <option key={c._id} value={c._id}>
                    {c.categoryName}
                  </option>
                ))}
              </select>
            </div>
            <div className="field">
              <label>HSN / SAC Code</label>
              <input
                value={form.hsnSacCode}
                onChange={(e) => setForm({ ...form, hsnSacCode: e.target.value })}
                placeholder="Enter HSN/SAC if applicable"
              />
            </div>
          </div>
          <div className="field">
            <label>Description</label>
            <textarea
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              placeholder="Shown on invoice items"
            />
          </div>
          <div className="grid-3">
            <div className="field">
              <label>Unit</label>
              <input
                value={form.unit}
                onChange={(e) => setForm({ ...form, unit: e.target.value })}
                placeholder="Pcs. / LTR / BOX"
              />
            </div>
            <div className="field">
              <label>Selling Price (₹) *</label>
              <input
                type="number"
                step="0.01"
                min="0"
                required
                value={form.sellingPrice}
                onChange={(e) => setForm({ ...form, sellingPrice: e.target.value })}
                placeholder="0.00"
              />
            </div>
            <div className="field">
              <label>GST Rate (%)</label>
              <input
                type="number"
                step="0.01"
                min="0"
                max="100"
                value={form.gstRate}
                onChange={(e) => setForm({ ...form, gstRate: e.target.value })}
                placeholder="0 for Exempt"
              />
            </div>
          </div>
          <div className="field">
            <label>Purchase Price (₹, optional)</label>
            <input
              type="number"
              step="0.01"
              min="0"
              value={form.purchasePrice}
              onChange={(e) => setForm({ ...form, purchasePrice: e.target.value })}
              placeholder="Optional internal cost"
            />
          </div>
          <label className="checkbox-row">
            <input
              type="checkbox"
              checked={form.isActive}
              onChange={(e) => setForm({ ...form, isActive: e.target.checked })}
            />
            Active product
          </label>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Deactivate Product"
        message={`Deactivate "${deleteTarget?.productName}"? Historical invoices keep their saved snapshots unchanged.`}
        confirmLabel="Deactivate"
        danger
        loading={deleteMutation.isPending}
        onConfirm={() => deleteMutation.mutate(deleteTarget._id)}
        onClose={() => setDeleteTarget(null)}
      />
    </div>
  );
}
