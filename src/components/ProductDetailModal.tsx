import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Clock, Minus, Plus, X } from 'lucide-react';
import type { MenuItem } from '../shared/types';
import { formatInr } from '../utils/assets';
import { DietaryIndicator } from './BotanicalMotifs';
import { SmartImage } from './SmartImage';

interface ProductDetailModalProps {
  item: MenuItem | null;
  currentCartQty: number;
  onClose: () => void;
  onAddQuantity: (item: MenuItem, quantity: number) => void;
}

export function ProductDetailModal({
  item,
  currentCartQty,
  onClose,
  onAddQuantity,
}: ProductDetailModalProps) {
  const [qty, setQty] = useState(1);

  useEffect(() => {
    setQty(1);
  }, [item?.id]);

  useEffect(() => {
    if (!item) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [item, onClose]);

  return (
    <AnimatePresence>
      {item && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#182A21]/65 backdrop-blur-xs no-print"
          onClick={onClose}
          role="dialog"
          aria-modal="true"
          aria-labelledby="product-detail-title"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 8 }}
            transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-2xl rounded-2xl overflow-hidden bg-[#F8F5EC] text-[#243D30] shadow-2xl border border-[#243D30]/15 grid grid-cols-1 md:grid-cols-12"
          >
            <div className="md:col-span-5 aspect-[4/3] md:aspect-auto md:h-full bg-[#E9DFC9]">
              <SmartImage
                imageKey={item.imageKey}
                altOverride={item.name}
                className="w-full h-full object-cover"
              />
            </div>

            <div className="md:col-span-7 p-6 sm:p-7 flex flex-col justify-between">
              <div>
                <div className="flex items-start justify-between gap-4">
                  <div className="flex items-center gap-3 text-xs text-[#765C48]">
                    <DietaryIndicator isVeg={item.isVeg} />
                    <span aria-hidden="true">·</span>
                    <span className="inline-flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                      {item.prepMinutes} min
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={onClose}
                    aria-label="Close product detail"
                    className="p-1.5 rounded-lg text-[#765C48] hover:text-[#243D30] hover:bg-[#E9DFC9] cursor-pointer"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>

                <h2
                  id="product-detail-title"
                  className="mt-3 font-display text-3xl font-semibold text-[#243D30] leading-tight"
                >
                  {item.name}
                </h2>
                <p className="mt-1 text-xs text-[#765C48]">{item.servingNote}</p>

                <p className="mt-4 text-sm text-[#243D30]/85 leading-relaxed">
                  {item.fullDescription}
                </p>

                {item.allergens && (
                  <p className="mt-3 text-xs text-[#765C48] pt-3 border-t border-[#243D30]/10">
                    Allergens: {item.allergens}
                  </p>
                )}

                {currentCartQty > 0 && (
                  <p className="mt-3 text-xs font-medium text-[#243D30]">
                    Currently in your cart: {currentCartQty}
                  </p>
                )}
              </div>

              <div className="mt-6 pt-5 border-t border-[#243D30]/12 flex flex-wrap items-center justify-between gap-4">
                <div>
                  <span className="block text-xs text-[#765C48]">Price</span>
                  <span className="text-2xl font-semibold text-[#243D30] tabular-nums">
                    {formatInr(item.priceInr * qty)}
                  </span>
                </div>

                <div className="flex items-center gap-3">
                  <div className="inline-flex items-center rounded-lg border border-[#243D30]/20 bg-[#E9DFC9]/60">
                    <button
                      type="button"
                      onClick={() => setQty((q) => Math.max(1, q - 1))}
                      aria-label="Decrease quantity"
                      className="w-10 h-10 inline-flex items-center justify-center text-[#243D30] hover:bg-[#243D30]/10 rounded-l-lg cursor-pointer"
                    >
                      <Minus className="w-4 h-4" />
                    </button>
                    <span className="w-9 text-center text-sm font-semibold tabular-nums">
                      {qty}
                    </span>
                    <button
                      type="button"
                      onClick={() => setQty((q) => Math.min(50, q + 1))}
                      aria-label="Increase quantity"
                      className="w-10 h-10 inline-flex items-center justify-center text-[#243D30] hover:bg-[#243D30]/10 rounded-r-lg cursor-pointer"
                    >
                      <Plus className="w-4 h-4" />
                    </button>
                  </div>

                  <button
                    type="button"
                    disabled={!item.isAvailable}
                    onClick={() => {
                      onAddQuantity(item, qty);
                      onClose();
                    }}
                    className="px-5 py-2.5 rounded-lg bg-[#243D30] text-[#F8F5EC] text-sm font-semibold hover:bg-[#182A21] disabled:bg-[#E9DFC9] disabled:text-[#765C48] transition-colors cursor-pointer min-h-[42px] whitespace-nowrap"
                  >
                    {item.isAvailable ? 'Add to Cart' : 'Sold Out'}
                  </button>
                </div>
              </div>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
