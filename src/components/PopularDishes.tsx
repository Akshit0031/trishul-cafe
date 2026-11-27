import React from 'react';
import { motion } from 'motion/react';
import { ArrowRight, Minus, Plus } from 'lucide-react';
import type { MenuItem } from '../shared/types';
import { formatInr } from '../utils/assets';
import { DietaryIndicator } from './BotanicalMotifs';
import { SmartImage } from './SmartImage';

interface PopularDishesProps {
  items: MenuItem[];
  quantities: Record<string, number>;
  onAdd: (item: MenuItem) => void;
  onUpdateQty: (itemId: string, delta: number) => void;
  onSelectDish: (item: MenuItem) => void;
  onViewAllMenu: () => void;
}

export function PopularDishes({
  items,
  quantities,
  onAdd,
  onUpdateQty,
  onSelectDish,
  onViewAllMenu,
}: PopularDishesProps) {
  const popularItems = [...items]
    .filter((item) => item.isPopular)
    .sort((a, b) => Number(Boolean(b.isTopSelling)) - Number(Boolean(a.isTopSelling)))
    .slice(0, 6);

  return (
    <section className="py-16 sm:py-20 bg-[#E9DFC9]/40 border-y border-[#243D30]/10">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
          <div>
            <p className="text-xs font-medium tracking-[0.18em] uppercase text-[#765C48] mb-2">
              Guest Favorites · Sample Demonstration Dishes
            </p>
            <h2 className="font-display text-3xl sm:text-4xl font-semibold text-[#243D30]">
              Top Selling at Trishul Cafe
            </h2>
          </div>
          <button
            type="button"
            onClick={onViewAllMenu}
            className="inline-flex items-center gap-2 text-sm font-semibold text-[#243D30] hover:text-[#765C48] transition-colors cursor-pointer whitespace-nowrap self-start sm:self-auto"
          >
            <span>View Full Menu</span>
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 sm:gap-8">
          {popularItems.map((item, idx) => {
            const qty = quantities[item.id] ?? 0;
            return (
              <motion.article
                key={item.id}
                initial={{ opacity: 0, y: 14 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, margin: '-40px' }}
                transition={{ duration: 0.35, delay: Math.min(idx * 0.05, 0.25) }}
                className="group rounded-xl overflow-hidden bg-[#F8F5EC] border border-[#243D30]/10 hover:shadow-md transition-all duration-200 hover:-translate-y-0.5 flex flex-col"
              >
                <button
                  type="button"
                  onClick={() => onSelectDish(item)}
                  className="aspect-[4/3] w-full overflow-hidden text-left cursor-pointer focus-visible:outline-2 focus-visible:outline-[#243D30]"
                >
                  <SmartImage
                    imageKey={item.imageKey}
                    altOverride={item.name}
                    className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                  />
                </button>

                <div className="p-5 flex-1 flex flex-col">
                  <div className="flex items-center justify-between gap-2 text-xs text-[#765C48] mb-2">
                    <div className="flex items-center gap-2">
                      <DietaryIndicator isVeg={item.isVeg} />
                      {item.isTopSelling && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-semibold text-[#8C3B2B]">Top Selling</span>
                        </>
                      )}
                    </div>
                    <span className="tabular-nums">{item.prepMinutes} min prep</span>
                  </div>

                  <button
                    type="button"
                    onClick={() => onSelectDish(item)}
                    className="text-left cursor-pointer"
                  >
                    <h3 className="font-display text-2xl font-semibold text-[#243D30] group-hover:text-[#765C48] transition-colors leading-snug">
                      {item.name}
                    </h3>
                  </button>

                  <p className="mt-2 text-sm text-[#765C48] line-clamp-2 flex-1">
                    {item.shortDescription}
                  </p>

                  <div className="mt-5 pt-4 border-t border-[#243D30]/10 flex items-center justify-between gap-4">
                    <span className="text-lg font-semibold text-[#243D30] tabular-nums">
                      {formatInr(item.priceInr)}
                    </span>

                    {!item.isAvailable ? (
                      <span className="text-xs font-medium text-[#765C48]">Unavailable</span>
                    ) : qty === 0 ? (
                      <button
                        type="button"
                        onClick={() => onAdd(item)}
                        className="px-4 py-2 rounded-lg bg-[#243D30] text-[#F8F5EC] text-sm font-medium hover:bg-[#182A21] transition-colors cursor-pointer whitespace-nowrap min-h-[40px]"
                      >
                        Add to Cart
                      </button>
                    ) : (
                      <div className="inline-flex items-center rounded-lg border border-[#243D30]/20 bg-[#E9DFC9]/60">
                        <button
                          type="button"
                          onClick={() => onUpdateQty(item.id, -1)}
                          aria-label={`Decrease quantity of ${item.name}`}
                          className="w-9 h-9 inline-flex items-center justify-center text-[#243D30] hover:bg-[#243D30]/10 rounded-l-lg cursor-pointer"
                        >
                          <Minus className="w-3.5 h-3.5" />
                        </button>
                        <span className="w-8 text-center text-sm font-semibold tabular-nums text-[#243D30]">
                          {qty}
                        </span>
                        <button
                          type="button"
                          onClick={() => onUpdateQty(item.id, 1)}
                          aria-label={`Increase quantity of ${item.name}`}
                          className="w-9 h-9 inline-flex items-center justify-center text-[#243D30] hover:bg-[#243D30]/10 rounded-r-lg cursor-pointer"
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              </motion.article>
            );
          })}
        </div>
      </div>
    </section>
  );
}
