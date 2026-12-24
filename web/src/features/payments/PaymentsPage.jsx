import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { getErrorMessage } from '../../api/client.js';
import { invoicesApi } from '../../api/invoices.api.js';
import { paymentsApi } from '../../api/payments.api.js';
import { Modal } from '../../components/Modal.jsx';
import { Pagination } from '../../components/Pagination.jsx';
import { EmptyState, ErrorBanner, LoadingState, useToast } from '../../components/States.jsx';
import { StatusBadge } from '../../components/StatusBadge.jsx';
import { formatDateIN, toDateInputValue } from '../../utils/date.js';
import { formatPaise, paiseToRupeeInput, rupeesToPaise } from '../../utils/money.js';

export function PaymentsPage() {
  const qc = useQueryClient();
  const { showToast } = useToast();
  const [paymentMode, setPaymentMode] = useState('');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [page, setPage] = useState(1);

  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState({
    invoiceId: '',
    amount: '',
    paymentMode: 'upi',
    transactionRef: '',
    paymentDate: toDateInputValue(new Date()),
    notes: '',
  });

  const paymentsQuery = useQuery({
    queryKey: ['payments', { paymentMode, fromDate, toDate, page }],
    queryFn: () =>
      paymentsApi.list({
        page,
        limit: 15,
        paymentMode: paymentMode || undefined,
        fromDate: fromDate || undefined,
        toDate: toDate || undefined,
      }),
  });

  const unpaidInvoicesQuery = useQuery({
    queryKey: ['invoices', 'unpaid-picker'],
    queryFn: async () => {
      const [issued, partial] = await Promise.all([
        invoicesApi.list({ status: 'issued', page: 1, limit: 100 }),
        invoicesApi.list({ status: 'partially_paid', page: 1, limit: 100 }),
      ]);
      return [...partial.data, ...issued.data];
    },
    enabled: modalOpen,
  });

  const createMutation = useMutation({
    mutationFn: paymentsApi.create,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['payments'] });
      qc.invalidateQueries({ queryKey: ['invoices'] });
      qc.invalidateQueries({ queryKey: ['reports'] });
      showToast('Payment recorded');
      setModalOpen(false);
    },
    onError: (err) => showToast(getErrorMessage(err), 'error'),
  });

  const unpaidInvoices = unpaidInvoicesQuery.data || [];

  const handleSelectInvoice = (invoiceId) => {
    const inv = unpaidInvoices.find((i) => i._id === invoiceId);
    setForm((prev) => ({
      ...prev,
      invoiceId,
      amount: inv ? paiseToRupeeInput(inv.balanceAmountPaise) : '',
    }));
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    const amountPaise = rupeesToPaise(form.amount);
    if (!form.invoiceId || !amountPaise || amountPaise <= 0) {
      showToast('Select an invoice and enter a valid amount', 'error');
      return;
    }
    createMutation.mutate({
      invoiceId: form.invoiceId,
      amountPaise,
      paymentMode: form.paymentMode,
      transactionRef: form.transactionRef,
      paymentDate: form.paymentDate,
      notes: form.notes,
    });
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1>Payments</h1>
          <p>Track manual payments received (cash, UPI, bank transfer, cheque) against issued invoices.</p>
        </div>
        <button
          type="button"
          className="btn btn-green"
          onClick={() => {
            setForm({
              invoiceId: '',
              amount: '',
              paymentMode: 'upi',
              transactionRef: '',
              paymentDate: toDateInputValue(new Date()),
              notes: '',
            });
            setModalOpen(true);
          }}
        >
          <Plus size={16} /> Record Payment
        </button>
      </div>

      <div className="card">
        <div className="toolbar">
          <select
            value={paymentMode}
            onChange={(e) => {
              setPaymentMode(e.target.value);
              setPage(1);
            }}
          >
            <option value="">All Modes</option>
            <option value="cash">Cash</option>
            <option value="upi">UPI</option>
            <option value="bank_transfer">Bank Transfer</option>
            <option value="cheque">Cheque</option>
            <option value="card">Card</option>
            <option value="other">Other</option>
          </select>
          <input
            type="date"
            value={fromDate}
            onChange={(e) => {
              setFromDate(e.target.value);
              setPage(1);
            }}
          />
          <input
            type="date"
            value={toDate}
            onChange={(e) => {
              setToDate(e.target.value);
              setPage(1);
            }}
          />
        </div>

        {paymentsQuery.isLoading ? (
          <LoadingState />
        ) : paymentsQuery.error ? (
          <ErrorBanner error={paymentsQuery.error} onRetry={paymentsQuery.refetch} />
        ) : paymentsQuery.data.data.length === 0 ? (
          <EmptyState
            title="No payments recorded"
            description="Record received payments against issued invoices here."
          />
        ) : (
          <>
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>Invoice</th>
                    <th>Customer</th>
                    <th>Mode</th>
                    <th>Reference</th>
                    <th>Status</th>
                    <th className="text-right">Amount</th>
                  </tr>
                </thead>
                <tbody>
                  {paymentsQuery.data.data.map((p) => (
                    <tr key={p._id}>
                      <td>{formatDateIN(p.paymentDate)}</td>
                      <td>
                        {p.invoiceId?._id ? (
                          <Link
                            to={`/invoices/${p.invoiceId._id}`}
                            style={{ fontWeight: 700, color: 'var(--navy)' }}
                          >
                            {p.invoiceId.invoiceNumber || 'Invoice'}
                          </Link>
                        ) : (
                          '—'
                        )}
                      </td>
                      <td>{p.invoiceId?.billTo?.customerName || '—'}</td>
                      <td style={{ textTransform: 'uppercase', fontSize: '0.8rem', fontWeight: 600 }}>
                        {p.paymentMode.replace('_', ' ')}
                      </td>
                      <td className="mono">{p.transactionRef || '—'}</td>
                      <td>
                        <StatusBadge status={p.status} />
                      </td>
                      <td className="text-right mono" style={{ fontWeight: 700 }}>
                        {formatPaise(p.amountPaise)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Pagination meta={paymentsQuery.data.meta} onPageChange={setPage} />
          </>
        )}
      </div>

      <Modal
        open={modalOpen}
        title="Record Payment"
        onClose={() => setModalOpen(false)}
        footer={
          <>
            <button type="button" className="btn btn-outline" onClick={() => setModalOpen(false)}>
              Cancel
            </button>
            <button
              type="submit"
              form="payments-form"
              className="btn btn-green"
              disabled={createMutation.isPending}
            >
              {createMutation.isPending ? 'Saving...' : 'Save Payment'}
            </button>
          </>
        }
      >
        <form id="payments-form" onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div className="field">
            <label>Select Unpaid / Partially Paid Invoice *</label>
            <select
              required
              value={form.invoiceId}
              onChange={(e) => handleSelectInvoice(e.target.value)}
            >
              <option value="">Choose invoice...</option>
              {unpaidInvoices.map((inv) => (
                <option key={inv._id} value={inv._id}>
                  {inv.invoiceNumber} — {inv.billTo?.customerName} (Due:{' '}
                  {formatPaise(inv.balanceAmountPaise)})
                </option>
              ))}
            </select>
          </div>
          <div className="grid-2">
            <div className="field">
              <label>Amount (₹) *</label>
              <input
                type="number"
                step="0.01"
                min="0.01"
                required
                value={form.amount}
                onChange={(e) => setForm({ ...form, amount: e.target.value })}
              />
            </div>
            <div className="field">
              <label>Payment Date *</label>
              <input
                type="date"
                required
                value={form.paymentDate}
                onChange={(e) => setForm({ ...form, paymentDate: e.target.value })}
              />
            </div>
          </div>
          <div className="grid-2">
            <div className="field">
              <label>Payment Mode</label>
              <select
                value={form.paymentMode}
                onChange={(e) => setForm({ ...form, paymentMode: e.target.value })}
              >
                <option value="upi">UPI</option>
                <option value="bank_transfer">Bank Transfer</option>
                <option value="cash">Cash</option>
                <option value="cheque">Cheque</option>
                <option value="card">Card</option>
                <option value="other">Other</option>
              </select>
            </div>
            <div className="field">
              <label>Transaction / Ref No.</label>
              <input
                value={form.transactionRef}
                onChange={(e) => setForm({ ...form, transactionRef: e.target.value })}
              />
            </div>
          </div>
          <div className="field">
            <label>Notes</label>
            <textarea
              rows={2}
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
            />
          </div>
        </form>
      </Modal>
    </div>
  );
}
