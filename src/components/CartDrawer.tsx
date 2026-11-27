import React, { useEffect } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowRight, Minus, Plus, ShoppingBag, Trash2, X } from 'lucide-react';
import type { CafeConfig, MenuItem } from '../shared/types';
import { formatInr } from '../utils/assets';
import { DietaryIndicator, EmptyCartIllustration } from './BotanicalMotifs';
import { SmartImage } from './SmartImage';

export interface DetailedCartItem {
  item: MenuItem;
  quantity: number;
  lineTotal: number;
}

interface CartDrawerProps {
  open: boolean;
  items: DetailedCartItem[];
  config: CafeConfig;
  specialInstructions: string;
  onChangeInstructions: (val: string) => void;
  onUpdateQty: (itemId: string, delta: number) => void;
  onRemoveItem: (itemId: string) => void;
  onClose: () => void;
  onExploreMenu: () => void;
  onProceedCheckout: () => void;
}

export function CartDrawer({
  open,
  items,
  config,
  specialInstructions,
  onChangeInstructions,
  onUpdateQty,
  onRemoveItem,
  onClose,
  onExploreMenu,
  onProceedCheckout,
}: CartDrawerProps) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const subtotal = items.reduce((sum, entry) => sum + entry.lineTotal, 0);
  const taxAmount = Math.round(((subtotal * config.taxRatePercent) / 100) * 100) / 100;
  const charges = items.length > 0 ? config.packagingChargeInr : 0;
  const total = Math.round((subtotal + taxAmount + charges) * 100) / 100;

  return (
    <AnimatePresence>
      {open && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-[#182A21]/60 backdrop-blur-xs no-print"
          onClick={onClose}
          role="dialog"
          aria-modal="true"
          aria-label="Shopping Cart"
        >
          <motion.aside
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md h-full bg-[#F8F5EC] text-[#243D30] shadow-2xl flex flex-col border-l border-[#243D30]/15"
          >
            {/* Header */}
            <div className="px-6 py-4 border-b border-[#243D30]/12 flex items-center justify-between">
              <div>
                <h2 className="font-display text-2xl font-semibold text-[#243D30]">
                  Your Order Bag
                </h2>
                <p className="text-xs text-[#765C48]">
                  Saved locally · Prices verified at checkout
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close cart drawer"
                className="p-2 rounded-lg text-[#765C48] hover:text-[#243D30] hover:bg-[#E9DFC9] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Body */}
            <div className="flex-1 overflow-y-auto px-6 py-5">
              {items.length === 0 ? (
                <div className="h-full flex flex-col items-center justify-center text-center py-12">
                  <EmptyCartIllustration />
                  <h3 className="mt-4 font-display text-2xl font-semibold text-[#243D30]">
                    Your tray is empty
                  </h3>
                  <p className="mt-2 text-sm text-[#765C48] max-w-xs">
                    Browse our forest-inspired coffee, sourdough pizzas, sandwiches, and desserts to
                    start an order.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onExploreMenu();
                    }}
                    className="mt-6 px-5 py-2.5 rounded-lg bg-[#243D30] text-[#F8F5EC] text-sm font-semibold hover:bg-[#182A21] cursor-pointer"
                  >
                    Explore Our Menu
                  </button>
                </div>
              ) : (
                <div className="space-y-4">
                  {items.map(({ item, quantity, lineTotal }) => (
                    <div
                      key={item.id}
                      className="flex gap-3.5 pb-4 border-b border-[#243D30]/10"
                    >
                      <div className="w-18 h-18 rounded-lg overflow-hidden shrink-0 bg-[#E9DFC9]">
                        <SmartImage
                          imageKey={item.imageKey}
                          altOverride={item.name}
                          className="w-full h-full object-cover"
                        />
                      </div>

                      <div className="flex-1 min-w-0">
                        <div className="flex items-start justify-between gap-2">
                          <h3 className="font-sans text-sm font-semibold text-[#243D30] leading-snug">
                            {item.name}
                          </h3>
                          <button
                            type="button"
                            onClick={() => onRemoveItem(item.id)}
                            aria-label={`Remove ${item.name}`}
                            className="p-1 text-[#765C48] hover:text-[#8C3B2B] cursor-pointer shrink-0"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>

                        <div className="mt-1 flex items-center gap-2 text-xs text-[#765C48]">
                          <DietaryIndicator isVeg={item.isVeg} />
                          <span aria-hidden="true">·</span>
                          <span className="tabular-nums">{formatInr(item.priceInr)} each</span>
                        </div>

                        <div className="mt-3 flex items-center justify-between">
                          <div className="inline-flex items-center rounded-lg border border-[#243D30]/20 bg-[#E9DFC9]/60">
                            <button
                              type="button"
                              onClick={() => onUpdateQty(item.id, -1)}
                              aria-label={`Decrease quantity of ${item.name}`}
                              className="w-8 h-8 inline-flex items-center justify-center text-[#243D30] hover:bg-[#243D30]/10 rounded-l-lg cursor-pointer"
                            >
                              <Minus className="w-3.5 h-3.5" />
                            </button>
                            <span className="w-7 text-center text-xs font-semibold tabular-nums">
                              {quantity}
                            </span>
                            <button
                              type="button"
                              onClick={() => onUpdateQty(item.id, 1)}
                              aria-label={`Increase quantity of ${item.name}`}
                              className="w-8 h-8 inline-flex items-center justify-center text-[#243D30] hover:bg-[#243D30]/10 rounded-r-lg cursor-pointer"
                            >
                              <Plus className="w-3.5 h-3.5" />
                            </button>
                          </div>

                          <span className="text-sm font-semibold text-[#243D30] tabular-nums">
                            {formatInr(lineTotal)}
                          </span>
                        </div>
                      </div>
                    </div>
                  ))}

                  <div className="pt-2">
                    <label
                      htmlFor="cart-cooking-notes"
                      className="block text-xs font-semibold text-[#243D30] mb-1.5"
                    >
                      Special Cooking Instructions (Optional)
                    </label>
                    <textarea
                      id="cart-cooking-notes"
                      rows={2}
                      maxLength={280}
                      value={specialInstructions}
                      onChange={(e) => onChangeInstructions(e.target.value)}
                      placeholder="e.g., Extra hot coffee, less ice, oat milk preference..."
                      className="w-full rounded-lg bg-white/80 border border-[#243D30]/15 px-3 py-2 text-sm text-[#243D30] placeholder:text-[#765C48]/70 focus:outline-none focus:border-[#243D30]"
                    />
                  </div>
                </div>
              )}
            </div>

            {/* Footer Totals */}
            {items.length > 0 && (
              <div className="px-6 py-5 bg-[#E9DFC9]/65 border-t border-[#243D30]/15 space-y-3">
                <div className="space-y-1.5 text-sm">
                  <div className="flex justify-between text-[#765C48]">
                    <span>Subtotal</span>
                    <span className="tabular-nums font-medium text-[#243D30]">
                      {formatInr(subtotal)}
                    </span>
                  </div>
                  <div className="flex justify-between text-[#765C48]">
                    <span>
                      {config.taxLabel} ({config.taxRatePercent}%)
                    </span>
                    <span className="tabular-nums font-medium text-[#243D30]">
                      {formatInr(taxAmount)}
                    </span>
                  </div>
                  {charges > 0 && (
                    <div className="flex justify-between text-[#765C48]">
                      <span>Packaging & Service</span>
                      <span className="tabular-nums font-medium text-[#243D30]">
                        {formatInr(charges)}
                      </span>
                    </div>
                  )}
                  <div className="pt-2 border-t border-[#243D30]/15 flex justify-between text-base font-semibold text-[#243D30]">
                    <span>Estimated Total</span>
                    <span className="tabular-nums">{formatInr(total)}</span>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={onProceedCheckout}
                  className="w-full py-3.5 px-5 rounded-lg bg-[#243D30] text-[#F8F5EC] text-sm font-semibold hover:bg-[#182A21] transition-colors inline-flex items-center justify-center gap-2 cursor-pointer min-h-[46px]"
                >
                  <span>Proceed to Checkout</span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
            )}
          </motion.aside>
        </div>
      )}
    </AnimatePresence>
  );
}

export function MobileStickyCartBar({
  itemCount,
  subtotalInr,
  onOpenCart,
}: {
  itemCount: number;
  subtotalInr: number;
  onOpenCart: () => void;
}) {
  if (itemCount <= 0) return null;
  return (
    <div className="md:hidden fixed bottom-3 left-3 right-3 z-30 no-print">
      <button
        type="button"
        onClick={onOpenCart}
        className="w-full px-4 py-3 rounded-xl bg-[#243D30] text-[#F8F5EC] shadow-xl flex items-center justify-between gap-3 cursor-pointer"
      >
        <div className="flex items-center gap-2.5 text-sm">
          <ShoppingBag className="w-4 h-4 text-[#C4A46B]" aria-hidden="true" />
          <span className="font-semibold tabular-nums">
            {itemCount} {itemCount === 1 ? 'item' : 'items'}
          </span>
          <span aria-hidden="true">·</span>
          <span className="tabular-nums">{formatInr(subtotalInr)}</span>
        </div>
        <span className="text-xs font-semibold uppercase tracking-wider text-[#C4A46B]">
          View Cart →
        </span>
      </button>
    </div>
  );
}
