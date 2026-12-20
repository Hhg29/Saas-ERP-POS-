import { NavLink } from 'react-router-dom';
import {
  LayoutDashboard,
  ShoppingCart,
  Package,
  Tags,
  Users,
  Truck,
  ClipboardList,
  Wallet,
  BarChart3,
  Building2,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

const navItems = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard, roles: ['owner', 'admin', 'manager'] },
  { to: '/pos', label: 'POS Terminal', icon: ShoppingCart, roles: ['owner', 'admin', 'manager', 'cashier'] },
  { to: '/products', label: 'Products', icon: Package, roles: ['owner', 'admin', 'manager'] },
  { to: '/categories', label: 'Categories', icon: Tags, roles: ['owner', 'admin', 'manager'] },
  { to: '/customers', label: 'Customers', icon: Users, roles: ['owner', 'admin', 'manager', 'cashier'] },
  { to: '/suppliers', label: 'Suppliers', icon: Truck, roles: ['owner', 'admin', 'manager'] },
  { to: '/purchase-orders', label: 'Purchase Orders', icon: ClipboardList, roles: ['owner', 'admin', 'manager'] },
  { to: '/expenses', label: 'Expenses', icon: Wallet, roles: ['owner', 'admin', 'manager'] },
  { to: '/reports', label: 'Reports', icon: BarChart3, roles: ['owner', 'admin', 'manager'] },
  { to: '/branches', label: 'Branches', icon: Building2, roles: ['owner', 'admin'] },
];

export default function Sidebar({ collapsed, onToggle }) {
  const { user, tenant } = useAuth();

  const visibleItems = navItems.filter(
    (item) => !item.roles || item.roles.includes(user?.role)
  );

  return (
    <aside
      className={`
        fixed inset-y-0 left-0 z-30 flex flex-col
        bg-white border-r border-slate-200/80
        transition-all duration-200
        ${collapsed ? 'w-[68px]' : 'w-60'}
      `}
    >
      {/* Logo */}
      <div className="flex h-14 items-center gap-2.5 border-b border-slate-100 px-4">
        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-brand-600 text-white text-sm font-bold">
          {tenant?.name?.charAt(0)?.toUpperCase() || 'E'}
        </div>
        {!collapsed && (
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold text-slate-900">
              {tenant?.name || 'ERP & POS'}
            </p>
            <p className="truncate text-[11px] text-slate-400 capitalize">
              {user?.role?.replace('_', ' ')}
            </p>
          </div>
        )}
      </div>

      {/* Nav */}
      <nav className="flex-1 overflow-y-auto px-2 py-3 space-y-0.5">
        {visibleItems.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.to === '/'}
            className={({ isActive }) =>
              `nav-link ${isActive ? 'nav-link-active' : ''} ${
                collapsed ? 'justify-center px-0' : ''
              }`
            }
            title={collapsed ? item.label : undefined}
          >
            <item.icon className="h-4.5 w-4.5 shrink-0" strokeWidth={1.75} />
            {!collapsed && <span>{item.label}</span>}
          </NavLink>
        ))}
      </nav>

      {/* Collapse toggle */}
      <div className="border-t border-slate-100 p-2">
        <button
          onClick={onToggle}
          className="nav-link w-full justify-center"
          title={collapsed ? 'Expand' : 'Collapse'}
        >
          {collapsed ? (
            <ChevronRight className="h-4 w-4" />
          ) : (
            <>
              <ChevronLeft className="h-4 w-4" />
              <span>Collapse</span>
            </>
          )}
        </button>
      </div>
    </aside>
  );
}
