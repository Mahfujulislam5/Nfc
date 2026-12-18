import { useEffect, useMemo, useState } from 'react';
import {
  Phone,
  Mail,
  Globe,
  UserPlus,
  Share2,
  QrCode,
  ArrowUpRight,
  Lock,
  MapPin,
  Copy,
  Check,
  Wifi,
} from 'lucide-react';
import {
  ProfileConfig,
  loadProfileConfig,
  saveProfileConfig,
  resetProfileConfig,
  normalizeUrl,
  formatPhoneForHref,
  formatDisplayHost,
} from './config/profileConfig';
import { generateQrData } from './utils/qrGenerator';
import { buildDirectVCardUrl } from './utils/vcard';
import { CircuitBackdrop } from './components/CircuitBackdrop';
import { SocialIcon } from './components/SocialIcon';
import { QrModal } from './components/QrModal';
import { AdminEditModal } from './components/AdminEditModal';

function getInitials(name: string): string {
  return name
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .map((part) => part[0])
    .join('')
    .slice(0, 2)
    .toUpperCase() || 'MI';
}

export default function App() {
  const [config, setConfig] = useState<ProfileConfig>(() => loadProfileConfig());
  const [qrOpen, setQrOpen] = useState(false);
  const [qrMode, setQrMode] = useState<'url' | 'contact'>('url');
  const [editOpen, setEditOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [imgFailed, setImgFailed] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  useEffect(() => {
    document.title = `${config.name} — Digital NFC Card`;
  }, [config.name]);

  useEffect(() => {
    setImgFailed(false);
  }, [config.photoUrl]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setQrOpen(false);
        setEditOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const notify = (message: string) => {
    setToast(message);
  };

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 2400);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const primaryHref = normalizeUrl(config.primaryUrl);
  const displayHost = formatDisplayHost(primaryHref);
  const primaryPhone = config.phones[0]?.value || '';
  const primaryEmail = config.emails[0]?.value || '';
  const phoneHref = formatPhoneForHref(primaryPhone);
  const directContactUrl = useMemo(() => buildDirectVCardUrl(config), [config]);

  const activeSocials = useMemo(
    () => config.socials.filter((item) => item.enabled && item.url.trim().length > 0),
    [config.socials]
  );

  const miniQr = useMemo(() => {
    try {
      return generateQrData(primaryHref, 2);
    } catch {
      return generateQrData('https://raju.bro.bd/', 2);
    }
  }, [primaryHref]);

  const handleContactClick = () => {
    notify('Opening Contacts…');
  };

  const handleShare = async () => {
    const shareData = {
      title: `${config.name} — ${config.title}`,
      text: config.motto ? `${config.name} · ${config.motto}` : config.title,
      url: primaryHref,
    };

    if (navigator.share) {
      try {
        await navigator.share(shareData);
        return;
      } catch (err) {
        if ((err as DOMException)?.name === 'AbortError') return;
      }
    }

    try {
      await navigator.clipboard.writeText(primaryHref);
      notify('Profile link copied to clipboard');
    } catch {
      notify(displayHost);
    }
  };

  const handleCopyValue = async (id: string, value: string, label: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedId(id);
      notify(`${label} copied`);
      window.setTimeout(() => setCopiedId((prev) => (prev === id ? null : prev)), 1800);
    } catch {
      notify(value);
    }
  };

  const handleSaveConfig = (next: ProfileConfig) => {
    saveProfileConfig(next);
    setConfig(next);
    notify('Profile changes saved');
  };

  const handleResetConfig = () => {
    const restored = resetProfileConfig();
    setConfig(restored);
    notify('Restored default profile');
  };

  return (
    <div className="relative min-h-dvh w-full overflow-x-hidden text-[#e8f4f8]">
      <CircuitBackdrop />

      <div className="relative z-10 mx-auto flex min-h-dvh w-full max-w-5xl flex-col justify-center px-4 py-7 sm:px-6 sm:py-10 lg:px-8 lg:py-12">
        {/* Main Responsive Two-Column NFC Card Canvas */}
        <main className="grid grid-cols-1 gap-5 lg:grid-cols-12 lg:items-stretch lg:gap-6">
          {/* Left Panel: Portrait, Identity, Core Pillars, Quote & Multiple Contacts */}
          <section className="glass-panel overflow-hidden flex flex-col justify-between rounded-3xl p-6 sm:p-8 lg:col-span-6 lg:p-9">
            {/* Subtle ambient vertical cyan scan glint */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 top-0 h-28 bg-gradient-to-b from-transparent via-[#00e5ff]/[0.05] to-transparent animate-panel-scan"
            />
            <div className="relative z-10">
              {/* Quiet card header indicator */}
              <div className="flex items-center justify-between text-xs text-slate-400">
                <span className="inline-flex items-center gap-2 font-medium tracking-wide text-slate-300/85">
                  <span className="relative flex h-4 w-4 items-center justify-center" aria-hidden="true">
                    <span className="animate-nfc-ripple absolute inset-0 rounded-full border border-[#00e5ff]/55" />
                    <span className="animate-nfc-ripple-delay absolute inset-0 rounded-full border border-[#00e5ff]/35" />
                    <Wifi className="relative h-3.5 w-3.5 rotate-90 text-[#00e5ff]" />
                  </span>
                  Digital NFC Card
                </span>
                {config.location && (
                  <span className="inline-flex items-center gap-1 text-slate-400">
                    <MapPin className="h-3.5 w-3.5 text-slate-500" />
                    {config.location}
                  </span>
                )}
              </div>

              {/* Portrait + Dual Orbital Tech Reticle */}
              <div className="mt-7 flex flex-col items-center text-center">
                <div className="relative flex h-40 w-40 items-center justify-center sm:h-44 sm:w-44">
                  <svg
                    aria-hidden="true"
                    viewBox="0 0 180 180"
                    className="pointer-events-none absolute inset-0 h-full w-full animate-orbit-slow"
                    fill="none"
                  >
                    <circle
                      cx="90"
                      cy="90"
                      r="86"
                      stroke="rgba(0, 229, 255, 0.28)"
                      strokeWidth="1"
                      strokeDasharray="24 14 6 14 48 16"
                    />
                    <circle cx="90" cy="4" r="2.2" fill="#67f0ff" />
                  </svg>
                  <svg
                    aria-hidden="true"
                    viewBox="0 0 180 180"
                    className="pointer-events-none absolute inset-2 h-[calc(100%-16px)] w-[calc(100%-16px)] animate-orbit-reverse"
                    fill="none"
                  >
                    <circle
                      cx="90"
                      cy="90"
                      r="84"
                      stroke="rgba(103, 240, 255, 0.2)"
                      strokeWidth="1"
                      strokeDasharray="40 60 12 68"
                    />
                  </svg>

                  <div className="portrait-ring relative h-32 w-32 overflow-hidden rounded-full bg-[#0b1926] sm:h-36 sm:w-36">
                    {!imgFailed && config.photoUrl ? (
                      <img
                        src={config.photoUrl}
                        alt={config.name}
                        referrerPolicy="no-referrer"
                        onError={() => setImgFailed(true)}
                        className="h-full w-full object-cover object-top"
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-[#0e2234] to-[#06101a] font-display text-3xl font-bold text-[#67f0ff]">
                        {getInitials(config.name)}
                      </div>
                    )}
                  </div>
                </div>

                <h1 className="mt-5 font-display text-[clamp(1.75rem,3.4vw,2.35rem)] font-extrabold leading-[1.12] tracking-[-0.025em] text-white">
                  {config.name}
                </h1>

                {config.title && (
                  <p className="mt-1.5 text-[15px] font-semibold tracking-[0.01em] text-[#67f0ff]">
                    {config.title}
                  </p>
                )}

                {config.motto && (
                  <p className="mt-3 text-sm font-medium text-[#cfe4ee]">
                    {config.motto}
                  </p>
                )}
              </div>

              {/* Core Pillars — Clean unboxed typographic metadata */}
              {config.pillars.length > 0 && (
                <div
                  className="mt-6 border-t border-white/8 pt-5 text-center"
                  aria-label="Core pillars"
                >
                  <p className="flex flex-wrap items-center justify-center gap-x-2.5 gap-y-1.5 text-[13px] font-medium leading-relaxed text-slate-300">
                    {config.pillars.map((pillar, idx) => (
                      <span key={`${pillar}-${idx}`} className="inline-flex items-center gap-2.5">
                        {idx > 0 && (
                          <span aria-hidden="true" className="text-[#00e5ff]/55">
                            ·
                          </span>
                        )}
                        <span className="whitespace-nowrap">{pillar}</span>
                      </span>
                    ))}
                  </p>
                </div>
              )}

              {/* Reflection Quote */}
              {config.quote && (
                <blockquote className="mx-auto mt-6 max-w-md border-t border-white/8 pt-5 text-center text-[13.5px] italic leading-relaxed text-slate-300/90">
                  “{config.quote}”
                </blockquote>
              )}
            </div>

            {/* Multiple Phone Numbers & Multiple Emails */}
            <div className="relative z-10 mt-7 border-t border-white/8 pt-5 space-y-2">
              {config.phones.map((ph) => (
                <div
                  key={ph.id}
                  className="glass-surface-subtle flex min-h-[46px] items-center justify-between gap-2 rounded-xl px-3.5 py-2 transition-colors hover:border-[#00e5ff]/35"
                >
                  <a
                    href={formatPhoneForHref(ph.value)}
                    className="flex min-w-0 flex-1 items-center gap-2.5 text-left"
                  >
                    <Phone className="h-3.5 w-3.5 shrink-0 text-[#00e5ff]" />
                    <div className="min-w-0">
                      <span className="block text-[11px] text-slate-400">{ph.label || 'Phone'}</span>
                      <span className="block truncate font-mono text-xs font-medium text-[#e8f4f8] tabular-nums">
                        {ph.value}
                      </span>
                    </div>
                  </a>
                  <button
                    type="button"
                    onClick={() => void handleCopyValue(ph.id, ph.value, ph.label || 'Phone number')}
                    aria-label={`Copy ${ph.value}`}
                    className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-white/10 hover:text-[#67f0ff] cursor-pointer"
                  >
                    {copiedId === ph.id ? (
                      <Check className="h-3.5 w-3.5 text-[#00e5ff]" />
                    ) : (
                      <Copy className="h-3.5 w-3.5" />
                    )}
                  </button>
                </div>
              ))}

              {config.emails.map((em) => (
                <div
                  key={em.id}
                  className="glass-surface-subtle flex min-h-[46px] items-center justify-between gap-2 rounded-xl px-3.5 py-2 transition-colors hover:border-[#00e5ff]/35"
                >
                  <a
                    href={`mailto:${em.value}`}
                    className="flex min-w-0 flex-1 items-center gap-2.5 text-left"
                  >
                    <Mail className="h-3.5 w-3.5 shrink-0 text-[#00e5ff]" />
                    <div className="min-w-0">
                      <span className="block text-[11px] text-slate-400">{em.label || 'Email'}</span>
                      <span className="block truncate text-xs font-medium text-[#e8f4f8]">
                        {em.value}
                      </span>
                    </div>
                  </a>
                  <button
                    type="button"
                    onClick={() => void handleCopyValue(em.id, em.value, em.label || 'Email')}
                    aria-label={`Copy ${em.value}`}
                    className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-white/10 hover:text-[#67f0ff] cursor-pointer"
                  >
                    {copiedId === em.id ? (
                      <Check className="h-3.5 w-3.5 text-[#00e5ff]" />
                    ) : (
                      <Copy className="h-3.5 w-3.5" />
                    )}
                  </button>
                </div>
              ))}
            </div>
          </section>

          {/* Right Panel: Primary Actions, QR Code & Social Links */}
          <section className="glass-panel flex flex-col justify-between rounded-3xl p-6 sm:p-8 lg:col-span-6 lg:p-9">
            <div>
              {/* Primary Action CTA: direct inline vCard link opens native phone Contacts screen */}
              <a
                href={directContactUrl}
                onClick={handleContactClick}
                className="cyan-cta flex min-h-[50px] w-full items-center justify-center gap-2.5 rounded-2xl px-5 py-3 text-sm font-bold tracking-[0.01em] transition-all duration-150 active:scale-[0.98] whitespace-nowrap cursor-pointer"
              >
                <UserPlus className="h-[18px] w-[18px]" />
                Save to Contacts
              </a>

              {/* Prominent Quick Action Grid */}
              <div className="mt-3 grid grid-cols-2 gap-2.5">
                <a
                  href={phoneHref}
                  className="glass-surface-subtle flex min-h-[48px] items-center justify-center gap-2 rounded-xl px-3 py-2.5 text-[13px] font-semibold text-[#e8f4f8] transition-all duration-150 hover:border-[#00e5ff]/40 hover:bg-[#00e5ff]/10 hover:text-white active:scale-[0.98] whitespace-nowrap"
                >
                  <Phone className="h-4 w-4 text-[#00e5ff]" />
                  Call Now
                </a>

                <a
                  href={`mailto:${primaryEmail}`}
                  className="glass-surface-subtle flex min-h-[48px] items-center justify-center gap-2 rounded-xl px-3 py-2.5 text-[13px] font-semibold text-[#e8f4f8] transition-all duration-150 hover:border-[#00e5ff]/40 hover:bg-[#00e5ff]/10 hover:text-white active:scale-[0.98] whitespace-nowrap"
                >
                  <Mail className="h-4 w-4 text-[#00e5ff]" />
                  Email
                </a>

                <a
                  href={primaryHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="glass-surface-subtle flex min-h-[48px] items-center justify-center gap-2 rounded-xl px-3 py-2.5 text-[13px] font-semibold text-[#e8f4f8] transition-all duration-150 hover:border-[#00e5ff]/40 hover:bg-[#00e5ff]/10 hover:text-white active:scale-[0.98] whitespace-nowrap"
                >
                  <Globe className="h-4 w-4 text-[#00e5ff]" />
                  Visit Profile
                </a>

                <button
                  type="button"
                  onClick={() => void handleShare()}
                  className="glass-surface-subtle flex min-h-[48px] items-center justify-center gap-2 rounded-xl px-3 py-2.5 text-[13px] font-semibold text-[#e8f4f8] transition-all duration-150 hover:border-[#00e5ff]/40 hover:bg-[#00e5ff]/10 hover:text-white active:scale-[0.98] whitespace-nowrap cursor-pointer"
                >
                  <Share2 className="h-4 w-4 text-[#00e5ff]" />
                  Share Link
                </button>
              </div>

              {/* Dynamic SVG QR Preview Trigger */}
              <button
                type="button"
                onClick={() => {
                  setQrMode('url');
                  setQrOpen(true);
                }}
                className="group mt-4 flex w-full items-center gap-4 rounded-2xl border border-[#00e5ff]/18 bg-[#07131f]/75 p-3 text-left transition-all duration-150 hover:border-[#00e5ff]/45 hover:bg-[#091a2a]/90 active:scale-[0.99] cursor-pointer"
              >
                <div className="h-[68px] w-[68px] shrink-0 overflow-hidden rounded-xl bg-white p-1.5 shadow-[0_0_24px_-8px_rgba(0,229,255,0.4)]">
                  <svg
                    viewBox={`0 0 ${miniQr.viewBox} ${miniQr.viewBox}`}
                    className="h-full w-full"
                    shapeRendering="crispEdges"
                    aria-hidden="true"
                  >
                    <rect width={miniQr.viewBox} height={miniQr.viewBox} fill="#ffffff" />
                    <path d={miniQr.path} fill="#050b12" />
                  </svg>
                </div>

                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5 text-sm font-semibold text-white">
                    <QrCode className="h-4 w-4 text-[#00e5ff]" />
                    Dynamic QR Code
                  </div>
                  <p className="mt-0.5 truncate font-mono text-xs text-[#67f0ff]">
                    {displayHost}
                  </p>
                  <p className="mt-1 text-[11px] text-slate-400">
                    Tap to enlarge or download SVG / PNG
                  </p>
                </div>

                <ArrowUpRight className="mr-1 h-4 w-4 shrink-0 text-slate-400 transition-transform duration-150 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-[#00e5ff]" />
              </button>

              {/* Social Links Hub */}
              {activeSocials.length > 0 && (
                <div className="mt-5 space-y-2">
                  <h2 className="px-0.5 text-xs font-medium text-slate-400">
                    Connect Across Platforms
                  </h2>
                  <div className="space-y-2">
                    {activeSocials.map((soc) => (
                      <a
                        key={soc.id}
                        href={normalizeUrl(soc.url)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="group flex min-h-[54px] items-center justify-between gap-3 rounded-xl border border-sky-200/10 bg-[#07131f]/55 px-3.5 py-2.5 transition-all duration-150 hover:border-[#00e5ff]/35 hover:bg-[#0c2033]/80 active:scale-[0.99]"
                      >
                        <div className="flex min-w-0 items-center gap-3">
                          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#00e5ff]/18 bg-[#00e5ff]/8 text-[#67f0ff] transition-colors group-hover:bg-[#00e5ff]/16 group-hover:text-[#00e5ff]">
                            <SocialIcon platform={soc.platform} className="h-[17px] w-[17px]" />
                          </span>
                          <div className="min-w-0">
                            <span className="block truncate text-[13.5px] font-semibold text-[#e8f4f8]">
                              {soc.label}
                            </span>
                            {soc.handle && (
                              <span className="block truncate text-xs text-slate-400">
                                {soc.handle}
                              </span>
                            )}
                          </div>
                        </div>
                        <ArrowUpRight className="h-4 w-4 shrink-0 text-slate-500 transition-transform duration-150 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-[#00e5ff]" />
                      </a>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </section>
        </main>

        {/* Clean Footer with Subtle PIN-Gated Edit Profile Trigger */}
        <footer className="mt-7 flex flex-col items-center justify-between gap-3 px-2 text-center text-xs text-slate-400 sm:flex-row sm:text-left">
          <div className="flex flex-wrap items-center justify-center gap-x-2.5 gap-y-1 sm:justify-start">
            {config.footerTagline && (
              <span className="font-medium text-slate-300/90">{config.footerTagline}</span>
            )}
            {config.footerTagline && config.footerCredit && (
              <span aria-hidden="true" className="text-[#00e5ff]/45">
                |
              </span>
            )}
            {config.footerCredit && <span>{config.footerCredit}</span>}
          </div>

          <button
            type="button"
            onClick={() => setEditOpen(true)}
            aria-label="Edit Profile (PIN protected)"
            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-transparent px-3 py-1.5 text-[11px] font-medium text-slate-400/70 transition-colors hover:border-[#00e5ff]/25 hover:bg-[#00e5ff]/8 hover:text-[#67f0ff] whitespace-nowrap cursor-pointer"
          >
            <Lock className="h-3 w-3" />
            Edit Profile
          </button>
        </footer>
      </div>

      {/* Dynamic QR Code Modal */}
      <QrModal
        open={qrOpen}
        initialMode={qrMode}
        onClose={() => setQrOpen(false)}
        config={config}
        onNotify={notify}
      />

      {/* Subtle PIN-Protected Admin Edit Slide-Over */}
      <AdminEditModal
        open={editOpen}
        onClose={() => setEditOpen(false)}
        config={config}
        onSave={handleSaveConfig}
        onReset={handleResetConfig}
        onNotify={notify}
      />

      {/* Subtle Floating Toast Feedback */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="pointer-events-none fixed bottom-6 left-1/2 z-50 -translate-x-1/2 rounded-full border border-[#00e5ff]/35 bg-[#081928]/95 px-4 py-2.5 text-xs font-semibold text-[#e8f4f8] shadow-[0_14px_36px_-10px_rgba(0,0,0,0.85)] backdrop-blur-md animate-fade-up whitespace-nowrap"
        >
          {toast}
        </div>
      )}
    </div>
  );
}
