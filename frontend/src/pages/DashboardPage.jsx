import { useQuery } from '@tanstack/react-query';
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from 'recharts';
import {
  DollarSign,
  ShoppingBag,
  TrendingUp,
  AlertTriangle,
  Package,
} from 'lucide-react';
import api from '../services/api';
import { useBranch } from '../context/BranchContext';
import { useAuth } from '../context/AuthContext';
import { StatCard, Badge, Spinner } from '../components/ui';
import { formatCurrency, formatDateTime, formatNumber } from '../utils/format';

export default function DashboardPage() {
  const { activeBranch } = useBranch();
  const { tenant } = useAuth();
  const currency = tenant?.currency || 'PKR';

  const { data, isLoading, error } = useQuery({
    queryKey: ['dashboard', activeBranch?._id || activeBranch?.id],
    queryFn: async () => {
      const params = {};
      if (activeBranch?._id || activeBranch?.id) {
        params.branchId = activeBranch._id || activeBranch.id;
      }
      const { data } = await api.get('/dashboard', { params });
      return data.data;
    },
    enabled: true,
  });

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-24">
        <Spinner className="h-8 w-8" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="card p-8 text-center text-red-600">
        Failed to load dashboard. Please try again.
      </div>
    );
  }

  const kpis = data?.kpis || {};
  const chartData = data?.revenueVsExpense || [];
  const topProducts = data?.topProducts || [];
  const recentSales = data?.recentSales || [];
  const lowStock = data?.lowStockItems || [];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold text-slate-900">Dashboard</h1>
        <p className="text-sm text-slate-500 mt-0.5">
          Overview of your business performance
        </p>
      </div>

      {/* KPI cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <StatCard
          title="Today's Sales"
          value={formatCurrency(kpis.todaySales, currency)}
          subtitle={`${kpis.todayOrders || 0} orders`}
          icon={DollarSign}
        />
        <StatCard
          title="Today's Gross Profit"
          value={formatCurrency(kpis.todayGrossProfit, currency)}
          icon={TrendingUp}
        />
        <StatCard
          title="MTD Net Profit"
          value={formatCurrency(kpis.mtdNetProfit, currency)}
          subtitle={`Sales ${formatCurrency(kpis.mtdSales, currency)} · Exp ${formatCurrency(kpis.mtdExpenses, currency)}`}
          icon={ShoppingBag}
        />
        <StatCard
          title="Low Stock Alerts"
          value={formatNumber(kpis.lowStockCount)}
          subtitle="Items below threshold"
          icon={AlertTriangle}
        />
      </div>

      {/* Chart + Top products */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-4">
        <div className="card xl:col-span-2 p-5">
          <h3 className="text-sm font-semibold text-slate-900 mb-4">
            Revenue vs Expenses (30 days)
          </h3>
          {chartData.length === 0 ? (
            <div className="flex items-center justify-center h-64 text-sm text-slate-400">
              No data yet
            </div>
          ) : (
            <ResponsiveContainer width="100%" height={280}>
              <AreaChart data={chartData}>
                <defs>
                  <linearGradient id="rev" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#3B82F6" stopOpacity={0.15} />
                    <stop offset="100%" stopColor="#3B82F6" stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="exp" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#EF4444" stopOpacity={0.12} />
                    <stop offset="100%" stopColor="#EF4444" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis
                  dataKey="date"
                  tick={{ fontSize: 11, fill: '#94A3B8' }}
                  tickFormatter={(v) => v.slice(5)}
                />
                <YAxis
                  tick={{ fontSize: 11, fill: '#94A3B8' }}
                  tickFormatter={(v) =>
                    v >= 1000 ? `${(v / 1000).toFixed(0)}k` : v
                  }
                />
                <Tooltip
                  contentStyle={{
                    borderRadius: 10,
                    border: '1px solid #E2E8F0',
                    fontSize: 12,
                  }}
                  formatter={(value) => formatCurrency(value, currency)}
                />
                <Area
                  type="monotone"
                  dataKey="revenue"
                  stroke="#3B82F6"
                  fill="url(#rev)"
                  strokeWidth={2}
                  name="Revenue"
                />
                <Area
                  type="monotone"
                  dataKey="expenses"
                  stroke="#EF4444"
                  fill="url(#exp)"
                  strokeWidth={2}
                  name="Expenses"
                />
              </AreaChart>
            </ResponsiveContainer>
          )}
        </div>

        <div className="card p-5">
          <h3 className="text-sm font-semibold text-slate-900 mb-4">
            Top Selling Products
          </h3>
          {topProducts.length === 0 ? (
            <p className="text-sm text-slate-400 py-8 text-center">No sales yet</p>
          ) : (
            <ul className="space-y-3">
              {topProducts.slice(0, 8).map((p, i) => (
                <li key={p._id || i} className="flex items-center gap-3">
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-slate-100 text-xs font-semibold text-slate-600">
                    {i + 1}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-slate-800">
                      {p.productName}
                    </p>
                    <p className="text-xs text-slate-400 tabular-nums">
                      {formatNumber(p.totalQty)} sold
                    </p>
                  </div>
                  <span className="text-sm font-medium tabular-nums text-slate-700">
                    {formatCurrency(p.totalRevenue, currency)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      {/* Recent sales + Low stock */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
        <div className="card overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-100">
            <h3 className="text-sm font-semibold text-slate-900">Recent Transactions</h3>
          </div>
          {recentSales.length === 0 ? (
            <p className="text-sm text-slate-400 py-10 text-center">No transactions yet</p>
          ) : (
            <div className="divide-y divide-slate-50">
              {recentSales.map((s) => (
                <div
                  key={s._id}
                  className="flex items-center justify-between px-5 py-3 hover:bg-slate-50/50"
                >
                  <div>
                    <p className="text-sm font-medium text-slate-800">
                      {s.invoiceNumber}
                    </p>
                    <p className="text-xs text-slate-400">
                      {s.customerName || 'Walk-in'} · {formatDateTime(s.createdAt)}
                    </p>
                  </div>
                  <span className="text-sm font-semibold tabular-nums text-slate-900">
                    {formatCurrency(s.grandTotal, currency)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="card overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-900">Low Stock Alerts</h3>
            {lowStock.length > 0 && (
              <Badge variant="warning">{lowStock.length}</Badge>
            )}
          </div>
          {lowStock.length === 0 ? (
            <div className="flex flex-col items-center py-10 text-slate-400">
              <Package className="h-8 w-8 mb-2 opacity-40" />
              <p className="text-sm">All stock levels healthy</p>
            </div>
          ) : (
            <div className="divide-y divide-slate-50">
              {lowStock.slice(0, 10).map((item) => (
                <div
                  key={`${item.productId}-${item.branchId}`}
                  className="flex items-center justify-between px-5 py-3"
                >
                  <div>
                    <p className="text-sm font-medium text-slate-800">{item.name}</p>
                    <p className="text-xs text-slate-400">{item.sku}</p>
                  </div>
                  <Badge variant="danger">
                    {formatNumber(item.quantity)} left
                  </Badge>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
