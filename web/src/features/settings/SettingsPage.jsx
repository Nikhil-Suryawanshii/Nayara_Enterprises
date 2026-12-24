import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { KeyRound, Save } from 'lucide-react';
import { useEffect, useState } from 'react';
import { getErrorMessage } from '../../api/client.js';
import { settingsApi } from '../../api/settings.api.js';
import { ErrorBanner, LoadingState, useToast } from '../../components/States.jsx';
import { clearApiAccessKey, getApiAccessKey, setApiAccessKey } from '../../utils/accessKey.js';

export function SettingsPage() {
  const qc = useQueryClient();
  const { showToast } = useToast();
  const [form, setForm] = useState(null);
  const [apiKeyInput, setApiKeyInput] = useState(() => getApiAccessKey());

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['settings'],
    queryFn: settingsApi.get,
  });

  useEffect(() => {
    if (data) {
      setForm({
        businessName: data.businessName || '',
        mobile: data.mobile || '',
        email: data.email || '',
        pan: data.pan || '',
        gstin: data.gstin || '',
        address: {
          street: data.address?.street || '',
          road: data.address?.road || '',
          area: data.address?.area || '',
          city: data.address?.city || '',
          state: data.address?.state || '',
          pincode: data.address?.pincode || '',
        },
        logo: {
          url: data.logo?.url || '',
          key: data.logo?.key || '',
        },
        bankDetails: {
          bankName: data.bankDetails?.bankName || '',
          branch: data.bankDetails?.branch || '',
          accountHolderName: data.bankDetails?.accountHolderName || '',
          accountNumber: data.bankDetails?.accountNumber || '',
          ifscCode: data.bankDetails?.ifscCode || '',
        },
        invoiceSettings: {
          prefix: data.invoiceSettings?.prefix || '',
          defaultTemplate: data.invoiceSettings?.defaultTemplate || 'gst',
          currency: data.invoiceSettings?.currency || 'INR',
          showLogo: Boolean(data.invoiceSettings?.showLogo),
        },
        defaultDeclaration: data.defaultDeclaration || '',
        defaultTerms: data.defaultTerms || '',
      });
    }
  }, [data]);

  const mutation = useMutation({
    mutationFn: settingsApi.update,
    onSuccess: (updated) => {
      qc.setQueryData(['settings'], updated);
      showToast('Business settings saved');
    },
    onError: (err) => showToast(getErrorMessage(err), 'error'),
  });

  if (isLoading || (!form && !error)) return <LoadingState message="Loading settings..." />;
  if (error) return <ErrorBanner error={error} onRetry={refetch} />;

  const handleSubmit = (e) => {
    e.preventDefault();
    mutation.mutate(form);
  };

  const setNested = (section, field, value) =>
    setForm((prev) => ({ ...prev, [section]: { ...prev[section], [field]: value } }));

  return (
    <div>
      <div className="page-header">
        <div>
          <h1>Business Settings</h1>
          <p>Changes apply to future invoices only. Previously issued invoice snapshots are never altered.</p>
        </div>
        <button
          type="submit"
          form="settings-form"
          className="btn btn-green"
          disabled={mutation.isPending}
        >
          <Save size={16} /> {mutation.isPending ? 'Saving...' : 'Save Settings'}
        </button>
      </div>

      <form id="settings-form" onSubmit={handleSubmit}>
        <div className="card">
          <h2 className="card-title">Business Profile & Registration</h2>
          <div className="grid-2" style={{ marginBottom: 12 }}>
            <div className="field">
              <label>Business Name *</label>
              <input
                required
                value={form.businessName}
                onChange={(e) => setForm({ ...form, businessName: e.target.value })}
              />
            </div>
            <div className="field">
              <label>Mobile / Contact</label>
              <input
                value={form.mobile}
                onChange={(e) => setForm({ ...form, mobile: e.target.value })}
              />
            </div>
          </div>
          <div className="grid-3">
            <div className="field">
              <label>Email</label>
              <input
                type="email"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                placeholder="Optional"
              />
            </div>
            <div className="field">
              <label>PAN</label>
              <input
                value={form.pan}
                onChange={(e) => setForm({ ...form, pan: e.target.value.toUpperCase() })}
                placeholder="AAAAA9999A"
              />
            </div>
            <div className="field">
              <label>GSTIN</label>
              <input
                value={form.gstin}
                onChange={(e) => setForm({ ...form, gstin: e.target.value.toUpperCase() })}
                placeholder="15-character GSTIN"
              />
            </div>
          </div>
        </div>

        <div className="card">
          <h2 className="card-title">Address</h2>
          <div className="grid-3" style={{ marginBottom: 12 }}>
            <div className="field">
              <label>Street / Building</label>
              <input
                value={form.address.street}
                onChange={(e) => setNested('address', 'street', e.target.value)}
              />
            </div>
            <div className="field">
              <label>Road</label>
              <input
                value={form.address.road}
                onChange={(e) => setNested('address', 'road', e.target.value)}
              />
            </div>
            <div className="field">
              <label>Area</label>
              <input
                value={form.address.area}
                onChange={(e) => setNested('address', 'area', e.target.value)}
              />
            </div>
          </div>
          <div className="grid-3">
            <div className="field">
              <label>City</label>
              <input
                value={form.address.city}
                onChange={(e) => setNested('address', 'city', e.target.value)}
              />
            </div>
            <div className="field">
              <label>State</label>
              <input
                value={form.address.state}
                onChange={(e) => setNested('address', 'state', e.target.value)}
              />
            </div>
            <div className="field">
              <label>Pincode</label>
              <input
                value={form.address.pincode}
                onChange={(e) => setNested('address', 'pincode', e.target.value)}
                placeholder="6-digit pincode"
              />
            </div>
          </div>
        </div>

        <div className="card">
          <h2 className="card-title">Invoice Settings & Logo</h2>
          <div className="grid-3" style={{ marginBottom: 12 }}>
            <div className="field">
              <label>Invoice Prefix (required to issue)</label>
              <input
                value={form.invoiceSettings.prefix}
                onChange={(e) =>
                  setNested('invoiceSettings', 'prefix', e.target.value.toUpperCase())
                }
                placeholder="e.g., NE or INV"
              />
            </div>
            <div className="field">
              <label>Default Invoice Type</label>
              <select
                value={form.invoiceSettings.defaultTemplate}
                onChange={(e) => setNested('invoiceSettings', 'defaultTemplate', e.target.value)}
              >
                <option value="gst">GST Tax Invoice</option>
                <option value="simple">Simple Invoice</option>
              </select>
            </div>
            <div className="field">
              <label>Currency</label>
              <input
                value={form.invoiceSettings.currency}
                onChange={(e) =>
                  setNested('invoiceSettings', 'currency', e.target.value.toUpperCase())
                }
              />
            </div>
          </div>
          <div className="grid-2" style={{ alignItems: 'end' }}>
            <div className="field">
              <label>Custom Logo URL (optional — defaults to built-in NAYARA logo)</label>
              <input
                value={form.logo.url}
                onChange={(e) => setNested('logo', 'url', e.target.value)}
                placeholder="https://..."
              />
            </div>
            <label className="checkbox-row" style={{ paddingBottom: 9 }}>
              <input
                type="checkbox"
                checked={form.invoiceSettings.showLogo}
                onChange={(e) => setNested('invoiceSettings', 'showLogo', e.target.checked)}
              />
              Use custom logo URL when supplied
            </label>
          </div>
        </div>

        <div className="card">
          <h2 className="card-title">
            <span>Bank Details (printed on invoice PDF only when filled)</span>
          </h2>
          <div className="grid-3" style={{ marginBottom: 12 }}>
            <div className="field">
              <label>Bank Name</label>
              <input
                value={form.bankDetails.bankName}
                onChange={(e) => setNested('bankDetails', 'bankName', e.target.value)}
              />
            </div>
            <div className="field">
              <label>Branch</label>
              <input
                value={form.bankDetails.branch}
                onChange={(e) => setNested('bankDetails', 'branch', e.target.value)}
              />
            </div>
            <div className="field">
              <label>Account Holder Name</label>
              <input
                value={form.bankDetails.accountHolderName}
                onChange={(e) => setNested('bankDetails', 'accountHolderName', e.target.value)}
              />
            </div>
          </div>
          <div className="grid-2">
            <div className="field">
              <label>Account Number</label>
              <input
                value={form.bankDetails.accountNumber}
                onChange={(e) => setNested('bankDetails', 'accountNumber', e.target.value)}
              />
            </div>
            <div className="field">
              <label>IFSC Code</label>
              <input
                value={form.bankDetails.ifscCode}
                onChange={(e) =>
                  setNested('bankDetails', 'ifscCode', e.target.value.toUpperCase())
                }
                placeholder="e.g., SBIN0001234"
              />
            </div>
          </div>
        </div>

        <div className="card">
          <h2 className="card-title">Default Declaration & Terms</h2>
          <div className="grid-2">
            <div className="field">
              <label>Default Declaration</label>
              <textarea
                rows={4}
                value={form.defaultDeclaration}
                onChange={(e) => setForm({ ...form, defaultDeclaration: e.target.value })}
                placeholder="Shown on new invoices (verify GST declaration wording with your CA)"
              />
            </div>
            <div className="field">
              <label>Default Terms & Conditions</label>
              <textarea
                rows={4}
                value={form.defaultTerms}
                onChange={(e) => setForm({ ...form, defaultTerms: e.target.value })}
                placeholder="1. Goods once sold will not be taken back."
              />
            </div>
          </div>
        </div>
      </form>

      <div className="card" style={{ marginTop: 16 }}>
        <h2 className="card-title">
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 7 }}>
            <KeyRound size={17} /> This Device&apos;s API Access Key (Optional / Production)
          </span>
        </h2>
        <p className="muted" style={{ marginTop: 0 }}>
          Leave blank for local dev when backend <code>API_ACCESS_KEY</code> is empty. When deployed
          to Render, paste your private key here once — it is stored only in this browser.
        </p>
        <div className="toolbar" style={{ marginBottom: 0 }}>
          <div className="field" style={{ flex: 1, maxWidth: 420 }}>
            <input
              type="password"
              value={apiKeyInput}
              onChange={(e) => setApiKeyInput(e.target.value)}
              placeholder="Paste X-API-Key"
            />
          </div>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => {
              setApiAccessKey(apiKeyInput);
              qc.invalidateQueries();
              showToast('Device API access key saved');
            }}
          >
            Save Key
          </button>
          <button
            type="button"
            className="btn btn-outline"
            onClick={() => {
              clearApiAccessKey();
              setApiKeyInput('');
              showToast('Device API access key cleared');
            }}
          >
            Clear Key
          </button>
        </div>
      </div>
    </div>
  );
}
