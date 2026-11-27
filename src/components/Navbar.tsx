import React, { useEffect, useState } from 'react';
import { Menu, QrCode, ShoppingBag, X } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { TrishulLeafEmblem } from './BotanicalMotifs';

export type ActivePage = 'home' | 'menu' | 'track' | 'staff';

interface NavbarProps {
  activePage: ActivePage;
  cartCount: number;
  onNavigate: (page: ActivePage, sectionId?: string) => void;
  onOpenCart: () => void;
  onOpenQr: () => void;
}

export function Navbar({
  activePage,
  cartCount,
  onNavigate,
  onOpenCart,
  onOpenQr,
}: NavbarProps) {
  const [scrolled, setScrolled] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 36);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const isTransparent = activePage === 'home' && !scrolled && !mobileOpen;

  const handleLinkClick = (page: ActivePage, sectionId?: string) => {
    setMobileOpen(false);
    onNavigate(page, sectionId);
  };

  return (
    <header
      className={`fixed top-0 left-0 right-0 z-40 transition-colors duration-300 no-print ${
        isTransparent
          ? 'bg-transparent text-[#F8F5EC]'
          : 'bg-[#F8F5EC]/95 backdrop-blur-md text-[#243D30] border-b border-[#243D30]/10 shadow-xs'
      }`}
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 sm:h-18 flex items-center justify-between gap-8">
        {/* Zone 1: Single-line brand wordmark */}
        <button
          type="button"
          onClick={() => handleLinkClick('home', 'top')}
          className="inline-flex items-center gap-2.5 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#C4A46B]"
        >
          <TrishulLeafEmblem
            className={`w-7 h-7 transition-colors ${
              isTransparent ? 'text-[#C4A46B]' : 'text-[#243D30]'
            }`}
          />
          <span className="font-display text-xl sm:text-2xl font-semibold tracking-wider">
            TRISHUL CAFE
          </span>
        </button>

        {/* Zone 2: Clean single-line navigation links */}
        <nav className="hidden md:flex items-center gap-7 text-sm font-medium">
          <button
            type="button"
            onClick={() => handleLinkClick('home', 'top')}
            className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors cursor-pointer ${
              activePage === 'home'
                ? 'border-[#C4A46B]'
                : 'border-transparent hover:border-current/40'
            }`}
          >
            Home
          </button>
          <button
            type="button"
            onClick={() => handleLinkClick('menu')}
            className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors cursor-pointer ${
              activePage === 'menu'
                ? 'border-[#C4A46B]'
                : 'border-transparent hover:border-current/40'
            }`}
          >
            Explore Menu
          </button>
          <button
            type="button"
            onClick={() => handleLinkClick('home', 'our-story')}
            className="whitespace-nowrap shrink-0 py-1 border-b-2 border-transparent hover:border-current/40 transition-colors cursor-pointer"
          >
            Our Story
          </button>
          <button
            type="button"
            onClick={() => handleLinkClick('track')}
            className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors cursor-pointer ${
              activePage === 'track'
                ? 'border-[#C4A46B]'
                : 'border-transparent hover:border-current/40'
            }`}
          >
            My Order
          </button>
          <button
            type="button"
            onClick={() => handleLinkClick('staff')}
            className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors cursor-pointer ${
              activePage === 'staff'
                ? 'border-[#C4A46B]'
                : 'border-transparent hover:border-current/40'
            }`}
          >
            Admin
          </button>
        </nav>

        {/* Zone 3: QR scan action + primary cart action + mobile drawer trigger */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onOpenQr}
            aria-label="Open scannable website QR code"
            title="Website & Table QR Code"
            className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-sm font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer min-h-[40px] border focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C4A46B] ${
              isTransparent
                ? 'border-[#F8F5EC]/35 text-[#F8F5EC] hover:bg-[#F8F5EC]/15'
                : 'border-[#243D30]/20 text-[#243D30] hover:bg-[#E9DFC9]'
            }`}
          >
            <QrCode className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span className="hidden sm:inline">QR</span>
          </button>

          <button
            type="button"
            onClick={onOpenCart}
            aria-label={`Open shopping cart with ${cartCount} items`}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium whitespace-nowrap shrink-0 transition-all cursor-pointer min-h-[40px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C4A46B] ${
              isTransparent
                ? 'bg-[#F8F5EC] text-[#243D30] hover:bg-[#E9DFC9]'
                : 'bg-[#243D30] text-[#F8F5EC] hover:bg-[#182A21]'
            }`}
          >
            <ShoppingBag className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Cart</span>
            <motion.span
              key={cartCount}
              initial={{ scale: 0.75 }}
              animate={{ scale: 1 }}
              transition={{ duration: 0.18 }}
              className="tabular-nums font-semibold"
            >
              ({cartCount})
            </motion.span>
          </button>

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileOpen}
            className="md:hidden inline-flex items-center justify-center w-11 h-11 rounded-lg border border-current/20 cursor-pointer"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile navigation sheet */}
      <AnimatePresence>
        {mobileOpen && (
          <motion.div
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.2 }}
            className="md:hidden bg-[#F8F5EC] text-[#243D30] border-t border-[#243D30]/10 px-6 py-5 shadow-lg"
          >
            <div className="flex flex-col gap-3">
              <button
                type="button"
                onClick={() => handleLinkClick('home', 'top')}
                className="text-left py-2.5 text-base font-medium border-b border-[#243D30]/10 cursor-pointer"
              >
                Home
              </button>
              <button
                type="button"
                onClick={() => handleLinkClick('menu')}
                className="text-left py-2.5 text-base font-medium border-b border-[#243D30]/10 cursor-pointer"
              >
                Explore Menu
              </button>
              <button
                type="button"
                onClick={() => handleLinkClick('home', 'our-story')}
                className="text-left py-2.5 text-base font-medium border-b border-[#243D30]/10 cursor-pointer"
              >
                Our Story
              </button>
              <button
                type="button"
                onClick={() => handleLinkClick('track')}
                className="text-left py-2.5 text-base font-medium border-b border-[#243D30]/10 cursor-pointer"
              >
                My Order
              </button>
              <button
                type="button"
                onClick={() => handleLinkClick('staff')}
                className="text-left py-2.5 text-base font-medium cursor-pointer"
              >
                Admin Dashboard
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}
