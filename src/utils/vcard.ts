import { ProfileConfig, normalizeUrl } from '../config/profileConfig';

function escapeVCardText(value: string): string {
  return value
    .replace(/\\/g, '\\\\')
    .replace(/\r?\n/g, '\\n')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,');
}

function splitName(fullName: string): { first: string; last: string } {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return { first: 'Contact', last: '' };
  if (parts.length === 1) return { first: parts[0], last: '' };
  return {
    first: parts.slice(0, -1).join(' '),
    last: parts[parts.length - 1],
  };
}

/**
 * Generates a direct stateless HTTP URL returning Content-Type: text/vcard with
 * Content-Disposition: inline so tapping it on iPhone Safari or Android browsers
 * jumps straight into the native "Save / Create Contact" screen.
 */
export function buildDirectVCardUrl(config: ProfileConfig): string {
  const params = new URLSearchParams();
  params.set('name', config.name.trim());
  if (config.title.trim()) params.set('title', config.title.trim());
  if (config.location.trim()) params.set('location', config.location.trim());
  if (config.primaryUrl.trim()) params.set('url', normalizeUrl(config.primaryUrl));

  const noteParts = [config.motto, config.quote].filter(Boolean);
  if (noteParts.length > 0) params.set('note', noteParts.join(' | ').slice(0, 320));

  const validPhones = config.phones
    .filter((p) => p.value.trim().length > 0)
    .map((p) => ({ label: p.label.trim(), value: p.value.trim() }));
  if (validPhones.length > 0) params.set('phones', JSON.stringify(validPhones));

  const validEmails = config.emails
    .filter((e) => e.value.trim().length > 0)
    .map((e) => ({ label: e.label.trim(), value: e.value.trim() }));
  if (validEmails.length > 0) params.set('emails', JSON.stringify(validEmails));

  return `/api/contact.vcf?${params.toString()}`;
}

/**
 * Generates a complete vCard 3.0 (.vcf) string containing ALL saved phone numbers and emails.
 */
export function buildVCard(config: ProfileConfig, includePhoto = true): string {
  const { first, last } = splitName(config.name);
  const noteParts = [
    config.motto,
    config.quote,
    config.pillars.length ? `Focus: ${config.pillars.join(', ')}` : '',
  ].filter(Boolean);

  const lines: string[] = [
    'BEGIN:VCARD',
    'VERSION:3.0',
    `N:${escapeVCardText(last)};${escapeVCardText(first)};;;`,
    `FN:${escapeVCardText(config.name)}`,
  ];

  if (config.title) {
    lines.push(`TITLE:${escapeVCardText(config.title)}`);
  }

  config.phones.forEach((ph, idx) => {
    const num = ph.value.replace(/[^\d+\-() ]/g, '').trim();
    if (!num) return;
    const isWork = /work|office|business|corp/i.test(ph.label);
    const isHome = /home|personal/i.test(ph.label);
    const type = isWork ? 'WORK,VOICE' : isHome ? 'HOME,VOICE' : 'CELL,VOICE';
    const pref = idx === 0 ? ',PREF' : '';
    lines.push(`TEL;TYPE=${type}${pref}:${num}`);
  });

  config.emails.forEach((em, idx) => {
    const addr = em.value.trim();
    if (!addr) return;
    const isWork = /work|office|business|support/i.test(em.label);
    const scope = isWork ? 'WORK,' : '';
    const pref = idx === 0 ? ',PREF' : '';
    lines.push(`EMAIL;TYPE=${scope}INTERNET${pref}:${addr}`);
  });

  if (config.primaryUrl) {
    lines.push(`URL:${normalizeUrl(config.primaryUrl)}`);
  }
  if (config.location) {
    lines.push(`ADR;TYPE=WORK:;;${escapeVCardText(config.location)};;;;`);
  }
  if (noteParts.length > 0) {
    lines.push(`NOTE:${escapeVCardText(noteParts.join(' | '))}`);
  }

  if (includePhoto) {
    const photoMatch = /^data:image\/(jpeg|jpg|png|webp);base64,(.+)$/i.exec(config.photoUrl || '');
    if (photoMatch) {
      const type = photoMatch[1].toUpperCase() === 'JPG' ? 'JPEG' : photoMatch[1].toUpperCase();
      lines.push(`PHOTO;ENCODING=b;TYPE=${type}:${photoMatch[2]}`);
    }
  }

  lines.push(`REV:${new Date().toISOString()}`);
  lines.push('END:VCARD');
  return lines.join('\r\n');
}

/**
 * Generates a compact vCard payload guaranteed to fit inside a standard scannable QR code.
 */
export function buildCompactVCardForQr(config: ProfileConfig): string {
  const { first, last } = splitName(config.name);
  const lines: string[] = [
    'BEGIN:VCARD',
    'VERSION:3.0',
    `N:${escapeVCardText(last)};${escapeVCardText(first)}`,
    `FN:${escapeVCardText(config.name)}`,
  ];
  if (config.title) lines.push(`TITLE:${escapeVCardText(config.title)}`);
  config.phones.slice(0, 3).forEach((ph) => {
    const num = ph.value.replace(/[^\d+]/g, '').trim();
    if (num) lines.push(`TEL;TYPE=CELL:${num}`);
  });
  config.emails.slice(0, 2).forEach((em) => {
    if (em.value.trim()) lines.push(`EMAIL:${em.value.trim()}`);
  });
  if (config.primaryUrl) {
    lines.push(`URL:${normalizeUrl(config.primaryUrl)}`);
  }
  lines.push('END:VCARD');

  let result = lines.join('\n');
  const encoder = new TextEncoder();
  while (encoder.encode(result).length > 205 && lines.length > 5) {
    lines.splice(lines.length - 2, 1);
    result = lines.join('\n');
  }
  return result;
}

export function downloadVCard(config: ProfileConfig): void {
  const vcard = buildVCard(config, true);
  const blob = new Blob([vcard], { type: 'text/vcard;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const safeName =
    config.name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '') || 'contact';

  const a = document.createElement('a');
  a.href = url;
  a.download = `${safeName}.vcf`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 4000);
}
