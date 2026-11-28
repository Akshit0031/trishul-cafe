import React, { useEffect, useMemo, useState } from 'react';
import QRCode from 'qrcode';
import { AnimatePresence, motion } from 'motion/react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Copy,
  Download,
  ExternalLink,
  Loader2,
  Printer,
  QrCode,
  RotateCcw,
  Smartphone,
  X,
} from 'lucide-react';
import { TrishulLeafEmblem } from './BotanicalMotifs';

interface QrCodeModalProps {
  open: boolean;
  onClose: () => void;
  fallbackPublicUrl?: string;
  onSimulateQrScan?: (tableNumber?: string) => void;
}

const QR_BASE_URL_STORAGE_KEY = 'trishul_cafe_qr_base_url_v2';
const DEFAULT_PUBLISHED_URL = 'https://trishul-cafe.netlify.app';

function cleanWebsiteUrl(rawUrl: string): string {
  return rawUrl.trim().replace(/\/+$/, '');
}

function isLegacyAiStudioUrl(url: string): boolean {
  const lower = url.toLowerCase();
  return (
    lower.includes('ais-dev-') ||
    lower.includes('ais-pre-') ||
    lower.includes('asia-east1.run.app')
  );
}

type LinkStatusState =
  | { state: 'idle' }
  | { state: 'checking' }
  | { state: 'live' }
  | { state: 'not_published' }
  | { state: 'auth_required' }
  | { state: 'unverified' };

export function QrCodeModal({
  open,
  onClose,
  fallbackPublicUrl,
  onSimulateQrScan,
}: QrCodeModalProps) {
  const defaultOrigin = useMemo(() => {
    if (typeof window !== 'undefined') {
      const origin = window.location.origin;
      const isLocal =
        !origin ||
        origin.includes('localhost') ||
        origin.includes('127.0.0.1') ||
        origin.includes('0.0.0.0');

      if (!isLocal && !isLegacyAiStudioUrl(origin)) {
        return cleanWebsiteUrl(origin);
      }
    }
    if (
      fallbackPublicUrl &&
      !fallbackPublicUrl.includes('MY_APP_URL') &&
      !isLegacyAiStudioUrl(fallbackPublicUrl)
    ) {
      return cleanWebsiteUrl(fallbackPublicUrl);
    }
    return DEFAULT_PUBLISHED_URL;
  }, [fallbackPublicUrl]);

  const [baseUrl, setBaseUrl] = useState(() => {
    try {
      const saved = localStorage.getItem(QR_BASE_URL_STORAGE_KEY);
      if (saved && saved.startsWith('https://') && !isLegacyAiStudioUrl(saved)) {
        return cleanWebsiteUrl(saved);
      }
    } catch {
      // Ignore storage errors
    }
    return defaultOrigin;
  });
  const [hasManualEdit, setHasManualEdit] = useState(false);
  const [qrMode, setQrMode] = useState<'menu' | 'table'>('menu');
  const [tableInput, setTableInput] = useState('1');
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [copied, setCopied] = useState(false);
  const [linkStatus, setLinkStatus] = useState<LinkStatusState>({ state: 'idle' });

  useEffect(() => {
    if (!hasManualEdit && defaultOrigin) {
      try {
        const saved = localStorage.getItem(QR_BASE_URL_STORAGE_KEY);
        if (!saved || isLegacyAiStudioUrl(saved)) {
          setBaseUrl(defaultOrigin);
        }
      } catch {
        setBaseUrl(defaultOrigin);
      }
    }
  }, [defaultOrigin, hasManualEdit]);

  const finalUrl = useMemo(() => {
    const trimmed = cleanWebsiteUrl(baseUrl).split('?')[0].replace(/\/+$/, '');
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

  // Verify whether the encoded QR link is live
  useEffect(() => {
    if (!open || !finalUrl) return;
    let cancelled = false;

    try {
      const targetOrigin = new URL(finalUrl).origin;
      if (typeof window !== 'undefined' && window.location.origin === targetOrigin) {
        setLinkStatus({ state: 'live' });
        return;
      }
    } catch {
      setLinkStatus({ state: 'unverified' });
      return;
    }

    setLinkStatus({ state: 'checking' });

    const timer = window.setTimeout(() => {
      fetch(`/api/public-url-status?url=${encodeURIComponent(finalUrl)}`)
        .then(async (res) => {
          const contentType = res.headers.get('content-type') ?? '';
          if (!res.ok || !contentType.includes('application/json')) return null;
          return res.json();
        })
        .then((data) => {
          if (cancelled) return;
          if (!data) {
            setLinkStatus({ state: 'unverified' });
            return;
          }
          if (data.status === 'live') setLinkStatus({ state: 'live' });
          else if (data.status === 'not_published') setLinkStatus({ state: 'not_published' });
          else if (data.status === 'auth_required') setLinkStatus({ state: 'auth_required' });
          else setLinkStatus({ state: 'unverified' });
        })
        .catch(() => {
          if (!cancelled) setLinkStatus({ state: 'unverified' });
        });
    }, 250);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [open, finalUrl]);

  const handleBaseUrlChange = (value: string) => {
    setHasManualEdit(true);
    setBaseUrl(value);
    try {
      const cleaned = cleanWebsiteUrl(value);
      if (cleaned) localStorage.setItem(QR_BASE_URL_STORAGE_KEY, cleaned);
    } catch {
      // Ignore storage errors
    }
  };

  const handleResetUrl = () => {
    setHasManualEdit(false);
    setBaseUrl(defaultOrigin);
    try {
      localStorage.removeItem(QR_BASE_URL_STORAGE_KEY);
    } catch {
      // Ignore storage errors
    }
  };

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
              {/* Live Public URL Status */}
              {linkStatus.state === 'checking' && (
                <div className="p-3 rounded-xl bg-white border border-[#243D30]/12 flex items-center gap-2 text-xs text-[#765C48] no-print">
                  <Loader2 className="w-4 h-4 animate-spin shrink-0" />
                  <span>Verifying your public website QR link...</span>
                </div>
              )}

              {linkStatus.state === 'live' && (
                <div className="p-3 rounded-xl bg-[#2D6A4F]/10 border border-[#2D6A4F]/25 flex items-center gap-2.5 text-xs text-[#2D6A4F] no-print">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>
                    <strong>Live &amp; Scannable:</strong> Scanning this QR code opens your food
                    menu directly on any phone.
                  </span>
                </div>
              )}

              {(linkStatus.state === 'not_published' || linkStatus.state === 'auth_required') && (
                <div className="p-3.5 rounded-xl bg-[#C4A46B]/20 border border-[#C4A46B]/55 text-xs text-[#243D30] space-y-2 no-print">
                  <div className="flex items-start gap-2">
                    <AlertTriangle className="w-4 h-4 text-[#8C5318] shrink-0 mt-0.5" />
                    <div>
                      <strong className="block text-[#243D30]">
                        {linkStatus.state === 'not_published'
                          ? 'Target URL returned 404 Not Found'
                          : 'Target URL requires sign-in'}
                      </strong>
                      <p className="mt-1 text-[#765C48] leading-relaxed">
                        Verify the public website address below (for example{' '}
                        <code className="font-mono">{DEFAULT_PUBLISHED_URL}</code>) so any phone
                        camera opens the menu directly.
                      </p>
                    </div>
                  </div>
                  {onSimulateQrScan && (
                    <button
                      type="button"
                      onClick={() => {
                        onSimulateQrScan(qrMode === 'table' ? tableInput.trim() : undefined);
                        onClose();
                      }}
                      className="w-full py-2 px-3 rounded-lg bg-[#243D30] text-[#F8F5EC] font-semibold inline-flex items-center justify-center gap-1.5 hover:bg-[#182A21] cursor-pointer"
                    >
                      <Smartphone className="w-3.5 h-3.5" />
                      <span>Preview QR Landing Here Now</span>
                    </button>
                  )}
                </div>
              )}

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
                    Public Website Base URL
                  </label>
                  <button
                    type="button"
                    onClick={handleResetUrl}
                    className="inline-flex items-center gap-1 text-[11px] text-[#765C48] hover:text-[#243D30] cursor-pointer"
                  >
                    <RotateCcw className="w-3 h-3" />
                    <span>Reset to Netlify site</span>
                  </button>
                </div>
                <input
                  id="qr-url-input"
                  type="url"
                  value={baseUrl}
                  onChange={(e) => handleBaseUrlChange(e.target.value)}
                  placeholder={DEFAULT_PUBLISHED_URL}
                  className="w-full rounded-lg bg-white border border-[#243D30]/20 px-3 py-2 text-xs font-mono focus:outline-none focus:border-[#243D30]"
                />
                <p className="text-[11px] text-[#765C48] leading-snug">
                  Linked to your live Netlify website (<code className="font-mono">?view=menu</code>
                  ) so scanning opens the menu directly on any device.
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
