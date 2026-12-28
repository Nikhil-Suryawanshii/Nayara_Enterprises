import { useQuery } from '@tanstack/react-query';
import { AlertTriangle, Coins, Eye, FilePlus2, FileText } from 'lucide-react';
import { Link } from 'react-router-dom';
import { creditsApi } from '../../api/credits.api.js';
import { reportsApi } from '../../api/reports.api.js';
import { EmptyState, ErrorBanner, LoadingState } from '../../components/States.jsx';
import { StatusBadge } from '../../components/StatusBadge.jsx';
import { formatDateIN } from '../../utils/date.js';
import { formatPaise } from '../../utils/money.js';

export function DashboardPage() {
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['reports', 'summary', 'dashboard'],
    queryFn: () => reportsApi.summary(),
  });
  const creditsQuery = useQuery({
    queryKey: ['credits', 'summary'],
    queryFn: creditsApi.summary,
  });

  if (isLoading) return <LoadingState message="Loading dashboard..." />;
  if (error) return <ErrorBanner error={error} onRetry={refetch} />;

  const { countsByStatus, totals, recentInvoices } = data;
  const credits = creditsQuery.data;

  return (
    <div>
      <div className="page-header">
        <div>
          <h1>Welcome, NAYARA Enterprises</h1>
          <p>Overview of sales, GST tax collected, payments received, and pending balances.</p>
        </div>
        <div className="btn-group">
          <Link to="/invoices" className="btn btn-outline">
            <FileText size={16} /> View All Invoices
          </Link>
          <Link to="/invoices/new" className="btn btn-green">
            <FilePlus2 size={16} /> Create Invoice
          </Link>
        </div>
      </div>

      {credits?.isExhausted ? (
        <div className="alert alert-error">
          <AlertTriangle size={18} style={{ flexShrink: 0, marginTop: 1 }} />
          <div style={{ flex: 1 }}>
            <strong>All invoice credits have been used.</strong> Request more credits to keep
            issuing new invoices.
          </div>
          <Link to="/credits/buy" className="btn btn-danger btn-sm">
            Buy More Credits
          </Link>
        </div>
      ) : credits?.isLow ? (
        <div className="alert alert-warning">
          <AlertTriangle size={18} style={{ flexShrink: 0, marginTop: 1 }} />
          <div style={{ flex: 1 }}>
            <strong>Low invoice credits:</strong> Only <strong>{credits.availableCredits}</strong>{' '}
            remaining.
          </div>
          <Link to="/credits/buy" className="btn btn-primary btn-sm">
            Buy More Credits
          </Link>
        </div>
      ) : null}

      <div className="kpi-grid">
        <div className="kpi-card">
          <span className="kpi-label">Total Sales (Issued)</span>
          <span className="kpi-value mono">{formatPaise(totals.grandTotalPaise)}</span>
          <span className="kpi-sub">{totals.activeInvoiceCount} active invoice(s)</span>
        </div>

        <div className="kpi-card green">
          <span className="kpi-label">Payments Received</span>
          <span className="kpi-value mono">{formatPaise(totals.amountPaidPaise)}</span>
          <span className="kpi-sub">{countsByStatus.paid} paid invoice(s)</span>
        </div>

        <div className="kpi-card amber">
          <span className="kpi-label">Pending Balance</span>
          <span className="kpi-value mono">{formatPaise(totals.balanceAmountPaise)}</span>
          <span className="kpi-sub">
            {countsByStatus.issued + countsByStatus.partially_paid} awaiting payment
          </span>
        </div>

        <div className="kpi-card">
          <span className="kpi-label">Total GST Collected</span>
          <span className="kpi-value mono">{formatPaise(totals.totalTaxPaise)}</span>
          <span className="kpi-sub">
            CGST {formatPaise(totals.cgstPaise)} · SGST {formatPaise(totals.sgstPaise)} · IGST{' '}
            {formatPaise(totals.igstPaise)}
          </span>
        </div>

        {credits ? (
          <Link
            to="/credits"
            className="kpi-card green"
            style={
              credits.isExhausted ? { borderTopColor: 'var(--danger)' } : undefined
            }
          >
            <span className="kpi-label" style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
              <Coins size={13} /> Invoice Credits
            </span>
            <span className="kpi-value mono">{credits.availableCredits}</span>
            <span className="kpi-sub">
              {credits.totalUsedCredits} used · {credits.totalPurchasedCredits} purchased
            </span>
          </Link>
        ) : null}
      </div>

      <div className="grid-2" style={{ marginBottom: 16 }}>
        <div className="card">
          <h2 className="card-title">Invoice Status Breakdown</h2>
          <div className="grid-3">
            {[
              ['Draft', countsByStatus.draft, 'draft'],
              ['Issued', countsByStatus.issued, 'issued'],
              ['Partially Paid', countsByStatus.partially_paid, 'partially_paid'],
              ['Paid', countsByStatus.paid, 'paid'],
              ['Cancelled', countsByStatus.cancelled, 'cancelled'],
            ].map(([label, count, status]) => (
              <div
                key={status}
                style={{
                  padding: '12px 14px',
                  border: '1px solid var(--border)',
                  borderRadius: 'var(--radius-sm)',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                }}
              >
                <span className="muted" style={{ fontWeight: 600 }}>
                  {label}
                </span>
                <strong style={{ fontSize: '1.15rem', color: 'var(--navy)' }}>{count}</strong>
              </div>
            ))}
          </div>
        </div>

        <div className="card">
          <h2 className="card-title">Quick Actions</h2>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <Link to="/invoices/new" className="btn btn-primary">
              <FilePlus2 size={16} /> Create New GST / Simple Invoice
            </Link>
            <div className="btn-group">
              <Link to="/products" className="btn btn-outline" style={{ flex: 1 }}>
                Manage Products
              </Link>
              <Link to="/payments" className="btn btn-outline" style={{ flex: 1 }}>
                Record Payment
              </Link>
              <Link to="/settings" className="btn btn-outline" style={{ flex: 1 }}>
                Business Settings
              </Link>
            </div>
          </div>
        </div>
      </div>

      <div className="card">
        <div className="card-title">
          <span>Recent Invoices</span>
          <Link to="/invoices" className="btn btn-outline btn-sm">
            See All
          </Link>
        </div>

        {recentInvoices.length === 0 ? (
          <EmptyState
            title="No invoices yet"
            description="Create your first simple or GST invoice to see it here."
            action={
              <Link to="/invoices/new" className="btn btn-green btn-sm">
                <FilePlus2 size={15} /> Create Invoice
              </Link>
            }
          />
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Invoice No.</th>
                  <th>Date</th>
                  <th>Customer</th>
                  <th>Type</th>
                  <th className="text-right">Total</th>
                  <th className="text-right">Balance</th>
                  <th>Status</th>
                  <th className="text-right">Action</th>
                </tr>
              </thead>
              <tbody>
                {recentInvoices.map((inv) => (
                  <tr key={inv._id}>
                    <td>
                      <strong>{inv.invoiceNumber || 'DRAFT'}</strong>
                    </td>
                    <td>{formatDateIN(inv.invoiceDate)}</td>
                    <td>{inv.billTo?.customerName || '—'}</td>
                    <td style={{ textTransform: 'uppercase', fontSize: '0.78rem', fontWeight: 700 }}>
                      {inv.invoiceType}
                    </td>
                    <td className="text-right mono">{formatPaise(inv.grandTotalPaise)}</td>
                    <td className="text-right mono">{formatPaise(inv.balanceAmountPaise)}</td>
                    <td>
                      <StatusBadge status={inv.status} />
                    </td>
                    <td className="text-right">
                      <Link to={`/invoices/${inv._id}`} className="btn btn-outline btn-sm">
                        <Eye size={14} /> View
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
