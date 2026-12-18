/**
 * Encrypted PIN hashing & verification utilities.
 * Uses Web Crypto API PBKDF2-SHA-256 with per-record random salt (100,000 iterations),
 * with a pure-JS SHA-256 fallback for environments where crypto.subtle is unavailable.
 * Plaintext PINs are never persisted to localStorage or exported backups.
 */

export interface EncryptedPin {
  pinHash: string;
  pinSalt: string;
  pinAlgo: 'pbkdf2-sha256' | 'sha256-salted';
}

// Pre-computed salted hash for the default 6-digit admin PIN (plaintext is never stored).
const DEFAULT_SALT = '9907e0c4b586ace10baafa67b67f1e56';
const DEFAULT_HASH = 'e76a53114e6c6fbaec81645424d79a5af616ce6c9a31eee4e5f94479a92ecf0e';
const LEGACY_DEFAULT_SALT = '8f3c9a12b4e701d5c68290ab4f1e3d77';
const LEGACY_DEFAULT_HASH = '0f9d641745fc8447e8b8c48c07a1233913d32d1ce2608567f8786bd92553e2c0';

function toHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function fromHex(hex: string): Uint8Array {
  const clean = hex.replace(/[^0-9a-f]/gi, '');
  const len = Math.floor(clean.length / 2);
  const out = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    out[i] = parseInt(clean.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
}

function timingSafeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

export function generateSalt(byteLen = 16): string {
  const buf = new Uint8Array(byteLen);
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    crypto.getRandomValues(buf);
  } else {
    for (let i = 0; i < byteLen; i++) {
      buf[i] = Math.floor(Math.random() * 256);
    }
  }
  return toHex(buf);
}

/**
 * Compact pure-JS SHA-256 fallback (for non-secure file:// contexts where crypto.subtle may be missing).
 */
function sha256HexSync(input: string): string {
  const bytes = new TextEncoder().encode(input);
  const K = new Uint32Array([
    0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
    0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
    0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
    0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
    0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
    0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
    0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
    0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
  ]);
  const rotr = (n: number, x: number) => (x >>> n) | (x << (32 - n));

  const bitLen = bytes.length * 8;
  const paddedLen = Math.ceil((bytes.length + 9) / 64) * 64;
  const padded = new Uint8Array(paddedLen);
  padded.set(bytes);
  padded[bytes.length] = 0x80;
  const view = new DataView(padded.buffer);
  view.setUint32(paddedLen - 8, Math.floor(bitLen / 0x100000000), false);
  view.setUint32(paddedLen - 4, bitLen >>> 0, false);

  let h0 = 0x6a09e667;
  let h1 = 0xbb67ae85;
  let h2 = 0x3c6ef372;
  let h3 = 0xa54ff53a;
  let h4 = 0x510e527f;
  let h5 = 0x9b05688c;
  let h6 = 0x1f83d9ab;
  let h7 = 0x5be0cd19;

  const w = new Uint32Array(64);
  for (let i = 0; i < paddedLen; i += 64) {
    for (let j = 0; j < 16; j++) w[j] = view.getUint32(i + j * 4, false);
    for (let j = 16; j < 64; j++) {
      const s0 = rotr(7, w[j - 15]) ^ rotr(18, w[j - 15]) ^ (w[j - 15] >>> 3);
      const s1 = rotr(17, w[j - 2]) ^ rotr(19, w[j - 2]) ^ (w[j - 2] >>> 10);
      w[j] = (w[j - 16] + s0 + w[j - 7] + s1) >>> 0;
    }

    let a = h0;
    let b = h1;
    let c = h2;
    let d = h3;
    let e = h4;
    let f = h5;
    let g = h6;
    let h = h7;

    for (let j = 0; j < 64; j++) {
      const S1 = rotr(6, e) ^ rotr(11, e) ^ rotr(25, e);
      const ch = (e & f) ^ (~e & g);
      const temp1 = (h + S1 + ch + K[j] + w[j]) >>> 0;
      const S0 = rotr(2, a) ^ rotr(13, a) ^ rotr(22, a);
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const temp2 = (S0 + maj) >>> 0;

      h = g;
      g = f;
      f = e;
      e = (d + temp1) >>> 0;
      d = c;
      c = b;
      b = a;
      a = (temp1 + temp2) >>> 0;
    }

    h0 = (h0 + a) >>> 0;
    h1 = (h1 + b) >>> 0;
    h2 = (h2 + c) >>> 0;
    h3 = (h3 + d) >>> 0;
    h4 = (h4 + e) >>> 0;
    h5 = (h5 + f) >>> 0;
    h6 = (h6 + g) >>> 0;
    h7 = (h7 + h) >>> 0;
  }

  return [h0, h1, h2, h3, h4, h5, h6, h7]
    .map((n) => n.toString(16).padStart(8, '0'))
    .join('');
}

function stretchedSaltedHashSync(pin: string, salt: string): string {
  let acc = `${salt}:${pin}`;
  for (let i = 0; i < 64; i++) {
    acc = sha256HexSync(`${acc}:${salt}:${i}`);
  }
  return acc;
}

export const DEFAULT_ENCRYPTED_PIN: EncryptedPin = {
  pinSalt: DEFAULT_SALT,
  pinHash: DEFAULT_HASH,
  pinAlgo: 'sha256-salted',
};

export function hashPinSync(pin: string, salt?: string): EncryptedPin {
  const finalSalt = salt || generateSalt(16);
  return {
    pinSalt: finalSalt,
    pinHash: stretchedSaltedHashSync(pin.trim(), finalSalt),
    pinAlgo: 'sha256-salted',
  };
}

export async function hashPinEncrypted(pin: string): Promise<EncryptedPin> {
  const cleaned = pin.trim();
  const salt = generateSalt(16);

  if (typeof crypto !== 'undefined' && crypto.subtle && typeof crypto.subtle.importKey === 'function') {
    try {
      const keyMaterial = await crypto.subtle.importKey(
        'raw',
        new TextEncoder().encode(cleaned),
        { name: 'PBKDF2' },
        false,
        ['deriveBits']
      );
      const saltBytes = fromHex(salt);
      const bits = await crypto.subtle.deriveBits(
        {
          name: 'PBKDF2',
          salt: saltBytes.buffer as ArrayBuffer,
          iterations: 100000,
          hash: 'SHA-256',
        },
        keyMaterial,
        256
      );
      return {
        pinSalt: salt,
        pinHash: toHex(new Uint8Array(bits)),
        pinAlgo: 'pbkdf2-sha256',
      };
    } catch {
      // Fallback below if Web Crypto fails
    }
  }

  return hashPinSync(cleaned, salt);
}

export async function verifyEncryptedPin(pin: string, stored: EncryptedPin): Promise<boolean> {
  const cleaned = pin.trim();
  if (!cleaned || !stored.pinHash || !stored.pinSalt) return false;

  if (
    stored.pinAlgo === 'pbkdf2-sha256' &&
    typeof crypto !== 'undefined' &&
    crypto.subtle &&
    typeof crypto.subtle.importKey === 'function'
  ) {
    try {
      const keyMaterial = await crypto.subtle.importKey(
        'raw',
        new TextEncoder().encode(cleaned),
        { name: 'PBKDF2' },
        false,
        ['deriveBits']
      );
      const saltBytes = fromHex(stored.pinSalt);
      const bits = await crypto.subtle.deriveBits(
        {
          name: 'PBKDF2',
          salt: saltBytes.buffer as ArrayBuffer,
          iterations: 100000,
          hash: 'SHA-256',
        },
        keyMaterial,
        256
      );
      return timingSafeEqual(toHex(new Uint8Array(bits)), stored.pinHash);
    } catch {
      return false;
    }
  }

  return timingSafeEqual(stretchedSaltedHashSync(cleaned, stored.pinSalt), stored.pinHash);
}

export function isLegacyDefaultPinHash(stored: EncryptedPin): boolean {
  return (
    stored.pinAlgo === 'sha256-salted' &&
    stored.pinSalt === LEGACY_DEFAULT_SALT &&
    timingSafeEqual(stored.pinHash, LEGACY_DEFAULT_HASH)
  );
}

export function isUsingDefaultPin(stored: EncryptedPin): boolean {
  return (
    stored.pinAlgo === DEFAULT_ENCRYPTED_PIN.pinAlgo &&
    stored.pinSalt === DEFAULT_ENCRYPTED_PIN.pinSalt &&
    timingSafeEqual(stored.pinHash, DEFAULT_ENCRYPTED_PIN.pinHash)
  );
}
