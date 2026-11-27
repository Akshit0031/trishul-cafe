import React, { useMemo, useState } from 'react';
import { motion } from 'motion/react';
import { ArrowUpDown, Leaf, Minus, Plus, Search, X } from 'lucide-react';
import type { CategoryId, CategoryInfo, MenuItem } from '../shared/types';
import { formatInr } from '../utils/assets';
import { DietaryIndicator } from './BotanicalMotifs';
import { SmartImage } from './SmartImage';

interface MenuExplorerProps {
  categories: CategoryInfo[];
  items: MenuItem[];
  selectedCategory: CategoryId | 'all';
  onSelectCategory: (cat: CategoryId | 'all') => void;
  quantities: Record<string, number>;
  onAdd: (item: MenuItem) => void;
  onUpdateQty: (itemId: string, delta: number) => void;
  onSelectDish: (item: MenuItem) => void;
}

type DietFilter = 'all' | 'veg' | 'non_veg';
type SortOrder = 'recommended' | 'price_asc' | 'price_desc';

export function MenuExplorer({
  categories,
  items,
  selectedCategory,
  onSelectCategory,
  quantities,
  onAdd,
  onUpdateQty,
  onSelectDish,
}: MenuExplorerProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [dietFilter, setDietFilter] = useState<DietFilter>('all');
  const [sortOrder, setSortOrder] = useState<SortOrder>('recommended');

  const categoryCounts = useMemo(() => {
    const map: Record<string, number> = { all: items.length };
    for (const item of items) {
      map[item.category] = (map[item.category] ?? 0) + 1;
    }
    return map;
  }, [items]);

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = items.filter((item) => {
      if (selectedCategory !== 'all' && item.category !== selectedCategory) return false;
      if (dietFilter === 'veg' && !item.isVeg) return false;
      if (dietFilter === 'non_veg' && item.isVeg) return false;
      if (!q) return true;
      return (
        item.name.toLowerCase().includes(q) ||
        item.shortDescription.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q) ||
        (item.allergens ?? '').toLowerCase().includes(q)
      );
    });

    if (sortOrder === 'price_asc') {
      return [...list].sort((a, b) => a.priceInr - b.priceInr);
    }
    if (sortOrder === 'price_desc') {
      return [...list].sort((a, b) => b.priceInr - a.priceInr);
    }
    return [...list].sort(
      (a, b) =>
        Number(Boolean(b.isTopSelling)) - Number(Boolean(a.isTopSelling)) ||
        Number(b.isPopular) - Number(a.isPopular),
    );
  }, [items, selectedCategory, dietFilter, searchQuery, sortOrder]);

  const groupedSections = useMemo(() => {
    if (selectedCategory !== 'all') {
      const catInfo = categories.find((c) => c.id === selectedCategory);
      return [
        {
          id: selectedCategory,
          title: catInfo?.name ?? selectedCategory,
          subtitle: catInfo?.subtitle ?? '',
          dishes: filteredItems,
        },
      ].filter((g) => g.dishes.length > 0);
    }

    return categories
      .map((cat) => ({
        id: cat.id,
        title: cat.name,
        subtitle: cat.subtitle,
        dishes: filteredItems.filter((item) => item.category === cat.id),
      }))
      .filter((g) => g.dishes.length > 0);
  }, [categories, filteredItems, selectedCategory]);

  return (
    <section className="pt-24 pb-24 min-h-screen bg-[#F8F5EC] nature-grain">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-6 border-b border-[#243D30]/12">
          <div>
            <p className="text-xs font-medium tracking-[0.18em] uppercase text-[#765C48] mb-2">
              Demonstration Menu · {items.length} Sample Dishes · Editable in Staff Portal
            </p>
            <h1 className="font-display text-4xl sm:text-5xl font-semibold text-[#243D30]">
              Our Kitchen &amp; Coffee Bar
            </h1>
          </div>
          <p className="text-sm text-[#765C48] max-w-md">
            Browse all categories below just like your favorite food-ordering app. Tap any dish for
            ingredients, prep time, and customizations.
          </p>
        </div>

        {/* Sticky Search + Dietary + Sort Toolbar */}
        <div className="mt-6 flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-lg">
            <Search
              className="w-4 h-4 text-[#765C48] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search Buransh squash, masala chai, Maggi, paneer tikka..."
              aria-label="Search menu dishes"
              className="w-full pl-10 pr-9 py-2.5 rounded-lg bg-white border border-[#243D30]/15 text-sm text-[#243D30] placeholder:text-[#765C48]/70 focus:outline-none focus:border-[#243D30]"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Clear search"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-[#765C48] hover:text-[#243D30] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {/* Segmented Veg / Non-Veg Filter */}
            <div
              className="inline-flex items-center p-1 rounded-lg bg-[#E9DFC9]/70 border border-[#243D30]/10"
              role="group"
              aria-label="Dietary filter"
            >
              <button
                type="button"
                onClick={() => setDietFilter('all')}
                className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  dietFilter === 'all'
                    ? 'bg-[#243D30] text-[#F8F5EC]'
                    : 'text-[#243D30] hover:bg-white/60'
                }`}
              >
                All
              </button>
              <button
                type="button"
                onClick={() => setDietFilter('veg')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  dietFilter === 'veg'
                    ? 'bg-[#2D6A4F] text-white'
                    : 'text-[#243D30] hover:bg-white/60'
                }`}
              >
                <Leaf className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Pure Veg</span>
              </button>
              <button
                type="button"
                onClick={() => setDietFilter('non_veg')}
                className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  dietFilter === 'non_veg'
                    ? 'bg-[#8C3B2B] text-white'
                    : 'text-[#243D30] hover:bg-white/60'
                }`}
              >
                Non-Veg
              </button>
            </div>

            {/* Sort Selector */}
            <label className="inline-flex items-center gap-2 px-3 py-2 rounded-lg bg-white border border-[#243D30]/15 text-xs font-medium text-[#243D30]">
              <ArrowUpDown className="w-3.5 h-3.5 text-[#765C48]" aria-hidden="true" />
              <select
                value={sortOrder}
                onChange={(e) => setSortOrder(e.target.value as SortOrder)}
                aria-label="Sort dishes"
                className="bg-transparent focus:outline-none cursor-pointer"
              >
                <option value="recommended">Recommended</option>
                <option value="price_asc">Price: Low to High</option>
                <option value="price_desc">Price: High to Low</option>
              </select>
            </label>
          </div>
        </div>

        {/* Zomato-style Category Filter Tabs with Item Counts */}
        <div
          className="mt-5 flex items-center gap-2 overflow-x-auto pb-2"
          role="tablist"
          aria-label="Menu categories"
        >
          <button
            type="button"
            role="tab"
            aria-selected={selectedCategory === 'all'}
            onClick={() => onSelectCategory('all')}
            className={`px-4 py-2 rounded-lg text-sm font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer min-h-[40px] ${
              selectedCategory === 'all'
                ? 'bg-[#243D30] text-[#F8F5EC]'
                : 'bg-[#E9DFC9]/70 text-[#243D30] hover:bg-[#E9DFC9]'
            }`}
          >
            All ({categoryCounts.all ?? 0})
          </button>
          {categories.map((cat) => (
            <button
              key={cat.id}
              type="button"
              role="tab"
              aria-selected={selectedCategory === cat.id}
              onClick={() => onSelectCategory(cat.id)}
              className={`px-4 py-2 rounded-lg text-sm font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer min-h-[40px] ${
                selectedCategory === cat.id
                  ? 'bg-[#243D30] text-[#F8F5EC]'
                  : 'bg-[#E9DFC9]/70 text-[#243D30] hover:bg-[#E9DFC9]'
              }`}
            >
              {cat.name} ({categoryCounts[cat.id] ?? 0})
            </button>
          ))}
        </div>

        {/* Grouped Zomato-style Menu Sections */}
        {groupedSections.length === 0 ? (
          <div className="mt-12 rounded-2xl bg-[#E9DFC9]/45 border border-[#243D30]/10 p-12 text-center">
            <p className="font-display text-2xl font-semibold text-[#243D30]">
              No matching dishes found
            </p>
            <p className="mt-2 text-sm text-[#765C48]">
              Try clearing your search term or switching back to all categories.
            </p>
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                setDietFilter('all');
                onSelectCategory('all');
              }}
              className="mt-5 px-5 py-2.5 rounded-lg bg-[#243D30] text-[#F8F5EC] text-sm font-medium hover:bg-[#182A21] cursor-pointer"
            >
              Reset Filters
            </button>
          </div>
        ) : (
          <div className="mt-8 space-y-12">
            {groupedSections.map((group) => (
              <div key={group.id} className="space-y-4">
                <div className="flex flex-wrap items-baseline justify-between gap-2 pb-3 border-b border-[#243D30]/12">
                  <div>
                    <h2 className="font-display text-3xl font-semibold text-[#243D30]">
                      {group.title}{' '}
                      <span className="font-sans text-sm font-medium text-[#765C48] tabular-nums">
                        ({group.dishes.length})
                      </span>
                    </h2>
                    {group.subtitle && (
                      <p className="text-xs text-[#765C48] mt-0.5">{group.subtitle}</p>
                    )}
                  </div>
                </div>

                {/* 2-Column Zomato-Inspired Dish Cards */}
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                  {group.dishes.map((item) => {
                    const qty = quantities[item.id] ?? 0;
                    return (
                      <motion.article
                        key={item.id}
                        layout
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        transition={{ duration: 0.2 }}
                        className="group rounded-2xl bg-white border border-[#243D30]/10 hover:border-[#243D30]/25 hover:shadow-md transition-all duration-200 p-4 sm:p-5 flex items-start justify-between gap-4"
                      >
                        {/* Left Details Column */}
                        <div className="flex-1 min-w-0 flex flex-col justify-between h-full">
                          <div>
                            <div className="flex flex-wrap items-center gap-2 text-xs text-[#765C48]">
                              <DietaryIndicator isVeg={item.isVeg} />
                              {item.isTopSelling ? (
                                <>
                                  <span aria-hidden="true">·</span>
                                  <span className="font-semibold text-[#8C3B2B]">Top Selling</span>
                                </>
                              ) : item.isPopular ? (
                                <>
                                  <span aria-hidden="true">·</span>
                                  <span className="font-semibold text-[#C4A46B]">Bestseller</span>
                                </>
                              ) : null}
                              <span aria-hidden="true">·</span>
                              <span className="tabular-nums">{item.prepMinutes} min</span>
                            </div>

                            <button
                              type="button"
                              onClick={() => onSelectDish(item)}
                              className="mt-1.5 text-left cursor-pointer block w-full"
                            >
                              <h3 className="font-display text-2xl font-semibold text-[#243D30] group-hover:text-[#765C48] transition-colors leading-snug">
                                {item.name}
                              </h3>
                            </button>

                            <div className="mt-1 text-base font-semibold text-[#243D30] tabular-nums">
                              {formatInr(item.priceInr)}
                            </div>

                            <p className="mt-2 text-sm text-[#765C48] line-clamp-2 leading-relaxed">
                              {item.shortDescription}
                            </p>
                          </div>

                          <div className="mt-3 flex items-center gap-3 text-xs text-[#765C48]">
                            <span>{item.servingNote}</span>
                            <span aria-hidden="true">·</span>
                            <button
                              type="button"
                              onClick={() => onSelectDish(item)}
                              className="font-semibold text-[#243D30] underline underline-offset-2 hover:text-[#765C48] cursor-pointer"
                            >
                              Details
                            </button>
                          </div>
                        </div>

                        {/* Right Image + Zomato-Style Floating ADD / Stepper */}
                        <div className="w-32 sm:w-36 shrink-0 flex flex-col items-center">
                          <button
                            type="button"
                            onClick={() => onSelectDish(item)}
                            className="w-32 h-28 sm:w-36 sm:h-30 rounded-xl overflow-hidden bg-[#E9DFC9] relative cursor-pointer border border-[#243D30]/10"
                          >
                            <SmartImage
                              imageKey={item.imageKey}
                              altOverride={item.name}
                              className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                            />
                            {!item.isAvailable && (
                              <div className="absolute inset-0 bg-[#182A21]/65 flex items-center justify-center p-1">
                                <span className="text-[11px] font-semibold text-[#F8F5EC] text-center">
                                  Sold Out
                                </span>
                              </div>
                            )}
                          </button>

                          <div className="-mt-4 relative z-10">
                            {!item.isAvailable ? (
                              <span className="inline-flex items-center justify-center px-4 py-1.5 rounded-lg bg-[#E9DFC9] border border-[#243D30]/15 text-xs font-semibold text-[#765C48] shadow-xs">
                                Unavailable
                              </span>
                            ) : qty === 0 ? (
                              <button
                                type="button"
                                onClick={() => onAdd(item)}
                                className="px-6 py-2 rounded-lg bg-[#F8F5EC] border border-[#243D30]/25 text-[#243D30] text-xs font-bold tracking-wider uppercase shadow-sm hover:bg-[#243D30] hover:text-[#F8F5EC] transition-colors cursor-pointer min-h-[36px]"
                              >
                                ADD +
                              </button>
                            ) : (
                              <div className="inline-flex items-center rounded-lg bg-[#243D30] text-[#F8F5EC] shadow-md border border-[#243D30]">
                                <button
                                  type="button"
                                  onClick={() => onUpdateQty(item.id, -1)}
                                  aria-label={`Decrease quantity of ${item.name}`}
                                  className="w-8 h-9 inline-flex items-center justify-center hover:bg-white/10 rounded-l-lg cursor-pointer"
                                >
                                  <Minus className="w-3.5 h-3.5" />
                                </button>
                                <span className="w-7 text-center text-xs font-bold tabular-nums">
                                  {qty}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => onUpdateQty(item.id, 1)}
                                  aria-label={`Increase quantity of ${item.name}`}
                                  className="w-8 h-9 inline-flex items-center justify-center hover:bg-white/10 rounded-r-lg cursor-pointer"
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
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
