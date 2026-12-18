import type { IncomingMessage, ServerResponse } from 'http';

function cleanLine(value: unknown, maxLen = 200): string {
  if (typeof value !== 'string') return '';
  return value.replace(/[\r\n\0]+/g, ' ').trim().slice(0, maxLen);
}

function escapeVCard(value: string): string {
  return value
    .replace(/\\/g, '\\\\')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,');
}

function safeFileSlug(name: string): string {
  return (
    name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 60) || 'contact'
  );
}

function safeHttpUrl(raw: string): string {
  const cleaned = cleanLine(raw, 300);
  if (!cleaned) return '';
  const withScheme = /^https?:\/\//i.test(cleaned) ? cleaned : `https://${cleaned}`;
  try {
    const parsed = new URL(withScheme);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.toString();
    }
    return '';
  } catch {
    return '';
  }
}

interface ContactEntry {
  label: string;
  value: string;
}

function parseEntryList(raw: unknown, maxItems = 10): ContactEntry[] {
  if (typeof raw !== 'string' || !raw.trim()) return [];
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .slice(0, maxItems)
      .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
      .map((item) => ({
        label: cleanLine(item.label, 40),
        value: cleanLine(item.value, 140),
      }))
      .filter((item) => item.value.length > 0);
  } catch {
    return [];
  }
}

export default function handler(req: IncomingMessage, res: ServerResponse) {
  const reqUrl = new URL(req.url || '/', 'https://localhost');
  const q = reqUrl.searchParams;

  const name = cleanLine(q.get('name'), 120) || 'Mahfujul Islam';
  const title = cleanLine(q.get('title'), 120);
  const location = cleanLine(q.get('location'), 120);
  const note = cleanLine(q.get('note'), 360);
  const url = safeHttpUrl(q.get('url') || '');
  const phones = parseEntryList(q.get('phones'), 10);
  const emails = parseEntryList(q.get('emails'), 10);

  const nameParts = name.split(/\s+/).filter(Boolean);
  const first = nameParts.length > 1 ? nameParts.slice(0, -1).join(' ') : nameParts[0] || name;
  const last = nameParts.length > 1 ? nameParts[nameParts.length - 1] : '';

  const lines: string[] = [
    'BEGIN:VCARD',
    'VERSION:3.0',
    `N:${escapeVCard(last)};${escapeVCard(first)};;;`,
    `FN:${escapeVCard(name)}`,
  ];

  if (title) lines.push(`TITLE:${escapeVCard(title)}`);

  phones.forEach((ph, idx) => {
    const sanitizedNum = ph.value.replace(/[^\d+\-() ]/g, '').trim();
    if (!sanitizedNum) return;
    const isWork = /work|office|business|corp/i.test(ph.label);
    const isHome = /home|personal/i.test(ph.label);
    const type = isWork ? 'WORK,VOICE' : isHome ? 'HOME,VOICE' : 'CELL,VOICE';
    const pref = idx === 0 ? ',PREF' : '';
    lines.push(`TEL;TYPE=${type}${pref}:${sanitizedNum}`);
  });

  emails.forEach((em, idx) => {
    const addr = em.value.replace(/\s+/g, '');
    if (!addr || !addr.includes('@')) return;
    const isWork = /work|office|business|support/i.test(em.label);
    const scope = isWork ? 'WORK,' : '';
    const pref = idx === 0 ? ',PREF' : '';
    lines.push(`EMAIL;TYPE=${scope}INTERNET${pref}:${addr}`);
  });

  if (url) lines.push(`URL:${url}`);
  if (location) lines.push(`ADR;TYPE=WORK:;;${escapeVCard(location)};;;;`);
  if (note) lines.push(`NOTE:${escapeVCard(note)}`);

  lines.push('END:VCARD');
  const body = lines.join('\r\n') + '\r\n';
  const filename = `${safeFileSlug(name)}.vcf`;

  res.statusCode = 200;
  res.setHeader('Content-Type', 'text/vcard; charset=utf-8');
  res.setHeader('Content-Disposition', `inline; filename="${filename}"`);
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Cache-Control', 'no-store');
  res.end(body);
}
