import React from 'react';
import { Order } from '../../types';
import { getProductImageUrl, handleImageError } from '../../utils/imageUtils';
import {
  CheckCircle2,
  Clock,
  Hammer,
  PackageCheck,
  Truck,
  XCircle,
  CreditCard,
  MapPin,
  FileText,
} from 'lucide-react';

interface OrderTrackingTimelineProps {
  order: Order;
  formatPrice: (amount: number) => string;
  onViewInvoice?: (order: Order) => void;
}

const STATUS_RANK: Record<string, number> = {
  PENDING: 0,
  CONFIRMED: 1,
  PROCESSING: 2,
  READY: 3,
};

const ORDER_STATUS_BADGES: Record<string, { label: string; className: string }> = {
  PENDING: { label: 'Order Pending', className: 'bg-amber-100 text-amber-800 border-amber-200' },
  CONFIRMED: { label: 'Confirmed', className: 'bg-blue-100 text-blue-800 border-blue-200' },
  PROCESSING: { label: 'Workshop Crafting', className: 'bg-purple-100 text-purple-800 border-purple-200' },
  READY: { label: 'Ready / Dispatched', className: 'bg-emerald-100 text-emerald-800 border-emerald-200' },
  CANCELLED: { label: 'Cancelled', className: 'bg-red-100 text-red-700 border-red-200' },
};

export const OrderTrackingTimeline: React.FC<OrderTrackingTimelineProps> = ({
  order,
  formatPrice,
  onViewInvoice,
}) => {
  const isCancelled = order.orderStatus === 'CANCELLED';
  const isDelivered = order.deliveryStatus === 'DELIVERED';
  const currentRank = STATUS_RANK[order.orderStatus] ?? 0;

  const steps = [
    {
      key: 'PENDING',
      title: 'Order Placed',
      description: `Received on ${new Date(order.createdAt).toLocaleDateString('en-IN', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      })}`,
      icon: Clock,
      completed: !isCancelled && currentRank >= 0,
      active: !isCancelled && currentRank === 0,
    },
    {
      key: 'CONFIRMED',
      title: 'Order Confirmed',
      description: 'Timber allocation & mandir specifications verified.',
      icon: CheckCircle2,
      completed: !isCancelled && currentRank >= 1,
      active: !isCancelled && currentRank === 1,
    },
    {
      key: 'PROCESSING',
      title: 'Master Artisan Crafting',
      description: 'Hand-carved jaali, pillars, and finish polishing in workshop.',
      icon: Hammer,
      completed: !isCancelled && currentRank >= 2,
      active: !isCancelled && currentRank === 2,
    },
    {
      key: 'READY',
      title: 'Ready & Packed for Dispatch',
      description: order.trackingNumber
        ? `Protective wooden crate packed • Tracking #: ${order.trackingNumber}`
        : 'Protective wooden crate packed and scheduled for dispatch.',
      icon: PackageCheck,
      completed: !isCancelled && (currentRank >= 3 || isDelivered),
      active: !isCancelled && currentRank === 3 && !isDelivered,
    },
    {
      key: 'DELIVERED',
      title: 'Delivered',
      description: isDelivered
        ? 'Mandir safely delivered to your address.'
        : 'Awaiting final delivery confirmation.',
      icon: Truck,
      completed: !isCancelled && isDelivered,
      active: !isCancelled && isDelivered,
    },
  ];

  const badge = ORDER_STATUS_BADGES[order.orderStatus] || {
    label: order.orderStatus,
    className: 'bg-gray-100 text-gray-800 border-gray-200',
  };

  return (
    <div className="space-y-6">
      {/* Summary Header */}
      <div className="p-4 rounded-2xl bg-[#fbf9f8] border border-[#eae5e2] grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
        <div>
          <span className="text-[10px] uppercase font-bold text-gray-400 block">Order Reference</span>
          <strong className="font-mono text-sm text-[#1f1c1b]">{order.orderNumber}</strong>
        </div>
        <div>
          <span className="text-[10px] uppercase font-bold text-gray-400 block">Order Status</span>
          <span className={`inline-block mt-0.5 px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${badge.className}`}>
            {badge.label}
          </span>
        </div>
        <div>
          <span className="text-[10px] uppercase font-bold text-gray-400 block">Delivery Status</span>
          <strong className={`text-xs ${isDelivered ? 'text-emerald-700' : 'text-amber-700'}`}>
            {order.deliveryStatus === 'DELIVERED' ? 'Delivered' : 'In Progress / Not Delivered'}
          </strong>
        </div>
        <div>
          <span className="text-[10px] uppercase font-bold text-gray-400 block">Total Amount</span>
          <strong className="font-serif text-sm text-[#570000]">{formatPrice(order.total)}</strong>
        </div>
      </div>

      {/* Cancelled Notice */}
      {isCancelled && (
        <div className="p-4 rounded-2xl bg-red-50 border border-red-200 flex items-start gap-3 text-xs text-red-800">
          <XCircle className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
          <div>
            <strong className="block text-sm">This order has been cancelled.</strong>
            <p className="text-red-700 mt-0.5">
              If you have any questions about payment or refund status ({order.paymentStatus}), please contact Akshar Mandir at +91 9998954673.
            </p>
          </div>
        </div>
      )}

      {/* Tracking Timeline */}
      <div className="space-y-4">
        {steps.map((step, idx) => {
          const Icon = step.icon;
          const isLast = idx === steps.length - 1;
          return (
            <div key={step.key} className="flex gap-3.5 relative">
              {!isLast && (
                <div
                  className={`absolute left-[15px] top-8 bottom-[-16px] w-0.5 ${
                    step.completed && !isCancelled ? 'bg-emerald-500' : 'bg-gray-200'
                  }`}
                />
              )}
              <div
                className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 border-2 z-10 ${
                  isCancelled
                    ? 'bg-gray-100 border-gray-200 text-gray-400'
                    : step.completed
                    ? 'bg-emerald-600 border-emerald-600 text-white'
                    : step.active
                    ? 'bg-amber-50 border-amber-500 text-amber-600'
                    : 'bg-white border-gray-200 text-gray-400'
                }`}
              >
                <Icon className="w-4 h-4" />
              </div>

              <div className="pb-2">
                <div className="flex items-center gap-2">
                  <strong
                    className={`text-xs sm:text-sm ${
                      step.completed && !isCancelled ? 'text-[#1f1c1b]' : 'text-gray-500'
                    }`}
                  >
                    {step.title}
                  </strong>
                  {step.active && !isCancelled && (
                    <span className="px-2 py-0.5 rounded-full text-[9px] font-bold uppercase bg-amber-100 text-amber-800">
                      Current Stage
                    </span>
                  )}
                </div>
                <p className="text-[11px] text-gray-500 mt-0.5">{step.description}</p>
              </div>
            </div>
          );
        })}
      </div>

      {/* Payment & Delivery Address */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
        <div className="p-3.5 rounded-2xl bg-[#fbf9f8] border border-[#eae5e2] flex items-start gap-2.5">
          <CreditCard className="w-4 h-4 text-[#7b581e] shrink-0 mt-0.5" />
          <div>
            <span className="text-[10px] uppercase font-bold text-gray-400 block">Payment</span>
            <strong className="text-gray-800">{order.paymentMethod} • {order.paymentStatus}</strong>
          </div>
        </div>

        <div className="p-3.5 rounded-2xl bg-[#fbf9f8] border border-[#eae5e2] flex items-start gap-2.5">
          <MapPin className="w-4 h-4 text-[#7b581e] shrink-0 mt-0.5" />
          <div>
            <span className="text-[10px] uppercase font-bold text-gray-400 block">Destination</span>
            <strong className="text-gray-800">
              {order.addressSnapshot?.city || order.customerName}
              {order.addressSnapshot?.state ? `, ${order.addressSnapshot.state}` : ''}
              {order.addressSnapshot?.pincode ? ` - ${order.addressSnapshot.pincode}` : ''}
            </strong>
          </div>
        </div>
      </div>

      {/* Items Preview */}
      {order.items && order.items.length > 0 && (
        <div className="border-t border-[#eae5e2] pt-4 space-y-2">
          <span className="text-[10px] uppercase font-bold text-gray-400 block">Ordered Mandirs ({order.items.length})</span>
          <div className="divide-y divide-[#eae5e2]">
            {order.items.map((item, idx) => (
              <div key={idx} className="py-2 flex items-center justify-between text-xs">
                <div className="flex items-center gap-2.5">
                  <img
                    src={getProductImageUrl(item.image || item)}
                    alt={item.title}
                    onError={handleImageError}
                    className="w-10 h-10 rounded-lg object-cover border border-[#eae5e2]"
                  />
                  <div>
                    <strong className="text-[#1f1c1b] block">{item.title}</strong>
                    <span className="text-[11px] text-gray-500">
                      {item.finish ? `${item.finish} • ` : ''}Qty: {item.quantity}
                    </span>
                  </div>
                </div>
                <strong className="font-serif text-[#570000]">{formatPrice(item.price * item.quantity)}</strong>
              </div>
            ))}
          </div>
        </div>
      )}

      {onViewInvoice && (
        <div className="pt-2 flex justify-end">
          <button
            type="button"
            onClick={() => onViewInvoice(order)}
            className="px-4 py-2 rounded-xl bg-[#570000] text-white text-xs font-bold hover:bg-[#800000] flex items-center gap-1.5"
          >
            <FileText className="w-3.5 h-3.5" />
            <span>View Official Invoice</span>
          </button>
        </div>
      )}
    </div>
  );
};
