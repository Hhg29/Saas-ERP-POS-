import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Plus, Search, Package, Pencil, Trash2 } from 'lucide-react';
import api from '../services/api';
import { useBranch } from '../context/BranchContext';
import { useAuth } from '../context/AuthContext';
import {
  Button,
  Input,
  Select,
  Modal,
  DataTable,
  Badge,
  EmptyState,
} from '../components/ui';
import { formatCurrency, formatNumber } from '../utils/format';
import toast from 'react-hot-toast';

const emptyForm = {
  name: '',
  sku: '',
  barcode: '',
  categoryId: '',
  costPrice: '',
  sellingPrice: '',
  taxPercent: '0',
  unit: 'pcs',
  initialStock: '',
  trackInventory: true,
};

export default function ProductsPage() {
  const { activeBranch } = useBranch();
  const { tenant } = useAuth();
  const currency = tenant?.currency || 'PKR';
  const qc = useQueryClient();

  const [search, setSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);

  const branchId = activeBranch?._id || activeBranch?.id;

  const { data: productsData, isLoading } = useQuery({
    queryKey: ['products', search, branchId],
    queryFn: async () => {
      const params = { search: search || undefined, branchId, limit: 100 };
      const { data } = await api.get('/products', { params });
      return data;
    },
  });

  const { data: categoriesData } = useQuery({
    queryKey: ['categories'],
    queryFn: async () => {
      const { data } = await api.get('/categories');
      return data.data;
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id) => api.delete(`/products/${id}`),
    onSuccess: () => {
      qc.invalidateQueries(['products']);
      toast.success('Product deactivated');
    },
    onError: (err) => toast.error(err.response?.data?.message || 'Failed'),
  });

  const openCreate = () => {
    setEditing(null);
    setForm(emptyForm);
    setModalOpen(true);
  };

  const openEdit = (product) => {
    setEditing(product);
    setForm({
      name: product.name,
      sku: product.sku,
      barcode: product.barcode || '',
      categoryId: product.categoryId?._id || product.categoryId || '',
      costPrice: product.costPrice,
      sellingPrice: product.sellingPrice,
      taxPercent: product.taxPercent ?? 0,
      unit: product.unit || 'pcs',
      initialStock: '',
      trackInventory: product.trackInventory !== false,
    });
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        name: form.name,
        sku: form.sku,
        barcode: form.barcode || undefined,
        categoryId: form.categoryId || undefined,
        costPrice: parseFloat(form.costPrice) || 0,
        sellingPrice: parseFloat(form.sellingPrice) || 0,
        taxPercent: parseFloat(form.taxPercent) || 0,
        unit: form.unit,
        trackInventory: form.trackInventory,
      };

      if (editing) {
        await api.put(`/products/${editing._id}`, payload);
        toast.success('Product updated');
      } else {
        if (form.initialStock && branchId) {
          payload.initialStock = parseFloat(form.initialStock);
          payload.branchId = branchId;
        }
        await api.post('/products', payload);
        toast.success('Product created');
      }
      setModalOpen(false);
      qc.invalidateQueries(['products']);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Save failed');
    } finally {
      setSaving(false);
    }
  };

  const set = (key) => (e) => {
    const val = e.target.type === 'checkbox' ? e.target.checked : e.target.value;
    setForm((f) => ({ ...f, [key]: val }));
  };

  const columns = [
    {
      key: 'name',
      header: 'Product',
      render: (val, row) => (
        <div>
          <p className="font-medium text-slate-800">{val}</p>
          <p className="text-xs text-slate-400">{row.sku}</p>
        </div>
      ),
    },
    {
      key: 'categoryId',
      header: 'Category',
      render: (val) => val?.name || '—',
    },
    {
      key: 'sellingPrice',
      header: 'Price',
      className: 'tabular-nums',
      render: (val) => formatCurrency(val, currency),
    },
    {
      key: 'costPrice',
      header: 'Cost',
      className: 'tabular-nums',
      render: (val) => formatCurrency(val, currency),
    },
    {
      key: 'branchStock',
      header: 'Stock',
      className: 'tabular-nums',
      render: (val, row) => {
        const qty = val ?? row.totalStock ?? 0;
        const low = row.isLowStock;
        return (
          <span className={low ? 'text-red-600 font-medium' : ''}>
            {formatNumber(qty)}
            {low && (
              <Badge variant="danger" className="ml-2">
                Low
              </Badge>
            )}
          </span>
        );
      },
    },
    {
      key: 'isActive',
      header: 'Status',
      render: (val) => (
        <Badge variant={val ? 'success' : 'default'}>
          {val ? 'Active' : 'Inactive'}
        </Badge>
      ),
    },
    {
      key: 'actions',
      header: '',
      render: (_, row) => (
        <div className="flex items-center gap-1">
          <Button variant="ghost" size="icon" onClick={() => openEdit(row)}>
            <Pencil className="h-3.5 w-3.5" />
          </Button>
          {row.isActive && (
            <Button
              variant="ghost"
              size="icon"
              onClick={() => {
                if (confirm('Deactivate this product?'))
                  deleteMutation.mutate(row._id);
              }}
            >
              <Trash2 className="h-3.5 w-3.5 text-red-500" />
            </Button>
          )}
        </div>
      ),
    },
  ];

  const products = productsData?.data || [];

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-slate-900">Products</h1>
          <p className="text-sm text-slate-500">
            Manage inventory across branches
          </p>
        </div>
        <Button onClick={openCreate}>
          <Plus className="h-4 w-4" />
          Add Product
        </Button>
      </div>

      <div className="flex gap-3">
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            placeholder="Search name, SKU, barcode..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="input-base pl-9 h-9"
          />
        </div>
      </div>

      {products.length === 0 && !isLoading ? (
        <div className="card">
          <EmptyState
            icon={Package}
            title="No products yet"
            description="Add your first product to start selling"
            action={
              <Button onClick={openCreate}>
                <Plus className="h-4 w-4" />
                Add Product
              </Button>
            }
          />
        </div>
      ) : (
        <DataTable
          columns={columns}
          data={products}
          loading={isLoading}
          emptyMessage="No products match your search"
        />
      )}

      {/* Create / Edit Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Edit Product' : 'Add Product'}
        size="lg"
        footer={
          <>
            <Button variant="secondary" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button onClick={handleSave} loading={saving}>
              {editing ? 'Save changes' : 'Create product'}
            </Button>
          </>
        }
      >
        <form onSubmit={handleSave} className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Input
            label="Product name"
            value={form.name}
            onChange={set('name')}
            required
            className="sm:col-span-2"
          />
          <Input label="SKU" value={form.sku} onChange={set('sku')} required />
          <Input
            label="Barcode"
            value={form.barcode}
            onChange={set('barcode')}
            placeholder="Optional"
          />
          <Select
            label="Category"
            value={form.categoryId}
            onChange={set('categoryId')}
          >
            <option value="">No category</option>
            {(categoriesData || []).map((c) => (
              <option key={c._id} value={c._id}>
                {c.name}
              </option>
            ))}
          </Select>
          <Input label="Unit" value={form.unit} onChange={set('unit')} />
          <Input
            label="Cost price"
            type="number"
            step="0.01"
            min="0"
            value={form.costPrice}
            onChange={set('costPrice')}
            required
          />
          <Input
            label="Selling price"
            type="number"
            step="0.01"
            min="0"
            value={form.sellingPrice}
            onChange={set('sellingPrice')}
            required
          />
          <Input
            label="Tax %"
            type="number"
            step="0.01"
            min="0"
            max="100"
            value={form.taxPercent}
            onChange={set('taxPercent')}
          />
          {!editing && (
            <Input
              label="Initial stock"
              type="number"
              min="0"
              value={form.initialStock}
              onChange={set('initialStock')}
              hint={branchId ? 'Added to active branch' : 'Select a branch first'}
            />
          )}
        </form>
      </Modal>
    </div>
  );
}
