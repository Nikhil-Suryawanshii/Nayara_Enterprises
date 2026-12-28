import { QueryClient, QueryClientProvider, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { setAuthRequiredHandler } from './api/client.js';
import { AccessKeyModal } from './components/AccessKeyModal.jsx';
import { Layout } from './components/Layout.jsx';
import { ToastProvider } from './components/States.jsx';
import { CategoriesPage } from './features/categories/CategoriesPage.jsx';
import { BuyCreditsPage } from './features/credits/BuyCreditsPage.jsx';
import { CreditsDashboardPage } from './features/credits/CreditsDashboardPage.jsx';
import { PaymentRequestsPage } from './features/credits/PaymentRequestsPage.jsx';
import { DashboardPage } from './features/dashboard/DashboardPage.jsx';
import { InvoiceDetailPage } from './features/invoices/InvoiceDetailPage.jsx';
import { InvoiceFormPage } from './features/invoices/InvoiceFormPage.jsx';
import { InvoicesListPage } from './features/invoices/InvoicesListPage.jsx';
import { PaymentsPage } from './features/payments/PaymentsPage.jsx';
import { ProductsPage } from './features/products/ProductsPage.jsx';
import { ReportsPage } from './features/reports/ReportsPage.jsx';
import { SettingsPage } from './features/settings/SettingsPage.jsx';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      refetchOnWindowFocus: false,
      retry: (failureCount, error) => {
        if (error?.status >= 400 && error?.status < 500) return false;
        return failureCount < 1;
      },
    },
  },
});

function AppRoutes() {
  const qc = useQueryClient();
  const [authModal, setAuthModal] = useState({ open: false, reason: '' });

  useEffect(() => {
    setAuthRequiredHandler((reason) => {
      setAuthModal({ open: true, reason });
    });
    return () => setAuthRequiredHandler(null);
  }, []);

  return (
    <>
      <Routes>
        <Route element={<Layout />}>
          <Route path="/" element={<DashboardPage />} />
          <Route path="/invoices" element={<InvoicesListPage />} />
          <Route path="/invoices/new" element={<InvoiceFormPage />} />
          <Route path="/invoices/:id/edit" element={<InvoiceFormPage />} />
          <Route path="/invoices/:id" element={<InvoiceDetailPage />} />
          <Route path="/products" element={<ProductsPage />} />
          <Route path="/categories" element={<CategoriesPage />} />
          <Route path="/payments" element={<PaymentsPage />} />
          <Route path="/reports" element={<ReportsPage />} />
          <Route path="/credits" element={<CreditsDashboardPage />} />
          <Route path="/credits/buy" element={<BuyCreditsPage />} />
          <Route path="/credits/requests" element={<PaymentRequestsPage />} />
          <Route path="/settings" element={<SettingsPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>

      <AccessKeyModal
        open={authModal.open}
        reason={authModal.reason}
        onClose={() => setAuthModal({ open: false, reason: '' })}
        onSaved={() => {
          setAuthModal({ open: false, reason: '' });
          qc.invalidateQueries();
        }}
      />
    </>
  );
}

export function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <ToastProvider>
        <BrowserRouter>
          <AppRoutes />
        </BrowserRouter>
      </ToastProvider>
    </QueryClientProvider>
  );
}
