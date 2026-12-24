import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Download, Eye, FilePlus2, Pencil, Search } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { getErrorMessage } from '../../api/client.js';
import { invoicesApi } from '../../api/invoices.api.js';
import { Pagination } from '../../components/Pagination.jsx';
import { EmptyState, ErrorBanner, LoadingState, useToast } from '../../components/States.jsx';
import { StatusBadge } from '../../components/StatusBadge.jsx';
import { formatDateIN } from '../../utils/date.js';
import { formatPaise } from '../../utils/money.js';

export function InvoicesListPage() {
  const qc = useQueryClient();
  const { showToast } = useToast();
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [invoiceType, setInvoiceType] = useState('');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [page, setPage] = useState(1);

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['invoices', { search, status, invoiceType, fromDate, toDate, page }],
    queryFn: () =>
      invoicesApi.list({
        page,
        limit: 15,
        search: search || undefined,
        status: status || undefined,
        invoiceType: invoiceType || undefined,
        fromDate: fromDate || undefined,
        toDate: toDate || undefined,
        sortBy: 'invoiceDate',
        sortOrder: 'desc',
      }),
  });

  const downloadMutation = useMutation({
    mutationFn: (id) => invoicesApi.fetchPdfBlob(id, true),
    onSuccess: ({ blob, filename }) => {
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      qc.invalidateQueries({ queryKey: ['invoices'] });
    },
    onError: (err) => showToast(getErrorMessage(err), 'error'),
  });

  return (
    <div>
      <div className="page-header">
        <div>
          <h1>Invoices</h1>
          <p>Search, filter, preview, edit drafts, and download A4 PDFs.</p>
        </div>
        <Link to="/invoices/new" className="btn btn-green">
          <FilePlus2 size={16} /> Create Invoice
        </Link>
      </div>

      <div className="card">
        <div className="toolbar">
          <div className="search-box">
            <Search size={16} />
            <input
              placeholder="Search invoice no, customer, mobile..."
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
            />
          </div>
          <select
            value={status}
            onChange={(e) => {
              setStatus(e.target.value);
              setPage(1);
            }}
          >
            <option value="">All Statuses</option>
            <option value="draft">Draft</option>
            <option value="issued">Issued</option>
            <option value="partially_paid">Partially Paid</option>
            <option value="paid">Paid</option>
            <option value="cancelled">Cancelled</option>
          </select>
          <select
            value={invoiceType}
            onChange={(e) => {
              setInvoiceType(e.target.value);
              setPage(1);
            }}
          >
            <option value="">All Types</option>
            <option value="gst">GST</option>
            <option value="simple">Simple</option>
          </select>
          <input
            type="date"
            title="From Date"
            value={fromDate}
            onChange={(e) => {
              setFromDate(e.target.value);
              setPage(1);
            }}
          />
          <input
            type="date"
            title="To Date"
            value={toDate}
            onChange={(e) => {
              setToDate(e.target.value);
              setPage(1);
            }}
          />
        </div>

        {isLoading ? (
          <LoadingState />
        ) : error ? (
          <ErrorBanner error={error} onRetry={refetch} />
        ) : data.data.length === 0 ? (
          <EmptyState
            title="No invoices found"
            description="Adjust filters or create your first invoice."
            action={
              <Link to="/invoices/new" className="btn btn-green btn-sm">
                <FilePlus2 size={15} /> Create Invoice
              </Link>
            }
          />
        ) : (
          <>
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Invoice No.</th>
                    <th>Date</th>
                    <th>Customer</th>
                    <th>Type</th>
                    <th className="text-right">Grand Total</th>
                    <th className="text-right">Paid</th>
                    <th className="text-right">Balance</th>
                    <th>Status</th>
                    <th className="text-right">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {data.data.map((inv) => (
                    <tr key={inv._id}>
                      <td>
                        <Link
                          to={`/invoices/${inv._id}`}
                          style={{ fontWeight: 700, color: 'var(--navy)' }}
                        >
                          {inv.invoiceNumber || 'DRAFT'}
                        </Link>
                      </td>
                      <td>{formatDateIN(inv.invoiceDate)}</td>
                      <td>
                        <div>{inv.billTo?.customerName || '—'}</div>
                        {inv.billTo?.mobile ? <div className="muted">{inv.billTo.mobile}</div> : null}
                      </td>
                      <td style={{ textTransform: 'uppercase', fontSize: '0.78rem', fontWeight: 700 }}>
                        {inv.invoiceType}
                      </td>
                      <td className="text-right mono">{formatPaise(inv.grandTotalPaise)}</td>
                      <td className="text-right mono">{formatPaise(inv.amountPaidPaise)}</td>
                      <td className="text-right mono">{formatPaise(inv.balanceAmountPaise)}</td>
                      <td>
                        <StatusBadge status={inv.status} />
                      </td>
                      <td className="text-right">
                        <div className="btn-group" style={{ justifyContent: 'flex-end' }}>
                          <Link to={`/invoices/${inv._id}`} className="btn-icon" title="View">
                            <Eye size={16} />
                          </Link>
                          {inv.status === 'draft' ? (
                            <Link
                              to={`/invoices/${inv._id}/edit`}
                              className="btn-icon"
                              title="Edit Draft"
                            >
                              <Pencil size={16} />
                            </Link>
                          ) : null}
                          <button
                            type="button"
                            className="btn-icon"
                            title="Download PDF"
                            disabled={downloadMutation.isPending}
                            onClick={() => downloadMutation.mutate(inv._id)}
                          >
                            <Download size={16} />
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
    </div>
  );
}
