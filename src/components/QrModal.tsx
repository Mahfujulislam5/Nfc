import { useEffect, useMemo, useState } from 'react';
import { X, Copy, Check, Download, ExternalLink, UserPlus } from 'lucide-react';
import { generateQrData, downloadQrSvg, downloadQrPng } from '../utils/qrGenerator';
import { ProfileConfig, normalizeUrl, formatDisplayHost } from '../config/profileConfig';
import { buildCompactVCardForQr, buildDirectVCardUrl } from '../utils/vcard';

interface QrModalProps {
  open: boolean;
  initialMode?: 'url' | 'contact';
  onClose: () => void;
  config: ProfileConfig;
  onNotify: (msg: string) => void;
}

export function QrModal({
  open,
  initialMode = 'url',
  onClose,
  config,
  onNotify,
}: QrModalProps) {
  const [mode, setMode] = useState<'url' | 'contact'>(initialMode);
  const [copied, setCopied] = useState(false);
  const [exportingPng, setExportingPng] = useState(false);

  useEffect(() => {
    if (open) {
      setMode(initialMode);
    }
  }, [open, initialMode]);

  const normalized = normalizeUrl(config.primaryUrl);
  const compactVCard = useMemo(() => buildCompactVCardForQr(config), [config]);
  const directContactUrl = useMemo(() => buildDirectVCardUrl(config), [config]);
  const qrPayload = mode === 'contact' ? compactVCard : normalized;

  const qr = useMemo(() => {
    try {
      return generateQrData(qrPayload, 3);
    } catch {
      return generateQrData(normalized, 3);
    }
  }, [qrPayload, normalized]);

  if (!open) return null;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(normalized);
      setCopied(true);
      onNotify('Link copied to clipboard');
      setTimeout(() => setCopied(false), 1800);
    } catch {
      onNotify('Could not copy link');
    }
  };

  const handleDownloadSvg = () => {
    const slug = config.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'profile';
    const suffix = mode === 'contact' ? 'contact-qr' : 'link-qr';
    downloadQrSvg(qrPayload, `${slug}-${suffix}.svg`);
    onNotify('QR code SVG downloaded');
  };

  const handleDownloadPng = async () => {
    try {
      setExportingPng(true);
      const slug = config.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'profile';
      const suffix = mode === 'contact' ? 'contact-qr' : 'link-qr';
      await downloadQrPng(qrPayload, `${slug}-${suffix}.png`, 1024);
      onNotify('QR code PNG downloaded');
    } catch {
      onNotify('Could not export PNG');
    } finally {
      setExportingPng(false);
    }
  };

  const handleDirectSaveClick = () => {
    onNotify('Opening Contacts…');
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-md animate-fade-up"
      role="dialog"
      aria-modal="true"
      aria-labelledby="qr-modal-title"
      onClick={onClose}
    >
      <div
        className="glass-panel relative w-full max-w-sm rounded-3xl p-6 text-center"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Close QR code modal"
          className="absolute right-4 top-4 flex h-10 w-10 items-center justify-center rounded-xl text-slate-400 transition-colors hover:bg-white/10 hover:text-white cursor-pointer"
        >
          <X className="h-5 w-5" />
        </button>

        <h2 id="qr-modal-title" className="font-display text-lg font-bold tracking-tight text-white">
          {mode === 'contact' ? 'Scan to Add Contact' : 'Scan to Connect'}
        </h2>
        <p className="mt-1 text-xs text-slate-400">
          {config.name} · {config.title}
        </p>

        {/* Segmented Mode Switcher: Website Link | Save to Contacts */}
        <div className="mt-4 grid grid-cols-2 gap-1 rounded-xl bg-[#071421]/90 p-1 border border-white/8">
          <button
            type="button"
            onClick={() => setMode('url')}
            className={`min-h-[36px] rounded-lg px-2 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
              mode === 'url'
                ? 'bg-[#00e5ff]/20 text-[#67f0ff]'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            Website Link
          </button>
          <button
            type="button"
            onClick={() => setMode('contact')}
            className={`min-h-[36px] rounded-lg px-2 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
              mode === 'contact'
                ? 'bg-[#00e5ff]/20 text-[#67f0ff]'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            Save to Contacts
          </button>
        </div>

        {/* Crisp white quiet-zone container for instant phone camera scanning */}
        <div className="mx-auto mt-5 inline-flex items-center justify-center rounded-2xl bg-white p-4 shadow-[0_0_40px_-10px_rgba(0,229,255,0.45)]">
          <svg
            viewBox={`0 0 ${qr.viewBox} ${qr.viewBox}`}
            className="h-52 w-52 sm:h-56 sm:w-56"
            shapeRendering="crispEdges"
            role="img"
            aria-label={mode === 'contact' ? `vCard QR code for ${config.name}` : `QR code linking to ${normalized}`}
          >
            <rect width={qr.viewBox} height={qr.viewBox} fill="#ffffff" />
            <path d={qr.path} fill="#050b12" />
          </svg>
        </div>

        {mode === 'url' ? (
          <div className="mt-5 flex items-center justify-between gap-2 rounded-xl glass-surface-subtle px-3 py-2.5 text-left">
            <span className="truncate font-mono text-xs text-[#67f0ff]">
              {formatDisplayHost(normalized)}
            </span>
            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={handleCopy}
                aria-label="Copy link"
                className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-300 transition-colors hover:bg-white/10 hover:text-[#00e5ff] cursor-pointer"
              >
                {copied ? <Check className="h-4 w-4 text-[#00e5ff]" /> : <Copy className="h-4 w-4" />}
              </button>
              <a
                href={normalized}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Open destination link"
                className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-300 transition-colors hover:bg-white/10 hover:text-[#00e5ff]"
              >
                <ExternalLink className="h-4 w-4" />
              </a>
            </div>
          </div>
        ) : (
          <div className="mt-4 space-y-2.5">
            <p className="text-[11.5px] text-slate-300 leading-relaxed">
              Scan with any phone camera to open the native <strong>Add to Contacts</strong> screen directly.
            </p>
            <a
              href={directContactUrl}
              onClick={handleDirectSaveClick}
              className="cyan-cta flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl px-4 text-xs font-bold whitespace-nowrap cursor-pointer"
            >
              <UserPlus className="h-4 w-4" />
              Open in Phone Contacts
            </a>
          </div>
        )}

        <div className="mt-3 grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={handleDownloadSvg}
            className="flex min-h-[42px] items-center justify-center gap-2 rounded-xl border border-[#00e5ff]/25 bg-[#00e5ff]/10 px-3 py-2 text-xs font-semibold text-[#67f0ff] transition-colors hover:bg-[#00e5ff]/20 whitespace-nowrap cursor-pointer"
          >
            <Download className="h-4 w-4" />
            Save SVG
          </button>
          <button
            type="button"
            disabled={exportingPng}
            onClick={handleDownloadPng}
            className="flex min-h-[42px] items-center justify-center gap-2 rounded-xl border border-white/14 bg-white/8 px-3 py-2 text-xs font-semibold text-white transition-colors hover:bg-white/14 whitespace-nowrap cursor-pointer disabled:opacity-60"
          >
            <Download className="h-4 w-4" />
            {exportingPng ? 'Saving…' : 'Save PNG'}
          </button>
        </div>
      </div>
    </div>
  );
}
