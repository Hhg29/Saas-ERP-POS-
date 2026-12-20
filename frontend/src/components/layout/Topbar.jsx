import { useState, useRef, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Search,
  ChevronDown,
  LogOut,
  User,
  Building2,
  Menu,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useBranch } from '../../context/BranchContext';

export default function Topbar({ onMenuClick }) {
  const { user, tenant, logout } = useAuth();
  const { branches, activeBranch, switchBranch } = useBranch();
  const navigate = useNavigate();

  const [branchOpen, setBranchOpen] = useState(false);
  const [userOpen, setUserOpen] = useState(false);
  const branchRef = useRef(null);
  const userRef = useRef(null);

  // Close dropdowns on outside click
  useEffect(() => {
    const handler = (e) => {
      if (branchRef.current && !branchRef.current.contains(e.target)) {
        setBranchOpen(false);
      }
      if (userRef.current && !userRef.current.contains(e.target)) {
        setUserOpen(false);
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  return (
    <header className="sticky top-0 z-20 flex h-14 items-center gap-3 border-b border-slate-200/80 bg-white/80 backdrop-blur-md px-4 lg:px-6">
      {/* Mobile menu */}
      <button
        onClick={onMenuClick}
        className="lg:hidden rounded-lg p-2 text-slate-500 hover:bg-slate-100"
      >
        <Menu className="h-5 w-5" />
      </button>

      {/* Search (placeholder) */}
      <div className="relative hidden sm:block flex-1 max-w-md">
        <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
        <input
          type="text"
          placeholder="Search products, customers..."
          className="input-base pl-9 h-9 bg-slate-50 border-slate-200/80"
        />
      </div>

      <div className="flex-1 sm:flex-none" />

      {/* Branch switcher */}
      {branches.length > 0 && (
        <div className="relative" ref={branchRef}>
          <button
            onClick={() => setBranchOpen((v) => !v)}
            className="flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-sm hover:bg-slate-50 transition-colors"
          >
            <Building2 className="h-3.5 w-3.5 text-slate-400" />
            <span className="max-w-[120px] truncate font-medium text-slate-700">
              {activeBranch?.name || 'Select branch'}
            </span>
            <ChevronDown className="h-3.5 w-3.5 text-slate-400" />
          </button>

          {branchOpen && (
            <div className="absolute right-0 mt-1.5 w-56 rounded-xl border border-slate-200 bg-white py-1 shadow-lg z-50">
              <p className="px-3 py-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Switch Branch
              </p>
              {branches.map((b) => (
                <button
                  key={b._id}
                  onClick={() => {
                    switchBranch(b._id);
                    setBranchOpen(false);
                  }}
                  className={`
                    flex w-full items-center gap-2 px-3 py-2 text-sm hover:bg-slate-50
                    ${
                      activeBranch?._id === b._id || activeBranch?.id === b._id
                        ? 'bg-brand-50 text-brand-700 font-medium'
                        : 'text-slate-700'
                    }
                  `}
                >
                  <Building2 className="h-3.5 w-3.5 shrink-0" />
                  <span className="truncate">{b.name}</span>
                  {b.isMain && (
                    <span className="ml-auto text-[10px] text-slate-400">Main</span>
                  )}
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {/* User menu */}
      <div className="relative" ref={userRef}>
        <button
          onClick={() => setUserOpen((v) => !v)}
          className="flex items-center gap-2 rounded-lg px-2 py-1.5 hover:bg-slate-50 transition-colors"
        >
          <div className="flex h-8 w-8 items-center justify-center rounded-full bg-brand-100 text-brand-700 text-sm font-semibold">
            {user?.name?.charAt(0)?.toUpperCase() || 'U'}
          </div>
          <div className="hidden md:block text-left">
            <p className="text-sm font-medium text-slate-800 leading-tight">
              {user?.name}
            </p>
            <p className="text-[11px] text-slate-400 capitalize leading-tight">
              {user?.role?.replace('_', ' ')}
            </p>
          </div>
          <ChevronDown className="h-3.5 w-3.5 text-slate-400 hidden md:block" />
        </button>

        {userOpen && (
          <div className="absolute right-0 mt-1.5 w-56 rounded-xl border border-slate-200 bg-white py-1 shadow-lg z-50">
            <div className="px-3 py-2 border-b border-slate-100">
              <p className="text-sm font-medium text-slate-900">{user?.name}</p>
              <p className="text-xs text-slate-500">{user?.email}</p>
              {tenant && (
                <p className="text-xs text-slate-400 mt-0.5">{tenant.name}</p>
              )}
            </div>
            <button
              onClick={() => {
                setUserOpen(false);
                // navigate('/settings') later
              }}
              className="flex w-full items-center gap-2 px-3 py-2 text-sm text-slate-700 hover:bg-slate-50"
            >
              <User className="h-4 w-4" />
              Profile
            </button>
            <button
              onClick={handleLogout}
              className="flex w-full items-center gap-2 px-3 py-2 text-sm text-red-600 hover:bg-red-50"
            >
              <LogOut className="h-4 w-4" />
              Log out
            </button>
          </div>
        )}
      </div>
    </header>
  );
}
