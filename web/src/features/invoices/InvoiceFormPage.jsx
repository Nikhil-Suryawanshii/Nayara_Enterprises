import { useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertTriangle, Plus, Save, Send, Trash2 } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { getErrorMessage } from '../../api/client.js';
import { invoicesApi } from '../../api/invoices.api.js';
import { productsApi } from '../../api/products.api.js';
import { settingsApi } from '../../api/settings.api.js';
import { ConfirmDialog } from '../../components/ConfirmDialog.jsx';
import { ErrorBanner, LoadingState, useToast } from '../../components/States.jsx';
import { toDateInputValue } from '../../utils/date.js';
import { formatPaise, paiseToRupeeInput, rupeesToPaise } from '../../utils/money.js';

const EMPTY_PARTY = {
  customerName: '',
  address: '',
  pan: '',
  email: '',
  mobile: '',
  gstinUin: '',
};

const createEmptyRow = () => ({
  productId: null,
  description: '',
  hsnSacCode: '',
  quantity: '1',
  unit: '',
  unitPrice: '',
  discount: '0',
  gstRate: '',
});

function PartyFields({ value, onChange, disabled = false }) {
  const set = (field, val) => onChange({ ...value, [field]: val });
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      <div className="field">
        <label>Customer / Party Name</label>
        <input
          disabled={disabled}
          value={value.customerName}
          onChange={(e) => set('customerName', e.target.value)}
          placeholder="Customer / Office Name"
        />
      </div>
      <div className="field">
        <label>Full Address</label>
        <textarea
          disabled={disabled}
          rows={2}
          value={value.address}
          onChange={(e) => set('address', e.target.value)}
          placeholder="Street, Area, City, State, Pincode"
        />
      </div>
      <div className="grid-2">
        <div className="field">
          <label>Mobile Number</label>
          <input
            disabled={disabled}
            value={value.mobile}
            onChange={(e) => set('mobile', e.target.value)}
            placeholder="Optional"
          />
        </div>
        <div className="field">
          <label>Email</label>
          <input
            type="email"
            disabled={disabled}
            value={value.email}
            onChange={(e) => set('email', e.target.value)}
            placeholder="Optional"
          />
        </div>
      </div>
      <div className="grid-2">
        <div className="field">
          <label>Party PAN</label>
          <input
            disabled={disabled}
            value={value.pan}
            onChange={(e) => set('pan', e.target.value.toUpperCase())}
            placeholder="AAAAA9999A"
          />
        </div>
        <div className="field">
          <label>GSTIN / UIN</label>
          <input
            disabled={disabled}
            value={value.gstinUin}
            onChange={(e) => set('gstinUin', e.target.value.toUpperCase())}
            placeholder="15-character GSTIN"
          />
        </div>
      </div>
    </div>
  );
}

export function InvoiceFormPage() {
  const { id } = useParams();
  const isEditing = Boolean(id);
  const navigate = useNavigate();
  const qc = useQueryClient();
  const { showToast } = useToast();

  const [initialized, setInitialized] = useState(false);
  const [form, setForm] = useState({
    referenceNumber: '',
    invoiceDate: toDateInputValue(new Date()),
    dueDate: '',
    invoiceType: 'gst',
    pricingMode: 'exclusive',
    supplyType: 'intra_state',
    placeOfSupply: '',
    reverseCharge: false,
    sameAsBillTo: true,
    billTo: { ...EMPTY_PARTY },
    shippedTo: { ...EMPTY_PARTY },
    invoiceDiscount: '0',
    applyRoundOff: true,
    declaration: '',
    terms: '',
  });
  const [items, setItems] = useState([createEmptyRow()]);

  const [preview, setPreview] = useState(null);
  const [previewError, setPreviewError] = useState('');
  const [calculating, setCalculating] = useState(false);
  const [saving, setSaving] = useState(false);
  const [issueConfirmOpen, setIssueConfirmOpen] = useState(false);

  const settingsQuery = useQuery({
    queryKey: ['settings'],
    queryFn: settingsApi.get,
  });

  const productsQuery = useQuery({
    queryKey: ['products', 'active-picker'],
    queryFn: () =>
      productsApi.list({ page: 1, limit: 100, isActive: 'true', sortBy: 'productName', sortOrder: 'asc' }),
  });

  const existingQuery = useQuery({
    queryKey: ['invoices', id],
    queryFn: () => invoicesApi.get(id),
    enabled: isEditing,
  });

  // Initialize form from settings (create) or existing draft (edit)
  useEffect(() => {
    if (initialized) return;

    if (isEditing && existingQuery.data) {
      const inv = existingQuery.data.invoice;
      if (inv.status !== 'draft') {
        navigate(`/invoices/${id}`, { replace: true });
        return;
      }
      setForm({
        referenceNumber: inv.referenceNumber || '',
        invoiceDate: toDateInputValue(inv.invoiceDate),
        dueDate: inv.dueDate ? toDateInputValue(inv.dueDate) : '',
        invoiceType: inv.invoiceType,
        pricingMode: inv.pricingMode || 'exclusive',
        supplyType: inv.supplyType || 'intra_state',
        placeOfSupply: inv.placeOfSupply || '',
        reverseCharge: Boolean(inv.reverseCharge),
        sameAsBillTo: Boolean(inv.sameAsBillTo),
        billTo: { ...EMPTY_PARTY, ...(inv.billTo || {}) },
        shippedTo: { ...EMPTY_PARTY, ...(inv.shippedTo || {}) },
        invoiceDiscount: paiseToRupeeInput(inv.invoiceDiscountPaise || 0),
        applyRoundOff: inv.roundOffPaise !== 0,
        declaration: inv.declarationSnapshot || '',
        terms: inv.termsSnapshot || '',
      });
      setItems(
        inv.items.length > 0
          ? inv.items.map((item) => ({
              productId: item.productId || null,
              description: item.description || '',
              hsnSacCode: item.hsnSacCode || '',
              quantity: String(item.quantity ?? 1),
              unit: item.unit || '',
              unitPrice: paiseToRupeeInput(item.unitPricePaise || 0),
              discount: paiseToRupeeInput(item.discountPaise || 0),
              gstRate: item.gstRate !== undefined && item.gstRate !== null ? String(item.gstRate) : '',
            }))
          : [createEmptyRow()]
      );
      setInitialized(true);
    } else if (!isEditing && settingsQuery.data) {
      const s = settingsQuery.data;
      setForm((prev) => ({
        ...prev,
        invoiceType: s.invoiceSettings?.defaultTemplate || 'gst',
        placeOfSupply: s.address?.state || '',
        declaration: s.defaultDeclaration || '',
        terms: s.defaultTerms || '',
      }));
      setInitialized(true);
    }
  }, [initialized, isEditing, existingQuery.data, settingsQuery.data, id, navigate]);

  const buildItemsPayload = useMemo(() => {
    return () =>
      items.map((row) => ({
        productId: row.productId || null,
        description: row.description.trim(),
        hsnSacCode: row.hsnSacCode.trim(),
        quantity: Number(row.quantity),
        unit: row.unit.trim(),
        unitPricePaise: rupeesToPaise(row.unitPrice) ?? -1,
        discountPaise: row.discount === '' ? 0 : (rupeesToPaise(row.discount) ?? -1),
        ...(form.invoiceType === 'gst'
          ? { gstRate: row.gstRate === '' ? null : Number(row.gstRate) }
          : {}),
      }));
  }, [items, form.invoiceType]);

  // Debounced live calculation strictly from the backend API (zero GST math in React!)
  useEffect(() => {
    if (!initialized) return;

    const timer = window.setTimeout(async () => {
      const builtItems = buildItemsPayload();
      const canCalc =
        builtItems.length > 0 &&
        builtItems.every(
          (i) =>
            i.description &&
            Number.isFinite(i.quantity) &&
            i.quantity > 0 &&
            i.unitPricePaise >= 0 &&
            i.discountPaise >= 0 &&
            (form.invoiceType === 'simple' ||
              (i.gstRate !== null && i.gstRate !== undefined && Number.isFinite(i.gstRate)))
        );

      if (!canCalc) {
        setPreview(null);
        setPreviewError('');
        return;
      }

      setCalculating(true);
      setPreviewError('');
      try {
        const result = await invoicesApi.calculate({
          invoiceType: form.invoiceType,
          pricingMode: form.pricingMode,
          supplyType: form.invoiceType === 'gst' ? form.supplyType : null,
          items: builtItems,
          invoiceDiscountPaise: form.invoiceDiscount === '' ? 0 : (rupeesToPaise(form.invoiceDiscount) ?? 0),
          applyRoundOff: form.applyRoundOff,
        });
        setPreview(result);
      } catch (err) {
        setPreview(null);
        setPreviewError(getErrorMessage(err));
      } finally {
        setCalculating(false);
      }
    }, 350);

    return () => window.clearTimeout(timer);
  }, [
    initialized,
    items,
    form.invoiceType,
    form.pricingMode,
    form.supplyType,
    form.invoiceDiscount,
    form.applyRoundOff,
    buildItemsPayload,
  ]);

  const updateRow = (index, patch) => {
    setItems((prev) => prev.map((row, idx) => (idx === index ? { ...row, ...patch } : row)));
  };

  const handleSelectProduct = (index, productId) => {
    if (!productId) {
      updateRow(index, { productId: null });
      return;
    }
    const product = productsQuery.data?.data?.find((p) => p._id === productId);
    if (!product) return;

    updateRow(index, {
      productId: product._id,
      description: product.description
        ? `${product.productName} — ${product.description}`
        : product.productName,
      hsnSacCode: product.hsnSacCode || '',
      unit: product.unit || '',
      unitPrice: paiseToRupeeInput(product.sellingPricePaise),
      gstRate: product.gstRate !== null && product.gstRate !== undefined ? String(product.gstRate) : '',
    });
  };

  const buildFullPayload = () => {
    const builtItems = buildItemsPayload();
    if (builtItems.some((i) => !i.description)) {
      throw new Error('Every item row must have a description.');
    }
    if (builtItems.some((i) => !Number.isFinite(i.quantity) || i.quantity <= 0)) {
      throw new Error('Every item row must have a quantity greater than 0.');
    }
    if (builtItems.some((i) => i.unitPricePaise < 0)) {
      throw new Error('Every item row must have a valid unit price.');
    }
    if (
      form.invoiceType === 'gst' &&
      builtItems.some((i) => i.gstRate === null || i.gstRate === undefined || !Number.isFinite(i.gstRate))
    ) {
      throw new Error('Enter GST rate (0 for Exempt) for every line item on a GST invoice.');
    }

    const invoiceDiscountPaise =
      form.invoiceDiscount === '' ? 0 : rupeesToPaise(form.invoiceDiscount);
    if (invoiceDiscountPaise === null) {
      throw new Error('Invalid invoice discount amount.');
    }

    return {
      referenceNumber: form.referenceNumber.trim(),
      invoiceDate: form.invoiceDate,
      dueDate: form.dueDate || null,
      invoiceType: form.invoiceType,
      pricingMode: form.pricingMode,
      supplyType: form.invoiceType === 'gst' ? form.supplyType : null,
      placeOfSupply: form.placeOfSupply.trim(),
      reverseCharge: form.reverseCharge,
      sameAsBillTo: form.sameAsBillTo,
      billTo: form.billTo,
      shippedTo: form.sameAsBillTo ? form.billTo : form.shippedTo,
      items: builtItems,
      invoiceDiscountPaise,
      applyRoundOff: form.applyRoundOff,
      declaration: form.declaration,
      terms: form.terms,
    };
  };

  const saveDraft = async ({ shouldIssue = false } = {}) => {
    let payload;
    try {
      payload = buildFullPayload();
    } catch (err) {
      showToast(err.message, 'error');
      return;
    }

    setSaving(true);
    try {
      const saved = isEditing
        ? await invoicesApi.update(id, payload)
        : await invoicesApi.create(payload);
      const savedId = saved.invoice._id;

      qc.invalidateQueries({ queryKey: ['invoices'] });
      qc.invalidateQueries({ queryKey: ['reports'] });

      if (shouldIssue) {
        try {
          await invoicesApi.issue(savedId);
          qc.invalidateQueries({ queryKey: ['invoices'] });
          qc.invalidateQueries({ queryKey: ['reports'] });
          qc.invalidateQueries({ queryKey: ['credits'] });
          showToast('Invoice issued successfully!');
          navigate(`/invoices/${savedId}`);
        } catch (issueErr) {
          if (issueErr.status === 402 || issueErr.code === 'INSUFFICIENT_CREDITS') {
            showToast(
              'Draft saved! All invoice credits are used — please buy more credits to issue.',
              'error'
            );
            navigate('/credits/buy');
          } else {
            showToast(`Draft saved, but could not issue: ${getErrorMessage(issueErr)}`, 'error');
            navigate(`/invoices/${savedId}`);
          }
        }
      } else {
        showToast(isEditing ? 'Draft updated' : 'Draft saved');
        navigate(`/invoices/${savedId}`);
      }
    } catch (err) {
      showToast(getErrorMessage(err), 'error');
    } finally {
      setSaving(false);
      setIssueConfirmOpen(false);
    }
  };

  if (settingsQuery.isLoading || (isEditing && existingQuery.isLoading) || !initialized) {
    return <LoadingState message="Loading invoice editor..." />;
  }
  if (settingsQuery.error) {
    return <ErrorBanner error={settingsQuery.error} onRetry={settingsQuery.refetch} />;
  }
  if (isEditing && existingQuery.error) {
    return <ErrorBanner error={existingQuery.error} onRetry={existingQuery.refetch} />;
  }

  const products = productsQuery.data?.data || [];
  const prefixMissing = !settingsQuery.data?.invoiceSettings?.prefix;

  return (
    <div>
      <div className="page-header">
        <div>
          <h1>{isEditing ? 'Edit Draft Invoice' : 'Create Invoice'}</h1>
          <p>Totals and GST taxes are calculated live by the backend engine.</p>
        </div>
        <div className="btn-group">
          <button
            type="button"
            className="btn btn-outline"
            disabled={saving}
            onClick={() => saveDraft({ shouldIssue: false })}
          >
            <Save size={16} /> Save Draft
          </button>
          <button
            type="button"
            className="btn btn-green"
            disabled={saving}
            onClick={() => setIssueConfirmOpen(true)}
          >
            <Send size={16} /> Issue Invoice
          </button>
        </div>
      </div>

      {prefixMissing ? (
        <div className="alert alert-warning">
          <AlertTriangle size={18} style={{ flexShrink: 0, marginTop: 1 }} />
          <div>
            Invoice prefix is not configured yet in <strong>Business Settings</strong>. You can save
            drafts now, but you must set a prefix before issuing an invoice.
          </div>
        </div>
      ) : null}

      <div className="card">
        <h2 className="card-title">Invoice Details</h2>
        <div className="grid-3" style={{ marginBottom: 12 }}>
          <div className="field">
            <label>Invoice Type</label>
            <select
              value={form.invoiceType}
              onChange={(e) => setForm({ ...form, invoiceType: e.target.value })}
            >
              <option value="gst">GST Tax Invoice</option>
              <option value="simple">Simple Invoice (No GST)</option>
            </select>
          </div>
          <div className="field">
            <label>Invoice Date *</label>
            <input
              type="date"
              required
              value={form.invoiceDate}
              onChange={(e) => setForm({ ...form, invoiceDate: e.target.value })}
            />
          </div>
          <div className="field">
            <label>Due Date (optional)</label>
            <input
              type="date"
              value={form.dueDate}
              onChange={(e) => setForm({ ...form, dueDate: e.target.value })}
            />
          </div>
        </div>

        <div className="grid-3">
          <div className="field">
            <label>Reference / PO Number</label>
            <input
              value={form.referenceNumber}
              onChange={(e) => setForm({ ...form, referenceNumber: e.target.value })}
              placeholder="Optional"
            />
          </div>
          {form.invoiceType === 'gst' ? (
            <>
              <div className="field">
                <label>Supply Type *</label>
                <select
                  value={form.supplyType}
                  onChange={(e) => setForm({ ...form, supplyType: e.target.value })}
                >
                  <option value="intra_state">Intra-State (CGST + SGST)</option>
                  <option value="inter_state">Inter-State (IGST)</option>
                </select>
              </div>
              <div className="field">
                <label>Pricing Mode</label>
                <select
                  value={form.pricingMode}
                  onChange={(e) => setForm({ ...form, pricingMode: e.target.value })}
                >
                  <option value="exclusive">Tax Exclusive (Add GST on top)</option>
                  <option value="inclusive">Tax Inclusive (Rate includes GST)</option>
                </select>
              </div>
            </>
          ) : null}
        </div>

        {form.invoiceType === 'gst' ? (
          <div className="grid-2" style={{ marginTop: 12, alignItems: 'end' }}>
            <div className="field">
              <label>Place of Supply</label>
              <input
                value={form.placeOfSupply}
                onChange={(e) => setForm({ ...form, placeOfSupply: e.target.value })}
                placeholder="e.g., Maharashtra (27)"
              />
            </div>
            <label className="checkbox-row" style={{ paddingBottom: 9 }}>
              <input
                type="checkbox"
                checked={form.reverseCharge}
                onChange={(e) => setForm({ ...form, reverseCharge: e.target.checked })}
              />
              Reverse Charge Applicable
            </label>
          </div>
        ) : null}
      </div>

      <div className="grid-2" style={{ marginBottom: 16 }}>
        <div className="card">
          <h2 className="card-title">Billed To</h2>
          <PartyFields
            value={form.billTo}
            onChange={(billTo) => setForm((prev) => ({ ...prev, billTo }))}
          />
        </div>

        <div className="card">
          <h2 className="card-title">
            <span>Shipped To</span>
            <label className="checkbox-row" style={{ fontSize: '0.8rem', fontWeight: 600 }}>
              <input
                type="checkbox"
                checked={form.sameAsBillTo}
                onChange={(e) =>
                  setForm((prev) => ({
                    ...prev,
                    sameAsBillTo: e.target.checked,
                    shippedTo: e.target.checked ? { ...prev.billTo } : { ...prev.shippedTo },
                  }))
                }
              />
              Same as Bill To
            </label>
          </h2>
          <PartyFields
            value={form.sameAsBillTo ? form.billTo : form.shippedTo}
            disabled={form.sameAsBillTo}
            onChange={(shippedTo) => setForm((prev) => ({ ...prev, shippedTo }))}
          />
        </div>
      </div>

      <div className="card">
        <div className="card-title">
          <span>Line Items</span>
          <button
            type="button"
            className="btn btn-outline btn-sm"
            onClick={() => setItems((prev) => [...prev, createEmptyRow()])}
          >
            <Plus size={15} /> Add Item Row
          </button>
        </div>

        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th style={{ minWidth: 165 }}>Load Product (optional)</th>
                <th style={{ minWidth: 210 }}>Description *</th>
                {form.invoiceType === 'gst' ? <th style={{ minWidth: 100 }}>HSN/SAC</th> : null}
                <th style={{ minWidth: 80 }}>Qty *</th>
                <th style={{ minWidth: 75 }}>Unit</th>
                <th style={{ minWidth: 100 }}>Rate (₹) *</th>
                <th style={{ minWidth: 90 }}>Disc (₹)</th>
                {form.invoiceType === 'gst' ? <th style={{ minWidth: 85 }}>GST % *</th> : null}
                <th className="text-right" style={{ minWidth: 105 }}>Line Total</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {items.map((row, idx) => {
                const calcLine = preview?.items?.[idx];
                return (
                  <tr key={idx}>
                    <td>
                      <select
                        value={row.productId || ''}
                        onChange={(e) => handleSelectProduct(idx, e.target.value)}
                        style={{
                          width: '100%',
                          padding: '6px 8px',
                          border: '1px solid var(--border-strong)',
                          borderRadius: 6,
                        }}
                      >
                        <option value="">Manual item</option>
                        {products.map((p) => (
                          <option key={p._id} value={p._id}>
                            {p.productName}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td>
                      <input
                        value={row.description}
                        onChange={(e) => updateRow(idx, { description: e.target.value })}
                        placeholder="Item description"
                        style={{
                          width: '100%',
                          padding: '6px 8px',
                          border: '1px solid var(--border-strong)',
                          borderRadius: 6,
                        }}
                      />
                    </td>
                    {form.invoiceType === 'gst' ? (
                      <td>
                        <input
                          value={row.hsnSacCode}
                          onChange={(e) => updateRow(idx, { hsnSacCode: e.target.value })}
                          placeholder="HSN/SAC"
                          style={{
                            width: '100%',
                            padding: '6px 8px',
                            border: '1px solid var(--border-strong)',
                            borderRadius: 6,
                          }}
                        />
                      </td>
                    ) : null}
                    <td>
                      <input
                        type="number"
                        step="0.01"
                        min="0.01"
                        value={row.quantity}
                        onChange={(e) => updateRow(idx, { quantity: e.target.value })}
                        style={{
                          width: '100%',
                          padding: '6px 8px',
                          border: '1px solid var(--border-strong)',
                          borderRadius: 6,
                        }}
                      />
                    </td>
                    <td>
                      <input
                        value={row.unit}
                        onChange={(e) => updateRow(idx, { unit: e.target.value })}
                        placeholder="Pcs."
                        style={{
                          width: '100%',
                          padding: '6px 8px',
                          border: '1px solid var(--border-strong)',
                          borderRadius: 6,
                        }}
                      />
                    </td>
                    <td>
                      <input
                        type="number"
                        step="0.01"
                        min="0"
                        value={row.unitPrice}
                        onChange={(e) => updateRow(idx, { unitPrice: e.target.value })}
                        placeholder="0.00"
                        style={{
                          width: '100%',
                          padding: '6px 8px',
                          border: '1px solid var(--border-strong)',
                          borderRadius: 6,
                        }}
                      />
                    </td>
                    <td>
                      <input
                        type="number"
                        step="0.01"
                        min="0"
                        value={row.discount}
                        onChange={(e) => updateRow(idx, { discount: e.target.value })}
                        placeholder="0.00"
                        style={{
                          width: '100%',
                          padding: '6px 8px',
                          border: '1px solid var(--border-strong)',
                          borderRadius: 6,
                        }}
                      />
                    </td>
                    {form.invoiceType === 'gst' ? (
                      <td>
                        <input
                          type="number"
                          step="0.01"
                          min="0"
                          max="100"
                          value={row.gstRate}
                          onChange={(e) => updateRow(idx, { gstRate: e.target.value })}
                          placeholder="0 / 12 / 18"
                          style={{
                            width: '100%',
                            padding: '6px 8px',
                            border: '1px solid var(--border-strong)',
                            borderRadius: 6,
                          }}
                        />
                      </td>
                    ) : null}
                    <td className="text-right mono" style={{ fontWeight: 700 }}>
                      {calcLine ? formatPaise(calcLine.lineTotalPaise) : '—'}
                    </td>
                    <td className="text-center">
                      <button
                        type="button"
                        className="btn-icon danger"
                        title="Remove row"
                        disabled={items.length === 1}
                        onClick={() => setItems((prev) => prev.filter((_, i) => i !== idx))}
                      >
                        <Trash2 size={15} />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      <div className="grid-2" style={{ marginTop: 16 }}>
        <div className="card">
          <h2 className="card-title">Declaration & Terms</h2>
          <div className="field" style={{ marginBottom: 12 }}>
            <label>Declaration</label>
            <textarea
              rows={3}
              value={form.declaration}
              onChange={(e) => setForm({ ...form, declaration: e.target.value })}
            />
          </div>
          <div className="field">
            <label>Terms & Conditions</label>
            <textarea
              rows={3}
              value={form.terms}
              onChange={(e) => setForm({ ...form, terms: e.target.value })}
            />
          </div>
        </div>

        <div className="card">
          <h2 className="card-title">
            <span>Totals (Calculated by Backend)</span>
            {calculating ? <span className="muted">Calculating...</span> : null}
          </h2>

          <div className="grid-2" style={{ marginBottom: 14, alignItems: 'end' }}>
            <div className="field">
              <label>Invoice Discount (₹)</label>
              <input
                type="number"
                step="0.01"
                min="0"
                value={form.invoiceDiscount}
                onChange={(e) => setForm({ ...form, invoiceDiscount: e.target.value })}
              />
            </div>
            <label className="checkbox-row" style={{ paddingBottom: 9 }}>
              <input
                type="checkbox"
                checked={form.applyRoundOff}
                onChange={(e) => setForm({ ...form, applyRoundOff: e.target.checked })}
              />
              Round off to nearest ₹1
            </label>
          </div>

          {previewError ? <ErrorBanner error={previewError} /> : null}

          <div className="summary-panel">
            <div className="summary-row">
              <span>Taxable Subtotal</span>
              <strong className="mono">
                {preview ? formatPaise(preview.subtotalPaise) : '—'}
              </strong>
            </div>

            {form.invoiceType === 'gst' && preview ? (
              <>
                {form.supplyType === 'intra_state' ? (
                  <>
                    <div className="summary-row">
                      <span>CGST</span>
                      <span className="mono">{formatPaise(preview.taxSummary.cgstPaise)}</span>
                    </div>
                    <div className="summary-row">
                      <span>SGST</span>
                      <span className="mono">{formatPaise(preview.taxSummary.sgstPaise)}</span>
                    </div>
                  </>
                ) : (
                  <div className="summary-row">
                    <span>IGST</span>
                    <span className="mono">{formatPaise(preview.taxSummary.igstPaise)}</span>
                  </div>
                )}
              </>
            ) : null}

            {preview && preview.invoiceDiscountPaise > 0 ? (
              <div className="summary-row">
                <span>Invoice Discount</span>
                <span className="mono">- {formatPaise(preview.invoiceDiscountPaise)}</span>
              </div>
            ) : null}

            {preview && preview.roundOffPaise !== 0 ? (
              <div className="summary-row">
                <span>Round Off</span>
                <span className="mono">
                  {preview.roundOffPaise > 0 ? '+' : ''}
                  {formatPaise(preview.roundOffPaise)}
                </span>
              </div>
            ) : null}

            <div className="summary-row total">
              <span>Grand Total</span>
              <span className="mono">
                {preview ? formatPaise(preview.grandTotalPaise) : '—'}
              </span>
            </div>

            {preview?.amountInWords ? (
              <div className="muted" style={{ marginTop: 8, fontWeight: 600 }}>
                {preview.amountInWords}
              </div>
            ) : null}
          </div>
        </div>
      </div>

      <ConfirmDialog
        open={issueConfirmOpen}
        title="Issue Invoice?"
        message="Issuing assigns a permanent sequential invoice number and locks all business, customer, bank, and item snapshots. Issued invoices cannot be edited later."
        confirmLabel="Save & Issue Now"
        loading={saving}
        onConfirm={() => saveDraft({ shouldIssue: true })}
        onClose={() => setIssueConfirmOpen(false)}
      />
    </div>
  );
}
