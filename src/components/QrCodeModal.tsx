import React, { useEffect, useMemo, useState } from 'react';
import QRCode from 'qrcode';
import { AnimatePresence, motion } from 'motion/react';
import { Check, Copy, Download, ExternalLink, Printer, QrCode, RotateCcw, X } from 'lucide-react';
import { TrishulLeafEmblem } from './BotanicalMotifs';

interface QrCodeModalProps {
  open: boolean;
  onClose: () => void;
  fallbackPublicUrl?: string;
}

const DEFAULT_PUBLISHED_URL =
  'https://ais-pre-aypx7oyzgrmh3piryywg4u-421276899423.asia-east1.run.app';

function toShareableWebsiteUrl(rawUrl: string): string {
  const cleaned = rawUrl.trim().replace(/\/+$/, '');
  if (!cleaned) return '';
  return cleaned.replace(/^(https?:\/\/)ais-dev-/i, '$1ais-pre-');
}

export function QrCodeModal({ open, onClose, fallbackPublicUrl }: QrCodeModalProps) {
  const defaultOrigin = useMemo(() => {
    if (fallbackPublicUrl && !fallbackPublicUrl.includes('MY_APP_URL')) {
      return toShareableWebsiteUrl(fallbackPublicUrl);
    }
    if (typeof window !== 'undefined') {
      const origin = window.location.origin;
      if (
        origin &&
        !origin.includes('localhost') &&
        !origin.includes('127.0.0.1') &&
        !origin.includes('0.0.0.0')
      ) {
        return toShareableWebsiteUrl(origin);
      }
    }
    return DEFAULT_PUBLISHED_URL;
  }, [fallbackPublicUrl]);

  const [baseUrl, setBaseUrl] = useState(defaultOrigin);
  const [hasManualEdit, setHasManualEdit] = useState(false);
  const [qrMode, setQrMode] = useState<'menu' | 'table'>('menu');
  const [tableInput, setTableInput] = useState('1');
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!hasManualEdit && defaultOrigin) {
      setBaseUrl(defaultOrigin);
    }
  }, [defaultOrigin, hasManualEdit]);

  const finalUrl = useMemo(() => {
    const trimmed = toShareableWebsiteUrl(baseUrl).split('?')[0].replace(/\/+$/, '');
    if (!trimmed) return '';
    if (qrMode === 'table' && tableInput.trim()) {
      return `${trimmed}/?view=menu&table=${encodeURIComponent(tableInput.trim())}`;
    }
    return `${trimmed}/?view=menu`;
  }, [baseUrl, qrMode, tableInput]);

  useEffect(() => {
    if (!open || !finalUrl) {
      setQrDataUrl('');
      return;
    }
    let cancelled = false;
    QRCode.toDataURL(finalUrl, {
      errorCorrectionLevel: 'H',
      width: 640,
      margin: 4,
      color: {
        dark: '#182A21',
        light: '#FFFFFF',
      },
    })
      .then((url) => {
        if (!cancelled) setQrDataUrl(url);
      })
      .catch(() => {
        if (!cancelled) setQrDataUrl('');
      });

    return () => {
      cancelled = true;
    };
  }, [open, finalUrl]);

  const handleCopy = async () => {
    if (!finalUrl) return;
    try {
      await navigator.clipboard.writeText(finalUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Ignore clipboard permission errors
    }
  };

  const handleDownloadPoster = async () => {
    if (!qrDataUrl) return;
    const canvas = document.createElement('canvas');
    canvas.width = 900;
    canvas.height = 1180;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.fillStyle = '#F8F5EC';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    ctx.strokeStyle = '#C4A46B';
    ctx.lineWidth = 4;
    ctx.strokeRect(36, 36, canvas.width - 72, canvas.height - 72);
    ctx.strokeStyle = '#243D30';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(50, 50, canvas.width - 100, canvas.height - 100);

    ctx.fillStyle = '#243D30';
    ctx.textAlign = 'center';
    ctx.font = '600 54px Georgia, serif';
    ctx.fillText('TRISHUL CAFE', canvas.width / 2, 138);

    ctx.fillStyle = '#765C48';
    ctx.font = 'italic 24px Georgia, serif';
    ctx.fillText('Where Nature Meets Every Flavor', canvas.width / 2, 182);

    const badgeLabel =
      qrMode === 'table' && tableInput.trim()
        ? `TABLE ${tableInput.trim().toUpperCase()} · SCAN FOR FOOD MENU`
        : 'SCAN TO OPEN FOOD MENU & ORDER';
    ctx.fillStyle = '#243D30';
    ctx.fillRect(190, 224, 520, 48);
    ctx.fillStyle = '#F8F5EC';
    ctx.font = '600 19px sans-serif';
    ctx.fillText(badgeLabel, canvas.width / 2, 255);

    const img = new Image();
    img.onload = () => {
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(170, 310, 560, 560);
      ctx.strokeStyle = '#E9DFC9';
      ctx.lineWidth = 3;
      ctx.strokeRect(170, 310, 560, 560);
      ctx.drawImage(img, 195, 335, 510, 510);

      ctx.fillStyle = '#243D30';
      ctx.font = '600 26px Georgia, serif';
      ctx.fillText('Direct Menu · Enter Table # · Get Instant Digital Bill', canvas.width / 2, 955);

      ctx.fillStyle = '#765C48';
      ctx.font = '18px monospace';
      const displayUrl = finalUrl.length > 58 ? `${finalUrl.slice(0, 55)}...` : finalUrl;
      ctx.fillText(displayUrl, canvas.width / 2, 1015);

      const link = document.createElement('a');
      link.download =
        qrMode === 'table' && tableInput.trim()
          ? `trishul-cafe-table-${tableInput.trim()}-menu-qr.png`
          : 'trishul-cafe-direct-menu-qr.png';
      link.href = canvas.toDataURL('image/png');
      link.click();
    };
    img.src = qrDataUrl;
  };

  return (
    <AnimatePresence>
      {open && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#182A21]/70 backdrop-blur-xs overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-label="Direct Menu and Table QR Code"
          onClick={onClose}
        >
          <motion.div
            initial={{ opacity: 0, y: 12, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.98 }}
            transition={{ duration: 0.22 }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg my-auto rounded-2xl bg-[#F8F5EC] text-[#243D30] shadow-2xl border border-[#243D30]/15 overflow-hidden"
          >
            {/* Header */}
            <div className="px-6 py-4 bg-[#E9DFC9]/70 border-b border-[#243D30]/12 flex items-center justify-between no-print">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-lg bg-[#243D30] text-[#C4A46B] flex items-center justify-center">
                  <QrCode className="w-5 h-5" aria-hidden="true" />
                </div>
                <div>
                  <h2 className="font-display text-2xl font-semibold text-[#243D30]">
                    QR Code Menu Ordering
                  </h2>
                  <p className="text-xs text-[#765C48]">
                    Scan on any phone to open the food menu directly (no login needed)
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close QR code modal"
                className="p-2 rounded-lg text-[#765C48] hover:text-[#243D30] hover:bg-[#243D30]/10 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-5 max-h-[82vh] overflow-y-auto">
              {/* QR Mode Toggle */}
              <div className="grid grid-cols-2 gap-2.5 no-print">
                <button
                  type="button"
                  onClick={() => setQrMode('menu')}
                  className={`py-2.5 px-3 rounded-xl border text-xs font-semibold transition-colors cursor-pointer ${
                    qrMode === 'menu'
                      ? 'bg-[#243D30] text-[#F8F5EC] border-[#243D30]'
                      : 'bg-white text-[#243D30] border-[#243D30]/15 hover:bg-[#E9DFC9]/50'
                  }`}
                >
                  Direct Menu QR
                </button>
                <button
                  type="button"
                  onClick={() => setQrMode('table')}
                  className={`py-2.5 px-3 rounded-xl border text-xs font-semibold transition-colors cursor-pointer ${
                    qrMode === 'table'
                      ? 'bg-[#243D30] text-[#F8F5EC] border-[#243D30]'
                      : 'bg-white text-[#243D30] border-[#243D30]/15 hover:bg-[#E9DFC9]/50'
                  }`}
                >
                  Table QR (Pre-filled #)
                </button>
              </div>

              {qrMode === 'table' && (
                <div className="no-print">
                  <label
                    htmlFor="qr-table-input"
                    className="block text-xs font-semibold text-[#243D30] mb-1"
                  >
                    Table Number for this QR Standee
                  </label>
                  <input
                    id="qr-table-input"
                    type="text"
                    maxLength={12}
                    value={tableInput}
                    onChange={(e) => setTableInput(e.target.value)}
                    placeholder="e.g., 1, 4, or Terrace-2"
                    className="w-full rounded-lg bg-white border border-[#243D30]/20 px-3.5 py-2 text-sm focus:outline-none focus:border-[#243D30]"
                  />
                  <p className="text-[11px] text-[#765C48] mt-1">
                    Opens the food menu directly and pre-fills Table {tableInput.trim() || '...'}{' '}
                    at checkout.
                  </p>
                </div>
              )}

              {/* Printable Standee Card */}
              <div className="rounded-2xl bg-white border-2 border-[#C4A46B]/55 p-6 text-center shadow-xs">
                <div className="flex items-center justify-center gap-2 text-[#243D30]">
                  <TrishulLeafEmblem className="w-6 h-6 text-[#C4A46B]" />
                  <span className="font-display text-2xl font-semibold tracking-wider">
                    TRISHUL CAFE
                  </span>
                </div>
                <p className="font-display italic text-sm text-[#765C48] mt-0.5">
                  Where Nature Meets Every Flavor
                </p>

                <div className="mt-3 inline-block px-3.5 py-1 rounded-full bg-[#243D30] text-[#F8F5EC] text-[11px] font-semibold tracking-wider uppercase">
                  {qrMode === 'table' && tableInput.trim()
                    ? `Table ${tableInput.trim()} · Scan for Food Menu`
                    : 'Scan to Open Food Menu'}
                </div>

                <div className="mt-4 flex justify-center">
                  {qrDataUrl ? (
                    <img
                      src={qrDataUrl}
                      alt={`QR Code opening ${finalUrl}`}
                      className="w-56 h-56 sm:w-60 sm:h-60 rounded-xl border border-[#E9DFC9] bg-white p-1"
                    />
                  ) : (
                    <div className="w-56 h-56 rounded-xl bg-[#E9DFC9]/50 flex items-center justify-center text-xs text-[#765C48]">
                      Enter a valid URL below
                    </div>
                  )}
                </div>

                <p className="mt-4 text-xs font-medium text-[#243D30]">
                  Direct Menu · Add to Cart · Enter Table # · Digital Bill
                </p>
                {finalUrl && (
                  <p className="mt-1 font-mono text-[11px] text-[#765C48] break-all">
                    {finalUrl}
                  </p>
                )}
              </div>

              {/* Target URL Editor */}
              <div className="space-y-1.5 no-print">
                <div className="flex items-center justify-between">
                  <label htmlFor="qr-url-input" className="text-xs font-semibold text-[#243D30]">
                    Published Website Base URL
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      setHasManualEdit(false);
                      setBaseUrl(defaultOrigin);
                    }}
                    className="inline-flex items-center gap-1 text-[11px] text-[#765C48] hover:text-[#243D30] cursor-pointer"
                  >
                    <RotateCcw className="w-3 h-3" />
                    <span>Reset to published URL</span>
                  </button>
                </div>
                <input
                  id="qr-url-input"
                  type="url"
                  value={baseUrl}
                  onChange={(e) => {
                    setHasManualEdit(true);
                    setBaseUrl(e.target.value);
                  }}
                  placeholder={DEFAULT_PUBLISHED_URL}
                  className="w-full rounded-lg bg-white border border-[#243D30]/20 px-3 py-2 text-xs font-mono focus:outline-none focus:border-[#243D30]"
                />
                <p className="text-[11px] text-[#765C48] leading-snug">
                  Uses the published website URL (<code className="font-mono">ais-pre-...</code>)
                  with <code className="font-mono">?view=menu</code> so phones jump directly to the
                  menu without opening the AI Studio editor.
                </p>
              </div>

              {/* Actions */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 no-print">
                <button
                  type="button"
                  onClick={handleCopy}
                  disabled={!finalUrl}
                  className="inline-flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-lg border border-[#243D30]/20 bg-white text-xs font-semibold text-[#243D30] hover:bg-[#E9DFC9]/60 cursor-pointer"
                >
                  {copied ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-[#2D6A4F]" />
                      <span>Copied Link</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      <span>Copy Link</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={handleDownloadPoster}
                  disabled={!qrDataUrl}
                  className="inline-flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-lg bg-[#243D30] text-[#F8F5EC] text-xs font-semibold hover:bg-[#182A21] cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Download QR Card</span>
                </button>

                <button
                  type="button"
                  onClick={() => window.print()}
                  disabled={!qrDataUrl}
                  className="inline-flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-lg border border-[#243D30]/20 bg-white text-xs font-semibold text-[#243D30] hover:bg-[#E9DFC9]/60 cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>Print Standee</span>
                </button>
              </div>

              {finalUrl && (
                <div className="text-center no-print">
                  <a
                    href={finalUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-xs text-[#765C48] hover:text-[#243D30] underline"
                  >
                    <span>Test direct menu link in new tab</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                </div>
              )}
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
