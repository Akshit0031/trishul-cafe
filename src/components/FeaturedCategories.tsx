import React from 'react';
import { motion } from 'motion/react';
import { ArrowUpRight } from 'lucide-react';
import type { CategoryId, CategoryInfo } from '../shared/types';
import { SmartImage } from './SmartImage';

interface FeaturedCategoriesProps {
  categories: CategoryInfo[];
  onSelectCategory: (categoryId: CategoryId) => void;
}

export function FeaturedCategories({ categories, onSelectCategory }: FeaturedCategoriesProps) {
  return (
    <section className="py-16 sm:py-20 bg-[#F8F5EC] nature-grain">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
          <div>
            <p className="text-xs font-medium tracking-[0.18em] uppercase text-[#765C48] mb-2">
              Curated Kitchen & Bar
            </p>
            <h2 className="font-display text-3xl sm:text-4xl font-semibold text-[#243D30]">
              Explore by Category
            </h2>
          </div>
          <p className="text-sm text-[#765C48] max-w-md">
            Thoughtfully prepared sample selections spanning single-estate coffee, botanical teas,
            and warm comfort plates.
          </p>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4 sm:gap-6">
          {categories.map((cat, idx) => (
            <motion.button
              key={cat.id}
              type="button"
              initial={{ opacity: 0, y: 12 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: '-40px' }}
              transition={{ duration: 0.35, delay: Math.min(idx * 0.04, 0.24) }}
              onClick={() => onSelectCategory(cat.id)}
              className="group text-left rounded-xl overflow-hidden bg-[#E9DFC9]/55 border border-[#243D30]/10 hover:border-[#243D30]/30 transition-all duration-200 hover:-translate-y-0.5 cursor-pointer flex flex-col"
            >
              <div className="aspect-[4/3] w-full overflow-hidden">
                <SmartImage
                  imageKey={cat.imageKey}
                  altOverride={cat.name}
                  className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                />
              </div>
              <div className="p-4 flex items-start justify-between gap-2">
                <div>
                  <h3 className="font-display text-xl font-semibold text-[#243D30] leading-snug">
                    {cat.name}
                  </h3>
                  <p className="mt-1 text-xs text-[#765C48] line-clamp-2">{cat.subtitle}</p>
                </div>
                <ArrowUpRight
                  className="w-4 h-4 text-[#765C48] group-hover:text-[#243D30] transition-colors shrink-0 mt-1"
                  aria-hidden="true"
                />
              </div>
            </motion.button>
          ))}
        </div>
      </div>
    </section>
  );
}
