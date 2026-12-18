import 'dotenv/config';
import express, { Request, Response } from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;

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

interface ParsedContactEntry {
  label: string;
  value: string;
}

function parseEntryList(raw: unknown, maxItems = 10): ParsedContactEntry[] {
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

async function startServer() {
  const app = express();
  app.disable('x-powered-by');

  /**
   * Stateless inline vCard 3.0 endpoint.
   * Returning Content-Type: text/vcard with Content-Disposition: inline allows iOS Safari
   * and Android browsers to open the native Contacts "Create / Save Contact" screen directly
   * instead of dumping a file into Downloads.
   */
  app.get('/api/contact.vcf', (req: Request, res: Response) => {
    const name = cleanLine(req.query.name, 120) || 'Mahfujul Islam';
    const title = cleanLine(req.query.title, 120);
    const location = cleanLine(req.query.location, 120);
    const note = cleanLine(req.query.note, 360);
    const url = safeHttpUrl(typeof req.query.url === 'string' ? req.query.url : '');
    const phones = parseEntryList(req.query.phones, 10);
    const emails = parseEntryList(req.query.emails, 10);

    const nameParts = name.split(/\s+/).filter(Boolean);
    const first = nameParts.length > 1 ? nameParts.slice(0, -1).join(' ') : nameParts[0] || name;
    const last = nameParts.length > 1 ? nameParts[nameParts.length - 1] : '';

    const lines: string[] = [
      'BEGIN:VCARD',
      'VERSION:3.0',
      `N:${escapeVCard(last)};${escapeVCard(first)};;;`,
      `FN:${escapeVCard(name)}`,
    ];

    if (title) {
      lines.push(`TITLE:${escapeVCard(title)}`);
    }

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

    if (url) {
      lines.push(`URL:${url}`);
    }
    if (location) {
      lines.push(`ADR;TYPE=WORK:;;${escapeVCard(location)};;;;`);
    }
    if (note) {
      lines.push(`NOTE:${escapeVCard(note)}`);
    }

    lines.push('END:VCARD');
    const vcardBody = lines.join('\r\n') + '\r\n';
    const filename = `${safeFileSlug(name)}.vcf`;

    res.setHeader('Content-Type', 'text/vcard; charset=utf-8');
    res.setHeader('Content-Disposition', `inline; filename="${filename}"`);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'no-store');
    res.status(200).send(vcardBody);
  });

  if (process.env.NODE_ENV === 'production') {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
