import React from 'react';
import { Clock, Instagram, Mail, MapPin, Phone } from 'lucide-react';
import type { ActivePage } from './Navbar';
import { TrishulLeafEmblem } from './BotanicalMotifs';

interface FooterProps {
  onNavigate: (page: ActivePage, sectionId?: string) => void;
  onOpenDatabaseGuide: () => void;
  onOpenQr: () => void;
}

export function Footer({ onNavigate, onOpenDatabaseGuide, onOpenQr }: FooterProps) {
  return (
    <footer className="bg-[#182A21] text-[#F8F5EC] border-t border-[#C4A46B]/20 no-print">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-10">
          {/* Brand */}
          <div className="md:col-span-4 space-y-3">
            <div className="flex items-center gap-2.5">
              <TrishulLeafEmblem className="w-7 h-7 text-[#C4A46B]" />
              <span className="font-display text-2xl font-semibold tracking-wider">
                TRISHUL CAFE
              </span>
            </div>
            <p className="text-sm text-[#A3B18A] leading-relaxed max-w-sm">
              Where Nature Meets Every Flavor. Handcrafted coffee, comforting food, and calm
              surroundings—crafted for dine-in and takeaway.
            </p>
          </div>

          {/* Navigation */}
          <div className="md:col-span-3 space-y-2.5">
            <h3 className="font-sans text-xs font-semibold uppercase tracking-[0.18em] text-[#C4A46B]">
              Cafe Links
            </h3>
            <ul className="space-y-2 text-sm text-[#F8F5EC]/85">
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('home', 'top')}
                  className="hover:text-[#C4A46B] transition-colors cursor-pointer"
                >
                  Home
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('menu')}
                  className="hover:text-[#C4A46B] transition-colors cursor-pointer"
                >
                  Explore Menu
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('home', 'our-story')}
                  className="hover:text-[#C4A46B] transition-colors cursor-pointer"
                >
                  Our Story
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('track')}
                  className="hover:text-[#C4A46B] transition-colors cursor-pointer"
                >
                  My Order Tracking
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={onOpenQr}
                  className="hover:text-[#C4A46B] transition-colors cursor-pointer"
                >
                  Scan Website &amp; Table QR
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('staff')}
                  className="hover:text-[#C4A46B] transition-colors cursor-pointer"
                >
                  Admin Dashboard
                </button>
              </li>
            </ul>
          </div>

          {/* Contact & Hours Placeholders */}
          <div className="md:col-span-5 space-y-2.5">
            <h3 className="font-sans text-xs font-semibold uppercase tracking-[0.18em] text-[#C4A46B]">
              Visit &amp; Hours
            </h3>
            <ul className="space-y-2.5 text-sm text-[#F8F5EC]/85">
              <li className="flex items-start gap-2.5">
                <MapPin className="w-4 h-4 text-[#C4A46B] shrink-0 mt-0.5" aria-hidden="true" />
                <a
                  href="https://maps.google.com/?q=Mussoorie,+Dehradun,+Uttarakhand"
                  target="_blank"
                  rel="noreferrer"
                  className="hover:text-[#C4A46B] transition-colors"
                >
                  Mussoorie, Dehradun, Uttarakhand
                </a>
              </li>
              <li className="flex items-center gap-2.5">
                <Clock className="w-4 h-4 text-[#C4A46B] shrink-0" aria-hidden="true" />
                <span>[Opening Hours Placeholder — e.g., Daily 8:00 AM – 10:00 PM]</span>
              </li>
              <li className="flex items-center gap-2.5">
                <Phone className="w-4 h-4 text-[#C4A46B] shrink-0" aria-hidden="true" />
                <span>[+91 00000 00000 — Contact Placeholder]</span>
              </li>
              <li className="flex items-center gap-2.5">
                <Mail className="w-4 h-4 text-[#C4A46B] shrink-0" aria-hidden="true" />
                <span>[hello@trishulcafe.example — Email Placeholder]</span>
              </li>
              <li className="flex items-center gap-2.5">
                <Instagram className="w-4 h-4 text-[#C4A46B] shrink-0" aria-hidden="true" />
                <a
                  href="#instagram-placeholder"
                  onClick={(e) => {
                    e.preventDefault();
                    onOpenDatabaseGuide();
                  }}
                  className="hover:text-[#C4A46B] transition-colors"
                >
                  [@trishulcafe — Instagram Link Placeholder]
                </a>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-12 pt-6 border-t border-[#F8F5EC]/12 flex flex-wrap items-center justify-between gap-4 text-xs text-[#A3B18A]">
          <p>© {new Date().getFullYear()} Trishul Cafe. Demonstration preview with sample menu data.</p>
          <button
            type="button"
            onClick={onOpenDatabaseGuide}
            className="underline hover:text-[#F8F5EC] cursor-pointer"
          >
            Live Database & Deployment Guide
          </button>
        </div>
      </div>
    </footer>
  );
}
