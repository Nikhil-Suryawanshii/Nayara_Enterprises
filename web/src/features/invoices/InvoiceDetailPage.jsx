import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowLeft,
  Ban,
  CreditCard,
  Download,
  Eye,
  Pencil,
  Printer,
  Send,
  Share2,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { getErrorMessage } from '../../api/client.js';
import { invoicesApi } from '../../api/invoices.api.js';
import { paymentsApi } from '../../api/payments.api.js';
import { ConfirmDialog } from '../../components/ConfirmDialog.jsx';
import { Modal } from '../../components/Modal.jsx';
import { ErrorBanner, LoadingState, useToast } from '../../components/States.jsx';
import { StatusBadge } from '../../components/StatusBadge.jsx';
import { formatDateIN, toDateInputValue } from '../../utils/date.js';
import { formatPaise, paiseToRupeeInput, rupeesToPaise } from '../../utils/money.js';

export function InvoiceDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const { showToast } = useToast();

  const [pdfModal, setPdfModal] = useState({ open: false, url: '', filename: '' });
  const [issueOpen, setIssueOpen] = useState(false);
  const [noCreditsOpen, setNoCreditsOpen] = useState(false);
  const [cancelOpen, setCancelOpen] = useState(false);
  const [cancelReason, setCancelReason] = useState('');
  const [payOpen, setPayOpen] = useState(false);
  const [payForm, setPayForm] = useState({
    amount: '',
    paymentMode: 'upi',
    transactionRef: '',
    paymentDate: toDateInputValue(new Date()),
    notes: '',
  });

  useEffect(() => {
    return () => {
      if (pdfModal.url) URL.revokeObjectURL(pdfModal.url);
    };
  }, [pdfModal.url]);

  const invoiceQuery = useQuery({
    queryKey: ['invoices', id],
    queryFn: () => invoicesApi.get(id),
  });

  const paymentsQuery = useQuery({
    queryKey: ['invoices', id, 'payments'],
    queryFn: () => invoicesApi.payments(id),
  });

  const issueMutation = useMutation({
    mutationFn: () => invoicesApi.issue(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['invoices'] });
      qc.invalidateQueries({ queryKey: ['reports'] });
      qc.invalidateQueries({ queryKey: ['credits'] });
      showToast('Invoice issued successfully');
      setIssueOpen(false);
    },
    onError: (err) => {
      if (err.status === 402 || err.code === 'INSUFFICIENT_CREDITS') {
        setIssueOpen(false);
        setNoCreditsOpen(true);
      } else {
        showToast(getErrorMessage(err), 'error');
      }
    },
  });

  const cancelMutation = useMutation({
    mutationFn: () => invoicesApi.cancel(id, cancelReason),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['invoices'] });
      qc.invalidateQueries({ queryKey: ['reports'] });
      showToast('Invoice cancelled');
      setCancelOpen(false);
      setCancelReason('');
    },
    onError: (err) => showToast(getErrorMessage(err), 'error'),
  });

  const paymentMutation = useMutation({
    mutationFn: (payload) => paymentsApi.create(payload),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['invoices'] });
      qc.invalidateQueries({ queryKey: ['payments'] });
      qc.invalidateQueries({ queryKey: ['reports'] });
      showToast('Payment recorded');
      setPayOpen(false);
    },
    onError: (err) => showToast(getErrorMessage(err), 'error'),
  });

  const handlePreviewPdf = async () => {
    try {
      const { blob, filename } = await invoicesApi.fetchPdfBlob(id, false);
      if (pdfModal.url) URL.revokeObjectURL(pdfModal.url);
      setPdfModal({ open: true, url: URL.createObjectURL(blob), filename });
    } catch (err) {
      showToast(getErrorMessage(err), 'error');
    }
  };

  const handleDownloadPdf = async () => {
    try {
      const { blob, filename } = await invoicesApi.fetchPdfBlob(id, true);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (err) {
      showToast(getErrorMessage(err), 'error');
    }
  };

  const handlePrintPdf = async () => {
    try {
      const { blob } = await invoicesApi.fetchPdfBlob(id, false);
      const url = URL.createObjectURL(blob);
      const win = window.open(url, '_blank');
      if (!win) showToast('Please allow popups to print PDF', 'error');
      setTimeout(() => URL.revokeObjectURL(url), 60000);
    } catch (err) {
      showToast(getErrorMessage(err), 'error');
    }
  };

  const handleSharePdf = async () => {
    try {
      const { blob, filename } = await invoicesApi.fetchPdfBlob(id, true);
      const file = new File([blob], filename, { type: 'application/pdf' });
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({ title: filename, files: [file] });
      } else {
        await handleDownloadPdf();
        showToast('Share not supported in this browser — PDF downloaded instead');
      }
    } catch (err) {
      if (err?.name !== 'AbortError') showToast(getErrorMessage(err), 'error');
    }
  };

  if (invoiceQuery.isLoading) return <LoadingState message="Loading invoice..." />;
  if (invoiceQuery.error) {
    return <ErrorBanner error={invoiceQuery.error} onRetry={invoiceQuery.refetch} />;
  }

  const { invoice: inv, amountInWords } = invoiceQuery.data;
  const payments = paymentsQuery.data || [];
  const isDraft = inv.status === 'draft';
  const canPay = inv.status === 'issued' || inv.status === 'partially_paid';
  const canCancel = inv.status === 'issued' && inv.amountPaidPaise === 0;

  const openPayModal = () => {
    setPayForm({
      amount: paiseToRupeeInput(inv.balanceAmountPaise),
      paymentMode: 'upi',
      transactionRef: '',
      paymentDate: toDateInputValue(new Date()),
      notes: '',
    });
    setPayOpen(true);
  };

  const submitPayment = (e) => {
    e.preventDefault();
    const amountPaise = rupeesToPaise(payForm.amount);
    if (!amountPaise || amountPaise <= 0) {
      showToast('Enter a valid payment amount', 'error');
      return;
    }
    paymentMutation.mutate({
      invoiceId: inv._id,
      amountPaise,
      paymentMode: payForm.paymentMode,
      transactionRef: payForm.transactionRef,
      paymentDate: payForm.paymentDate,
      notes: payForm.notes,
    });
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <Link to="/invoices" className="muted" style={{ display: 'inline-flex', alignItems: 'center', gap: 4, marginBottom: 4 }}>
            <ArrowLeft size={14} /> Back to Invoices
          </Link>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
            <h1>{inv.invoiceNumber || 'DRAFT INVOICE'}</h1>
            <StatusBadge status={inv.status} />
          </div>
          <p>
            Dated {formatDateIN(inv.invoiceDate)} · {inv.invoiceType.toUpperCase()}
            {inv.supplyType ? ` · ${inv.supplyType === 'intra_state' ? 'Intra-State' : 'Inter-State'}` : ''}
          </p>
        </div>

        <div className="btn-group">
          <button type="button" className="btn btn-outline btn-sm" onClick={handlePreviewPdf}>
            <Eye size={15} /> Preview PDF
          </button>
          <button type="button" className="btn btn-outline btn-sm" onClick={handleDownloadPdf}>
            <Download size={15} /> Download
          </button>
          <button type="button" className="btn btn-outline btn-sm" onClick={handlePrintPdf}>
            <Printer size={15} /> Print
          </button>
          <button type="button" className="btn btn-outline btn-sm" onClick={handleSharePdf}>
            <Share2 size={15} /> Share
          </button>

          {isDraft ? (
            <>
              <Link to={`/invoices/${inv._id}/edit`} className="btn btn-primary btn-sm">
                <Pencil size={15} /> Edit Draft
              </Link>
              <button type="button" className="btn btn-green btn-sm" onClick={() => setIssueOpen(true)}>
                <Send size={15} /> Issue
              </button>
            </>
          ) : null}

          {canPay ? (
            <button type="button" className="btn btn-green btn-sm" onClick={openPayModal}>
              <CreditCard size={15} /> Record Payment
            </button>
          ) : null}

          {canCancel ? (
            <button
              type="button"
              className="btn btn-danger-outline btn-sm"
              onClick={() => setCancelOpen(true)}
            >
              <Ban size={15} /> Cancel
            </button>
          ) : null}
        </div>
      </div>

      {inv.status === 'cancelled' && inv.cancellationReason ? (
        <div className="alert alert-error">
          <strong>Cancelled:</strong>&nbsp;{inv.cancellationReason}
        </div>
      ) : null}

      <div className="grid-2" style={{ marginBottom: 16 }}>
        <div className="card">
          <h2 className="card-title">Billed To</h2>
          <strong>{inv.billTo?.customerName || '—'}</strong>
          {inv.billTo?.address ? <div className="muted" style={{ marginTop: 4 }}>{inv.billTo.address}</div> : null}
          <div style={{ marginTop: 10, fontSize: '0.84rem', display: 'grid', gap: 3 }}>
            <div>PAN: {inv.billTo?.pan || '—'}</div>
            <div>Email: {inv.billTo?.email || '—'}</div>
            <div>Mobile: {inv.billTo?.mobile || '—'}</div>
            <div>GSTIN/UIN: {inv.billTo?.gstinUin || '—'}</div>
          </div>
        </div>
        <div className="card">
          <h2 className="card-title">Shipped To</h2>
          <strong>{inv.shippedTo?.customerName || '—'}</strong>
          {inv.shippedTo?.address ? <div className="muted" style={{ marginTop: 4 }}>{inv.shippedTo.address}</div> : null}
          <div style={{ marginTop: 10, fontSize: '0.84rem', display: 'grid', gap: 3 }}>
            <div>PAN: {inv.shippedTo?.pan || '—'}</div>
            <div>Email: {inv.shippedTo?.email || '—'}</div>
            <div>Mobile: {inv.shippedTo?.mobile || '—'}</div>
            <div>GSTIN/UIN: {inv.shippedTo?.gstinUin || '—'}</div>
          </div>
        </div>
      </div>

      <div className="card">
        <h2 className="card-title">Items</h2>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Description</th>
                {inv.invoiceType === 'gst' ? <th>HSN/SAC</th> : null}
                <th className="text-right">Qty</th>
                <th>Unit</th>
                <th className="text-right">Rate</th>
                {inv.invoiceType === 'gst' ? <th className="text-right">Tax</th> : null}
                <th className="text-right">Line Total</th>
              </tr>
            </thead>
            <tbody>
              {inv.items.map((item, idx) => (
                <tr key={idx}>
                  <td>
                    <strong>{item.description}</strong>
                    {item.discountPaise > 0 ? (
                      <div className="muted">Discount: -{formatPaise(item.discountPaise)}</div>
                    ) : null}
                  </td>
                  {inv.invoiceType === 'gst' ? <td className="mono">{item.hsnSacCode || '—'}</td> : null}
                  <td className="text-right mono">{Number(item.quantity).toFixed(2)}</td>
                  <td>{item.unit || '—'}</td>
                  <td className="text-right mono">{formatPaise(item.unitPricePaise)}</td>
                  {inv.invoiceType === 'gst' ? (
                    <td className="text-right mono">
                      {item.gstRate === 0
                        ? 'Exempt'
                        : `${item.gstRate}% (${formatPaise(
                            item.cgstAmountPaise + item.sgstAmountPaise + item.igstAmountPaise
                          )})`}
                    </td>
                  ) : null}
                  <td className="text-right mono" style={{ fontWeight: 700 }}>
                    {formatPaise(item.lineTotalPaise)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="grid-2" style={{ marginTop: 16 }}>
          <div>
            <div className="muted" style={{ fontWeight: 600 }}>Amount in Words</div>
            <div style={{ fontWeight: 700, marginTop: 4 }}>{amountInWords}</div>
          </div>
          <div className="summary-panel">
            <div className="summary-row">
              <span>Taxable Subtotal</span>
              <span className="mono">{formatPaise(inv.subtotalPaise)}</span>
            </div>
            {inv.invoiceType === 'gst' ? (
              inv.supplyType === 'inter_state' ? (
                <div className="summary-row">
                  <span>IGST</span>
                  <span className="mono">{formatPaise(inv.taxSummary.igstPaise)}</span>
                </div>
              ) : (
                <>
                  <div className="summary-row">
                    <span>CGST</span>
                    <span className="mono">{formatPaise(inv.taxSummary.cgstPaise)}</span>
                  </div>
                  <div className="summary-row">
                    <span>SGST</span>
                    <span className="mono">{formatPaise(inv.taxSummary.sgstPaise)}</span>
                  </div>
                </>
              )
            ) : null}
            {inv.invoiceDiscountPaise > 0 ? (
              <div className="summary-row">
                <span>Invoice Discount</span>
                <span className="mono">- {formatPaise(inv.invoiceDiscountPaise)}</span>
              </div>
            ) : null}
            {inv.roundOffPaise !== 0 ? (
              <div className="summary-row">
                <span>Round Off</span>
                <span className="mono">
                  {inv.roundOffPaise > 0 ? '+' : ''}
                  {formatPaise(inv.roundOffPaise)}
                </span>
              </div>
            ) : null}
            <div className="summary-row total">
              <span>Grand Total</span>
              <span className="mono">{formatPaise(inv.grandTotalPaise)}</span>
            </div>
            <div className="summary-row" style={{ marginTop: 6 }}>
              <span>Amount Paid</span>
              <strong className="mono" style={{ color: 'var(--green-dark)' }}>
                {formatPaise(inv.amountPaidPaise)}
              </strong>
            </div>
            <div className="summary-row">
              <span>Balance Due</span>
              <strong className="mono" style={{ color: inv.balanceAmountPaise > 0 ? 'var(--warning)' : 'var(--green-dark)' }}>
                {formatPaise(inv.balanceAmountPaise)}
              </strong>
            </div>
          </div>
        </div>
      </div>

      {!isDraft ? (
        <div className="card">
          <h2 className="card-title">
            <span>Payment History</span>
            {canPay ? (
              <button type="button" className="btn btn-green btn-sm" onClick={openPayModal}>
                <CreditCard size={15} /> Record Payment
              </button>
            ) : null}
          </h2>
          {payments.length === 0 ? (
            <p className="muted" style={{ margin: 0 }}>
              No payments recorded yet.
            </p>
          ) : (
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>Mode</th>
                    <th>Reference</th>
                    <th>Notes</th>
                    <th>Status</th>
                    <th className="text-right">Amount</th>
                  </tr>
                </thead>
                <tbody>
                  {payments.map((p) => (
                    <tr key={p._id}>
                      <td>{formatDateIN(p.paymentDate)}</td>
                      <td style={{ textTransform: 'uppercase', fontSize: '0.8rem', fontWeight: 600 }}>
                        {p.paymentMode.replace('_', ' ')}
                      </td>
                      <td className="mono">{p.transactionRef || '—'}</td>
                      <td className="muted">{p.notes || '—'}</td>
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
          )}
        </div>
      ) : null}

      <Modal
        open={pdfModal.open}
        title={pdfModal.filename || 'PDF Preview'}
        large
        onClose={() => {
          if (pdfModal.url) URL.revokeObjectURL(pdfModal.url);
          setPdfModal({ open: false, url: '', filename: '' });
        }}
        footer={
          <>
            <button type="button" className="btn btn-outline" onClick={handleDownloadPdf}>
              <Download size={15} /> Download PDF
            </button>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => {
                if (pdfModal.url) URL.revokeObjectURL(pdfModal.url);
                setPdfModal({ open: false, url: '', filename: '' });
              }}
            >
              Close
            </button>
          </>
        }
      >
        {pdfModal.url ? (
          <iframe src={pdfModal.url} title="Invoice PDF Preview" className="pdf-frame" />
        ) : null}
      </Modal>

      <ConfirmDialog
        open={issueOpen}
        title="Issue Invoice?"
        message="Issuing assigns a permanent invoice number, deducts 1 invoice credit, and freezes all snapshots. Issued invoices cannot be edited."
        confirmLabel="Issue Now"
        loading={issueMutation.isPending}
        onConfirm={() => issueMutation.mutate()}
        onClose={() => setIssueOpen(false)}
      />

      <ConfirmDialog
        open={noCreditsOpen}
        title="All Invoice Credits Used"
        message="Your draft invoice is safely saved. Please request more invoice credits via UPI payment to issue new invoices."
        confirmLabel="Buy More Credits"
        onConfirm={() => {
          setNoCreditsOpen(false);
          navigate('/credits/buy');
        }}
        onClose={() => setNoCreditsOpen(false)}
      />

      <ConfirmDialog
        open={cancelOpen}
        title="Cancel Issued Invoice?"
        message="This marks the invoice as CANCELLED while keeping it in your history for audit safety."
        confirmLabel="Cancel Invoice"
        danger
        loading={cancelMutation.isPending}
        onConfirm={() => cancelMutation.mutate()}
        onClose={() => setCancelOpen(false)}
      >
        <div className="field">
          <label>Cancellation Reason (optional)</label>
          <input
            value={cancelReason}
            onChange={(e) => setCancelReason(e.target.value)}
            placeholder="e.g., Entered wrong quantity"
          />
        </div>
      </ConfirmDialog>

      <Modal
        open={payOpen}
        title="Record Payment"
        onClose={() => setPayOpen(false)}
        footer={
          <>
            <button type="button" className="btn btn-outline" onClick={() => setPayOpen(false)}>
              Cancel
            </button>
            <button
              type="submit"
              form="detail-pay-form"
              className="btn btn-green"
              disabled={paymentMutation.isPending}
            >
              {paymentMutation.isPending ? 'Saving...' : 'Save Payment'}
            </button>
          </>
        }
      >
        <form id="detail-pay-form" onSubmit={submitPayment} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div className="muted">
            Remaining balance: <strong className="mono">{formatPaise(inv.balanceAmountPaise)}</strong>
          </div>
          <div className="grid-2">
            <div className="field">
              <label>Amount (₹) *</label>
              <input
                type="number"
                step="0.01"
                min="0.01"
                required
                value={payForm.amount}
                onChange={(e) => setPayForm({ ...payForm, amount: e.target.value })}
              />
            </div>
            <div className="field">
              <label>Payment Date *</label>
              <input
                type="date"
                required
                value={payForm.paymentDate}
                onChange={(e) => setPayForm({ ...payForm, paymentDate: e.target.value })}
              />
            </div>
          </div>
          <div className="grid-2">
            <div className="field">
              <label>Payment Mode</label>
              <select
                value={payForm.paymentMode}
                onChange={(e) => setPayForm({ ...payForm, paymentMode: e.target.value })}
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
                value={payForm.transactionRef}
                onChange={(e) => setPayForm({ ...payForm, transactionRef: e.target.value })}
                placeholder="Optional"
              />
            </div>
          </div>
          <div className="field">
            <label>Notes</label>
            <textarea
              rows={2}
              value={payForm.notes}
              onChange={(e) => setPayForm({ ...payForm, notes: e.target.value })}
              placeholder="Optional"
            />
          </div>
        </form>
      </Modal>
    </div>
  );
}
