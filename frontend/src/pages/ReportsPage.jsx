import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import api from '../services/api';
import { useBranch } from '../context/BranchContext';
import { useAuth } from '../context/AuthContext';
import { Input, Spinner, Badge } from '../components/ui';
import { formatCurrency, formatNumber } from '../utils/format';

export default function ReportsPage() {
  const { activeBranch } = useBranch();
  const { tenant } = useAuth();
  const currency = tenant?.currency || 'PKR';
  const branchId = activeBranch?._id || activeBranch?.id;

  const now = new Date();
  const [from, setFrom] = useState(
    new Date(now.getFullYear(), now.getMonth(), 1).toISOString().slice(0, 10)
  );
  const [to, setTo] = useState(now.toISOString().slice(0, 10));

  const { data, isLoading } = useQuery({
    queryKey: ['profit-loss', from, to, branchId],
    queryFn: async () => {
      const { data } = await api.get('/dashboard/profit-loss', {
        params: { from, to, branchId },
      });
      return data.data;
    },
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold text-slate-900">Profit & Loss</h1>
        <p className="text-sm text-slate-500">Financial performance for a date range</p>
      </div>

      <div className="flex flex-wrap gap-3 items-end">
        <Input
          label="From"
          type="date"
          value={from}
          onChange={(e) => setFrom(e.target.value)}
          className="w-40"
        />
        <Input
          label="To"
          type="date"
          value={to}
          onChange={(e) => setTo(e.target.value)}
          className="w-40"
        />
      </div>

      {isLoading ? (
        <div className="flex justify-center py-16">
          <Spinner className="h-8 w-8" />
        </div>
      ) : data ? (
        <div className="space-y-4">
          {/* Summary cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
            {[
              { label: 'Revenue', value: data.revenue },
              { label: 'COGS', value: data.cogs },
              { label: 'Gross Profit', value: data.grossProfit },
              { label: 'Net Profit', value: data.netProfit },
            ].map((item) => (
              <div key={item.label} className="card p-5">
                <p className="text-xs font-medium uppercase tracking-wider text-slate-500">
                  {item.label}
                </p>
                <p
                  className={`mt-1 text-2xl font-semibold tabular-nums ${
                    item.label.includes('Profit') && item.value < 0
                      ? 'text-red-600'
                      : 'text-slate-900'
                  }`}
                >
                  {formatCurrency(item.value, currency)}
                </p>
              </div>
            ))}
          </div>

          {/* Detail breakdown */}
          <div className="card overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-100">
              <h3 className="text-sm font-semibold text-slate-900">Breakdown</h3>
            </div>
            <div className="divide-y divide-slate-50 text-sm">
              <Row label="Gross Revenue" value={formatCurrency(data.revenue, currency)} />
              <Row label="Discounts given" value={`-${formatCurrency(data.discounts, currency)}`} />
              <Row label="Tax collected" value={formatCurrency(data.tax, currency)} />
              <Row label="Cost of Goods Sold" value={`-${formatCurrency(data.cogs, currency)}`} bold />
              <Row
                label="Gross Profit"
                value={formatCurrency(data.grossProfit, currency)}
                bold
              />
              <Row label="Orders" value={formatNumber(data.orderCount)} />

              <div className="px-5 py-3 bg-slate-50/50">
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-2">
                  Expenses by category
                </p>
                {(data.expensesByCategory || []).length === 0 ? (
                  <p className="text-slate-400">No expenses in this period</p>
                ) : (
                  data.expensesByCategory.map((e) => (
                    <div
                      key={e._id}
                      className="flex justify-between py-1"
                    >
                      <span className="capitalize text-slate-600">{e._id}</span>
                      <span className="tabular-nums text-slate-800">
                        {formatCurrency(e.total, currency)}
                      </span>
                    </div>
                  ))
                )}
              </div>

              <Row
                label="Total Expenses"
                value={`-${formatCurrency(data.totalExpenses, currency)}`}
                bold
              />
              <Row
                label="Net Profit"
                value={formatCurrency(data.netProfit, currency)}
                bold
                highlight
              />
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}

function Row({ label, value, bold, highlight }) {
  return (
    <div
      className={`flex justify-between px-5 py-3 ${
        highlight ? 'bg-brand-50/50' : ''
      }`}
    >
      <span className={bold ? 'font-semibold text-slate-900' : 'text-slate-600'}>
        {label}
      </span>
      <span
        className={`tabular-nums ${
          bold ? 'font-semibold text-slate-900' : 'text-slate-700'
        }`}
      >
        {value}
      </span>
    </div>
  );
}
