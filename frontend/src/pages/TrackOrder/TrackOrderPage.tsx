import React, { useState, useEffect, useCallback } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import { api } from '../../services/api';
import { useApp } from '../../context/AppContext';
import { Order } from '../../types';
import { OrderTrackingTimeline } from '../../components/common/OrderTrackingTimeline';
import { InvoiceModal } from '../../components/common/InvoiceModal';
import { Search, Truck, Package, AlertCircle, RefreshCw, ArrowRight } from 'lucide-react';

export const TrackOrderPage: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const { isAuthenticated, orders: myOrders, formatPrice } = useApp();

  const initialOrderParam = searchParams.get('order') || '';
  const [orderNumber, setOrderNumber] = useState(initialOrderParam);
  const [contactVerify, setContactVerify] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [trackedOrder, setTrackedOrder] = useState<Order | null>(null);
  const [invoiceOrder, setInvoiceOrder] = useState<Order | null>(null);

  const performLookup = useCallback(
    async (targetOrderNum: string, contactInput: string) => {
      const cleanOrder = targetOrderNum.trim();
      if (!cleanOrder) {
        setErrorMsg('Please enter your Order Number (e.g. AM-2026-...).');
        return;
      }

      const trimmedContact = contactInput.trim();
      const verification = trimmedContact
        ? trimmedContact.includes('@')
          ? { email: trimmedContact }
          : { phone: trimmedContact }
        : undefined;

      try {
        setLoading(true);
        setErrorMsg('');
        const res = await api.orders.track(cleanOrder, verification);
        if (res.success && res.data?.order) {
          setTrackedOrder(res.data.order);
        } else {
          setTrackedOrder(null);
          setErrorMsg(res.message || 'Order not found.');
        }
      } catch (err: any) {
        setTrackedOrder(null);
        setErrorMsg(err.message || 'Could not find order details. Check your Order Number and Email/Phone.');
      } finally {
        setLoading(false);
      }
    },
    []
  );

  // Auto-lookup if arriving with ?order=AM-... while logged in
  useEffect(() => {
    if (initialOrderParam && isAuthenticated) {
      performLookup(initialOrderParam, '');
    }
  }, [initialOrderParam, isAuthenticated, performLookup]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = orderNumber.trim();
    if (clean) {
      setSearchParams({ order: clean });
    }
    performLookup(clean, contactVerify);
  };

  return (
    <div id="track-order-page" className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-8">
      {/* Header */}
      <div className="text-center max-w-2xl mx-auto space-y-3">
        <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#fdcc87]/25 text-[#570000] text-xs font-bold uppercase tracking-wider">
          <Truck className="w-3.5 h-3.5" />
          <span>Live Mandir Order Status</span>
        </div>
        <h1 className="text-3xl sm:text-4xl font-serif font-bold text-[#1f1c1b]">
          Track Your Mandir Order
        </h1>
        <p className="text-xs sm:text-sm text-gray-500">
          Enter your Akshar Mandir Order Number to check workshop crafting progress, dispatch status, and tracking updates.
        </p>
      </div>

      {/* Lookup Form */}
      <form
        onSubmit={handleSubmit}
        className="bg-white rounded-3xl border border-[#eae5e2] p-6 sm:p-8 shadow-xs space-y-4"
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
          <div>
            <label className="uppercase font-bold text-gray-600 block mb-1.5">
              Order Number <span className="text-[#570000]">*</span>
            </label>
            <input
              type="text"
              required
              placeholder="e.g. AM-2026-1001"
              value={orderNumber}
              onChange={(e) => setOrderNumber(e.target.value)}
              className="w-full px-4 py-3 rounded-xl bg-[#fbf9f8] border border-[#eae5e2] font-mono text-sm focus:outline-hidden focus:border-[#570000]"
            />
          </div>

          <div>
            <label className="uppercase font-bold text-gray-600 block mb-1.5">
              Email or Mobile Number {isAuthenticated ? '(Optional when signed in)' : '*'}
            </label>
            <input
              type="text"
              required={!isAuthenticated}
              placeholder="Order email or 10-digit mobile number"
              value={contactVerify}
              onChange={(e) => setContactVerify(e.target.value)}
              className="w-full px-4 py-3 rounded-xl bg-[#fbf9f8] border border-[#eae5e2] text-sm focus:outline-hidden focus:border-[#570000]"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          {!isAuthenticated ? (
            <p className="text-[11px] text-gray-500">
              Have an account?{' '}
              <Link to="/login" className="text-[#570000] font-bold hover:underline">
                Sign in
              </Link>{' '}
              to view all orders automatically.
            </p>
          ) : (
            <p className="text-[11px] text-gray-500">
              Signed in — select one of your recent orders below or search any Order Number.
            </p>
          )}

          <button
            type="submit"
            disabled={loading}
            className="px-6 py-3 rounded-xl bg-[#570000] hover:bg-[#800000] text-white text-xs font-bold flex items-center gap-2 shadow-sm disabled:opacity-60 ml-auto"
          >
            {loading ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Search className="w-4 h-4" />}
            <span>{loading ? 'Checking Status...' : 'Track Order'}</span>
          </button>
        </div>

        {/* Quick order chips for signed-in users */}
        {isAuthenticated && myOrders.length > 0 && (
          <div className="pt-3 border-t border-[#eae5e2] space-y-2">
            <span className="text-[10px] uppercase font-bold text-gray-400 block">Your Recent Orders</span>
            <div className="flex flex-wrap gap-2">
              {myOrders.slice(0, 6).map((ord) => (
                <button
                  key={ord.id}
                  type="button"
                  onClick={() => {
                    setOrderNumber(ord.orderNumber);
                    setSearchParams({ order: ord.orderNumber });
                    setTrackedOrder(ord);
                    setErrorMsg('');
                  }}
                  className={`px-3 py-1.5 rounded-xl text-xs font-mono font-bold border transition-colors flex items-center gap-1.5 ${
                    trackedOrder?.id === ord.id
                      ? 'bg-[#570000] text-[#fdcc87] border-[#570000]'
                      : 'bg-[#fbf9f8] text-[#1f1c1b] border-[#eae5e2] hover:border-[#570000]'
                  }`}
                >
                  <Package className="w-3.5 h-3.5" />
                  <span>{ord.orderNumber}</span>
                  <span className="text-[10px] font-sans opacity-80">({ord.orderStatus})</span>
                </button>
              ))}
            </div>
          </div>
        )}
      </form>

      {/* Error Message */}
      {errorMsg && (
        <div className="p-4 rounded-2xl bg-red-50 border border-red-200 text-red-700 text-xs flex items-center gap-2.5">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Result Card */}
      {trackedOrder && (
        <div className="bg-white rounded-3xl border border-[#eae5e2] p-6 sm:p-8 shadow-xs space-y-4">
          <div className="flex items-center justify-between border-b border-[#eae5e2] pb-3">
            <h2 className="font-serif font-bold text-lg text-[#1f1c1b]">Live Order Status & Dispatch Details</h2>
            <Link
              to="/account/orders"
              className="text-xs font-bold text-[#570000] hover:underline flex items-center gap-1"
            >
              <span>All Orders</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
          <OrderTrackingTimeline
            order={trackedOrder}
            formatPrice={formatPrice}
            onViewInvoice={(ord) => setInvoiceOrder(ord)}
          />
        </div>
      )}

      <InvoiceModal
        order={invoiceOrder}
        isOpen={!!invoiceOrder}
        onClose={() => setInvoiceOrder(null)}
      />
    </div>
  );
};
