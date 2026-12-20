import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus, PackageCheck } from 'lucide-react';
import api from '../services/api';
import { useBranch } from '../context/BranchContext';
import { useAuth } from '../context/AuthContext';
import { Button, Input, Select, Modal, DataTable, Badge } from '../components/ui';
import { formatCurrency, formatDate } from '../utils/format';
import toast from 'react-hot-toast';

export default function PurchaseOrdersPage() {
  const { activeBranch } = useBranch();
  const { tenant } = useAuth();
  const currency = tenant?.currency || 'PKR';
  const qc = useQueryClient();
  const branchId = activeBranch?._id || activeBranch?.id;

  const [createOpen, setCreateOpen] = useState(false);
  const [supplierId, setSupplierId] = useState('');
  const [items, setItems] = useState([{ productId: '', quantityOrdered: 1, unitCost: 0 }]);
  const [saving, setSaving] = useState(false);

  const { data: orders, isLoading } = useQuery({
    queryKey: ['purchase-orders', branchId],
    queryFn: async () => {
      const { data } = await api.get('/purchase-orders', {
        params: { branchId, limit: 50 },
      });
      return data.data;
    },
  });

  const { data: suppliers } = useQuery({
    queryKey: ['suppliers'],
    queryFn: async () => {
      const { data } = await api.get('/suppliers');
      return data.data;
    },
  });

  const { data: products } = useQuery({
    queryKey: ['products-for-po'],
    queryFn: async () => {
      const { data } = await api.get('/products', { params: { limit: 200 } });
      return data.data;
    },
  });

  const handleCreate = async () => {
    if (!supplierId || !branchId) return toast.error('Select supplier and branch');
    if (items.some((i) => !i.productId || i.quantityOrdered < 1)) {
      return toast.error('Fill all item fields');
    }
    setSaving(true);
    try {
      await api.post('/purchase-orders', {
        branchId,
        supplierId,
        items: items.map((i) => ({
          productId: i.productId,
          quantityOrdered: parseFloat(i.quantityOrdered),
          unitCost: parseFloat(i.unitCost),
        })),
        status: 'ordered',
      });
      toast.success('Purchase order created');
      setCreateOpen(false);
      setItems([{ productId: '', quantityOrdered: 1, unitCost: 0 }]);
      setSupplierId('');
      qc.invalidateQueries(['purchase-orders']);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed');
    } finally {
      setSaving(false);
    }
  };

  const handleReceive = async (poId) => {
    if (!confirm('Receive all remaining stock for this PO?')) return;
    try {
      await api.post(`/purchase-orders/${poId}/receive`);
      toast.success('Stock received');
      qc.invalidateQueries(['purchase-orders']);
      qc.invalidateQueries(['products']);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to receive');
    }
  };

  const statusVariant = {
    draft: 'default',
    ordered: 'info',
    partial: 'warning',
    received: 'success',
    cancelled: 'danger',
  };

  const columns = [
    { key: 'poNumber', header: 'PO #' },
    {
      key: 'supplierId',
      header: 'Supplier',
      render: (v) => v?.name || '—',
    },
    {
      key: 'grandTotal',
      header: 'Total',
      className: 'tabular-nums',
      render: (v) => formatCurrency(v, currency),
    },
    {
      key: 'status',
      header: 'Status',
      render: (v) => <Badge variant={statusVariant[v] || 'default'}>{v}</Badge>,
    },
    {
      key: 'orderDate',
      header: 'Date',
      render: (v) => formatDate(v),
    },
    {
      key: 'actions',
      header: '',
      render: (_, row) =>
        ['ordered', 'partial'].includes(row.status) ? (
          <Button
            variant="secondary"
            size="sm"
            onClick={() => handleReceive(row._id)}
          >
            <PackageCheck className="h-3.5 w-3.5" />
            Receive
          </Button>
        ) : null,
    },
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-slate-900">Purchase Orders</h1>
          <p className="text-sm text-slate-500">Order and receive stock from suppliers</p>
        </div>
        <Button onClick={() => setCreateOpen(true)}>
          <Plus className="h-4 w-4" />
          New PO
        </Button>
      </div>

      <DataTable
        columns={columns}
        data={orders || []}
        loading={isLoading}
        emptyMessage="No purchase orders yet"
      />

      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="New Purchase Order"
        size="lg"
        footer={
          <>
            <Button variant="secondary" onClick={() => setCreateOpen(false)}>
              Cancel
            </Button>
            <Button onClick={handleCreate} loading={saving}>
              Create PO
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <Select
            label="Supplier"
            value={supplierId}
            onChange={(e) => setSupplierId(e.target.value)}
            required
          >
            <option value="">Select supplier</option>
            {(suppliers || []).map((s) => (
              <option key={s._id} value={s._id}>
                {s.name}
              </option>
            ))}
          </Select>

          <div className="space-y-2">
            <p className="text-sm font-medium text-slate-700">Items</p>
            {items.map((item, idx) => (
              <div key={idx} className="grid grid-cols-3 gap-2">
                <Select
                  value={item.productId}
                  onChange={(e) => {
                    const productId = e.target.value;
                    const product = (products || []).find((p) => p._id === productId);
                    setItems((prev) =>
                      prev.map((it, i) =>
                        i === idx
                          ? {
                              ...it,
                              productId,
                              unitCost: product?.costPrice || 0,
                            }
                          : it
                      )
                    );
                  }}
                >
                  <option value="">Product</option>
                  {(products || []).map((p) => (
                    <option key={p._id} value={p._id}>
                      {p.name}
                    </option>
                  ))}
                </Select>
                <Input
                  type="number"
                  min="1"
                  value={item.quantityOrdered}
                  onChange={(e) =>
                    setItems((prev) =>
                      prev.map((it, i) =>
                        i === idx
                          ? { ...it, quantityOrdered: e.target.value }
                          : it
                      )
                    )
                  }
                  placeholder="Qty"
                />
                <Input
                  type="number"
                  min="0"
                  step="0.01"
                  value={item.unitCost}
                  onChange={(e) =>
                    setItems((prev) =>
                      prev.map((it, i) =>
                        i === idx ? { ...it, unitCost: e.target.value } : it
                      )
                    )
                  }
                  placeholder="Unit cost"
                />
              </div>
            ))}
            <Button
              variant="ghost"
              size="sm"
              onClick={() =>
                setItems((prev) => [
                  ...prev,
                  { productId: '', quantityOrdered: 1, unitCost: 0 },
                ])
              }
            >
              <Plus className="h-3.5 w-3.5" />
              Add line
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
