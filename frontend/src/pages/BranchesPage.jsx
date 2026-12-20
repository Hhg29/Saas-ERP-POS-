import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus, Building2, Pencil } from 'lucide-react';
import api from '../services/api';
import { Button, Input, Modal, DataTable, Badge, EmptyState } from '../components/ui';
import { useBranch } from '../context/BranchContext';
import toast from 'react-hot-toast';

export default function BranchesPage() {
  const qc = useQueryClient();
  const { refreshBranches } = useBranch();
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState({ name: '', code: '', phone: '', email: '' });
  const [saving, setSaving] = useState(false);

  const { data, isLoading } = useQuery({
    queryKey: ['branches-all'],
    queryFn: async () => {
      const { data } = await api.get('/branches', {
        params: { includeInactive: 'true' },
      });
      return data.data;
    },
  });

  const openCreate = () => {
    setEditing(null);
    setForm({ name: '', code: '', phone: '', email: '' });
    setModalOpen(true);
  };

  const openEdit = (b) => {
    setEditing(b);
    setForm({
      name: b.name,
      code: b.code,
      phone: b.phone || '',
      email: b.email || '',
    });
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      if (editing) {
        await api.put(`/branches/${editing._id}`, form);
        toast.success('Branch updated');
      } else {
        await api.post('/branches', form);
        toast.success('Branch created');
      }
      setModalOpen(false);
      qc.invalidateQueries(['branches-all']);
      refreshBranches();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed');
    } finally {
      setSaving(false);
    }
  };

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const columns = [
    {
      key: 'name',
      header: 'Branch',
      render: (val, row) => (
        <div className="flex items-center gap-2">
          <span className="font-medium">{val}</span>
          {row.isMain && <Badge variant="primary">Main</Badge>}
        </div>
      ),
    },
    { key: 'code', header: 'Code' },
    { key: 'phone', header: 'Phone', render: (v) => v || '—' },
    {
      key: 'managerId',
      header: 'Manager',
      render: (v) => v?.name || '—',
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
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-semibold text-slate-900">Branches</h1>
          <p className="text-sm text-slate-500">Manage your outlets</p>
        </div>
        <Button onClick={openCreate}>
          <Plus className="h-4 w-4" />
          Add Branch
        </Button>
      </div>

      {!isLoading && (!data || data.length === 0) ? (
        <div className="card">
          <EmptyState icon={Building2} title="No branches" />
        </div>
      ) : (
        <DataTable columns={columns} data={data || []} loading={isLoading} />
      )}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Edit Branch' : 'Add Branch'}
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
          <Input label="Code" value={form.code} onChange={set('code')} required />
          <Input label="Phone" value={form.phone} onChange={set('phone')} />
          <Input label="Email" type="email" value={form.email} onChange={set('email')} />
        </form>
      </Modal>
    </div>
  );
}
