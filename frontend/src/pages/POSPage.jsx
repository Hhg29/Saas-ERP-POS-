import { useState, useRef, useEffect, useMemo, useCallback } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Search,
  Plus,
  Minus,
  Trash2,
  Pause,
  CreditCard,
  Banknote,
  X,
  Printer,
  User,
} from 'lucide-react';
import api from '../services/api';
import { useBranch } from '../context/BranchContext';
import { useAuth } from '../context/AuthContext';
import { Button, Input, Badge, Modal, Spinner } from '../components/ui';
import { formatCurrency, formatNumber } from '../utils/format';
import toast from 'react-hot-toast';

export default function POSPage() {
  const { activeBranch } = useBranch();
  const { tenant, user } = useAuth();
  const currency = tenant?.currency || 'PKR';
  const qc = useQueryClient();
  const searchRef = useRef(null);

  const branchId = activeBranch?._id || activeBranch?.id;

  // Cart state
  const [cart, setCart] = useState([]);
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [cartDiscount, setCartDiscount] = useState(0);
  const [selectedCustomer, setSelectedCustomer] = useState(null);
  const [customerSearch, setCustomerSearch] = useState('');

  // Payment modal
  const [payOpen, setPayOpen] = useState(false);
  const [payMethod, setPayMethod] = useState('cash');
  const [cashReceived, setCashReceived] = useState('');
  const [splitCard, setSplitCard] = useState('');
  const [paying, setPaying] = useState(false);

  // Receipt
  const [receiptSale, setReceiptSale] = useState(null);

  // Focus search on mount
  useEffect(() => {
    searchRef.current?.focus();
  }, []);

  // Keyboard shortcuts
  useEffect(() => {
    const handler = (e) => {
      if (e.key === 'F2') {
        e.preventDefault();
        searchRef.current?.focus();
      }
      if (e.key === 'F4' && cart.length > 0) {
        e.preventDefault();
        setPayOpen(true);
      }
      if (e.key === 'Escape') {
        setPayOpen(false);
        setReceiptSale(null);
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [cart.length]);

  // Products
  const { data: productsData, isLoading: productsLoading } = useQuery({
    queryKey: ['pos-products', search, categoryFilter, branchId],
    queryFn: async () => {
      const params = {
        search: search || undefined,
        categoryId: categoryFilter || undefined,
        branchId,
        active: 'true',
        limit: 60,
      };
      const { data } = await api.get('/products', { params });
      return data.data;
    },
    enabled: !!branchId,
  });

  // Categories
  const { data: categories } = useQuery({
    queryKey: ['categories'],
    queryFn: async () => {
      const { data } = await api.get('/categories');
      return data.data;
    },
  });

  // Customer search
  const { data: customers } = useQuery({
    queryKey: ['pos-customers', customerSearch],
    queryFn: async () => {
      if (!customerSearch || customerSearch.length < 2) return [];
      const { data } = await api.get('/customers', {
        params: { search: customerSearch, limit: 8 },
      });
      return data.data;
    },
    enabled: customerSearch.length >= 2,
  });

  // Cart calculations
  const totals = useMemo(() => {
    let subtotal = 0;
    let tax = 0;
    for (const item of cart) {
      const line = item.unitPrice * item.quantity - (item.discountAmount || 0);
      subtotal += item.unitPrice * item.quantity;
      tax += line * ((item.taxPercent || 0) / 100);
    }
    const discount = parseFloat(cartDiscount) || 0;
    const grandTotal = Math.max(0, subtotal - discount + tax);
    return { subtotal, tax, discount, grandTotal };
  }, [cart, cartDiscount]);

  // Cart helpers
  const addToCart = useCallback((product) => {
    setCart((prev) => {
      const existing = prev.find((i) => i.productId === product._id);
      if (existing) {
        return prev.map((i) =>
          i.productId === product._id
            ? { ...i, quantity: i.quantity + 1 }
            : i
        );
      }
      return [
        ...prev,
        {
          productId: product._id,
          name: product.name,
          sku: product.sku,
          unitPrice: product.sellingPrice,
          costPrice: product.costPrice,
          taxPercent: product.taxPercent || 0,
          quantity: 1,
          discountAmount: 0,
          stock: product.branchStock ?? product.totalStock ?? 0,
        },
      ];
    });
  }, []);

  const updateQty = (productId, delta) => {
    setCart((prev) =>
      prev
        .map((i) =>
          i.productId === productId
            ? { ...i, quantity: Math.max(0, i.quantity + delta) }
            : i
        )
        .filter((i) => i.quantity > 0)
    );
  };

  const setQty = (productId, qty) => {
    const q = parseFloat(qty);
    if (isNaN(q) || q <= 0) {
      setCart((prev) => prev.filter((i) => i.productId !== productId));
      return;
    }
    setCart((prev) =>
      prev.map((i) => (i.productId === productId ? { ...i, quantity: q } : i))
    );
  };

  const removeItem = (productId) => {
    setCart((prev) => prev.filter((i) => i.productId !== productId));
  };

  const clearCart = () => {
    setCart([]);
    setCartDiscount(0);
    setSelectedCustomer(null);
  };

  // Checkout
  const handleCheckout = async () => {
    if (!branchId) return toast.error('Select a branch first');
    if (cart.length === 0) return toast.error('Cart is empty');

    const payments = [];
    if (payMethod === 'cash') {
      const received = parseFloat(cashReceived) || totals.grandTotal;
      payments.push({ method: 'cash', amount: received });
    } else if (payMethod === 'card') {
      payments.push({ method: 'card', amount: totals.grandTotal });
    } else if (payMethod === 'split') {
      const cardAmt = parseFloat(splitCard) || 0;
      const cashAmt = Math.max(0, totals.grandTotal - cardAmt);
      if (cardAmt > 0) payments.push({ method: 'card', amount: cardAmt });
      if (cashAmt > 0) payments.push({ method: 'cash', amount: cashAmt });
    } else if (payMethod === 'credit') {
      if (!selectedCustomer) return toast.error('Select a customer for credit sale');
      payments.push({ method: 'credit', amount: totals.grandTotal });
    }

    setPaying(true);
    try {
      const payload = {
        branchId,
        items: cart.map((i) => ({
          productId: i.productId,
          quantity: i.quantity,
          unitPrice: i.unitPrice,
          discountAmount: i.discountAmount || 0,
          taxPercent: i.taxPercent,
        })),
        customerId: selectedCustomer?._id || undefined,
        discountAmount: totals.discount,
        payments,
        status: 'completed',
      };

      const { data } = await api.post('/sales', payload);
      toast.success('Sale completed!');
      setReceiptSale(data.data);
      clearCart();
      setPayOpen(false);
      setCashReceived('');
      setSplitCard('');
      qc.invalidateQueries(['pos-products']);
      qc.invalidateQueries(['dashboard']);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Checkout failed');
    } finally {
      setPaying(false);
    }
  };

  // Hold cart
  const handleHold = async () => {
    if (cart.length === 0) return;
    try {
      await api.post('/sales', {
        branchId,
        items: cart.map((i) => ({
          productId: i.productId,
          quantity: i.quantity,
          unitPrice: i.unitPrice,
        })),
        payments: [{ method: 'cash', amount: 0 }],
        status: 'held',
      });
      toast.success('Cart held');
      clearCart();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to hold cart');
    }
  };

  const products = productsData || [];
  const change =
    payMethod === 'cash'
      ? Math.max(0, (parseFloat(cashReceived) || 0) - totals.grandTotal)
      : 0;

  return (
    <div className="flex flex-col lg:flex-row gap-4 h-[calc(100vh-7rem)]">
      {/* ── Left: Product grid ─────────────────────────────────────────── */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Search + categories */}
        <div className="flex gap-2 mb-3">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              ref={searchRef}
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search products or scan barcode... (F2)"
              className="input-base pl-9 h-10"
            />
          </div>
        </div>

        {/* Category pills */}
        <div className="flex gap-1.5 mb-3 overflow-x-auto pb-1">
          <button
            onClick={() => setCategoryFilter('')}
            className={`shrink-0 rounded-full px-3 py-1 text-xs font-medium transition-colors ${
              !categoryFilter
                ? 'bg-brand-600 text-white'
                : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'
            }`}
          >
            All
          </button>
          {(categories || []).map((c) => (
            <button
              key={c._id}
              onClick={() =>
                setCategoryFilter(categoryFilter === c._id ? '' : c._id)
              }
              className={`shrink-0 rounded-full px-3 py-1 text-xs font-medium transition-colors ${
                categoryFilter === c._id
                  ? 'bg-brand-600 text-white'
                  : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'
              }`}
            >
              {c.name}
            </button>
          ))}
        </div>

        {/* Product grid */}
        <div className="flex-1 overflow-y-auto">
          {productsLoading ? (
            <div className="flex items-center justify-center h-40">
              <Spinner />
            </div>
          ) : products.length === 0 ? (
            <p className="text-center text-sm text-slate-400 py-16">
              No products found
            </p>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 gap-2">
              {products.map((p) => {
                const stock = p.branchStock ?? p.totalStock ?? 0;
                return (
                  <button
                    key={p._id}
                    onClick={() => addToCart(p)}
                    className="card p-3 text-left hover:shadow-card-hover hover:border-brand-200 transition-all active:scale-[0.98]"
                  >
                    <p className="text-sm font-medium text-slate-800 line-clamp-2 leading-snug">
                      {p.name}
                    </p>
                    <p className="mt-1 text-xs text-slate-400">{p.sku}</p>
                    <div className="mt-2 flex items-center justify-between">
                      <span className="text-sm font-semibold tabular-nums text-brand-700">
                        {formatCurrency(p.sellingPrice, currency)}
                      </span>
                      <span
                        className={`text-[11px] tabular-nums ${
                          stock <= 5 ? 'text-red-500' : 'text-slate-400'
                        }`}
                      >
                        {formatNumber(stock)} left
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* ── Right: Cart ────────────────────────────────────────────────── */}
      <div className="w-full lg:w-[380px] shrink-0 flex flex-col card overflow-hidden">
        {/* Customer */}
        <div className="px-4 py-3 border-b border-slate-100">
          {selectedCustomer ? (
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <User className="h-4 w-4 text-slate-400" />
                <div>
                  <p className="text-sm font-medium">{selectedCustomer.name}</p>
                  {selectedCustomer.currentBalance > 0 && (
                    <p className="text-xs text-amber-600">
                      Due: {formatCurrency(selectedCustomer.currentBalance, currency)}
                    </p>
                  )}
                </div>
              </div>
              <button
                onClick={() => setSelectedCustomer(null)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          ) : (
            <div className="relative">
              <input
                type="text"
                value={customerSearch}
                onChange={(e) => setCustomerSearch(e.target.value)}
                placeholder="Search customer (optional)"
                className="input-base h-9 text-sm"
              />
              {customers?.length > 0 && customerSearch.length >= 2 && (
                <div className="absolute left-0 right-0 top-full mt-1 rounded-lg border border-slate-200 bg-white shadow-lg z-10 max-h-40 overflow-y-auto">
                  {customers.map((c) => (
                    <button
                      key={c._id}
                      onClick={() => {
                        setSelectedCustomer(c);
                        setCustomerSearch('');
                      }}
                      className="flex w-full items-center gap-2 px-3 py-2 text-sm hover:bg-slate-50"
                    >
                      <span className="font-medium">{c.name}</span>
                      {c.phone && (
                        <span className="text-xs text-slate-400">{c.phone}</span>
                      )}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Cart items */}
        <div className="flex-1 overflow-y-auto px-3 py-2 space-y-1.5">
          {cart.length === 0 ? (
            <p className="text-center text-sm text-slate-400 py-12">
              Cart is empty
            </p>
          ) : (
            cart.map((item) => (
              <div
                key={item.productId}
                className="flex items-center gap-2 rounded-lg bg-slate-50/80 px-2.5 py-2"
              >
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium text-slate-800 truncate">
                    {item.name}
                  </p>
                  <p className="text-xs text-slate-400 tabular-nums">
                    {formatCurrency(item.unitPrice, currency)}
                  </p>
                </div>
                <div className="flex items-center gap-1">
                  <button
                    onClick={() => updateQty(item.productId, -1)}
                    className="rounded p-1 hover:bg-slate-200 text-slate-500"
                  >
                    <Minus className="h-3.5 w-3.5" />
                  </button>
                  <input
                    type="number"
                    value={item.quantity}
                    onChange={(e) => setQty(item.productId, e.target.value)}
                    className="w-10 text-center text-sm font-medium tabular-nums border border-slate-200 rounded h-7"
                  />
                  <button
                    onClick={() => updateQty(item.productId, 1)}
                    className="rounded p-1 hover:bg-slate-200 text-slate-500"
                  >
                    <Plus className="h-3.5 w-3.5" />
                  </button>
                </div>
                <span className="w-16 text-right text-sm font-semibold tabular-nums">
                  {formatCurrency(
                    item.unitPrice * item.quantity - (item.discountAmount || 0),
                    currency
                  )}
                </span>
                <button
                  onClick={() => removeItem(item.productId)}
                  className="rounded p-1 hover:bg-red-50 text-slate-400 hover:text-red-500"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))
          )}
        </div>

        {/* Totals + actions */}
        <div className="border-t border-slate-100 px-4 py-3 space-y-2">
          <div className="flex items-center gap-2">
            <label className="text-xs text-slate-500 shrink-0">Discount</label>
            <input
              type="number"
              min="0"
              value={cartDiscount}
              onChange={(e) => setCartDiscount(e.target.value)}
              className="input-base h-8 text-sm tabular-nums flex-1"
              placeholder="0"
            />
          </div>
          <div className="space-y-1 text-sm">
            <div className="flex justify-between text-slate-500">
              <span>Subtotal</span>
              <span className="tabular-nums">
                {formatCurrency(totals.subtotal, currency)}
              </span>
            </div>
            {totals.discount > 0 && (
              <div className="flex justify-between text-emerald-600">
                <span>Discount</span>
                <span className="tabular-nums">
                  -{formatCurrency(totals.discount, currency)}
                </span>
              </div>
            )}
            {totals.tax > 0 && (
              <div className="flex justify-between text-slate-500">
                <span>Tax</span>
                <span className="tabular-nums">
                  {formatCurrency(totals.tax, currency)}
                </span>
              </div>
            )}
            <div className="flex justify-between text-base font-semibold text-slate-900 pt-1 border-t border-slate-100">
              <span>Total</span>
              <span className="tabular-nums">
                {formatCurrency(totals.grandTotal, currency)}
              </span>
            </div>
          </div>

          <div className="flex gap-2 pt-1">
            <Button
              variant="secondary"
              className="flex-1"
              disabled={cart.length === 0}
              onClick={handleHold}
            >
              <Pause className="h-4 w-4" />
              Hold
            </Button>
            <Button
              className="flex-[2]"
              disabled={cart.length === 0}
              onClick={() => setPayOpen(true)}
            >
              <CreditCard className="h-4 w-4" />
              Pay (F4)
            </Button>
          </div>
        </div>
      </div>

      {/* ── Payment Modal ──────────────────────────────────────────────── */}
      <Modal
        open={payOpen}
        onClose={() => setPayOpen(false)}
        title="Payment"
        size="sm"
        footer={
          <>
            <Button variant="secondary" onClick={() => setPayOpen(false)}>
              Cancel
            </Button>
            <Button onClick={handleCheckout} loading={paying}>
              Complete Sale
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <div className="text-center py-2">
            <p className="text-xs text-slate-500 uppercase tracking-wider">
              Amount due
            </p>
            <p className="text-3xl font-semibold tabular-nums text-slate-900 mt-1">
              {formatCurrency(totals.grandTotal, currency)}
            </p>
          </div>

          {/* Method pills */}
          <div className="grid grid-cols-2 gap-2">
            {[
              { id: 'cash', label: 'Cash', icon: Banknote },
              { id: 'card', label: 'Card', icon: CreditCard },
              { id: 'split', label: 'Split', icon: CreditCard },
              { id: 'credit', label: 'Credit', icon: User },
            ].map((m) => (
              <button
                key={m.id}
                onClick={() => setPayMethod(m.id)}
                className={`flex items-center justify-center gap-2 rounded-lg border py-2.5 text-sm font-medium transition-colors ${
                  payMethod === m.id
                    ? 'border-brand-500 bg-brand-50 text-brand-700'
                    : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                }`}
              >
                <m.icon className="h-4 w-4" />
                {m.label}
              </button>
            ))}
          </div>

          {payMethod === 'cash' && (
            <div>
              <Input
                label="Cash received"
                type="number"
                min="0"
                step="0.01"
                value={cashReceived}
                onChange={(e) => setCashReceived(e.target.value)}
                placeholder={String(totals.grandTotal)}
                autoFocus
              />
              {change > 0 && (
                <p className="mt-2 text-sm text-emerald-600 font-medium tabular-nums">
                  Change: {formatCurrency(change, currency)}
                </p>
              )}
            </div>
          )}

          {payMethod === 'split' && (
            <Input
              label="Card amount"
              type="number"
              min="0"
              step="0.01"
              value={splitCard}
              onChange={(e) => setSplitCard(e.target.value)}
              hint={`Cash will cover the rest: ${formatCurrency(
                Math.max(0, totals.grandTotal - (parseFloat(splitCard) || 0)),
                currency
              )}`}
            />
          )}

          {payMethod === 'credit' && !selectedCustomer && (
            <p className="text-sm text-amber-600">
              Select a customer in the cart before using credit.
            </p>
          )}
        </div>
      </Modal>

      {/* ── Receipt Modal ──────────────────────────────────────────────── */}
      <Modal
        open={!!receiptSale}
        onClose={() => setReceiptSale(null)}
        title="Receipt"
        size="sm"
        footer={
          <>
            <Button variant="secondary" onClick={() => setReceiptSale(null)}>
              Close
            </Button>
            <Button
              onClick={() => {
                window.print();
              }}
            >
              <Printer className="h-4 w-4" />
              Print
            </Button>
          </>
        }
      >
        {receiptSale && (
          <div className="print-receipt font-mono text-sm space-y-3">
            <div className="text-center">
              <p className="font-bold text-base">{tenant?.name}</p>
              <p className="text-xs text-slate-500">
                {activeBranch?.name}
              </p>
              <p className="text-xs text-slate-400 mt-1">
                {receiptSale.invoiceNumber}
              </p>
            </div>
            <div className="border-t border-b border-dashed border-slate-300 py-2 space-y-1">
              {receiptSale.items?.map((item, i) => (
                <div key={i} className="flex justify-between">
                  <span>
                    {item.productName} x{item.quantity}
                  </span>
                  <span className="tabular-nums">
                    {formatCurrency(item.lineTotal, currency)}
                  </span>
                </div>
              ))}
            </div>
            <div className="space-y-1">
              <div className="flex justify-between">
                <span>Subtotal</span>
                <span className="tabular-nums">
                  {formatCurrency(receiptSale.subtotal, currency)}
                </span>
              </div>
              {receiptSale.discountAmount > 0 && (
                <div className="flex justify-between text-emerald-600">
                  <span>Discount</span>
                  <span className="tabular-nums">
                    -{formatCurrency(receiptSale.discountAmount, currency)}
                  </span>
                </div>
              )}
              {receiptSale.taxAmount > 0 && (
                <div className="flex justify-between">
                  <span>Tax</span>
                  <span className="tabular-nums">
                    {formatCurrency(receiptSale.taxAmount, currency)}
                  </span>
                </div>
              )}
              <div className="flex justify-between font-bold text-base pt-1">
                <span>Total</span>
                <span className="tabular-nums">
                  {formatCurrency(receiptSale.grandTotal, currency)}
                </span>
              </div>
            </div>
            <div className="text-center text-xs text-slate-400 pt-2">
              <p>Cashier: {user?.name}</p>
              <p>{new Date(receiptSale.createdAt).toLocaleString()}</p>
              <p className="mt-2">
                {tenant?.settings?.receiptFooter || 'Thank you for your purchase!'}
              </p>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
