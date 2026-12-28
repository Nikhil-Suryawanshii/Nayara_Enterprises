import { useQuery } from '@tanstack/react-query';
import { AlertTriangle, Coins, History, ShoppingCart } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { creditsApi } from '../../api/credits.api.js';
import { Pagination } from '../../components/Pagination.jsx';
import { EmptyState, ErrorBanner, LoadingState } from '../../components/States.jsx';
import { formatDateIN } from '../../utils/date.js';

const ENTRY_LABELS = {
  INITIAL_GRANT: 'Initial Credits',
  INVOICE_CONSUMED: 'Invoice Issued',
  CREDIT_PURCHASE_APPROVED: 'Pack Approved',
  ADMIN_ADJUSTMENT: 'Adjustment',
};

export function CreditsDashboardPage() {
  const [tab, setTab] = useState('usage');
  const [usagePage, setUsagePage] = useState(1);
  const [ledgerPage, setLedgerPage] = useState(1);

  const summaryQuery = useQuery({
    queryKey: ['credits', 'summary'],
    queryFn: creditsApi.summary,
  });

  const usageQuery = useQuery({
    queryKey: ['credits', 'usage', usagePage],
    queryFn: () => creditsApi.usage({ page: usagePage, limit: 15 }),
    enabled: tab === 'usage',
  });

  const ledgerQuery = useQuery({
    queryKey: ['credits', 'ledger', ledgerPage],
    queryFn: () => creditsApi.ledger({ page: ledgerPage, limit: 15 }),
    enabled: tab === 'ledger',
  });

  if (summaryQuery.isLoading) return <LoadingState message="Loading invoice credits..." />;
  if (summaryQuery.error) return <ErrorBanner error={summaryQuery.error} onRetry={summaryQuery.refetch} />;

  const s = summaryQuery.data;

  return (
    <div>
      <div className="page-header">
        <div>
          <h1>Invoice Credits</h1>
          <p>Track available invoice credits, usage history, and credit additions.</p>
        </div>
        <div className="btn-group">
          <Link to="/credits/requests" className="btn btn-outline">
            <History size={16} /> Payment Requests
          </Link>
          <Link to="/credits/buy" className="btn btn-green">
            <ShoppingCart size={16} /> Buy More Credits
          </Link>
        </div>
      </div>

      {s.isExhausted ? (
        <div className="alert alert-error">
          <AlertTriangle size={18} style={{ flexShrink: 0, marginTop: 1 }} />
          <div style={{ flex: 1 }}>
            <strong>All invoice credits have been used.</strong> New invoice issuing is paused until
            more credits are approved. Viewing old invoices and PDFs remains available.
          </div>
          <Link to="/credits/buy" className="btn btn-danger btn-sm">
            Buy More Credits
          </Link>
        </div>
      ) : s.isLow ? (
        <div className="alert alert-warning">
          <AlertTriangle size={18} style={{ flexShrink: 0, marginTop: 1 }} />
          <div style={{ flex: 1 }}>
            <strong>Credits running low:</strong> Only <strong>{s.availableCredits}</strong> invoice
            credit(s) remaining. Request more credits anytime to avoid interruption.
          </div>
          <Link to="/credits/buy" className="btn btn-primary btn-sm">
            Buy More Credits
          </Link>
        </div>
      ) : null}

      <div className="kpi-grid">
        <div className={`kpi-card ${s.isExhausted ? '' : 'green'}`} style={s.isExhausted ? { borderTopColor: 'var(--danger)' } : undefined}>
          <span className="kpi-label">Available Credits</span>
          <span className="kpi-value mono">{s.availableCredits}</span>
          <span className="kpi-sub">
            {s.pendingRequestsCount > 0
              ? `${s.pendingRequestsCount} pending request(s)`
              : 'Ready to issue invoices'}
          </span>
        </div>

        <div className="kpi-card amber">
          <span className="kpi-label">Total Used Invoices</span>
          <span className="kpi-value mono">{s.totalUsedCredits}</span>
          <span className="kpi-sub">1 credit per issued invoice</span>
        </div>

        <div className="kpi-card">
          <span className="kpi-label">Total Purchased Credits</span>
          <span className="kpi-value mono">{s.totalPurchasedCredits}</span>
          <span className="kpi-sub">
            Last approved: {s.lastPurchaseAt ? formatDateIN(s.lastPurchaseAt) : '—'}
          </span>
        </div>

        <div className="kpi-card">
          <span className="kpi-label">Initial Starter Credits</span>
          <span className="kpi-value mono">{s.totalGrantedCredits}</span>
          <span className="kpi-sub">Low alert at ≤ {s.lowCreditThreshold} remaining</span>
        </div>
      </div>

      <div className="card">
        <div className="tabs">
          <button
            type="button"
            className={`tab-btn ${tab === 'usage' ? 'active' : ''}`}
            onClick={() => setTab('usage')}
          >
            Invoice Usage History
          </button>
          <button
            type="button"
            className={`tab-btn ${tab === 'ledger' ? 'active' : ''}`}
            onClick={() => setTab('ledger')}
          >
            Full Credit Ledger
          </button>
        </div>

        {tab === 'usage' ? (
          usageQuery.isLoading ? (
            <LoadingState />
          ) : usageQuery.error ? (
            <ErrorBanner error={usageQuery.error} onRetry={usageQuery.refetch} />
          ) : usageQuery.data.data.length === 0 ? (
            <EmptyState
              title="No invoice credits consumed yet"
              description="Each issued invoice will appear here automatically."
            />
          ) : (
            <>
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>Invoice Number</th>
                      <th>Date</th>
                      <th className="text-right">Credits Consumed</th>
                      <th className="text-right">Remaining Balance</th>
                    </tr>
                  </thead>
                  <tbody>
                    {usageQuery.data.data.map((row) => (
                      <tr key={row._id}>
                        <td>
                          <strong>{row.invoiceNumber || row.referenceId}</strong>
                        </td>
                        <td>{formatDateIN(row.createdAt)}</td>
                        <td className="text-right mono" style={{ color: 'var(--danger)', fontWeight: 700 }}>
                          -{row.credits}
                        </td>
                        <td className="text-right mono" style={{ fontWeight: 700 }}>
                          {row.balanceAfter}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <Pagination meta={usageQuery.data.meta} onPageChange={setUsagePage} />
            </>
          )
        ) : ledgerQuery.isLoading ? (
          <LoadingState />
        ) : ledgerQuery.error ? (
          <ErrorBanner error={ledgerQuery.error} onRetry={ledgerQuery.refetch} />
        ) : ledgerQuery.data.data.length === 0 ? (
          <EmptyState title="No credit history yet" />
        ) : (
          <>
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>Activity</th>
                    <th>Description</th>
                    <th className="text-right">Change</th>
                    <th className="text-right">Balance After</th>
                  </tr>
                </thead>
                <tbody>
                  {ledgerQuery.data.data.map((row) => (
                    <tr key={row._id}>
                      <td>{formatDateIN(row.createdAt)}</td>
                      <td>
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontWeight: 600 }}>
                          <Coins size={14} color={row.direction === 'credit' ? 'var(--green)' : 'var(--warning)'} />
                          {ENTRY_LABELS[row.entryType] || row.entryType}
                        </span>
                      </td>
                      <td className="muted">{row.description || '—'}</td>
                      <td
                        className="text-right mono"
                        style={{
                          fontWeight: 700,
                          color: row.direction === 'credit' ? 'var(--green-dark)' : 'var(--danger)',
                        }}
                      >
                        {row.direction === 'credit' ? `+${row.credits}` : `-${row.credits}`}
                      </td>
                      <td className="text-right mono" style={{ fontWeight: 700 }}>
                        {row.balanceAfter}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Pagination meta={ledgerQuery.data.meta} onPageChange={setLedgerPage} />
          </>
        )}
      </div>
    </div>
  );
}
