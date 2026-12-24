import { AlertCircle, CheckCircle2, Inbox } from 'lucide-react';
import { createContext, useCallback, useContext, useState } from 'react';

export function LoadingState({ message = 'Loading...' }) {
  return (
    <div className="state-box">
      <div className="spinner" />
      <span>{message}</span>
    </div>
  );
}

export function EmptyState({ title = 'No records found', description = '', action = null }) {
  return (
    <div className="state-box">
      <Inbox size={34} color="var(--text-muted)" />
      <strong style={{ color: 'var(--navy)' }}>{title}</strong>
      {description ? <span className="muted">{description}</span> : null}
      {action}
    </div>
  );
}

export function ErrorBanner({ error, onRetry }) {
  if (!error) return null;
  const msg = typeof error === 'string' ? error : error.message || 'Something went wrong';
  return (
    <div className="alert alert-error" role="alert">
      <AlertCircle size={18} style={{ flexShrink: 0, marginTop: 1 }} />
      <div style={{ flex: 1 }}>{msg}</div>
      {onRetry ? (
        <button type="button" className="btn btn-outline btn-sm" onClick={onRetry}>
          Retry
        </button>
      ) : null}
    </div>
  );
}

const ToastContext = createContext({ showToast: () => {} });

export function ToastProvider({ children }) {
  const [toast, setToast] = useState(null);

  const showToast = useCallback((message, type = 'success') => {
    setToast({ message, type });
    window.clearTimeout(window.__nayaraToastTimer);
    window.__nayaraToastTimer = window.setTimeout(() => setToast(null), 3500);
  }, []);

  return (
    <ToastContext.Provider value={{ showToast }}>
      {children}
      {toast ? (
        <div className={`toast ${toast.type}`} role="status">
          {toast.type === 'error' ? <AlertCircle size={17} /> : <CheckCircle2 size={17} />}
          <span>{toast.message}</span>
        </div>
      ) : null}
    </ToastContext.Provider>
  );
}

export function useToast() {
  return useContext(ToastContext);
}
