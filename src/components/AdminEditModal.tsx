import { useEffect, useRef, useState, ChangeEvent } from 'react';
import {
  X,
  Lock,
  Upload,
  Plus,
  Trash2,
  Save,
  Download,
  FileJson,
  FileCode2,
  RotateCcw,
  Eye,
  EyeOff,
  Image as ImageIcon,
  ShieldCheck,
  Phone,
  Mail,
} from 'lucide-react';
import {
  ProfileConfig,
  SocialLink,
  SocialPlatform,
  DEFAULT_PORTRAIT_PATH,
  readAndCompressImage,
  sanitizeConfig,
} from '../config/profileConfig';
import {
  hashPinEncrypted,
  verifyEncryptedPin,
} from '../utils/pinCrypto';
import { SOCIAL_PLATFORM_OPTIONS } from './SocialIcon';
import { downloadStandaloneHtml } from '../utils/singleFileExport';

interface AdminEditModalProps {
  open: boolean;
  onClose: () => void;
  config: ProfileConfig;
  onSave: (next: ProfileConfig) => void;
  onReset: () => void;
  onNotify: (msg: string) => void;
}

export function AdminEditModal({
  open,
  onClose,
  config,
  onSave,
  onReset,
  onNotify,
}: AdminEditModalProps) {
  const [unlocked, setUnlocked] = useState(false);
  const [pinEntry, setPinEntry] = useState('');
  const [pinError, setPinError] = useState('');
  const [verifyingPin, setVerifyingPin] = useState(false);
  const [shake, setShake] = useState(false);
  const [draft, setDraft] = useState<ProfileConfig>(() => structuredClone(config));
  const [newPillar, setNewPillar] = useState('');

  // Change PIN form state (verified against encrypted hash, never stores plaintext)
  const [currentPinInput, setCurrentPinInput] = useState('');
  const [newPin, setNewPin] = useState('');
  const [confirmNewPin, setConfirmNewPin] = useState('');
  const [pinChangeMsg, setPinChangeMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [updatingPin, setUpdatingPin] = useState(false);

  const [confirmReset, setConfirmReset] = useState(false);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [activeTab, setActiveTab] = useState<'profile' | 'links' | 'backup'>('profile');

  const fileInputRef = useRef<HTMLInputElement>(null);
  const importInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) {
      setUnlocked(false);
      setPinEntry('');
      setPinError('');
      setVerifyingPin(false);
      setConfirmReset(false);
      setCurrentPinInput('');
      setNewPin('');
      setConfirmNewPin('');
      setPinChangeMsg(null);
      setActiveTab('profile');
      setDraft(structuredClone(config));
    }
  }, [open, config]);

  if (!open) return null;

  const verifyPin = async (candidate?: string) => {
    const value = (candidate ?? pinEntry).trim();
    if (!value || verifyingPin) return;
    setVerifyingPin(true);
    const ok = await verifyEncryptedPin(value, config.pinSecurity);
    setVerifyingPin(false);

    if (ok) {
      setUnlocked(true);
      setPinError('');
    } else {
      setPinError('Incorrect PIN. Please try again.');
      setShake(true);
      setPinEntry('');
      setTimeout(() => setShake(false), 360);
    }
  };

  const handleDigitTap = (digit: string) => {
    if (pinEntry.length >= 8 || verifyingPin) return;
    const next = pinEntry + digit;
    setPinEntry(next);
    setPinError('');
  };

  const handleBackspace = () => {
    setPinEntry((prev) => prev.slice(0, -1));
    setPinError('');
  };

  const handlePhotoUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      setUploadingPhoto(true);
      const dataUrl = await readAndCompressImage(file, 560, 0.86);
      setDraft((prev) => ({ ...prev, photoUrl: dataUrl }));
      onNotify('Portrait image loaded — tap Save Changes to apply');
    } catch {
      onNotify('Could not read image file');
    } finally {
      setUploadingPhoto(false);
      e.target.value = '';
    }
  };

  const handleAddPhone = () => {
    setDraft((prev) => ({
      ...prev,
      phones: [
        ...prev.phones,
        { id: `ph-${Date.now()}`, label: prev.phones.length === 0 ? 'Primary' : 'Work', value: '' },
      ],
    }));
  };

  const handleUpdatePhone = (id: string, field: 'label' | 'value', val: string) => {
    setDraft((prev) => ({
      ...prev,
      phones: prev.phones.map((p) => (p.id === id ? { ...p, [field]: val } : p)),
    }));
  };

  const handleRemovePhone = (id: string) => {
    setDraft((prev) => ({
      ...prev,
      phones: prev.phones.filter((p) => p.id !== id),
    }));
  };

  const handleAddEmail = () => {
    setDraft((prev) => ({
      ...prev,
      emails: [
        ...prev.emails,
        { id: `em-${Date.now()}`, label: prev.emails.length === 0 ? 'Primary' : 'Work', value: '' },
      ],
    }));
  };

  const handleUpdateEmail = (id: string, field: 'label' | 'value', val: string) => {
    setDraft((prev) => ({
      ...prev,
      emails: prev.emails.map((em) => (em.id === id ? { ...em, [field]: val } : em)),
    }));
  };

  const handleRemoveEmail = (id: string) => {
    setDraft((prev) => ({
      ...prev,
      emails: prev.emails.filter((em) => em.id !== id),
    }));
  };

  const handleAddPillar = () => {
    const cleaned = newPillar.trim();
    if (!cleaned) return;
    if (draft.pillars.some((p) => p.toLowerCase() === cleaned.toLowerCase())) {
      setNewPillar('');
      return;
    }
    setDraft((prev) => ({ ...prev, pillars: [...prev.pillars, cleaned] }));
    setNewPillar('');
  };

  const handleRemovePillar = (index: number) => {
    setDraft((prev) => ({
      ...prev,
      pillars: prev.pillars.filter((_, idx) => idx !== index),
    }));
  };

  const handleAddSocial = () => {
    const newItem: SocialLink = {
      id: `soc-${Date.now()}`,
      label: 'New Link',
      handle: '',
      url: 'https://',
      platform: 'link',
      enabled: true,
    };
    setDraft((prev) => ({ ...prev, socials: [...prev.socials, newItem] }));
  };

  const handleUpdateSocial = (id: string, patch: Partial<SocialLink>) => {
    setDraft((prev) => ({
      ...prev,
      socials: prev.socials.map((s) => (s.id === id ? { ...s, ...patch } : s)),
    }));
  };

  const handleRemoveSocial = (id: string) => {
    setDraft((prev) => ({
      ...prev,
      socials: prev.socials.filter((s) => s.id !== id),
    }));
  };

  const handleChangePin = async () => {
    setPinChangeMsg(null);
    const cur = currentPinInput.trim();
    const nxt = newPin.trim();
    const cnf = confirmNewPin.trim();

    if (!cur) {
      setPinChangeMsg({ type: 'err', text: 'Enter your current PIN first.' });
      return;
    }
    if (!/^\d{4,8}$/.test(nxt)) {
      setPinChangeMsg({ type: 'err', text: 'New PIN must be 4 to 8 digits.' });
      return;
    }
    if (nxt !== cnf) {
      setPinChangeMsg({ type: 'err', text: 'New PIN and confirmation do not match.' });
      return;
    }

    setUpdatingPin(true);
    const currentOk = await verifyEncryptedPin(cur, draft.pinSecurity);
    if (!currentOk) {
      setUpdatingPin(false);
      setPinChangeMsg({ type: 'err', text: 'Current PIN is incorrect.' });
      return;
    }

    const encrypted = await hashPinEncrypted(nxt);
    const nextConfig: ProfileConfig = sanitizeConfig({
      ...draft,
      pinSecurity: encrypted,
    });
    setDraft(nextConfig);
    onSave(nextConfig);
    setCurrentPinInput('');
    setNewPin('');
    setConfirmNewPin('');
    setUpdatingPin(false);
    setPinChangeMsg({ type: 'ok', text: 'PIN updated and saved encrypted.' });
    onNotify('PIN encrypted & updated');
  };

  const handleSave = () => {
    const nextConfig: ProfileConfig = sanitizeConfig(draft);
    try {
      onSave(nextConfig);
      onClose();
    } catch {
      onNotify('Storage full — try a smaller portrait image');
    }
  };

  const handleExportJson = () => {
    const payload = sanitizeConfig(draft);
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const slug = payload.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'profile';
    const a = document.createElement('a');
    a.href = url;
    a.download = `${slug}-nfc-backup.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    onNotify('JSON backup exported (PIN stays encrypted)');
  };

  const handleImportJson = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result || '{}'));
        const clean = sanitizeConfig(parsed);
        setDraft(clean);
        onSave(clean);
        onNotify('Backup imported and saved');
      } catch {
        onNotify('Invalid JSON backup file');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleDownloadSingleFile = () => {
    const payload = sanitizeConfig(draft);
    downloadStandaloneHtml(payload);
    onNotify('Standalone single-file HTML downloaded');
  };

  const handleConfirmReset = () => {
    onReset();
    onClose();
  };

  const inputClass =
    'w-full rounded-xl border border-sky-200/15 bg-[#0a1826]/90 px-3.5 py-2.5 text-sm text-[#e8f4f8] placeholder:text-slate-500 transition-colors focus:border-[#00e5ff] focus:outline-none focus:ring-2 focus:ring-[#00e5ff]/20';
  const labelClass = 'mb-1.5 block text-xs font-medium text-slate-300';

  return (
    <div
      className={`fixed inset-0 z-50 flex bg-black/75 backdrop-blur-md ${
        unlocked ? 'justify-end' : 'items-center justify-center p-4'
      }`}
      role="dialog"
      aria-modal="true"
      aria-label="Edit Profile"
      onClick={onClose}
    >
      {!unlocked ? (
        <div
          className={`glass-panel relative w-full max-w-xs rounded-3xl p-6 text-center animate-fade-up ${
            shake ? 'animate-shake' : ''
          }`}
          onClick={(e) => e.stopPropagation()}
        >
          <button
            type="button"
            onClick={onClose}
            aria-label="Close PIN prompt"
            className="absolute right-4 top-4 flex h-9 w-9 items-center justify-center rounded-xl text-slate-400 hover:bg-white/10 hover:text-white cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>

          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl border border-[#00e5ff]/25 bg-[#00e5ff]/10 text-[#00e5ff]">
            <Lock className="h-5 w-5" />
          </div>

          <h2 className="mt-4 font-display text-lg font-bold text-white">Edit Profile</h2>
          <p className="mt-1 text-xs text-slate-400">
            Encrypted PIN verification required
          </p>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              void verifyPin();
            }}
            className="mt-5"
          >
            <input
              type="password"
              inputMode="numeric"
              value={pinEntry}
              onChange={(e) => {
                setPinEntry(e.target.value.replace(/\D/g, '').slice(0, 8));
                setPinError('');
              }}
              placeholder="PIN"
              aria-label="Admin PIN"
              className="w-full rounded-xl border border-sky-200/15 bg-[#0a1826] py-3 text-center font-mono text-xl tracking-[0.45em] text-white placeholder:tracking-normal placeholder:text-sm placeholder:text-slate-500 focus:border-[#00e5ff] focus:outline-none focus:ring-2 focus:ring-[#00e5ff]/20"
            />
            {pinError && <p className="mt-2 text-xs text-rose-300">{pinError}</p>}

            {/* Touch-friendly numeric keypad */}
            <div className="mt-4 grid grid-cols-3 gap-2">
              {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((digit) => (
                <button
                  key={digit}
                  type="button"
                  onClick={() => handleDigitTap(digit)}
                  className="flex h-12 items-center justify-center rounded-xl border border-white/8 bg-white/4 font-mono text-base font-semibold text-slate-100 transition-colors hover:border-[#00e5ff]/35 hover:bg-[#00e5ff]/10 active:scale-95 cursor-pointer"
                >
                  {digit}
                </button>
              ))}
              <button
                type="button"
                onClick={() => setPinEntry('')}
                className="flex h-12 items-center justify-center rounded-xl border border-white/8 bg-white/4 text-xs font-medium text-slate-400 transition-colors hover:text-white cursor-pointer"
              >
                Clear
              </button>
              <button
                type="button"
                onClick={() => handleDigitTap('0')}
                className="flex h-12 items-center justify-center rounded-xl border border-white/8 bg-white/4 font-mono text-base font-semibold text-slate-100 transition-colors hover:border-[#00e5ff]/35 hover:bg-[#00e5ff]/10 active:scale-95 cursor-pointer"
              >
                0
              </button>
              <button
                type="button"
                onClick={handleBackspace}
                className="flex h-12 items-center justify-center rounded-xl border border-white/8 bg-white/4 text-xs font-medium text-slate-300 transition-colors hover:text-white cursor-pointer"
              >
                Del
              </button>
            </div>

            <button
              type="submit"
              disabled={verifyingPin}
              className="cyan-cta mt-4 flex min-h-[46px] w-full items-center justify-center rounded-xl text-sm font-bold cursor-pointer disabled:opacity-60"
            >
              {verifyingPin ? 'Verifying…' : 'Unlock Editor'}
            </button>
          </form>
        </div>
      ) : (
        /* Slide-over Admin Editor Drawer */
        <div
          className="animate-slide-in flex h-full w-full max-w-lg flex-col border-l border-[#00e5ff]/20 bg-[#06101a]/95 shadow-2xl backdrop-blur-2xl"
          onClick={(e) => e.stopPropagation()}
        >
          {/* Header */}
          <div className="flex items-center justify-between border-b border-white/8 px-5 py-4 shrink-0">
            <div>
              <h2 className="font-display text-base font-bold text-white">Edit NFC Profile</h2>
              <p className="text-xs text-slate-400">Saved locally with encrypted PIN hash</p>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close editor"
              className="flex h-10 w-10 items-center justify-center rounded-xl text-slate-400 transition-colors hover:bg-white/10 hover:text-white cursor-pointer"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          {/* Segmented Tabs */}
          <div className="border-b border-white/8 px-5 py-3 shrink-0">
            <div className="grid grid-cols-3 gap-1 rounded-xl bg-[#0b1927] p-1">
              {(
                [
                  { id: 'profile', label: 'Profile' },
                  { id: 'links', label: 'Links & Tags' },
                  { id: 'backup', label: 'PIN & Backup' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`min-h-[38px] rounded-lg px-2 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                    activeTab === tab.id
                      ? 'bg-[#00e5ff]/18 text-[#67f0ff]'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          {/* Scrollable Body */}
          <div className="flex-1 overflow-y-auto px-5 py-5 space-y-5">
            {activeTab === 'profile' && (
              <>
                {/* Portrait Photo */}
                <div className="glass-surface-subtle rounded-2xl p-4">
                  <span className={labelClass}>Portrait Photo</span>
                  <div className="mt-2 flex items-center gap-4">
                    <div className="h-16 w-16 shrink-0 overflow-hidden rounded-full border border-[#00e5ff]/40 bg-[#0d1e2e]">
                      {draft.photoUrl ? (
                        <img
                          src={draft.photoUrl}
                          alt="Portrait preview"
                          referrerPolicy="no-referrer"
                          className="h-full w-full object-cover object-top"
                        />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center text-slate-500">
                          <ImageIcon className="h-6 w-6" />
                        </div>
                      )}
                    </div>
                    <div className="flex flex-1 flex-wrap gap-2">
                      <button
                        type="button"
                        disabled={uploadingPhoto}
                        onClick={() => fileInputRef.current?.click()}
                        className="flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[#00e5ff]/30 bg-[#00e5ff]/10 px-3 text-xs font-semibold text-[#67f0ff] hover:bg-[#00e5ff]/20 whitespace-nowrap cursor-pointer"
                      >
                        <Upload className="h-3.5 w-3.5" />
                        {uploadingPhoto ? 'Loading…' : 'Upload Photo'}
                      </button>
                      <button
                        type="button"
                        onClick={() => setDraft((p) => ({ ...p, photoUrl: DEFAULT_PORTRAIT_PATH }))}
                        className="flex min-h-[38px] items-center gap-1.5 rounded-lg border border-white/10 bg-white/5 px-3 text-xs font-medium text-slate-300 hover:bg-white/10 whitespace-nowrap cursor-pointer"
                      >
                        Default
                      </button>
                      <input
                        ref={fileInputRef}
                        type="file"
                        accept="image/*"
                        onChange={handlePhotoUpload}
                        className="hidden"
                      />
                    </div>
                  </div>
                  <div className="mt-3">
                    <label htmlFor="ed-photo-url" className="mb-1 block text-[11px] text-slate-400">
                      Or paste an image URL
                    </label>
                    <input
                      id="ed-photo-url"
                      type="url"
                      value={draft.photoUrl.startsWith('data:') ? '' : draft.photoUrl}
                      onChange={(e) => setDraft((p) => ({ ...p, photoUrl: e.target.value }))}
                      placeholder={
                        draft.photoUrl.startsWith('data:')
                          ? 'Uploaded photo embedded (paste URL to replace)'
                          : 'https://example.com/photo.jpg'
                      }
                      className={inputClass}
                    />
                  </div>
                </div>

                {/* Identity Fields */}
                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label htmlFor="ed-name" className={labelClass}>Full Name</label>
                    <input
                      id="ed-name"
                      type="text"
                      value={draft.name}
                      onChange={(e) => setDraft((p) => ({ ...p, name: e.target.value }))}
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label htmlFor="ed-title" className={labelClass}>Title / Role</label>
                    <input
                      id="ed-title"
                      type="text"
                      value={draft.title}
                      onChange={(e) => setDraft((p) => ({ ...p, title: e.target.value }))}
                      className={inputClass}
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="ed-motto" className={labelClass}>Short Motto</label>
                  <input
                    id="ed-motto"
                    type="text"
                    value={draft.motto}
                    onChange={(e) => setDraft((p) => ({ ...p, motto: e.target.value }))}
                    placeholder="Dream big • Build better"
                    className={inputClass}
                  />
                </div>

                <div>
                  <label htmlFor="ed-quote" className={labelClass}>Reflection Quote</label>
                  <textarea
                    id="ed-quote"
                    rows={3}
                    value={draft.quote}
                    onChange={(e) => setDraft((p) => ({ ...p, quote: e.target.value }))}
                    className={inputClass}
                  />
                </div>

                {/* Multiple Phone Numbers */}
                <div className="border-t border-white/8 pt-4 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-white">
                      <Phone className="h-4 w-4 text-[#00e5ff]" />
                      Phone Numbers ({draft.phones.length})
                    </span>
                    <button
                      type="button"
                      onClick={handleAddPhone}
                      className="flex min-h-[34px] items-center gap-1 rounded-lg border border-[#00e5ff]/30 bg-[#00e5ff]/10 px-2.5 text-xs font-semibold text-[#67f0ff] hover:bg-[#00e5ff]/20 whitespace-nowrap cursor-pointer"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      Add Number
                    </button>
                  </div>

                  <div className="space-y-2">
                    {draft.phones.map((ph, idx) => (
                      <div key={ph.id} className="flex items-center gap-2">
                        <input
                          type="text"
                          value={ph.label}
                          aria-label={`Phone ${idx + 1} label`}
                          placeholder="Label"
                          onChange={(e) => handleUpdatePhone(ph.id, 'label', e.target.value)}
                          className="w-28 shrink-0 rounded-xl border border-sky-200/15 bg-[#0a1826]/90 px-2.5 py-2 text-xs text-slate-200 placeholder:text-slate-500 focus:border-[#00e5ff] focus:outline-none"
                        />
                        <input
                          type="tel"
                          value={ph.value}
                          aria-label={`Phone ${idx + 1} number`}
                          placeholder="01XXXXXXXXX"
                          onChange={(e) => handleUpdatePhone(ph.id, 'value', e.target.value)}
                          className="flex-1 rounded-xl border border-sky-200/15 bg-[#0a1826]/90 px-3 py-2 font-mono text-xs text-white placeholder:text-slate-500 focus:border-[#00e5ff] focus:outline-none"
                        />
                        {draft.phones.length > 1 && (
                          <button
                            type="button"
                            onClick={() => handleRemovePhone(ph.id)}
                            aria-label="Remove phone number"
                            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-slate-400 hover:bg-rose-500/15 hover:text-rose-300 cursor-pointer"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                </div>

                {/* Multiple Email Addresses */}
                <div className="border-t border-white/8 pt-4 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-white">
                      <Mail className="h-4 w-4 text-[#00e5ff]" />
                      Email Addresses ({draft.emails.length})
                    </span>
                    <button
                      type="button"
                      onClick={handleAddEmail}
                      className="flex min-h-[34px] items-center gap-1 rounded-lg border border-[#00e5ff]/30 bg-[#00e5ff]/10 px-2.5 text-xs font-semibold text-[#67f0ff] hover:bg-[#00e5ff]/20 whitespace-nowrap cursor-pointer"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      Add Email
                    </button>
                  </div>

                  <div className="space-y-2">
                    {draft.emails.map((em, idx) => (
                      <div key={em.id} className="flex items-center gap-2">
                        <input
                          type="text"
                          value={em.label}
                          aria-label={`Email ${idx + 1} label`}
                          placeholder="Label"
                          onChange={(e) => handleUpdateEmail(em.id, 'label', e.target.value)}
                          className="w-28 shrink-0 rounded-xl border border-sky-200/15 bg-[#0a1826]/90 px-2.5 py-2 text-xs text-slate-200 placeholder:text-slate-500 focus:border-[#00e5ff] focus:outline-none"
                        />
                        <input
                          type="email"
                          value={em.value}
                          aria-label={`Email ${idx + 1} address`}
                          placeholder="name@domain.com"
                          onChange={(e) => handleUpdateEmail(em.id, 'value', e.target.value)}
                          className="flex-1 rounded-xl border border-sky-200/15 bg-[#0a1826]/90 px-3 py-2 text-xs text-white placeholder:text-slate-500 focus:border-[#00e5ff] focus:outline-none"
                        />
                        {draft.emails.length > 1 && (
                          <button
                            type="button"
                            onClick={() => handleRemoveEmail(em.id)}
                            aria-label="Remove email"
                            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-slate-400 hover:bg-rose-500/15 hover:text-rose-300 cursor-pointer"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                </div>

                {/* Primary URL & Location */}
                <div className="border-t border-white/8 pt-4 space-y-4">
                  <div>
                    <label htmlFor="ed-url" className={labelClass}>
                      Primary URL (auto-updates QR code &amp; vCard)
                    </label>
                    <input
                      id="ed-url"
                      type="url"
                      value={draft.primaryUrl}
                      onChange={(e) => setDraft((p) => ({ ...p, primaryUrl: e.target.value }))}
                      className={`${inputClass} font-mono`}
                    />
                  </div>

                  <div>
                    <label htmlFor="ed-location" className={labelClass}>Location</label>
                    <input
                      id="ed-location"
                      type="text"
                      value={draft.location}
                      onChange={(e) => setDraft((p) => ({ ...p, location: e.target.value }))}
                      placeholder="Bangladesh"
                      className={inputClass}
                    />
                  </div>
                </div>

                {/* Footer Text */}
                <div className="border-t border-white/8 pt-4 grid gap-4 sm:grid-cols-2">
                  <div>
                    <label htmlFor="ed-footer-tag" className={labelClass}>Footer Tagline</label>
                    <input
                      id="ed-footer-tag"
                      type="text"
                      value={draft.footerTagline}
                      onChange={(e) => setDraft((p) => ({ ...p, footerTagline: e.target.value }))}
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label htmlFor="ed-footer-credit" className={labelClass}>Footer Credit</label>
                    <input
                      id="ed-footer-credit"
                      type="text"
                      value={draft.footerCredit}
                      onChange={(e) => setDraft((p) => ({ ...p, footerCredit: e.target.value }))}
                      className={inputClass}
                    />
                  </div>
                </div>
              </>
            )}

            {activeTab === 'links' && (
              <>
                {/* Core Pillars */}
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-semibold text-white">Core Pillars</span>
                    <span className="text-xs text-slate-400">{draft.pillars.length} items</span>
                  </div>

                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={newPillar}
                      onChange={(e) => setNewPillar(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          handleAddPillar();
                        }
                      }}
                      placeholder="Add pillar (e.g. Cybersecurity)"
                      className={inputClass}
                    />
                    <button
                      type="button"
                      onClick={handleAddPillar}
                      className="flex min-h-[42px] shrink-0 items-center gap-1 rounded-xl border border-[#00e5ff]/30 bg-[#00e5ff]/10 px-3.5 text-xs font-semibold text-[#67f0ff] hover:bg-[#00e5ff]/20 whitespace-nowrap cursor-pointer"
                    >
                      <Plus className="h-4 w-4" />
                      Add
                    </button>
                  </div>

                  <div className="space-y-1.5">
                    {draft.pillars.map((pillar, idx) => (
                      <div
                        key={`${pillar}-${idx}`}
                        className="flex items-center gap-2 rounded-xl border border-white/8 bg-[#0b1927]/70 px-3 py-2"
                      >
                        <input
                          type="text"
                          value={pillar}
                          aria-label={`Pillar ${idx + 1}`}
                          onChange={(e) => {
                            const next = [...draft.pillars];
                            next[idx] = e.target.value;
                            setDraft((p) => ({ ...p, pillars: next }));
                          }}
                          className="flex-1 bg-transparent text-sm text-[#e8f4f8] focus:outline-none"
                        />
                        <button
                          type="button"
                          onClick={() => handleRemovePillar(idx)}
                          aria-label={`Remove ${pillar}`}
                          className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:bg-rose-500/15 hover:text-rose-300 cursor-pointer"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Social Links */}
                <div className="border-t border-white/8 pt-5 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-semibold text-white">Social Media Links</span>
                    <button
                      type="button"
                      onClick={handleAddSocial}
                      className="flex min-h-[34px] items-center gap-1 rounded-lg border border-[#00e5ff]/30 bg-[#00e5ff]/10 px-2.5 text-xs font-semibold text-[#67f0ff] hover:bg-[#00e5ff]/20 whitespace-nowrap cursor-pointer"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      Add Link
                    </button>
                  </div>

                  <div className="space-y-3">
                    {draft.socials.map((soc) => (
                      <div
                        key={soc.id}
                        className="glass-surface-subtle rounded-2xl p-3.5 space-y-2.5"
                      >
                        <div className="flex items-center gap-2">
                          <select
                            value={soc.platform}
                            aria-label="Platform"
                            onChange={(e) =>
                              handleUpdateSocial(soc.id, { platform: e.target.value as SocialPlatform })
                            }
                            className="rounded-lg border border-sky-200/15 bg-[#0a1826] px-2.5 py-2 text-xs text-slate-100 focus:border-[#00e5ff] focus:outline-none"
                          >
                            {SOCIAL_PLATFORM_OPTIONS.map((opt) => (
                              <option key={opt.value} value={opt.value}>
                                {opt.label}
                              </option>
                            ))}
                          </select>
                          <input
                            type="text"
                            value={soc.label}
                            placeholder="Label"
                            onChange={(e) => handleUpdateSocial(soc.id, { label: e.target.value })}
                            className="flex-1 rounded-lg border border-sky-200/15 bg-[#0a1826] px-2.5 py-2 text-xs text-white focus:border-[#00e5ff] focus:outline-none"
                          />
                          <button
                            type="button"
                            onClick={() => handleUpdateSocial(soc.id, { enabled: !soc.enabled })}
                            aria-label={soc.enabled ? 'Hide link' : 'Show link'}
                            className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-300 hover:bg-white/10 cursor-pointer"
                          >
                            {soc.enabled ? (
                              <Eye className="h-4 w-4 text-[#00e5ff]" />
                            ) : (
                              <EyeOff className="h-4 w-4 text-slate-500" />
                            )}
                          </button>
                          <button
                            type="button"
                            onClick={() => handleRemoveSocial(soc.id)}
                            aria-label="Delete link"
                            className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:bg-rose-500/15 hover:text-rose-300 cursor-pointer"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>

                        <div className="grid gap-2 sm:grid-cols-2">
                          <input
                            type="text"
                            value={soc.handle || ''}
                            placeholder="Short subtitle (optional)"
                            onChange={(e) => handleUpdateSocial(soc.id, { handle: e.target.value })}
                            className="rounded-lg border border-sky-200/12 bg-[#0a1826] px-2.5 py-2 text-xs text-slate-200 placeholder:text-slate-500 focus:border-[#00e5ff] focus:outline-none"
                          />
                          <input
                            type="url"
                            value={soc.url}
                            placeholder="https://..."
                            onChange={(e) => handleUpdateSocial(soc.id, { url: e.target.value })}
                            className="rounded-lg border border-sky-200/12 bg-[#0a1826] px-2.5 py-2 font-mono text-xs text-[#67f0ff] placeholder:text-slate-500 focus:border-[#00e5ff] focus:outline-none"
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </>
            )}

            {activeTab === 'backup' && (
              <>
                {/* Encrypted Change PIN */}
                <div className="glass-surface-subtle rounded-2xl p-4 space-y-3">
                  <div>
                    <div className="flex items-center gap-2 text-sm font-semibold text-white">
                      <ShieldCheck className="h-4 w-4 text-[#00e5ff]" />
                      Change Admin PIN (Encrypted)
                    </div>
                    <p className="mt-1 text-xs text-slate-400">
                      Stored as a salted{' '}
                      <span className="font-mono text-[#67f0ff]">
                        {draft.pinSecurity.pinAlgo === 'pbkdf2-sha256' ? 'PBKDF2-SHA-256' : 'SHA-256'}
                      </span>{' '}
                      hash. Plaintext PIN is never saved anywhere.
                    </p>
                  </div>

                  <div className="space-y-2.5">
                    <input
                      type="password"
                      inputMode="numeric"
                      value={currentPinInput}
                      onChange={(e) => setCurrentPinInput(e.target.value.replace(/\D/g, '').slice(0, 8))}
                      placeholder="Current PIN"
                      className={`${inputClass} font-mono`}
                    />
                    <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                      <input
                        type="password"
                        inputMode="numeric"
                        value={newPin}
                        onChange={(e) => setNewPin(e.target.value.replace(/\D/g, '').slice(0, 8))}
                        placeholder="New PIN (4–8 digits)"
                        className={`${inputClass} font-mono`}
                      />
                      <input
                        type="password"
                        inputMode="numeric"
                        value={confirmNewPin}
                        onChange={(e) => setConfirmNewPin(e.target.value.replace(/\D/g, '').slice(0, 8))}
                        placeholder="Confirm New PIN"
                        className={`${inputClass} font-mono`}
                      />
                    </div>
                  </div>

                  {pinChangeMsg && (
                    <p
                      className={`text-xs font-medium ${
                        pinChangeMsg.type === 'ok' ? 'text-[#67f0ff]' : 'text-rose-300'
                      }`}
                    >
                      {pinChangeMsg.text}
                    </p>
                  )}

                  <button
                    type="button"
                    disabled={updatingPin}
                    onClick={() => void handleChangePin()}
                    className="flex min-h-[42px] w-full items-center justify-center gap-2 rounded-xl border border-[#00e5ff]/35 bg-[#00e5ff]/12 px-4 text-xs font-semibold text-[#67f0ff] hover:bg-[#00e5ff]/22 cursor-pointer disabled:opacity-60"
                  >
                    <Lock className="h-3.5 w-3.5" />
                    {updatingPin ? 'Encrypting & Saving…' : 'Update PIN'}
                  </button>
                </div>

                {/* JSON Backup & Import */}
                <div className="glass-surface-subtle rounded-2xl p-4 space-y-3">
                  <div>
                    <h3 className="text-sm font-semibold text-white">Backup &amp; Restore</h3>
                    <p className="mt-0.5 text-xs text-slate-400">
                      Save your complete profile as JSON (includes all phone numbers, emails &amp; encrypted PIN hash).
                    </p>
                  </div>
                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                    <button
                      type="button"
                      onClick={handleExportJson}
                      className="flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-[#00e5ff]/25 bg-[#00e5ff]/10 px-3 text-xs font-semibold text-[#67f0ff] hover:bg-[#00e5ff]/20 whitespace-nowrap cursor-pointer"
                    >
                      <FileJson className="h-4 w-4" />
                      Export Backup (JSON)
                    </button>
                    <button
                      type="button"
                      onClick={() => importInputRef.current?.click()}
                      className="flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-white/12 bg-white/6 px-3 text-xs font-semibold text-slate-100 hover:bg-white/12 whitespace-nowrap cursor-pointer"
                    >
                      <Download className="h-4 w-4 rotate-180" />
                      Import Backup (JSON)
                    </button>
                    <input
                      ref={importInputRef}
                      type="file"
                      accept="application/json,.json"
                      onChange={handleImportJson}
                      className="hidden"
                    />
                  </div>
                </div>

                {/* Standalone Single-File HTML Export */}
                <div className="glass-surface-subtle rounded-2xl p-4 space-y-3">
                  <div>
                    <h3 className="text-sm font-semibold text-white">Standalone Single-File HTML</h3>
                    <p className="mt-0.5 text-xs text-slate-400">
                      Portable zero-dependency HTML with full background animation, multiple contacts, QR generator, vCard export, and encrypted PIN editor.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handleDownloadSingleFile}
                    className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-[#00e5ff]/30 bg-[#00e5ff]/12 px-4 text-xs font-semibold text-[#67f0ff] hover:bg-[#00e5ff]/20 whitespace-nowrap cursor-pointer"
                  >
                    <FileCode2 className="h-4 w-4" />
                    Download Single-File HTML
                  </button>
                </div>

                {/* Reset to Default */}
                <div className="rounded-2xl border border-rose-500/20 bg-rose-950/20 p-4 space-y-3">
                  <div>
                    <h3 className="text-sm font-semibold text-rose-200">Reset to Default</h3>
                    <p className="mt-0.5 text-xs text-rose-300/75">
                      Restores the initial default profile, contacts, portrait, and default encrypted PIN.
                    </p>
                  </div>
                  {!confirmReset ? (
                    <button
                      type="button"
                      onClick={() => setConfirmReset(true)}
                      className="flex min-h-[42px] w-full items-center justify-center gap-2 rounded-xl border border-rose-500/35 bg-rose-500/12 px-4 text-xs font-semibold text-rose-200 hover:bg-rose-500/20 cursor-pointer"
                    >
                      <RotateCcw className="h-4 w-4" />
                      Reset to Default
                    </button>
                  ) : (
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => setConfirmReset(false)}
                        className="flex min-h-[42px] flex-1 items-center justify-center rounded-xl border border-white/12 bg-white/6 px-3 text-xs font-medium text-slate-200 hover:bg-white/12 cursor-pointer"
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        onClick={handleConfirmReset}
                        className="flex min-h-[42px] flex-1 items-center justify-center rounded-xl bg-rose-600 px-3 text-xs font-bold text-white hover:bg-rose-500 cursor-pointer"
                      >
                        Confirm Reset
                      </button>
                    </div>
                  )}
                </div>
              </>
            )}
          </div>

          {/* Sticky Footer Actions */}
          <div className="flex items-center gap-3 border-t border-white/10 bg-[#06101a] px-5 py-4 shrink-0">
            <button
              type="button"
              onClick={onClose}
              className="flex min-h-[46px] items-center justify-center rounded-xl border border-white/12 bg-white/5 px-4 text-sm font-medium text-slate-200 hover:bg-white/10 whitespace-nowrap cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleSave}
              className="cyan-cta flex min-h-[46px] flex-1 items-center justify-center gap-2 rounded-xl px-4 text-sm font-bold whitespace-nowrap cursor-pointer"
            >
              <Save className="h-4 w-4" />
              Save Changes
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
