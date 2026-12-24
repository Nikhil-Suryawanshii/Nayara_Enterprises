import { useQuery } from '@tanstack/react-query';
import { Printer } from 'lucide-react';
import { useState } from 'react';
import { reportsApi } from '../../api/reports.api.js';
import { ErrorBanner, LoadingState } from '../../components/States.jsx';
import { formatPaise } from '../../utils/money.js';

export function ReportsPage() {
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [invoiceType, setInvoiceType] = useState('');

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['reports', 'summary', { fromDate, toDate, invoiceType }],
    queryFn: () =>
      reportsApi.summary({
        fromDate: fromDate || undefined,
        toDate: toDate || undefined,
        invoiceType: invoiceType || undefined,
      }),
  });

  return (
    <div>
      <div className="page-header">
        <div>
          <h1>Reports</h1>
          <p>Sales, GST breakup, payments collected, and outstanding balance summary.</p>
        </div>
        <button type="button" className="btn btn-outline" onClick={() => window.print()}>
          <Printer size={16} /> Print Summary
        </button>
      </div>

      <div className="card" style={{ marginBottom: 16 }}>
        <div className="toolbar" style={{ marginBottom: 0 }}>
          <div className="field">
            <label>From Date</label>
            <input type="date" value={fromDate} onChange={(e) => setFromDate(e.target.value)} />
          </div>
          <div className="field">
            <label>To Date</label>
            <input type="date" value={toDate} onChange={(e) => setToDate(e.target.value)} />
          </div>
          <div className="field">
            <label>Invoice Type</label>
            <select value={invoiceType} onChange={(e) => setInvoiceType(e.target.value)}>
              <option value="">All Types</option>
              <option value="gst">GST Only</option>
              <option value="simple">Simple Only</option>
            </select>
          </div>
          <button
            type="button"
            className="btn btn-outline"
            style={{ marginTop: 18 }}
            onClick={() => {
              setFromDate('');
              setToDate('');
              setInvoiceType('');
            }}
          >
            Reset
          </button>
        </div>
      </div>

      {isLoading ? (
        <LoadingState />
      ) : error ? (
        <ErrorBanner error={error} onRetry={refetch} />
      ) : (
        <>
          <div className="kpi-grid">
            <div className="kpi-card">
              <span className="kpi-label">Taxable Value</span>
              <span className="kpi-value mono">{formatPaise(data.totals.taxableAmountPaise)}</span>
              <span className="kpi-sub">{data.totals.activeInvoiceCount} issued invoice(s)</span>
            </div>
            <div className="kpi-card">
              <span className="kpi-label">Total Sales</span>
              <span className="kpi-value mono">{formatPaise(data.totals.grandTotalPaise)}</span>
              <span className="kpi-sub">Including GST & adjustments</span>
            </div>
            <div className="kpi-card green">
              <span className="kpi-label">Collected in Period</span>
              <span className="kpi-value mono">
                {formatPaise(data.paymentsInPeriod.collectedPaise)}
              </span>
              <span className="kpi-sub">{data.paymentsInPeriod.paymentCount} payment(s)</span>
            </div>
            <div className="kpi-card amber">
              <span className="kpi-label">Outstanding Balance</span>
              <span className="kpi-value mono">{formatPaise(data.totals.balanceAmountPaise)}</span>
              <span className="kpi-sub">Across filtered active invoices</span>
            </div>
          </div>

          <div className="grid-2">
            <div className="card">
              <h2 className="card-title">GST Breakdown</h2>
              <div className="summary-panel">
                <div className="summary-row">
                  <span>CGST</span>
                  <strong className="mono">{formatPaise(data.totals.cgstPaise)}</strong>
                </div>
                <div className="summary-row">
                  <span>SGST</span>
                  <strong className="mono">{formatPaise(data.totals.sgstPaise)}</strong>
                </div>
                <div className="summary-row">
                  <span>IGST</span>
                  <strong className="mono">{formatPaise(data.totals.igstPaise)}</strong>
                </div>
                <div className="summary-row total">
                  <span>Total Tax</span>
                  <span className="mono">{formatPaise(data.totals.totalTaxPaise)}</span>
                </div>
              </div>
            </div>

            <div className="card">
              <h2 className="card-title">Invoice Counts by Status</h2>
              <div className="summary-panel">
                {[
                  ['Draft', data.countsByStatus.draft],
                  ['Issued (Unpaid)', data.countsByStatus.issued],
                  ['Partially Paid', data.countsByStatus.partially_paid],
                  ['Paid', data.countsByStatus.paid],
                  ['Cancelled', data.countsByStatus.cancelled],
                ].map(([label, count]) => (
                  <div className="summary-row" key={label}>
                    <span>{label}</span>
                    <strong className="mono">{count}</strong>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
