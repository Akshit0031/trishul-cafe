import React from 'react';
import { Coffee, Leaf, Sun } from 'lucide-react';
import { SmartImage } from './SmartImage';

interface OurStoryProps {
  onExploreMenu: () => void;
}

export function OurStory({ onExploreMenu }: OurStoryProps) {
  return (
    <section id="our-story" className="py-16 sm:py-24 bg-[#F8F5EC]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-stretch">
          <div className="lg:col-span-6 rounded-2xl overflow-hidden border border-[#243D30]/10 min-h-[320px]">
            <SmartImage
              imageKey="story"
              className="w-full h-full lg:h-full object-cover"
            />
          </div>

          <div className="lg:col-span-6 flex flex-col justify-center py-2 sm:py-6">
            <p className="text-xs font-medium tracking-[0.18em] uppercase text-[#765C48] mb-3">
              Our Story & Philosophy
            </p>
            <h2
              className="font-display text-3xl sm:text-4xl lg:text-5xl font-semibold text-[#243D30] leading-tight"
              style={{ textWrap: 'balance' }}
            >
              A Quiet Table Beneath the Canopy.
            </h2>
            <p className="mt-5 text-base text-[#243D30]/85 leading-relaxed">
              Trishul Cafe was imagined as a calm pause from hurried city streets—a sunlit timber
              room where dappled forest air, unhurried hospitality, and honest ingredients shape
              every plate and pour.
            </p>
            <p className="mt-4 text-base text-[#765C48] leading-relaxed">
              From hand-poured morning brews to slow-fermented sourdough and refreshing botanical
              infusions, everything is prepared fresh to order so you can linger over conversation
              or pick up warmth on your way.
            </p>

            <div className="mt-8 grid grid-cols-1 sm:grid-cols-3 gap-4 pt-6 border-t border-[#243D30]/12">
              <div className="flex items-start gap-3">
                <Coffee className="w-5 h-5 text-[#765C48] shrink-0 mt-0.5" aria-hidden="true" />
                <div>
                  <h3 className="font-sans text-sm font-semibold text-[#243D30]">Small-Batch Brews</h3>
                  <p className="text-xs text-[#765C48] mt-0.5">Pulled and poured fresh per order.</p>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <Leaf className="w-5 h-5 text-[#765C48] shrink-0 mt-0.5" aria-hidden="true" />
                <div>
                  <h3 className="font-sans text-sm font-semibold text-[#243D30]">Botanical Calm</h3>
                  <p className="text-xs text-[#765C48] mt-0.5">Natural light, timber, and greenery.</p>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <Sun className="w-5 h-5 text-[#765C48] shrink-0 mt-0.5" aria-hidden="true" />
                <div>
                  <h3 className="font-sans text-sm font-semibold text-[#243D30]">Honest Comfort</h3>
                  <p className="text-xs text-[#765C48] mt-0.5">Dine-in table service or takeaway.</p>
                </div>
              </div>
            </div>

            <div className="mt-8">
              <button
                type="button"
                onClick={onExploreMenu}
                className="px-6 py-3 rounded-lg bg-[#243D30] text-[#F8F5EC] text-sm font-semibold hover:bg-[#182A21] transition-colors cursor-pointer min-h-[44px]"
              >
                Browse Today’s Menu
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
