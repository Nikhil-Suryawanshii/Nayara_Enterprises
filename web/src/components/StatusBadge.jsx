const LABELS = {
  draft: 'Draft',
  issued: 'Issued',
  partially_paid: 'Partially Paid',
  paid: 'Paid',
  cancelled: 'Cancelled',
  completed: 'Completed',
  reversed: 'Reversed',
  active: 'Active',
  inactive: 'Inactive',
  pending: 'Pending',
  approved: 'Approved',
  rejected: 'Rejected',
};

export function StatusBadge({ status }) {
  const key = String(status || 'neutral').toLowerCase();
  const label = LABELS[key] || status || '—';
  return <span className={`badge badge-${key}`}>{label}</span>;
}
