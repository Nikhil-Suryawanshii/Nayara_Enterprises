import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowRight, CheckCircle2, Copy, QrCode, Send } from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { getErrorMessage } from '../../api/client.js';
import { creditsApi } from '../../api/credits.api.js';
import { EmptyState, ErrorBanner, LoadingState, useToast } from '../../components/States.jsx';
import { toDateInputValue } from '../../utils/date.js';

export function BuyCreditsPage() {
  const qc = useQueryClient();
  const navigate = useNavigate();
  const { showToast } = useToast();

  const [selectedPackageId, setSelectedPackageId] = useState('');
  const [paymentRequested, setPaymentRequested] = useState(false);
  const [form, setForm] = useState({
    utrNumber: '',
    payerUpiId: '',
    paymentDate: toDateInputValue(new Date()),
    notes: '',
    screenshotUrl: '',
  });

  const packagesQuery = useQuery({
    queryKey: ['credits', 'packages'],
    queryFn: creditsApi.packages,
  });

  const summaryQuery = useQuery({
    queryKey: ['credits', 'summary'],
    queryFn: creditsApi.summary,
  });

  useEffect(() => {
    const pkgs = packagesQuery.data?.packages || [];
    if (!selectedPackageId && pkgs.length > 0) {
      setSelectedPackageId(pkgs[0]._id);
    }
  }, [packagesQuery.data, selectedPackageId]);

  const submitMutation = useMutation({
    mutationFn: creditsApi.submitPaymentRequest,
    onSuccess: (res) => {
      qc.invalidateQueries({ queryKey: ['credits'] });
      showToast(res.message || 'Payment request submitted');
      navigate('/credits/requests');
    },
    onError: (err) => showToast(getErrorMessage(err), 'error'),
  });

  if (packagesQuery.isLoading) return <LoadingState message="Loading credit packs..." />;
  if (packagesQuery.error) {
    return <ErrorBanner error={packagesQuery.error} onRetry={packagesQuery.refetch} />;
  }

  const { packages = [], upi = {} } = packagesQuery.data;
  const selectedPkg = packages.find((p) => p._id === selectedPackageId) || packages[0];
  const available = summaryQuery.data?.availableCredits;

  const copyUpiId = async () => {
    if (!upi.upiId) return;
    try {
      await navigator.clipboard.writeText(upi.upiId);
      showToast('UPI ID copied');
    } catch {
      showToast('Copy failed — please select and copy manually', 'error');
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!selectedPkg) return;
    submitMutation.mutate({
      packageId: selectedPkg._id,
      utrNumber: form.utrNumber.trim(),
      payerUpiId: form.payerUpiId.trim(),
      paymentDate: form.paymentDate,
      notes: form.notes.trim(),
      screenshotUrl: form.screenshotUrl.trim(),
    });
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1>Buy More Invoice Credits</h1>
          <p>
            Select a credit pack to request additional invoice credits and proceed to UPI payment.
          </p>
        </div>
        <Link to="/credits/requests" className="btn btn-outline">
          View Payment Requests
        </Link>
      </div>

      {packages.length === 0 ? (
        <div className="card">
          <EmptyState
            title="No credit packages available right now"
            description="Please contact your administrator to enable a credit package."
          />
        </div>
      ) : (
        <>
          <div className="card" style={{ marginBottom: 16 }}>
            <h2 className="card-title">
              <span>1. Select Invoice Credit Pack</span>
              {typeof available === 'number' ? (
                <span className="muted">Current balance: {available} credits</span>
              ) : null}
            </h2>
            <div className="grid-3">
              {packages.map((pkg) => {
                const isSelected = selectedPkg?._id === pkg._id;
                return (
                  <button
                    key={pkg._id}
                    type="button"
                    className={`pkg-card ${isSelected ? 'selected' : ''}`}
                    onClick={() => {
                      setSelectedPackageId(pkg._id);
                      setPaymentRequested(false);
                    }}
                  >
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                      }}
                    >
                      <strong style={{ color: 'var(--navy)', fontSize: '1rem' }}>
                        {pkg.packageName}
                      </strong>
                      {isSelected ? <CheckCircle2 size={18} color="var(--green)" /> : null}
                    </div>
                    <div
                      style={{
                        fontSize: '1.65rem',
                        fontWeight: 800,
                        color: 'var(--green-dark)',
                        margin: '8px 0 4px',
                      }}
                    >
                      +{pkg.credits} Credits
                    </div>
                    <div className="muted">
                      {pkg.description || 'Adds invoice credits after approval.'}
                    </div>
                  </button>
                );
              })}
            </div>

            {!paymentRequested && selectedPkg ? (
              <div style={{ marginTop: 18, display: 'flex', justifyContent: 'flex-end' }}>
                <button
                  type="button"
                  className="btn btn-green"
                  onClick={() => setPaymentRequested(true)}
                >
                  Request {selectedPkg.packageName} <ArrowRight size={16} />
                </button>
              </div>
            ) : null}
          </div>

          {paymentRequested && selectedPkg ? (
            <div className="grid-2">
              <div className="card">
                <h2 className="card-title">
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 7 }}>
                    <QrCode size={18} /> 2. Pay Using UPI QR
                  </span>
                </h2>

                {upi.configured ? (
                  <div
                    style={{
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'center',
                      gap: 14,
                    }}
                  >
                    <div className="qr-box">
                      {upi.qrUrl ? (
                        <img
                          src={upi.qrUrl}
                          alt="UPI Payment QR"
                          style={{ width: 210, height: 210, objectFit: 'contain' }}
                        />
                      ) : upi.upiIntentUri ? (
                        <QRCodeSVG value={upi.upiIntentUri} size={200} includeMargin level="M" />
                      ) : null}
                      <div style={{ fontSize: '0.84rem', fontWeight: 700, color: 'var(--navy)' }}>
                        {upi.payeeName || 'Scan with any UPI App'}
                      </div>
                      <div className="muted" style={{ fontSize: '0.76rem' }}>
                        GPay · PhonePe · Paytm · BHIM
                      </div>
                    </div>

                    {upi.upiId ? (
                      <div
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          gap: 8,
                          background: 'var(--surface-alt)',
                          border: '1px solid var(--border-strong)',
                          borderRadius: 'var(--radius-sm)',
                          padding: '8px 12px',
                          width: '100%',
                          justifyContent: 'space-between',
                        }}
                      >
                        <div style={{ minWidth: 0 }}>
                          <div className="muted" style={{ fontSize: '0.72rem' }}>
                            UPI ID
                          </div>
                          <strong className="mono" style={{ wordBreak: 'break-all' }}>
                            {upi.upiId}
                          </strong>
                        </div>
                        <button
                          type="button"
                          className="btn btn-outline btn-sm"
                          onClick={copyUpiId}
                        >
                          <Copy size={14} /> Copy
                        </button>
                      </div>
                    ) : null}
                  </div>
                ) : (
                  <div
                    className="state-box"
                    style={{
                      background: 'var(--surface-alt)',
                      border: '1px dashed var(--border-strong)',
                      borderRadius: 'var(--radius)',
                      padding: '28px 20px',
                    }}
                  >
                    <QrCode size={42} color="var(--navy)" />
                    <strong style={{ color: 'var(--navy)' }}>Payment QR Coming Soon</strong>
                    <span className="muted" style={{ maxWidth: 280 }}>
                      Please complete your payment with the administrator and submit your UTR
                      reference on the right.
                    </span>
                  </div>
                )}

                <p className="muted" style={{ marginTop: 14, marginBottom: 0, lineHeight: 1.5 }}>
                  After paying via UPI, enter the <strong>UTR / Transaction Reference Number</strong>{' '}
                  on the right. Credits are added only after manual verification and approval.
                </p>
              </div>

              <div className="card">
                <h2 className="card-title">3. Submit Payment Request</h2>
                <form
                  onSubmit={handleSubmit}
                  style={{ display: 'flex', flexDirection: 'column', gap: 12 }}
                >
                  <div className="summary-panel" style={{ padding: '10px 14px' }}>
                    <div className="summary-row">
                      <span>Selected Pack</span>
                      <strong>{selectedPkg.packageName}</strong>
                    </div>
                    <div className="summary-row">
                      <span>Credits Requested</span>
                      <strong style={{ color: 'var(--green-dark)' }}>
                        +{selectedPkg.credits} Invoice Credits
                      </strong>
                    </div>
                  </div>

                  <div className="field">
                    <label>UTR / Transaction Reference Number *</label>
                    <input
                      required
                      minLength={4}
                      value={form.utrNumber}
                      onChange={(e) => setForm({ ...form, utrNumber: e.target.value.toUpperCase() })}
                      placeholder="e.g., 436212345678"
                    />
                  </div>

                  <div className="grid-2">
                    <div className="field">
                      <label>Payment Date *</label>
                      <input
                        type="date"
                        required
                        value={form.paymentDate}
                        onChange={(e) => setForm({ ...form, paymentDate: e.target.value })}
                      />
                    </div>
                    <div className="field">
                      <label>Your UPI ID (optional)</label>
                      <input
                        value={form.payerUpiId}
                        onChange={(e) => setForm({ ...form, payerUpiId: e.target.value })}
                        placeholder="name@okaxis"
                      />
                    </div>
                  </div>

                  <div className="field">
                    <label>Payment Screenshot URL (optional)</label>
                    <input
                      type="url"
                      value={form.screenshotUrl}
                      onChange={(e) => setForm({ ...form, screenshotUrl: e.target.value })}
                      placeholder="https://..."
                    />
                  </div>

                  <div className="field">
                    <label>Notes (optional)</label>
                    <textarea
                      rows={2}
                      value={form.notes}
                      onChange={(e) => setForm({ ...form, notes: e.target.value })}
                      placeholder="Any note for verification"
                    />
                  </div>

                  <button
                    type="submit"
                    className="btn btn-green"
                    disabled={submitMutation.isPending}
                  >
                    <Send size={16} />
                    {submitMutation.isPending ? 'Submitting...' : 'Submit Payment Request'}
                  </button>
                </form>
              </div>
            </div>
          ) : null}
        </>
      )}
    </div>
  );
}
