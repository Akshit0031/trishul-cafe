import React, { useEffect, useState } from 'react';
import { Check, ChefHat, Clock, Radio, Search, ShieldCheck, Utensils, XCircle } from 'lucide-react';
import type { CustomerOrderReference, OrderRecord, OrderStatus } from '../shared/types';
import { subscribeOrderStatus } from '../services/firestoreCafe';
import { formatDateTime } from '../utils/assets';
import { DigitalBill } from './DigitalBill';

interface OrderTrackingViewProps {
  savedOrders: CustomerOrderReference[];
  initialOrder: OrderRecord | null;
  onExploreMenu: () => void;
}

const PROGRESS_STEPS: { id: OrderStatus; label: string; caption: string }[] = [
  { id: 'placed', label: 'Order Placed', caption: 'Received by Trishul Cafe' },
  { id: 'accepted', label: 'Accepted', caption: 'Confirmed by kitchen staff' },
  { id: 'preparing', label: 'Preparing', caption: 'Crafted fresh to order' },
  { id: 'ready', label: 'Ready', caption: 'Ready for table or pickup' },
  { id: 'completed', label: 'Completed', caption: 'Served with warmth' },
];

export function OrderTrackingView({
  savedOrders,
  initialOrder,
  onExploreMenu,
}: OrderTrackingViewProps) {
  const [orderNumberInput, setOrderNumberInput] = useState(initialOrder?.orderNumber ?? '');
  const [accessCodeInput, setAccessCodeInput] = useState(initialOrder?.accessCode ?? '');
  const [lookupTarget, setLookupTarget] = useState<{
    orderNumber: string;
    accessCode: string;
  } | null>(() => {
    if (initialOrder) {
      return { orderNumber: initialOrder.orderNumber, accessCode: initialOrder.accessCode };
    }
    if (savedOrders.length > 0) {
      return {
        orderNumber: savedOrders[0].orderNumber,
        accessCode: savedOrders[0].accessCode,
      };
    }
    return null;
  });
  const [activeOrder, setActiveOrder] = useState<OrderRecord | null>(initialOrder);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  // Sync when initialOrder changes from CheckoutModal redirect
  useEffect(() => {
    if (initialOrder) {
      setActiveOrder(initialOrder);
      setOrderNumberInput(initialOrder.orderNumber);
      setAccessCodeInput(initialOrder.accessCode);
      setLookupTarget({
        orderNumber: initialOrder.orderNumber,
        accessCode: initialOrder.accessCode,
      });
    }
  }, [initialOrder]);

  // Real-time Firestore listener on /orderStatus/{orderNumber}_{accessCode}
  useEffect(() => {
    if (!lookupTarget) return;
    setLoading(true);
    setErrorMsg('');

    const unsubscribe = subscribeOrderStatus(
      lookupTarget.orderNumber,
      lookupTarget.accessCode,
      (liveOrder) => {
        setActiveOrder(liveOrder);
        setOrderNumberInput(liveOrder.orderNumber);
        setAccessCodeInput(liveOrder.accessCode);
        setLoading(false);
        setErrorMsg('');
      },
      () => {
        setLoading(false);
        setErrorMsg('Order not found. Please check your Order ID and 6-character Access Code.');
      },
      (msg) => {
        setLoading(false);
        setErrorMsg(msg);
      },
    );

    return () => unsubscribe();
  }, [lookupTarget]);

  const handleManualLookup = (e: React.FormEvent) => {
    e.preventDefault();
    if (!orderNumberInput.trim() || !accessCodeInput.trim()) {
      setErrorMsg('Please enter both your Order ID and 6-character Access Code.');
      return;
    }
    setLookupTarget({
      orderNumber: orderNumberInput.trim().toUpperCase(),
      accessCode: accessCodeInput.trim().toUpperCase(),
    });
  };

  const currentStepIdx = activeOrder
    ? PROGRESS_STEPS.findIndex((s) => s.id === activeOrder.status)
    : -1;

  return (
    <section className="pt-24 pb-20 min-h-screen bg-[#F8F5EC] nature-grain">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="pb-6 border-b border-[#243D30]/12">
          <p className="text-xs font-medium tracking-[0.18em] uppercase text-[#765C48] mb-2">
            Guest Order Status · Live Cloud Sync
          </p>
          <h1 className="font-display text-4xl sm:text-5xl font-semibold text-[#243D30]">
            Track Your Order
          </h1>
          <p className="mt-2 text-sm text-[#765C48]">
            Monitor your preparation progress without creating an account. Updates made on the
            Admin Dashboard appear here live.
          </p>
        </div>

        {/* Lookup Form */}
        <form
          onSubmit={handleManualLookup}
          className="mt-6 p-5 rounded-2xl bg-white/85 border border-[#243D30]/12 grid grid-cols-1 sm:grid-cols-12 gap-3 items-end no-print"
        >
          <div className="sm:col-span-5">
            <label htmlFor="track-order-id" className="block text-xs font-semibold text-[#243D30] mb-1">
              Order ID
            </label>
            <input
              id="track-order-id"
              type="text"
              value={orderNumberInput}
              onChange={(e) => setOrderNumberInput(e.target.value)}
              placeholder="e.g., TC-A1B2C3"
              className="w-full rounded-lg bg-[#F8F5EC]/60 border border-[#243D30]/20 px-3 py-2.5 text-sm font-mono uppercase focus:outline-none focus:border-[#243D30]"
            />
          </div>
          <div className="sm:col-span-4">
            <label htmlFor="track-access-code" className="block text-xs font-semibold text-[#243D30] mb-1">
              Access Code
            </label>
            <input
              id="track-access-code"
              type="text"
              maxLength={10}
              value={accessCodeInput}
              onChange={(e) => setAccessCodeInput(e.target.value)}
              placeholder="6-char code from bill"
              className="w-full rounded-lg bg-[#F8F5EC]/60 border border-[#243D30]/20 px-3 py-2.5 text-sm font-mono uppercase focus:outline-none focus:border-[#243D30]"
            />
          </div>
          <div className="sm:col-span-3">
            <button
              type="submit"
              disabled={loading}
              className="w-full py-2.5 px-4 rounded-lg bg-[#243D30] text-[#F8F5EC] text-sm font-semibold hover:bg-[#182A21] transition-colors inline-flex items-center justify-center gap-2 cursor-pointer min-h-[42px]"
            >
              <Search className="w-4 h-4" aria-hidden="true" />
              <span>{loading ? 'Connecting...' : 'Track Live'}</span>
            </button>
          </div>
        </form>

        {/* Recent Saved Orders Switcher */}
        {savedOrders.length > 0 && (
          <div className="mt-4 flex flex-wrap items-center gap-2 no-print">
            <span className="text-xs font-medium text-[#765C48]">Recent on this device:</span>
            {savedOrders.slice(0, 5).map((ref) => (
              <button
                key={ref.orderNumber}
                type="button"
                onClick={() =>
                  setLookupTarget({
                    orderNumber: ref.orderNumber,
                    accessCode: ref.accessCode,
                  })
                }
                className={`px-3 py-1.5 rounded-lg text-xs font-mono font-medium border transition-colors cursor-pointer ${
                  activeOrder?.orderNumber === ref.orderNumber
                    ? 'bg-[#243D30] text-[#F8F5EC] border-[#243D30]'
                    : 'bg-[#E9DFC9]/60 text-[#243D30] border-[#243D30]/15 hover:bg-[#E9DFC9]'
                }`}
              >
                {ref.orderNumber}
              </button>
            ))}
          </div>
        )}

        {errorMsg && (
          <div
            role="alert"
            className="mt-5 p-4 rounded-xl bg-[#8C3B2B]/10 border border-[#8C3B2B]/30 text-sm text-[#8C3B2B]"
          >
            {errorMsg}
          </div>
        )}

        {!activeOrder ? (
          <div className="mt-10 rounded-2xl bg-[#E9DFC9]/45 border border-[#243D30]/10 p-10 text-center">
            <ShieldCheck className="w-9 h-9 text-[#765C48] mx-auto mb-3" aria-hidden="true" />
            <h2 className="font-display text-2xl font-semibold text-[#243D30]">
              No active order selected
            </h2>
            <p className="mt-2 text-sm text-[#765C48] max-w-md mx-auto">
              Place an order from our menu or enter your Order ID and receipt Access Code above to
              view live preparation progress.
            </p>
            <button
              type="button"
              onClick={onExploreMenu}
              className="mt-6 px-5 py-2.5 rounded-lg bg-[#243D30] text-[#F8F5EC] text-sm font-semibold hover:bg-[#182A21] cursor-pointer"
            >
              Browse Our Menu
            </button>
          </div>
        ) : (
          <div className="mt-8 space-y-6">
            {/* Progress Tracker Card */}
            <div className="p-6 rounded-2xl bg-white border border-[#243D30]/12 shadow-xs no-print">
              <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[#243D30]/10">
                <div>
                  <div className="flex items-center gap-2 text-xs text-[#765C48]">
                    <span className="font-mono font-semibold text-[#243D30]">
                      {activeOrder.orderNumber}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>Updated {formatDateTime(activeOrder.updatedAt)}</span>
                  </div>
                  <h2 className="mt-1 font-display text-2xl font-semibold text-[#243D30]">
                    {activeOrder.status === 'cancelled'
                      ? 'Order Cancelled'
                      : PROGRESS_STEPS[Math.max(0, currentStepIdx)]?.label}
                  </h2>
                </div>

                <div className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#2D6A4F]/10 border border-[#2D6A4F]/25 text-xs font-semibold text-[#2D6A4F]">
                  <Radio className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Live Sync Active</span>
                </div>
              </div>

              {activeOrder.status === 'cancelled' ? (
                <div className="mt-5 p-4 rounded-xl bg-[#8C3B2B]/10 border border-[#8C3B2B]/25 flex items-start gap-3">
                  <XCircle className="w-5 h-5 text-[#8C3B2B] shrink-0 mt-0.5" />
                  <div className="text-sm text-[#8C3B2B]">
                    <div className="font-semibold">This order was cancelled.</div>
                    {activeOrder.statusNote && <p className="mt-1">{activeOrder.statusNote}</p>}
                  </div>
                </div>
              ) : (
                <div className="mt-6 grid grid-cols-1 sm:grid-cols-5 gap-4">
                  {PROGRESS_STEPS.map((step, idx) => {
                    const done = idx < currentStepIdx;
                    const current = idx === currentStepIdx;
                    return (
                      <div key={step.id} className="flex sm:flex-col items-center sm:items-start gap-3 sm:gap-2">
                        <div
                          className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 border transition-colors ${
                            done
                              ? 'bg-[#243D30] text-[#F8F5EC] border-[#243D30]'
                              : current
                                ? 'bg-[#C4A46B] text-[#182A21] border-[#C4A46B]'
                                : 'bg-[#F8F5EC] text-[#765C48] border-[#243D30]/20'
                          }`}
                        >
                          {done ? (
                            <Check className="w-4 h-4" />
                          ) : idx === 2 ? (
                            <ChefHat className="w-4 h-4" />
                          ) : idx === 3 ? (
                            <Utensils className="w-4 h-4" />
                          ) : (
                            <Clock className="w-4 h-4" />
                          )}
                        </div>
                        <div>
                          <div
                            className={`text-sm font-semibold ${
                              done || current ? 'text-[#243D30]' : 'text-[#765C48]'
                            }`}
                          >
                            {step.label}
                          </div>
                          <div className="text-xs text-[#765C48]">{step.caption}</div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            <DigitalBill order={activeOrder} />
          </div>
        )}
      </div>
    </section>
  );
}
