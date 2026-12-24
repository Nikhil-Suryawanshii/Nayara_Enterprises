import {
  BarChart3,
  CreditCard,
  FilePlus2,
  FileText,
  FolderKanban,
  LayoutDashboard,
  Menu,
  Package,
  Settings,
  X,
} from 'lucide-react';
import { useState } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import logo from '../assets/nayara-logo.png';

const NAV_ITEMS = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/invoices/new', label: 'New Invoice', icon: FilePlus2 },
  { to: '/invoices', label: 'Invoices', icon: FileText, end: true },
  { to: '/products', label: 'Products', icon: Package },
  { to: '/categories', label: 'Categories', icon: FolderKanban },
  { to: '/payments', label: 'Payments', icon: CreditCard },
  { to: '/reports', label: 'Reports', icon: BarChart3 },
  { to: '/settings', label: 'Business Settings', icon: Settings },
];

function getPageTitle(pathname) {
  if (pathname === '/') return 'Dashboard';
  if (pathname === '/invoices/new') return 'Create Invoice';
  if (/^\/invoices\/[^/]+\/edit$/.test(pathname)) return 'Edit Draft Invoice';
  if (/^\/invoices\/[^/]+$/.test(pathname)) return 'Invoice Details';
  if (pathname.startsWith('/invoices')) return 'Invoices';
  if (pathname.startsWith('/products')) return 'Products';
  if (pathname.startsWith('/categories')) return 'Categories';
  if (pathname.startsWith('/payments')) return 'Payments';
  if (pathname.startsWith('/reports')) return 'Reports';
  if (pathname.startsWith('/settings')) return 'Business Settings';
  return 'NAYARA Enterprises';
}

export function Layout() {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const { pathname } = useLocation();

  return (
    <div className="app-shell">
      <div
        className={`sidebar-backdrop ${sidebarOpen ? 'open' : ''}`}
        onClick={() => setSidebarOpen(false)}
      />

      <aside className={`sidebar ${sidebarOpen ? 'open' : ''}`}>
        <div className="sidebar-brand">
          <img src={logo} alt="NAYARA Enterprises" className="sidebar-logo" />
          <div style={{ minWidth: 0, flex: 1 }}>
            <div className="sidebar-brand-title">NAYARA</div>
            <div className="sidebar-brand-sub">Enterprises Billing</div>
          </div>
          <button
            type="button"
            className="mobile-menu-btn"
            style={{ color: '#fff', borderColor: 'rgba(255,255,255,0.2)' }}
            onClick={() => setSidebarOpen(false)}
            aria-label="Close navigation"
          >
            <X size={18} />
          </button>
        </div>

        <nav className="sidebar-nav">
          {NAV_ITEMS.map(({ to, label, icon: Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
              onClick={() => setSidebarOpen(false)}
            >
              <Icon size={18} />
              <span>{label}</span>
            </NavLink>
          ))}
        </nav>

        <div className="sidebar-footer">
          <strong style={{ color: '#e2e8f0' }}>NAYARA Enterprises</strong>
          <br />
          Panchavati, Nashik - 422003
          <br />
          Mob: 9764402273
        </div>
      </aside>

      <div className="main-area">
        <header className="topbar">
          <div className="topbar-left">
            <button
              type="button"
              className="mobile-menu-btn"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open navigation"
            >
              <Menu size={20} />
            </button>
            <div className="topbar-title">{getPageTitle(pathname)}</div>
          </div>
          <Link to="/invoices/new" className="btn btn-green btn-sm">
            <FilePlus2 size={15} /> New Invoice
          </Link>
        </header>

        <main className="page-content">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
