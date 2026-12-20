import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus, Wallet } from 'lucide-react';
import api from '../services/api';
import { useBranch } from '../context/BranchContext';
import { useAuth } from '../context/AuthContext';
import { Button, Input, Select, Modal, DataTable, Badge, EmptyState } from '../components/ui';
import { formatCurrency, formatDate } from '../utils/format';
import toast from 'react-hot-toast';

const CATEGORIES = [
  'rent', 'utilities', 'salaries', 'supplies', 'marketing',
  'maintenance', 'transport', 'insurance', 'taxes', 'miscellaneous', 'other',
];

const empty = {
  category: 'miscellaneous',
  title: '',
  amount: '',
  paymentMethod: 'cash',
  expenseDate: new Date().toISOString().slice(0, 10),
  description: '',
};

export default function ExpensesPage() {
  const { activeBranch } = useBranch();
  const { tenant } = useAuth();
  const currency = tenant?.currency || 'PKR';
  const qc = useQueryClient();
  const branchId = activeBranch?._id || activeBranch?.id;

  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState(empty);
  const [saving, setSaving] = useState(false);

  const { data, isLoading } = useQuery({
    queryKey: ['expenses', branchId],
    queryFn: async () => {
      const { data } = await api.get('/expenses', {
        params: { branchId, limit: 100 },
      });
      return data.data;
    },
  });

  const handleSave = async (e) => {
    e.preventDefault();
    if (!branchId) return toast.error('Select a branch');
    setSaving(true);
    try {
      await api.post('/expenses', {
        ...form,
        branchId,
        amount: parseFloat(form.amount),
      });
      toast.success('Expense recorded');
      setModalOpen(false);
      setForm(empty);
      qc.invalidateQueries(['expenses']);
      qc.invalidateQueries(['dashboard']);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed');
    } finally {
      setSaving(false);
    }
  };

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const columns = [
    {
      key: 'title',
      header: 'Expense',
      render: (val, row) => (
        <div>
          <p className="font-medium text-slate-800">{val}</p>
          <p className="text-xs text-slate-400 capitalize">{row.category}</p>
        </div>
      ),
    },
    {
      key: 'amount',
      header: 'Amount',
      className: 'tabular-nums',
      render: (v) => formatCurrency(v, currency),
    },
    {
      key: 'paymentMethod',
      header: 'Method',
      render: (v) => <Badge>{v}</Badge>,
    },
    {
      key: 'expenseDate',
      header: 'Date',
      render: (v) => formatDate(v),
    },
    {
      key: 'createdBy',
      header: 'By',
      render: (v) => v?.name || '—',
    },
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-slate-900">Expenses</h1>
          <p className="text-sm text-slate-500">Track operational expenses</p>
        </div>
        <Button onClick={() => setModalOpen(true)}>
          <Plus className="h-4 w-4" />
          Add Expense
        </Button>
      </div>

      {!isLoading && (!data || data.length === 0) ? (
        <div className="card">
          <EmptyState
            icon={Wallet}
            title="No expenses recorded"
            action={
              <Button onClick={() => setModalOpen(true)}>
                <Plus className="h-4 w-4" />
                Add Expense
              </Button>
            }
          />
        </div>
      ) : (
        <DataTable columns={columns} data={data || []} loading={isLoading} />
      )}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Add Expense"
        footer={
          <>
            <Button variant="secondary" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button onClick={handleSave} loading={saving}>
              Save
            </Button>
          </>
        }
      >
        <form onSubmit={handleSave} className="space-y-4">
          <Input label="Title" value={form.title} onChange={set('title')} required />
          <Select label="Category" value={form.category} onChange={set('category')}>
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c.charAt(0).toUpperCase() + c.slice(1)}
              </option>
            ))}
          </Select>
          <Input
            label="Amount"
            type="number"
            min="0.01"
            step="0.01"
            value={form.amount}
            onChange={set('amount')}
            required
          />
          <Select
            label="Payment method"
            value={form.paymentMethod}
            onChange={set('paymentMethod')}
          >
            <option value="cash">Cash</option>
            <option value="card">Card</option>
            <option value="bank_transfer">Bank transfer</option>
            <option value="mobile_wallet">Mobile wallet</option>
            <option value="cheque">Cheque</option>
            <option value="other">Other</option>
          </Select>
          <Input
            label="Date"
            type="date"
            value={form.expenseDate}
            onChange={set('expenseDate')}
          />
          <Input
            label="Description"
            value={form.description}
            onChange={set('description')}
          />
        </form>
      </Modal>
    </div>
  );
}
