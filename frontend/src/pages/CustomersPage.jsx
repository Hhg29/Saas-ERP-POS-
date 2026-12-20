import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Plus, Search, Users, Pencil } from 'lucide-react';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import { Button, Input, Modal, DataTable, Badge, EmptyState } from '../components/ui';
import { formatCurrency, formatNumber } from '../utils/format';
import toast from 'react-hot-toast';

const empty = { name: '', email: '', phone: '', creditLimit: '0', notes: '' };

export default function CustomersPage() {
  const { tenant } = useAuth();
  const currency = tenant?.currency || 'PKR';
  const qc = useQueryClient();
  const [search, setSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(empty);
  const [saving, setSaving] = useState(false);

  const { data, isLoading } = useQuery({
    queryKey: ['customers', search],
    queryFn: async () => {
      const { data } = await api.get('/customers', {
        params: { search: search || undefined, limit: 100 },
      });
      return data.data;
    },
  });

  const openCreate = () => {
    setEditing(null);
    setForm(empty);
    setModalOpen(true);
  };

  const openEdit = (c) => {
    setEditing(c);
    setForm({
      name: c.name,
      email: c.email || '',
      phone: c.phone || '',
      creditLimit: c.creditLimit || 0,
      notes: c.notes || '',
    });
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        ...form,
        creditLimit: parseFloat(form.creditLimit) || 0,
      };
      if (editing) {
        await api.put(`/customers/${editing._id}`, payload);
        toast.success('Customer updated');
      } else {
        await api.post('/customers', payload);
        toast.success('Customer created');
      }
      setModalOpen(false);
      qc.invalidateQueries(['customers']);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Save failed');
    } finally {
      setSaving(false);
    }
  };

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const columns = [
    {
      key: 'name',
      header: 'Customer',
      render: (val, row) => (
        <div>
          <p className="font-medium text-slate-800">{val}</p>
          <p className="text-xs text-slate-400">{row.phone || row.email || '—'}</p>
        </div>
      ),
    },
    {
      key: 'totalOrders',
      header: 'Orders',
      className: 'tabular-nums',
      render: (v) => formatNumber(v || 0),
    },
    {
      key: 'totalPurchases',
      header: 'Total spent',
      className: 'tabular-nums',
      render: (v) => formatCurrency(v || 0, currency),
    },
    {
      key: 'currentBalance',
      header: 'Balance due',
      className: 'tabular-nums',
      render: (v) =>
        v > 0 ? (
          <span className="text-amber-600 font-medium">
            {formatCurrency(v, currency)}
          </span>
        ) : (
          '—'
        ),
    },
    {
      key: 'isActive',
      header: 'Status',
      render: (v) => (
        <Badge variant={v ? 'success' : 'default'}>{v ? 'Active' : 'Inactive'}</Badge>
      ),
    },
    {
      key: 'actions',
      header: '',
      render: (_, row) => (
        <Button variant="ghost" size="icon" onClick={() => openEdit(row)}>
          <Pencil className="h-3.5 w-3.5" />
        </Button>
      ),
    },
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-slate-900">Customers</h1>
          <p className="text-sm text-slate-500">Manage customers & credit balances</p>
        </div>
        <Button onClick={openCreate}>
          <Plus className="h-4 w-4" />
          Add Customer
        </Button>
      </div>

      <div className="relative max-w-sm">
        <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
        <input
          type="text"
          placeholder="Search name, phone, email..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="input-base pl-9 h-9"
        />
      </div>

      {!isLoading && (!data || data.length === 0) ? (
        <div className="card">
          <EmptyState
            icon={Users}
            title="No customers yet"
            description="Add customers to track purchases and credit"
            action={
              <Button onClick={openCreate}>
                <Plus className="h-4 w-4" />
                Add Customer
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
        title={editing ? 'Edit Customer' : 'Add Customer'}
        footer={
          <>
            <Button variant="secondary" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button onClick={handleSave} loading={saving}>
              {editing ? 'Save' : 'Create'}
            </Button>
          </>
        }
      >
        <form onSubmit={handleSave} className="space-y-4">
          <Input label="Name" value={form.name} onChange={set('name')} required />
          <Input label="Phone" value={form.phone} onChange={set('phone')} />
          <Input label="Email" type="email" value={form.email} onChange={set('email')} />
          <Input
            label="Credit limit"
            type="number"
            min="0"
            value={form.creditLimit}
            onChange={set('creditLimit')}
          />
          <Input label="Notes" value={form.notes} onChange={set('notes')} />
        </form>
      </Modal>
    </div>
  );
}
