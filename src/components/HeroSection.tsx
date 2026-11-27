import React from 'react';
import { motion, useScroll, useTransform } from 'motion/react';
import { ArrowRight } from 'lucide-react';
import { FloatingLeavesOverlay } from './BotanicalMotifs';
import { SmartImage } from './SmartImage';

interface HeroSectionProps {
  onExploreMenu: () => void;
  onOrderNow: () => void;
}

export function HeroSection({ onExploreMenu, onOrderNow }: HeroSectionProps) {
  const { scrollY } = useScroll();
  const parallaxY = useTransform(scrollY, [0, 600], [0, 64]);

  return (
    <section
      id="top"
      className="relative min-h-[88vh] sm:min-h-[92vh] flex items-center overflow-hidden bg-[#182A21]"
    >
      {/* Parallax nature cafe backdrop */}
      <motion.div
        style={{ y: parallaxY }}
        className="absolute inset-0 scale-105 will-change-transform"
        aria-hidden="true"
      >
        <SmartImage imageKey="hero" priority className="w-full h-full object-cover" />
      </motion.div>

      {/* Measured contrast scrim for WCAG AA legibility */}
      <div
        className="absolute inset-0 bg-gradient-to-t from-[#182A21]/92 via-[#182A21]/58 to-[#182A21]/45"
        aria-hidden="true"
      />

      <FloatingLeavesOverlay />

      <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-24 pb-20 w-full">
        <motion.div
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.65, ease: [0.16, 1, 0.3, 1] }}
          className="max-w-2xl text-[#F8F5EC]"
        >
          <p className="text-xs sm:text-sm font-medium tracking-[0.2em] uppercase text-[#C4A46B] mb-4">
            Trishul Cafe · Sanctuary in the Pines
          </p>
          <h1
            className="font-display text-4xl sm:text-5xl lg:text-6xl font-semibold leading-[1.08] tracking-tight"
            style={{ textWrap: 'balance' }}
          >
            Where Nature Meets Every Flavor.
          </h1>
          <p className="mt-5 text-base sm:text-lg text-[#F8F5EC]/90 leading-relaxed max-w-xl">
            Escape the ordinary. Discover handcrafted coffee, comforting flavors, and moments
            worth savoring at Trishul Cafe.
          </p>

          <div className="mt-8 flex flex-wrap items-center gap-4">
            <button
              type="button"
              onClick={onExploreMenu}
              className="inline-flex items-center gap-2.5 px-6 py-3.5 rounded-lg bg-[#F8F5EC] text-[#243D30] text-sm sm:text-base font-semibold hover:bg-[#E9DFC9] transition-colors cursor-pointer min-h-[44px] whitespace-nowrap"
            >
              <span>Explore Our Menu</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={onOrderNow}
              className="inline-flex items-center gap-2 px-6 py-3.5 rounded-lg border border-[#F8F5EC]/55 bg-[#243D30]/45 backdrop-blur-xs text-[#F8F5EC] text-sm sm:text-base font-medium hover:bg-[#F8F5EC]/15 transition-colors cursor-pointer min-h-[44px] whitespace-nowrap"
            >
              <span>Order Now</span>
            </button>
          </div>
        </motion.div>
      </div>
    </section>
  );
}
