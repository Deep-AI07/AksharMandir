import React, { useState, useEffect, useCallback } from 'react';
import { api } from '../../../services/api';
import { useApp } from '../../../context/AppContext';
import { useAdminAutoRefresh } from '../../../hooks/useRealtimeSync';
import { Mail, Phone, MessageSquare, CheckCircle2, Clock } from 'lucide-react';

export const AdminInquiriesPage: React.FC = () => {
  const { showToast } = useApp();

  const [inquiries, setInquiries] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [typeFilter, setTypeFilter] = useState('All');
  const [statusFilter, setStatusFilter] = useState('All');

  const fetchInquiries = useCallback(async (silent = false) => {
    try {
      if (!silent) setLoading(true);
      const res = await api.contact.getAdminInquiries({
        type: typeFilter !== 'All' ? typeFilter : undefined,
        status: statusFilter !== 'All' ? statusFilter : undefined,
      });
      if (res.success && res.data?.inquiries) {
        setInquiries(res.data.inquiries);
      }
    } catch (err: any) {
      if (!silent) showToast(err.message || 'Error loading inquiries.', 'error');
    } finally {
      if (!silent) setLoading(false);
    }
  }, [typeFilter, statusFilter, showToast]);

  useEffect(() => {
    fetchInquiries(false);
  }, [typeFilter, statusFilter]);

  useAdminAutoRefresh(['inquiries', 'dashboard'], () => fetchInquiries(true));

  const handleStatusChange = async (id: string, status: string) => {
    try {
      const res = await api.contact.updateStatus(id, status);
      showToast(res.message || `Inquiry marked ${status}.`, 'success');
      fetchInquiries();
    } catch (err: any) {
      showToast(err.message || 'Failed to update inquiry.', 'error');
    }
  };

  return (
    <div id="admin-inquiries-page" className="space-y-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-[#eae5e2]">
        <div>
          <span className="text-xs uppercase font-bold tracking-wider text-[#570000]">Customer Messages</span>
          <h1 className="text-2xl sm:text-3xl font-serif font-bold text-[#1f1c1b] mt-0.5">
            Inquiries &amp; Newsletter ({inquiries.length})
          </h1>
          <p className="text-xs text-gray-500">Messages submitted via Contact Us and newsletter subscriptions.</p>
        </div>

        <div className="flex items-center gap-3">
          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
            className="px-3 py-2 rounded-xl bg-white border border-[#eae5e2] text-xs font-semibold text-gray-700"
          >
            <option value="All">All Types</option>
            <option value="INQUIRY">Contact Inquiries</option>
            <option value="NEWSLETTER">Newsletter Signups</option>
          </select>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-3 py-2 rounded-xl bg-white border border-[#eae5e2] text-xs font-semibold text-gray-700"
          >
            <option value="All">All Statuses</option>
            <option value="NEW">NEW</option>
            <option value="CONTACTED">CONTACTED</option>
            <option value="RESOLVED">RESOLVED</option>
          </select>
        </div>
      </div>

      {loading ? (
        <div className="py-16 text-center text-xs text-gray-500">Loading inquiries...</div>
      ) : inquiries.length === 0 ? (
        <div className="bg-white rounded-3xl border border-[#eae5e2] p-12 text-center space-y-2">
          <MessageSquare className="w-10 h-10 text-gray-300 mx-auto" />
          <p className="font-serif font-bold text-base text-[#1f1c1b]">No Inquiries Yet</p>
          <p className="text-xs text-gray-500">Customer contact submissions and newsletter signups will appear here.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {inquiries.map((inq) => (
            <div key={inq.id} className="bg-white rounded-3xl border border-[#eae5e2] p-6 shadow-xs space-y-4 text-xs">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <span className="text-[10px] uppercase font-bold tracking-wider px-2 py-0.5 rounded bg-[#570000]/10 text-[#570000]">
                    {inq.type}
                  </span>
                  <h3 className="font-serif font-bold text-base text-[#1f1c1b] mt-1.5">
                    {inq.name || inq.email}
                  </h3>
                  <span className="text-[11px] text-gray-400">
                    {new Date(inq.createdAt).toLocaleString('en-IN')}
                  </span>
                </div>

                <select
                  value={inq.status}
                  onChange={(e) => handleStatusChange(inq.id, e.target.value)}
                  className={`px-2.5 py-1 rounded-full text-[10px] font-bold uppercase border ${
                    inq.status === 'RESOLVED'
                      ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                      : inq.status === 'CONTACTED'
                        ? 'bg-blue-50 text-blue-800 border-blue-200'
                        : 'bg-amber-50 text-amber-800 border-amber-200'
                  }`}
                >
                  <option value="NEW">NEW</option>
                  <option value="CONTACTED">CONTACTED</option>
                  <option value="RESOLVED">RESOLVED</option>
                </select>
              </div>

              <div className="space-y-1.5 text-gray-600">
                {inq.phone && (
                  <p className="flex items-center gap-2">
                    <Phone className="w-3.5 h-3.5 text-[#570000]" />
                    <span>{inq.phone}</span>
                  </p>
                )}
                <p className="flex items-center gap-2">
                  <Mail className="w-3.5 h-3.5 text-[#570000]" />
                  <span>{inq.email}</span>
                </p>
              </div>

              {inq.message && (
                <div className="p-3.5 rounded-2xl bg-[#fbf9f8] border border-[#eae5e2] text-gray-700 leading-relaxed">
                  {inq.message}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
