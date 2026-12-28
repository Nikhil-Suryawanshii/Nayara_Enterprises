import { useQuery } from '@tanstack/react-query';
import { Search, ShoppingCart } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { creditsApi } from '../../api/credits.api.js';
import { Pagination } from '../../components/Pagination.jsx';
import { EmptyState, ErrorBanner, LoadingState } from '../../components/States.jsx';
import { StatusBadge } from '../../components/StatusBadge.jsx';
import { formatDateIN } from '../../utils/date.js';

export function PaymentRequestsPage() {
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['credits', 'payment-requests', { search, status, page }],
    queryFn: () =>
      creditsApi.paymentRequests({
        page,
        limit: 15,
        search: search || undefined,
        status: status || undefined,
      }),
  });

  return (
    <div>
      <div className="page-header">
        <div>
          <h1>Credit Payment Requests</h1>
          <p>Track verification status of your submitted invoice credit requests.</p>
        </div>
        <Link to="/credits/buy" className="btn btn-green">
          <ShoppingCart size={16} /> Buy More Credits
        </Link>
      </div>

      <div className="card">
        <div className="toolbar">
          <div className="search-box">
            <Search size={16} />
            <input
              placeholder="Search request ID, UTR, or pack..."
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
            <option value="pending">Pending</option>
            <option value="approved">Approved</option>
            <option value="rejected">Rejected</option>
          </select>
        </div>

        {isLoading ? (
          <LoadingState />
        ) : error ? (
          <ErrorBanner error={error} onRetry={refetch} />
        ) : data.data.length === 0 ? (
          <EmptyState
            title="No payment requests yet"
            description="Submit a UPI payment request to unlock additional invoice credits."
            action={
              <Link to="/credits/buy" className="btn btn-green btn-sm">
                <ShoppingCart size={15} /> Buy More Credits
              </Link>
            }
          />
        ) : (
          <>
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Request ID</th>
                    <th>Package</th>
                    <th className="text-right">Credits</th>
                    <th>UTR / Ref</th>
                    <th>Payment Date</th>
                    <th>Status</th>
                    <th>Remarks</th>
                  </tr>
                </thead>
                <tbody>
                  {data.data.map((req) => (
                    <tr key={req._id}>
                      <td>
                        <strong className="mono">{req.requestId}</strong>
                      </td>
                      <td>{req.packageName}</td>
                      <td className="text-right mono" style={{ fontWeight: 700 }}>
                        +{req.credits}
                      </td>
                      <td className="mono">{req.utrNumber}</td>
                      <td>{formatDateIN(req.paymentDate)}</td>
                      <td>
                        <StatusBadge status={req.status} />
                      </td>
                      <td className="muted">
                        {req.status === 'rejected'
                          ? req.rejectionReason || 'Rejected'
                          : req.status === 'approved'
                            ? `Approved ${formatDateIN(req.activatedAt || req.reviewedAt)}`
                            : 'Awaiting manual verification'}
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
