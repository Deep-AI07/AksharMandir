import React, { useState, useEffect, useCallback } from 'react';
import { api } from '../../../services/api';
import { useApp } from '../../../context/AppContext';
import { useAdminAutoRefresh } from '../../../hooks/useRealtimeSync';
import {
  Search,
  CheckCircle2,
  QrCode,
  Truck,
  Upload,
  Save,
  Trash2,
  Power,
  RefreshCw,
} from 'lucide-react';

export const AdminPaymentsPage: React.FC = () => {
  const { formatPrice, showToast } = useApp();

  // Payment Methods & UPI / QR Settings
  const [enableOnlineUpiQr, setEnableOnlineUpiQr] = useState(false);
  const [upiId, setUpiId] = useState('aksharmandir@icici');
  const [merchantName, setMerchantName] = useState('Akshar Mandir');
  const [qrImageUrl, setQrImageUrl] = useState('');
  const [uploadingQr, setUploadingQr] = useState(false);
  const [savingConfig, setSavingConfig] = useState(false);

  // Payment Transactions
  const [payments, setPayments] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [methodFilter, setMethodFilter] = useState('All');
  const [statusFilter, setStatusFilter] = useState('All');
  const [searchQuery, setSearchQuery] = useState('');

  const fetchPaymentConfig = async () => {
    try {
      const res = await api.payments.getConfig();
      if (res.success && res.data) {
        setEnableOnlineUpiQr(Boolean(res.data.enableOnlineUpiQr));
        setUpiId(res.data.upiId || 'aksharmandir@icici');
        setMerchantName(res.data.merchantName || 'Akshar Mandir');
        setQrImageUrl(res.data.qrImageUrl || '');
      }
    } catch {
      // Keep defaults
    }
  };

  const fetchPayments = useCallback(async (silent = false) => {
    try {
      if (!silent) setLoading(true);
      const res = await api.payments.getAdminPayments({
        method: methodFilter !== 'All' ? methodFilter : undefined,
        status: statusFilter !== 'All' ? statusFilter : undefined,
        search: searchQuery.trim() || undefined,
      });
      if (res.success && res.data.payments) {
        setPayments(res.data.payments);
      }
    } catch (err: any) {
      if (!silent) showToast(err.message || 'Error loading payments.', 'error');
    } finally {
      if (!silent) setLoading(false);
    }
  }, [methodFilter, statusFilter, searchQuery, showToast]);

  useEffect(() => {
    fetchPaymentConfig();
  }, []);

  useEffect(() => {
    fetchPayments(false);
  }, [methodFilter, statusFilter]);

  useAdminAutoRefresh(['payments', 'orders', 'dashboard'], () => fetchPayments(true));

  const handleQrUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const input = e.target;
    const file = input.files?.[0];
    if (!file) return;

    try {
      setUploadingQr(true);
      const uploadedUrl = await api.upload.uploadImage(file);
      setQrImageUrl(uploadedUrl);
      showToast('QR code image uploaded. Click Save Payment Settings to apply.', 'success');
    } catch (err: any) {
      showToast(err.message || 'QR upload failed. Use JPG, PNG, or WEBP.', 'error');
    } finally {
      setUploadingQr(false);
      input.value = '';
    }
  };

  const handleSavePaymentConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    if (enableOnlineUpiQr && !upiId.trim() && !qrImageUrl.trim()) {
      showToast('Please enter a UPI ID or upload a QR Code photo before enabling UPI / QR payment.', 'error');
      return;
    }

    try {
      setSavingConfig(true);
      const payload = {
        enableOnlineUpiQr,
        upiId: upiId.trim(),
        qrImageUrl: qrImageUrl.trim(),
        merchantName: merchantName.trim(),
      };
      const res = await api.payments.updateConfig(payload);
      try {
        localStorage.setItem('akshar_payment_config', JSON.stringify({
          enableOnlineUpiQr: payload.enableOnlineUpiQr,
          upiId: payload.upiId || 'aksharmandir@icici',
          qrImageUrl: payload.qrImageUrl || '',
          merchantName: payload.merchantName || 'Akshar Mandir',
        }));
      } catch {
        // Ignore storage errors
      }
      showToast(res.message || 'Payment settings saved.', 'success');
    } catch (err: any) {
      showToast(err.message || 'Failed to save payment settings.', 'error');
    } finally {
      setSavingConfig(false);
    }
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    fetchPayments();
  };

  const handleUpdatePaymentStatus = async (id: string, status: string) => {
    try {
      const res = await api.payments.updateStatus(id, status);
      showToast(res.message || `Payment updated to ${status}.`, 'success');
      fetchPayments();
    } catch (err: any) {
      showToast(err.message || 'Error updating payment status.', 'error');
    }
  };

  const getMethodIcon = (method: string) => {
    if (method === 'COD') return <Truck className="w-4 h-4 text-[#570000]" />;
    return <QrCode className="w-4 h-4 text-[#570000]" />;
  };

  return (
    <div id="admin-payments-page" className="space-y-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-[#eae5e2]">
        <div>
          <span className="text-xs uppercase font-bold tracking-wider text-[#570000]">Payment Controls & Ledger</span>
          <h1 className="text-2xl sm:text-3xl font-serif font-bold text-[#1f1c1b] mt-0.5">
            Payments & UPI / QR Settings
          </h1>
          <p className="text-xs text-gray-500">
            Cash on Delivery is always active. Enable or disable UPI ID / QR Code payment and configure your UPI ID and QR photo below.
          </p>
        </div>
      </div>

      {/* Payment Methods Configuration Card */}
      <form
        onSubmit={handleSavePaymentConfig}
        className="bg-white rounded-3xl border border-[#eae5e2] p-6 sm:p-8 shadow-xs space-y-6 text-xs"
      >
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* Option 1: COD */}
          <div className="p-4 rounded-2xl bg-emerald-50/70 border border-emerald-200 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="p-2.5 rounded-xl bg-emerald-600 text-white">
                <Truck className="w-5 h-5" />
              </div>
              <div>
                <strong className="text-sm font-serif text-[#1f1c1b] block">1. Cash on Delivery (COD)</strong>
                <span className="text-[11px] text-emerald-800">Primary checkout method — always enabled</span>
              </div>
            </div>
            <span className="px-2.5 py-1 rounded-full bg-emerald-600 text-white text-[10px] font-bold uppercase">
              Active
            </span>
          </div>

          {/* Option 2: UPI ID / QR Code Toggle */}
          <div
            className={`p-4 rounded-2xl border flex items-center justify-between transition-colors ${
              enableOnlineUpiQr
                ? 'bg-[#570000]/5 border-[#570000]/30'
                : 'bg-[#fbf9f8] border-[#eae5e2]'
            }`}
          >
            <div className="flex items-center gap-3">
              <div className={`p-2.5 rounded-xl ${enableOnlineUpiQr ? 'bg-[#570000] text-[#fdcc87]' : 'bg-gray-200 text-gray-500'}`}>
                <QrCode className="w-5 h-5" />
              </div>
              <div>
                <strong className="text-sm font-serif text-[#1f1c1b] block">2. UPI ID / QR Code Payment</strong>
                <span className="text-[11px] text-gray-500">
                  {enableOnlineUpiQr
                    ? 'Enabled on checkout alongside COD'
                    : 'Currently disabled on checkout'}
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setEnableOnlineUpiQr(prev => !prev)}
              className={`px-3.5 py-2 rounded-xl text-[11px] font-bold flex items-center gap-1.5 transition-all ${
                enableOnlineUpiQr
                  ? 'bg-emerald-600 text-white hover:bg-emerald-700'
                  : 'bg-gray-300 text-gray-800 hover:bg-gray-400'
              }`}
            >
              <Power className="w-3.5 h-3.5" />
              <span>{enableOnlineUpiQr ? 'Enabled' : 'Disabled'}</span>
            </button>
          </div>
        </div>

        {/* UPI ID & QR Code Photo Configuration */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-6 pt-4 border-t border-[#eae5e2] items-start">
          <div className="md:col-span-4 space-y-2">
            <label className="uppercase font-bold text-gray-600 block">Payment QR Code Photo</label>
            <div className="aspect-square max-w-[220px] rounded-2xl border-2 border-dashed border-[#eae5e2] bg-[#fbf9f8] flex flex-col items-center justify-center overflow-hidden p-3 relative">
              {qrImageUrl ? (
                <>
                  <img
                    src={qrImageUrl}
                    alt="Merchant UPI QR Code"
                    className="w-full h-full object-contain rounded-xl"
                  />
                  <button
                    type="button"
                    onClick={() => setQrImageUrl('')}
                    className="absolute top-2 right-2 p-1.5 rounded-lg bg-red-600 text-white hover:bg-red-700 shadow-sm"
                    title="Remove QR Photo"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </>
              ) : (
                <div className="text-center text-gray-400 space-y-2">
                  <QrCode className="w-12 h-12 mx-auto opacity-40" />
                  <span className="text-[11px] block">No QR photo uploaded yet</span>
                </div>
              )}
            </div>

            <label className="max-w-[220px] w-full flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl border border-[#570000] text-[#570000] hover:bg-[#570000]/5 cursor-pointer font-bold transition-colors">
              <Upload className="w-3.5 h-3.5" />
              <span>{uploadingQr ? 'Uploading QR...' : 'Upload QR Code Photo'}</span>
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={handleQrUpload}
                className="hidden"
                disabled={uploadingQr}
              />
            </label>
          </div>

          <div className="md:col-span-8 space-y-4">
            <div>
              <label className="uppercase font-bold text-gray-600 block mb-1">Merchant / Payee Name</label>
              <input
                type="text"
                value={merchantName}
                onChange={(e) => setMerchantName(e.target.value)}
                placeholder="Akshar Mandir"
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#fbf9f8] border border-[#eae5e2] font-semibold focus:outline-hidden focus:border-[#570000]"
              />
            </div>

            <div>
              <label className="uppercase font-bold text-gray-600 block mb-1">Merchant UPI ID (VPA)</label>
              <input
                type="text"
                value={upiId}
                onChange={(e) => setUpiId(e.target.value)}
                placeholder="e.g. yourname@okicici or 9898214506@ybl"
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#fbf9f8] border border-[#eae5e2] font-mono font-bold focus:outline-hidden focus:border-[#570000]"
              />
              <p className="text-[10px] text-gray-400 mt-1">
                Shown to customers on checkout whenever Option 2 (UPI ID / QR Code) is enabled.
              </p>
            </div>

            <div>
              <label className="uppercase font-bold text-gray-600 block mb-1">Or Direct QR Image URL (Optional)</label>
              <input
                type="text"
                value={qrImageUrl}
                onChange={(e) => setQrImageUrl(e.target.value)}
                placeholder="https://... or /uploads/..."
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#fbf9f8] border border-[#eae5e2] font-mono text-[11px] focus:outline-hidden focus:border-[#570000]"
              />
            </div>

            <div className="pt-2 flex justify-end">
              <button
                type="submit"
                disabled={savingConfig}
                className="px-6 py-2.5 rounded-xl bg-[#570000] text-[#fdcc87] hover:bg-[#800000] font-bold flex items-center gap-2 shadow-sm disabled:opacity-50"
              >
                {savingConfig ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                <span>{savingConfig ? 'Saving...' : 'Save Payment Settings'}</span>
              </button>
            </div>
          </div>
        </div>
      </form>

      {/* Filter / Search Bar */}
      <div className="p-4 rounded-2xl bg-white border border-[#eae5e2] shadow-xs flex flex-col md:flex-row items-center justify-between gap-4">
        <form onSubmit={handleSearchSubmit} className="relative flex-1 max-w-md w-full">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
          <input
            type="text"
            placeholder="Search by transaction ID, order number, customer..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-10 pr-4 py-2 text-xs rounded-xl bg-[#fbf9f8] border border-[#eae5e2] focus:outline-hidden"
          />
        </form>

        <div className="flex flex-wrap items-center gap-3">
          <select
            value={methodFilter}
            onChange={(e) => setMethodFilter(e.target.value)}
            className="px-3 py-2 rounded-xl bg-[#fbf9f8] border border-[#eae5e2] text-xs font-semibold text-gray-700"
          >
            <option value="All">All Payment Methods</option>
            <option value="COD">CASH ON DELIVERY</option>
            <option value="UPI_QR">UPI / QR CODE</option>
          </select>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-3 py-2 rounded-xl bg-[#fbf9f8] border border-[#eae5e2] text-xs font-semibold text-gray-700"
          >
            <option value="All">All Statuses</option>
            <option value="SUCCESS">SUCCESS</option>
            <option value="PENDING">PENDING</option>
            <option value="FAILED">FAILED</option>
            <option value="REFUNDED">REFUNDED</option>
          </select>
        </div>
      </div>

      {/* Payments Table */}
      <div className="bg-white rounded-3xl border border-[#eae5e2] overflow-hidden shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-[#eae5e2] bg-[#fbf9f8] text-gray-500 uppercase font-bold">
                <th className="p-4">Transaction ID & Date</th>
                <th className="p-4">Order Reference</th>
                <th className="p-4">Customer Details</th>
                <th className="p-4">Payment Method</th>
                <th className="p-4">Amount</th>
                <th className="p-4">Settlement Status</th>
                <th className="p-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#eae5e2]">
              {loading ? (
                <tr>
                  <td colSpan={7} className="p-10 text-center text-gray-400">
                    Loading payment transactions...
                  </td>
                </tr>
              ) : payments.length === 0 ? (
                <tr>
                  <td colSpan={7} className="p-10 text-center text-gray-400">
                    No payment records found.
                  </td>
                </tr>
              ) : (
                payments.map((p) => {
                  const method = p.paymentMethod || p.method || 'COD';
                  const txRef = p.transactionRef || p.transactionId || p.paymentId;
                  return (
                    <tr key={p.id} className="hover:bg-gray-50/80 transition-colors">
                      <td className="p-4">
                        <strong className="font-mono text-gray-800 block">{txRef}</strong>
                        <span className="text-[11px] text-gray-400">
                          {p.paymentId} • {new Date(p.createdAt).toLocaleDateString('en-IN')}
                        </span>
                      </td>

                      <td className="p-4 font-mono font-bold text-[#570000]">
                        {p.order?.orderNumber || p.orderId}
                      </td>

                      <td className="p-4">
                        <strong className="text-gray-900 block">{p.order?.customerName || p.user?.name || 'Customer'}</strong>
                        <span className="text-[11px] text-gray-400">{p.order?.customerEmail || p.user?.email}</span>
                      </td>

                      <td className="p-4">
                        <div className="flex items-center gap-2">
                          {getMethodIcon(method)}
                          <span className="font-semibold text-gray-800">
                            {method === 'COD' ? 'Cash on Delivery' : 'UPI / QR Code'}
                          </span>
                        </div>
                      </td>

                      <td className="p-4">
                        <strong className="font-serif font-bold text-sm text-[#1f1c1b]">{formatPrice(p.amount)}</strong>
                      </td>

                      <td className="p-4">
                        <span
                          className={`px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider ${
                            p.status === 'SUCCESS'
                              ? 'bg-emerald-100 text-emerald-800'
                              : p.status === 'PENDING'
                              ? 'bg-amber-100 text-amber-800'
                              : 'bg-red-100 text-red-800'
                          }`}
                        >
                          {p.status}
                        </span>
                      </td>

                      <td className="p-4 text-right space-x-2">
                        {p.status === 'PENDING' && (
                          <>
                            <button
                              onClick={() => handleUpdatePaymentStatus(p.id, 'SUCCESS')}
                              className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold inline-flex items-center gap-1"
                            >
                              <CheckCircle2 className="w-3 h-3" />
                              <span>Verify Paid</span>
                            </button>
                            <button
                              onClick={() => handleUpdatePaymentStatus(p.id, 'FAILED')}
                              className="px-2.5 py-1 rounded-lg bg-red-50 hover:bg-red-100 text-red-700 text-[11px] font-bold"
                            >
                              Mark Failed
                            </button>
                          </>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
