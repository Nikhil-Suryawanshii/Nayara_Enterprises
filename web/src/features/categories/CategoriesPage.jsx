import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Pencil, Plus, Search, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { categoriesApi } from '../../api/categories.api.js';
import { getErrorMessage } from '../../api/client.js';
import { ConfirmDialog } from '../../components/ConfirmDialog.jsx';
import { Modal } from '../../components/Modal.jsx';
import { Pagination } from '../../components/Pagination.jsx';
import { EmptyState, ErrorBanner, LoadingState, useToast } from '../../components/States.jsx';
import { StatusBadge } from '../../components/StatusBadge.jsx';

const EMPTY_FORM = { categoryName: '', description: '', isActive: true };

export function CategoriesPage() {
  const qc = useQueryClient();
  const { showToast } = useToast();
  const [search, setSearch] = useState('');
  const [isActiveFilter, setIsActiveFilter] = useState('');
  const [page, setPage] = useState(1);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [deleteTarget, setDeleteTarget] = useState(null);

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['categories', { search, isActiveFilter, page }],
    queryFn: () =>
      categoriesApi.list({
        page,
        limit: 15,
        search: search || undefined,
        isActive: isActiveFilter || undefined,
        sortBy: 'categoryName',
        sortOrder: 'asc',
      }),
  });

  const saveMutation = useMutation({
    mutationFn: (payload) =>
      editing ? categoriesApi.update(editing._id, payload) : categoriesApi.create(payload),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['categories'] });
      showToast(editing ? 'Category updated' : 'Category created');
      setModalOpen(false);
      setEditing(null);
      setForm(EMPTY_FORM);
    },
    onError: (err) => showToast(getErrorMessage(err), 'error'),
  });

  const deleteMutation = useMutation({
    mutationFn: (id) => categoriesApi.remove(id),
    onSuccess: (res) => {
      qc.invalidateQueries({ queryKey: ['categories'] });
      showToast(res.message || 'Category removed');
      setDeleteTarget(null);
    },
    onError: (err) => showToast(getErrorMessage(err), 'error'),
  });

  const openCreate = () => {
    setEditing(null);
    setForm(EMPTY_FORM);
    setModalOpen(true);
  };

  const openEdit = (cat) => {
    setEditing(cat);
    setForm({
      categoryName: cat.categoryName || '',
      description: cat.description || '',
      isActive: Boolean(cat.isActive),
    });
    setModalOpen(true);
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    saveMutation.mutate(form);
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1>Categories</h1>
          <p>Organize cleaning supplies, stationery, and other product groups.</p>
        </div>
        <button type="button" className="btn btn-green" onClick={openCreate}>
          <Plus size={16} /> Add Category
        </button>
      </div>

      <div className="card">
        <div className="toolbar">
          <div className="search-box">
            <Search size={16} />
            <input
              placeholder="Search categories..."
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
            />
          </div>
          <select
            value={isActiveFilter}
            onChange={(e) => {
              setIsActiveFilter(e.target.value);
              setPage(1);
            }}
          >
            <option value="">All Statuses</option>
            <option value="true">Active Only</option>
            <option value="false">Inactive Only</option>
          </select>
        </div>

        {isLoading ? (
          <LoadingState />
        ) : error ? (
          <ErrorBanner error={error} onRetry={refetch} />
        ) : data.data.length === 0 ? (
          <EmptyState
            title="No categories found"
            description="Create a category to group your products cleanly."
            action={
              <button type="button" className="btn btn-green btn-sm" onClick={openCreate}>
                <Plus size={15} /> Add Category
              </button>
            }
          />
        ) : (
          <>
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Category Name</th>
                    <th>Description</th>
                    <th>Status</th>
                    <th className="text-right">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {data.data.map((cat) => (
                    <tr key={cat._id}>
                      <td>
                        <strong>{cat.categoryName}</strong>
                      </td>
                      <td className="muted">{cat.description || '—'}</td>
                      <td>
                        <StatusBadge status={cat.isActive ? 'active' : 'inactive'} />
                      </td>
                      <td className="text-right">
                        <div className="btn-group" style={{ justifyContent: 'flex-end' }}>
                          <button
                            type="button"
                            className="btn-icon"
                            title="Edit"
                            onClick={() => openEdit(cat)}
                          >
                            <Pencil size={16} />
                          </button>
                          <button
                            type="button"
                            className="btn-icon danger"
                            title="Delete / Deactivate"
                            onClick={() => setDeleteTarget(cat)}
                          >
                            <Trash2 size={16} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Pagination meta={data.meta} onPageChange={setPage} />
          </>
        )}
      </div>

      <Modal
        open={modalOpen}
        title={editing ? 'Edit Category' : 'Add Category'}
        onClose={() => setModalOpen(false)}
        footer={
          <>
            <button type="button" className="btn btn-outline" onClick={() => setModalOpen(false)}>
              Cancel
            </button>
            <button
              type="submit"
              form="category-form"
              className="btn btn-green"
              disabled={saveMutation.isPending}
            >
              {saveMutation.isPending ? 'Saving...' : 'Save Category'}
            </button>
          </>
        }
      >
        <form id="category-form" onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div className="field">
            <label>Category Name *</label>
            <input
              required
              value={form.categoryName}
              onChange={(e) => setForm({ ...form, categoryName: e.target.value })}
              placeholder="e.g., Cleaning Supplies"
            />
          </div>
          <div className="field">
            <label>Description</label>
            <textarea
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              placeholder="Optional description"
            />
          </div>
          <label className="checkbox-row">
            <input
              type="checkbox"
              checked={form.isActive}
              onChange={(e) => setForm({ ...form, isActive: e.target.checked })}
            />
            Active category
          </label>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete / Deactivate Category"
        message={`Are you sure you want to remove "${deleteTarget?.categoryName}"? If products reference it, it will be deactivated safely instead of deleted.`}
        confirmLabel="Remove"
        danger
        loading={deleteMutation.isPending}
        onConfirm={() => deleteMutation.mutate(deleteTarget._id)}
        onClose={() => setDeleteTarget(null)}
      />
    </div>
  );
}
