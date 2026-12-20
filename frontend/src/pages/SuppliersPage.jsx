import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus, Search, Truck, Pencil } from 'lucide-react';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import { Button, Input, Modal, DataTable, Badge, EmptyState } from '../components/ui';
import { formatCurrency } from '../utils/format';
import toast from 'react-hot-toast';

const empty = { name: '', contactPerson: '', email: '', phone: '', paymentTerms: 'Net 30', notes: '' };

export default function SuppliersPage() {
  const { tenant } = useAuth();
  const currency = tenant?.currency || 'PKR';
  const qc = useQueryClient();
  const [search, setSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(empty);
  const [saving, setSaving] = useState(false);

  const { data, isLoading } = useQuery({
    queryKey: ['suppliers', search],
    queryFn: async () => {
      const { data } = await api.get('/suppliers', {
        params: { search: search || undefined },
      });
      return data.data;
    },
  });

  const openCreate = () => {
    setEditing(null);
    setForm(empty);
    setModalOpen(true);
  };

  const openEdit = (s) => {
    setEditing(s);
    setForm({
      name: s.name,
      contactPerson: s.contactPerson || '',
      email: s.email || '',
      phone: s.phone || '',
      paymentTerms: s.paymentTerms || 'Net 30',
      notes: s.notes || '',
    });
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      if (editing) {
        await api.put(`/suppliers/${editing._id}`, form);
        toast.success('Supplier updated');
      } else {
        await api.post('/suppliers', form);
        toast.success('Supplier created');
      }
      setModalOpen(false);
      qc.invalidateQueries(['suppliers']);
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
      header: 'Supplier',
      render: (val, row) => (
        <div>
          <p className="font-medium text-slate-800">{val}</p>
          <p className="text-xs text-slate-400">{row.contactPerson || '—'}</p>
        </div>
      ),
    },
    { key: 'phone', header: 'Phone', render: (v) => v || '—' },
    { key: 'email', header: 'Email', render: (v) => v || '—' },
    { key: 'paymentTerms', header: 'Terms' },
    {
      key: 'totalPurchases',
      header: 'Total purchases',
      className: 'tabular-nums',
      render: (v) => formatCurrency(v || 0, currency),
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
          <h1 className="text-xl font-semibold text-slate-900">Suppliers</h1>
          <p className="text-sm text-slate-500">Manage your suppliers</p>
        </div>
        <Button onClick={openCreate}>
          <Plus className="h-4 w-4" />
          Add Supplier
        </Button>
      </div>

      <div className="relative max-w-sm">
        <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
        <input
          type="text"
          placeholder="Search suppliers..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="input-base pl-9 h-9"
        />
      </div>

      {!isLoading && (!data || data.length === 0) ? (
        <div className="card">
          <EmptyState
            icon={Truck}
            title="No suppliers yet"
            action={
              <Button onClick={openCreate}>
                <Plus className="h-4 w-4" />
                Add Supplier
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
        title={editing ? 'Edit Supplier' : 'Add Supplier'}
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
          <Input label="Contact person" value={form.contactPerson} onChange={set('contactPerson')} />
          <Input label="Phone" value={form.phone} onChange={set('phone')} />
          <Input label="Email" type="email" value={form.email} onChange={set('email')} />
          <Input label="Payment terms" value={form.paymentTerms} onChange={set('paymentTerms')} />
          <Input label="Notes" value={form.notes} onChange={set('notes')} />
        </form>
      </Modal>
    </div>
  );
}
