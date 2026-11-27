import React, { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowLeft, CheckCircle2, Loader2, UtensilsCrossed, ShoppingBag, X } from 'lucide-react';
import type { CafeConfig, OrderRecord, OrderType, PaymentMethod } from '../shared/types';
import { placeGuestOrderInFirestore } from '../services/firestoreCafe';
import { formatInr } from '../utils/assets';
import type { DetailedCartItem } from './CartDrawer';
import { DigitalBill } from './DigitalBill';

interface CheckoutModalProps {
  open: boolean;
  items: DetailedCartItem[];
  config: CafeConfig;
  specialInstructions: string;
  initialTableNumber?: string;
  onClose: () => void;
  onOrderConfirmed: (order: OrderRecord) => void;
  onGoToTracking: (order: OrderRecord) => void;
}

export function CheckoutModal({
  open,
  items,
  config,
  specialInstructions,
  initialTableNumber = '',
  onClose,
  onOrderConfirmed,
  onGoToTracking,
}: CheckoutModalProps) {
  const [step, setStep] = useState<'details' | 'review' | 'confirmed'>('details');
  const [orderType, setOrderType] = useState<OrderType>('dine_in');
  const [tableNumber, setTableNumber] = useState(initialTableNumber);
  const [customerName, setCustomerName] = useState('');
  const [contactNumber, setContactNumber] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('pay_on_table');
  const [notes, setNotes] = useState(specialInstructions);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [confirmedOrder, setConfirmedOrder] = useState<OrderRecord | null>(null);

  React.useEffect(() => {
    if (open && step !== 'confirmed') {
      setNotes(specialInstructions);
      setErrorMsg('');
      if (initialTableNumber && !tableNumber) {
        setOrderType('dine_in');
        setTableNumber(initialTableNumber);
        setPaymentMethod('pay_on_table');
      }
    }
  }, [open, specialInstructions, step, initialTableNumber, tableNumber]);

  const subtotal = items.reduce((sum, e) => sum + e.lineTotal, 0);
  const taxAmount = Math.round(((subtotal * config.taxRatePercent) / 100) * 100) / 100;
  const charges = config.packagingChargeInr;
  const total = Math.round((subtotal + taxAmount + charges) * 100) / 100;

  const handleClose = () => {
    if (step === 'confirmed') {
      setStep('details');
      setConfirmedOrder(null);
    }
    onClose();
  };

  const handleContinueToReview = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    if (orderType === 'dine_in' && !tableNumber.trim()) {
      setErrorMsg('Please enter your table number.');
      return;
    }
    if (orderType === 'takeaway' && customerName.trim().length < 2) {
      setErrorMsg('Please enter your name for takeaway pickup.');
      return;
    }
    if (
      orderType === 'takeaway' &&
      contactNumber.trim() &&
      !/^[0-9+\-\s]{7,18}$/.test(contactNumber.trim())
    ) {
      setErrorMsg('Please enter a valid contact number or leave it blank.');
      return;
    }
    setStep('review');
  };

  const handleConfirmOrder = async () => {
    setSubmitting(true);
    setErrorMsg('');
    try {
      const created = await placeGuestOrderInFirestore({
        orderType,
        tableNumber: orderType === 'dine_in' ? tableNumber.trim() : undefined,
        customerName: orderType === 'takeaway' ? customerName.trim() : undefined,
        contactNumber:
          orderType === 'takeaway' && contactNumber.trim() ? contactNumber.trim() : undefined,
        paymentMethod,
        specialInstructions: notes.trim() || undefined,
        cartItems: items.map((e) => ({ itemId: e.item.id, quantity: e.quantity })),
        liveMenuItems: items.map((e) => e.item),
        config,
      });
      setConfirmedOrder(created);
      setStep('confirmed');
      onOrderConfirmed(created);
    } catch (err) {
      let friendly = 'Could not place order. Please review your details and try again.';
      if (err instanceof Error) {
        try {
          const parsed = JSON.parse(err.message);
          friendly = parsed?.error || friendly;
        } catch {
          friendly = err.message || friendly;
        }
      }
      setErrorMsg(friendly);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AnimatePresence>
      {open && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#182A21]/70 backdrop-blur-xs overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-label="Guest Checkout"
        >
          <motion.div
            initial={{ opacity: 0, y: 12, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.98 }}
            transition={{ duration: 0.22 }}
            className="w-full max-w-2xl my-auto rounded-2xl bg-[#F8F5EC] text-[#243D30] shadow-2xl border border-[#243D30]/15 overflow-hidden"
          >
            {/* Header */}
            <div className="px-6 py-4 bg-[#E9DFC9]/70 border-b border-[#243D30]/12 flex items-center justify-between no-print">
              <div>
                <h2 className="font-display text-2xl font-semibold text-[#243D30]">
                  {step === 'details' && 'Guest Checkout'}
                  {step === 'review' && 'Review Your Order'}
                  {step === 'confirmed' && 'Order Confirmed'}
                </h2>
                <p className="text-xs text-[#765C48]">
                  {step === 'confirmed'
                    ? 'Sent directly to the Trishul Cafe kitchen'
                    : 'No account or signup needed'}
                </p>
              </div>
              <button
                type="button"
                onClick={handleClose}
                aria-label="Close checkout"
                className="p-2 rounded-lg text-[#765C48] hover:text-[#243D30] hover:bg-[#243D30]/10 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 max-h-[82vh] overflow-y-auto">
              {errorMsg && (
                <div
                  role="alert"
                  className="mb-4 p-3 rounded-lg bg-[#8C3B2B]/10 border border-[#8C3B2B]/30 text-sm text-[#8C3B2B]"
                >
                  {errorMsg}
                </div>
              )}

              {/* STEP 1: DETAILS */}
              {step === 'details' && (
                <form onSubmit={handleContinueToReview} className="space-y-5">
                  <div>
                    <span className="block text-xs font-semibold uppercase tracking-wider text-[#765C48] mb-2">
                      How would you like your order?
                    </span>
                    <div className="grid grid-cols-2 gap-3">
                      <button
                        type="button"
                        onClick={() => {
                          setOrderType('dine_in');
                          setPaymentMethod('pay_on_table');
                        }}
                        className={`p-4 rounded-xl border text-left transition-all cursor-pointer ${
                          orderType === 'dine_in'
                            ? 'bg-[#243D30] text-[#F8F5EC] border-[#243D30]'
                            : 'bg-white/80 text-[#243D30] border-[#243D30]/15 hover:border-[#243D30]/40'
                        }`}
                      >
                        <UtensilsCrossed className="w-5 h-5 mb-2" aria-hidden="true" />
                        <div className="font-semibold text-sm">Dine-In</div>
                        <div
                          className={`text-xs mt-0.5 ${
                            orderType === 'dine_in' ? 'text-[#A3B18A]' : 'text-[#765C48]'
                          }`}
                        >
                          Served to your table
                        </div>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setOrderType('takeaway');
                          setPaymentMethod('pay_at_counter');
                        }}
                        className={`p-4 rounded-xl border text-left transition-all cursor-pointer ${
                          orderType === 'takeaway'
                            ? 'bg-[#243D30] text-[#F8F5EC] border-[#243D30]'
                            : 'bg-white/80 text-[#243D30] border-[#243D30]/15 hover:border-[#243D30]/40'
                        }`}
                      >
                        <ShoppingBag className="w-5 h-5 mb-2" aria-hidden="true" />
                        <div className="font-semibold text-sm">Takeaway</div>
                        <div
                          className={`text-xs mt-0.5 ${
                            orderType === 'takeaway' ? 'text-[#A3B18A]' : 'text-[#765C48]'
                          }`}
                        >
                          Collect at counter
                        </div>
                      </button>
                    </div>
                  </div>

                  {orderType === 'dine_in' ? (
                    <div>
                      <label
                        htmlFor="checkout-table"
                        className="block text-sm font-semibold text-[#243D30] mb-1.5"
                      >
                        Table Number <span className="text-[#8C3B2B]">*</span>
                      </label>
                      <input
                        id="checkout-table"
                        type="text"
                        required
                        maxLength={12}
                        value={tableNumber}
                        onChange={(e) => setTableNumber(e.target.value)}
                        placeholder="e.g., 4 or Terrace-2"
                        className="w-full rounded-lg bg-white border border-[#243D30]/20 px-3.5 py-2.5 text-sm focus:outline-none focus:border-[#243D30]"
                      />
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label
                          htmlFor="checkout-name"
                          className="block text-sm font-semibold text-[#243D30] mb-1.5"
                        >
                          Your Name <span className="text-[#8C3B2B]">*</span>
                        </label>
                        <input
                          id="checkout-name"
                          type="text"
                          required
                          maxLength={60}
                          value={customerName}
                          onChange={(e) => setCustomerName(e.target.value)}
                          placeholder="Name for pickup"
                          className="w-full rounded-lg bg-white border border-[#243D30]/20 px-3.5 py-2.5 text-sm focus:outline-none focus:border-[#243D30]"
                        />
                      </div>
                      <div>
                        <label
                          htmlFor="checkout-phone"
                          className="block text-sm font-semibold text-[#243D30] mb-1.5"
                        >
                          Contact Number (Optional)
                        </label>
                        <input
                          id="checkout-phone"
                          type="tel"
                          maxLength={18}
                          value={contactNumber}
                          onChange={(e) => setContactNumber(e.target.value)}
                          placeholder="Optional phone"
                          className="w-full rounded-lg bg-white border border-[#243D30]/20 px-3.5 py-2.5 text-sm focus:outline-none focus:border-[#243D30]"
                        />
                      </div>
                    </div>
                  )}

                  <div>
                    <label
                      htmlFor="checkout-notes"
                      className="block text-sm font-semibold text-[#243D30] mb-1.5"
                    >
                      Special Cooking Instructions (Optional)
                    </label>
                    <textarea
                      id="checkout-notes"
                      rows={2}
                      maxLength={280}
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                      placeholder="Allergies, spice preference, or beverage customization..."
                      className="w-full rounded-lg bg-white border border-[#243D30]/20 px-3.5 py-2 text-sm focus:outline-none focus:border-[#243D30]"
                    />
                  </div>

                  <div>
                    <span className="block text-xs font-semibold uppercase tracking-wider text-[#765C48] mb-2">
                      Payment Method
                    </span>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <label
                        className={`flex items-start gap-3 p-3.5 rounded-xl border cursor-pointer ${
                          paymentMethod === 'pay_at_counter'
                            ? 'border-[#243D30] bg-white'
                            : 'border-[#243D30]/15 bg-white/50'
                        }`}
                      >
                        <input
                          type="radio"
                          name="paymentMethod"
                          checked={paymentMethod === 'pay_at_counter'}
                          onChange={() => setPaymentMethod('pay_at_counter')}
                          className="mt-1 accent-[#243D30]"
                        />
                        <div className="text-sm">
                          <div className="font-semibold">Pay at Counter</div>
                          <div className="text-xs text-[#765C48]">
                            Settle by cash or UPI at counter (Marked Pending Payment)
                          </div>
                        </div>
                      </label>

                      <label
                        className={`flex items-start gap-3 p-3.5 rounded-xl border cursor-pointer ${
                          paymentMethod === 'pay_on_table'
                            ? 'border-[#243D30] bg-white'
                            : 'border-[#243D30]/15 bg-white/50'
                        }`}
                      >
                        <input
                          type="radio"
                          name="paymentMethod"
                          checked={paymentMethod === 'pay_on_table'}
                          onChange={() => setPaymentMethod('pay_on_table')}
                          className="mt-1 accent-[#243D30]"
                        />
                        <div className="text-sm">
                          <div className="font-semibold">Pay at Table</div>
                          <div className="text-xs text-[#765C48]">
                            Staff collects payment at table (Marked Pending Payment)
                          </div>
                        </div>
                      </label>
                    </div>
                  </div>

                  <div className="pt-2 flex items-center justify-between gap-4">
                    <div>
                      <span className="text-xs text-[#765C48]">Estimated Payable</span>
                      <div className="text-xl font-semibold tabular-nums">
                        {formatInr(total)}
                      </div>
                    </div>
                    <button
                      type="submit"
                      className="px-6 py-3 rounded-lg bg-[#243D30] text-[#F8F5EC] text-sm font-semibold hover:bg-[#182A21] transition-colors cursor-pointer min-h-[44px]"
                    >
                      Review Order
                    </button>
                  </div>
                </form>
              )}

              {/* STEP 2: REVIEW */}
              {step === 'review' && (
                <div className="space-y-5">
                  <div className="p-4 rounded-xl bg-white border border-[#243D30]/12 space-y-2 text-sm">
                    <div className="flex justify-between">
                      <span className="text-[#765C48]">Order Type</span>
                      <span className="font-semibold">
                        {orderType === 'dine_in'
                          ? `Dine-In · Table ${tableNumber}`
                          : `Takeaway · ${customerName}`}
                      </span>
                    </div>
                    {orderType === 'takeaway' && contactNumber && (
                      <div className="flex justify-between">
                        <span className="text-[#765C48]">Contact</span>
                        <span className="font-medium">{contactNumber}</span>
                      </div>
                    )}
                    <div className="flex justify-between">
                      <span className="text-[#765C48]">Payment</span>
                      <span className="font-medium">
                        {paymentMethod === 'pay_on_table' ? 'Pay at Table' : 'Pay at Counter'}{' '}
                        (Pending)
                      </span>
                    </div>
                    {notes && (
                      <div className="pt-2 border-t border-[#243D30]/10 text-xs text-[#765C48]">
                        <span className="font-semibold text-[#243D30]">Note: </span>
                        {notes}
                      </div>
                    )}
                  </div>

                  <div className="rounded-xl bg-white border border-[#243D30]/12 divide-y divide-[#243D30]/8">
                    {items.map(({ item, quantity, lineTotal }) => (
                      <div key={item.id} className="px-4 py-3 flex justify-between text-sm">
                        <span>
                          <span className="font-semibold tabular-nums">{quantity} × </span>
                          {item.name}
                        </span>
                        <span className="tabular-nums font-medium">{formatInr(lineTotal)}</span>
                      </div>
                    ))}
                    <div className="px-4 py-3 bg-[#E9DFC9]/45 space-y-1 text-sm">
                      <div className="flex justify-between text-[#765C48]">
                        <span>Subtotal</span>
                        <span className="tabular-nums">{formatInr(subtotal)}</span>
                      </div>
                      <div className="flex justify-between text-[#765C48]">
                        <span>
                          {config.taxLabel} ({config.taxRatePercent}%)
                        </span>
                        <span className="tabular-nums">{formatInr(taxAmount)}</span>
                      </div>
                      {charges > 0 && (
                        <div className="flex justify-between text-[#765C48]">
                          <span>Packaging & Service</span>
                          <span className="tabular-nums">{formatInr(charges)}</span>
                        </div>
                      )}
                      <div className="pt-1.5 border-t border-[#243D30]/12 flex justify-between font-semibold text-base">
                        <span>Final Payable</span>
                        <span className="tabular-nums">{formatInr(total)}</span>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-3 pt-2">
                    <button
                      type="button"
                      onClick={() => setStep('details')}
                      disabled={submitting}
                      className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-[#243D30]/20 text-sm font-medium hover:bg-[#E9DFC9] cursor-pointer min-h-[44px]"
                    >
                      <ArrowLeft className="w-4 h-4" />
                      <span>Edit Details</span>
                    </button>
                    <button
                      type="button"
                      disabled={submitting}
                      onClick={handleConfirmOrder}
                      className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-lg bg-[#243D30] text-[#F8F5EC] text-sm font-semibold hover:bg-[#182A21] disabled:opacity-60 transition-colors cursor-pointer min-h-[44px]"
                    >
                      {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
                      <span>{submitting ? 'Placing Order...' : 'Confirm & Place Order'}</span>
                    </button>
                  </div>
                </div>
              )}

              {/* STEP 3: CONFIRMED + DIGITAL BILL */}
              {step === 'confirmed' && confirmedOrder && (
                <div className="space-y-5">
                  <div className="p-4 rounded-xl bg-[#243D30]/8 border border-[#243D30]/15 flex items-start gap-3 no-print">
                    <CheckCircle2 className="w-6 h-6 text-[#2D6A4F] shrink-0 mt-0.5" />
                    <div className="text-sm">
                      <div className="font-semibold text-[#243D30]">
                        Order {confirmedOrder.orderNumber} received!
                      </div>
                      <p className="text-xs text-[#765C48] mt-1">
                        Save your Access Code{' '}
                        <span className="font-mono font-semibold text-[#243D30]">
                          {confirmedOrder.accessCode}
                        </span>{' '}
                        to check your live preparation status anytime. Payment remains{' '}
                        <strong>Pending Payment</strong> until settled at the cafe.
                      </p>
                    </div>
                  </div>

                  <DigitalBill order={confirmedOrder} />

                  <div className="flex flex-wrap justify-end gap-3 no-print">
                    <button
                      type="button"
                      onClick={handleClose}
                      className="px-4 py-2.5 rounded-lg border border-[#243D30]/20 text-sm font-medium hover:bg-[#E9DFC9] cursor-pointer"
                    >
                      Close
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const ord = confirmedOrder;
                        handleClose();
                        onGoToTracking(ord);
                      }}
                      className="px-5 py-2.5 rounded-lg bg-[#243D30] text-[#F8F5EC] text-sm font-semibold hover:bg-[#182A21] cursor-pointer"
                    >
                      Track Live Order Status
                    </button>
                  </div>
                </div>
              )}
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
