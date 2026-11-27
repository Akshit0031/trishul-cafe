import React from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Database, QrCode, Shield, X } from 'lucide-react';

interface DatabaseGuideModalProps {
  open: boolean;
  onClose: () => void;
}

export function DatabaseGuideModal({ open, onClose }: DatabaseGuideModalProps) {
  return (
    <AnimatePresence>
      {open && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#182A21]/70 backdrop-blur-xs no-print"
          onClick={onClose}
          role="dialog"
          aria-modal="true"
          aria-label="QR Ordering and Cloud Database Architecture"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.97 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.97 }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-2xl rounded-2xl bg-[#F8F5EC] text-[#243D30] border border-[#243D30]/15 shadow-2xl overflow-hidden"
          >
            <div className="px-6 py-4 bg-[#243D30] text-[#F8F5EC] flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <Database className="w-5 h-5 text-[#C4A46B]" />
                <h2 className="font-display text-2xl font-semibold">
                  Cloud Database &amp; QR Ordering System
                </h2>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close guide"
                className="p-1.5 rounded-lg hover:bg-white/10 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-5 text-sm leading-relaxed max-h-[75vh] overflow-y-auto">
              <div className="p-4 rounded-xl bg-[#2D6A4F]/10 border border-[#2D6A4F]/25">
                <strong className="block text-[#243D30]">
                  Shared Cloud Sync Active (Firebase Firestore)
                </strong>
                <p className="text-xs text-[#765C48] mt-1">
                  Orders placed from any customer smartphone are saved immediately to the shared
                  Cloud Firestore database and appear live in the Admin Dashboard on another device.
                </p>
              </div>

              <div className="space-y-3.5">
                <div className="flex items-start gap-3">
                  <QrCode className="w-5 h-5 text-[#765C48] shrink-0 mt-0.5" />
                  <div>
                    <h3 className="font-semibold text-[#243D30]">
                      1. How the QR Flow Works (BTech Demo Steps)
                    </h3>
                    <p className="text-xs text-[#765C48] mt-1">
                      Open the <strong>QR</strong> modal and scan the code with a phone camera. The
                      QR encodes the published site URL with <code className="font-mono">?view=menu</code>{' '}
                      (or <code className="font-mono">?view=menu&amp;table=4</code>), opening the
                      food menu directly without login. Customers add items, enter or confirm their
                      table number, and receive an Order ID (<code className="font-mono">TC-...</code>)
                      plus printable/PDF Digital Bill.
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-3">
                  <Database className="w-5 h-5 text-[#765C48] shrink-0 mt-0.5" />
                  <div>
                    <h3 className="font-semibold text-[#243D30]">
                      2. Firestore Collections &amp; Real-Time Listeners
                    </h3>
                    <p className="text-xs text-[#765C48] mt-1">
                      <code className="font-mono">/menuItems</code> &amp;{' '}
                      <code className="font-mono">/settings/cafe</code> store live menu prices,
                      availability, and tax rates. <code className="font-mono">/orders</code> stores
                      full admin kitchen queue records, while{' '}
                      <code className="font-mono">/orderStatus</code> provides scoped real-time status
                      tracking to the customer&apos;s phone without exposing other guests&apos; data.
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-3">
                  <Shield className="w-5 h-5 text-[#765C48] shrink-0 mt-0.5" />
                  <div>
                    <h3 className="font-semibold text-[#243D30]">
                      3. Protected Admin Access
                    </h3>
                    <p className="text-xs text-[#765C48] mt-1">
                      Customers never sign in. Only verified cafe admin Google accounts enforced by
                      Firebase Auth and <code className="font-mono">firestore.rules</code> can list
                      the kitchen queue, update preparation stages, mark payments settled, or modify
                      menu prices.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
