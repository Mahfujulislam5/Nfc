import {
  DEFAULT_ENCRYPTED_PIN,
  EncryptedPin,
  hashPinSync,
  isLegacyDefaultPinHash,
} from '../utils/pinCrypto';

export type SocialPlatform =
  | 'website'
  | 'linkedin'
  | 'github'
  | 'facebook'
  | 'x'
  | 'instagram'
  | 'youtube'
  | 'whatsapp'
  | 'telegram'
  | 'link';

export interface SocialLink {
  id: string;
  label: string;
  handle?: string;
  url: string;
  platform: SocialPlatform;
  enabled: boolean;
}

export interface ContactItem {
  id: string;
  label: string;
  value: string;
}

export interface ProfileConfig {
  name: string;
  title: string;
  motto: string;
  quote: string;
  primaryUrl: string;
  phones: ContactItem[];
  emails: ContactItem[];
  location: string;
  photoUrl: string;
  pillars: string[];
  socials: SocialLink[];
  footerTagline: string;
  footerCredit: string;
  /** Encrypted salted hash only — plaintext PIN is never stored */
  pinSecurity: EncryptedPin;
}

export const DEFAULT_PORTRAIT_PATH = '/src/assets/images/mahfujul_portrait_1797617038891.jpg';
export const CIRCUIT_BG_PATH = '/src/assets/images/circuit_hero_bg_1797617038204.jpg';

export const STORAGE_KEY = 'nfc_card_profile_config_v1';

/**
 * Single well-organized configuration object holding all editable profile data.
 * Changes made in the PIN-protected Edit Profile modal are persisted to localStorage.
 * The PIN is stored strictly as a salted cryptographic hash.
 */
export const DEFAULT_PROFILE_CONFIG: ProfileConfig = {
  name: 'Mahfujul Islam',
  title: 'IT Expert & Tech Innovator',
  motto: 'Dream big • Build better',
  quote: 'Every soul shall taste death — live a life that speaks even when you are gone.',
  primaryUrl: 'https://raju.bro.bd/',
  phones: [
    { id: 'ph-primary', label: 'Primary', value: '01302737838' },
  ],
  emails: [
    { id: 'em-primary', label: 'Primary', value: 'mahfujul818@gmail.com' },
  ],
  location: 'Bangladesh',
  photoUrl: DEFAULT_PORTRAIT_PATH,
  pillars: ['IT Solutions', 'E-Commerce', 'Cloud Services', 'Tech Innovation'],
  socials: [
    {
      id: 'soc-website',
      label: 'Personal Website',
      handle: 'raju.bro.bd',
      url: 'https://raju.bro.bd/',
      platform: 'website',
      enabled: true,
    },
    {
      id: 'soc-whatsapp',
      label: 'WhatsApp',
      handle: '+880 1302-737838',
      url: 'https://wa.me/8801302737838',
      platform: 'whatsapp',
      enabled: true,
    },
    {
      id: 'soc-linkedin',
      label: 'LinkedIn',
      handle: 'Connect professionally',
      url: 'https://www.linkedin.com/',
      platform: 'linkedin',
      enabled: true,
    },
    {
      id: 'soc-github',
      label: 'GitHub',
      handle: 'Code & projects',
      url: 'https://github.com/',
      platform: 'github',
      enabled: true,
    },
    {
      id: 'soc-facebook',
      label: 'Facebook',
      handle: 'Follow updates',
      url: 'https://www.facebook.com/',
      platform: 'facebook',
      enabled: true,
    },
  ],
  footerTagline: 'Innovate • Connect • Grow',
  footerCredit: 'Powered by Mahfujul Islam',
  pinSecurity: { ...DEFAULT_ENCRYPTED_PIN },
};

export function normalizeUrl(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return 'https://raju.bro.bd/';
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  if (/^(mailto:|tel:)/i.test(trimmed)) return trimmed;
  return `https://${trimmed}`;
}

export function formatPhoneForHref(phone: string): string {
  return `tel:${phone.replace(/[^\d+]/g, '')}`;
}

export function formatDisplayHost(url: string): string {
  try {
    const parsed = new URL(normalizeUrl(url));
    return parsed.hostname.replace(/^www\./, '') + (parsed.pathname !== '/' ? parsed.pathname.replace(/\/$/, '') : '');
  } catch {
    return url;
  }
}

function sanitizeContacts(
  arr: unknown,
  legacyValue: unknown,
  fallback: ContactItem[],
  prefix: string
): ContactItem[] {
  if (Array.isArray(arr)) {
    const cleaned = arr
      .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
      .map((item, idx) => ({
        id: typeof item.id === 'string' && item.id.trim() ? item.id : `${prefix}-${idx}-${Date.now()}`,
        label: typeof item.label === 'string' && item.label.trim() ? item.label.trim() : idx === 0 ? 'Primary' : `Secondary ${idx}`,
        value: typeof item.value === 'string' ? item.value.trim() : '',
      }))
      .filter((item) => item.value.length > 0);
    return cleaned.length > 0 ? cleaned : structuredClone(fallback);
  }

  // Backward compatibility: migrate legacy single phone/email string
  if (typeof legacyValue === 'string' && legacyValue.trim()) {
    return [{ id: `${prefix}-primary`, label: 'Primary', value: legacyValue.trim() }];
  }

  return structuredClone(fallback);
}

function sanitizePinSecurity(rawPinSec: unknown, legacyPlainPin: unknown): EncryptedPin {
  if (rawPinSec && typeof rawPinSec === 'object') {
    const obj = rawPinSec as Partial<EncryptedPin>;
    if (
      typeof obj.pinHash === 'string' &&
      obj.pinHash.length >= 32 &&
      typeof obj.pinSalt === 'string' &&
      obj.pinSalt.length >= 16 &&
      (obj.pinAlgo === 'pbkdf2-sha256' || obj.pinAlgo === 'sha256-salted')
    ) {
      return {
        pinHash: obj.pinHash,
        pinSalt: obj.pinSalt,
        pinAlgo: obj.pinAlgo,
      };
    }
  }

  // Automatically encrypt legacy plaintext PIN if migrating older data
  if (typeof legacyPlainPin === 'string' && /^\d{4,8}$/.test(legacyPlainPin.trim())) {
    return hashPinSync(legacyPlainPin.trim());
  }

  return { ...DEFAULT_ENCRYPTED_PIN };
}

export function sanitizeConfig(input: unknown): ProfileConfig {
  if (!input || typeof input !== 'object') {
    return structuredClone(DEFAULT_PROFILE_CONFIG);
  }
  const obj = input as Record<string, unknown>;
  const validPlatforms: SocialPlatform[] = [
    'website',
    'linkedin',
    'github',
    'facebook',
    'x',
    'instagram',
    'youtube',
    'whatsapp',
    'telegram',
    'link',
  ];

  const socials: SocialLink[] = Array.isArray(obj.socials)
    ? obj.socials
        .filter((item): item is SocialLink => Boolean(item && typeof item === 'object' && typeof (item as SocialLink).url === 'string'))
        .map((item, idx) => ({
          id: typeof item.id === 'string' && item.id.trim() ? item.id : `soc-${idx}-${Date.now()}`,
          label: typeof item.label === 'string' && item.label.trim() ? item.label.trim() : 'Link',
          handle: typeof item.handle === 'string' ? item.handle.trim() : '',
          url: item.url.trim(),
          platform: validPlatforms.includes(item.platform) ? item.platform : 'link',
          enabled: typeof item.enabled === 'boolean' ? item.enabled : true,
        }))
    : structuredClone(DEFAULT_PROFILE_CONFIG.socials);

  const pillars: string[] = Array.isArray(obj.pillars)
    ? obj.pillars.filter((p): p is string => typeof p === 'string' && p.trim().length > 0).map((p) => p.trim())
    : [...DEFAULT_PROFILE_CONFIG.pillars];

  return {
    name: typeof obj.name === 'string' && obj.name.trim() ? obj.name.trim() : DEFAULT_PROFILE_CONFIG.name,
    title: typeof obj.title === 'string' ? obj.title.trim() : DEFAULT_PROFILE_CONFIG.title,
    motto: typeof obj.motto === 'string' ? obj.motto.trim() : DEFAULT_PROFILE_CONFIG.motto,
    quote: typeof obj.quote === 'string' ? obj.quote.trim() : DEFAULT_PROFILE_CONFIG.quote,
    primaryUrl: typeof obj.primaryUrl === 'string' && obj.primaryUrl.trim() ? obj.primaryUrl.trim() : DEFAULT_PROFILE_CONFIG.primaryUrl,
    phones: sanitizeContacts(obj.phones, obj.phone, DEFAULT_PROFILE_CONFIG.phones, 'ph'),
    emails: sanitizeContacts(obj.emails, obj.email, DEFAULT_PROFILE_CONFIG.emails, 'em'),
    location: typeof obj.location === 'string' ? obj.location.trim() : DEFAULT_PROFILE_CONFIG.location,
    photoUrl: typeof obj.photoUrl === 'string' && obj.photoUrl.trim() ? obj.photoUrl.trim() : DEFAULT_PORTRAIT_PATH,
    pillars,
    socials,
    footerTagline: typeof obj.footerTagline === 'string' ? obj.footerTagline.trim() : DEFAULT_PROFILE_CONFIG.footerTagline,
    footerCredit: typeof obj.footerCredit === 'string' ? obj.footerCredit.trim() : DEFAULT_PROFILE_CONFIG.footerCredit,
    pinSecurity: sanitizePinSecurity(obj.pinSecurity, obj.adminPin),
  };
}

export function loadProfileConfig(): ProfileConfig {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return structuredClone(DEFAULT_PROFILE_CONFIG);
    const parsed = JSON.parse(raw);
    const clean = sanitizeConfig(parsed);
    let needsSave =
      parsed &&
      typeof parsed === 'object' &&
      ('adminPin' in parsed || 'phone' in parsed || 'email' in parsed);

    // Automatically upgrade the old unmodified factory default hash to the new default encrypted PIN
    if (isLegacyDefaultPinHash(clean.pinSecurity)) {
      clean.pinSecurity = { ...DEFAULT_ENCRYPTED_PIN };
      needsSave = true;
    }

    if (needsSave) {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(clean));
    }
    return clean;
  } catch {
    return structuredClone(DEFAULT_PROFILE_CONFIG);
  }
}

export function saveProfileConfig(config: ProfileConfig): void {
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(config));
}

export function resetProfileConfig(): ProfileConfig {
  window.localStorage.removeItem(STORAGE_KEY);
  return structuredClone(DEFAULT_PROFILE_CONFIG);
}

/**
 * Compresses an uploaded image file into a crisp base64 data URL so it fits comfortably
 * inside browser localStorage and exported JSON/HTML backups.
 */
export function readAndCompressImage(file: File, maxDimension = 560, quality = 0.86): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read the selected image file.'));
    reader.onload = () => {
      const dataUrl = typeof reader.result === 'string' ? reader.result : '';
      if (!dataUrl) {
        reject(new Error('Empty image data.'));
        return;
      }
      const img = new Image();
      img.onerror = () => resolve(dataUrl);
      img.onload = () => {
        const scale = Math.min(1, maxDimension / Math.max(img.width, img.height));
        const width = Math.max(1, Math.round(img.width * scale));
        const height = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(dataUrl);
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        try {
          resolve(canvas.toDataURL('image/jpeg', quality));
        } catch {
          resolve(dataUrl);
        }
      };
      img.src = dataUrl;
    };
    reader.readAsDataURL(file);
  });
}
