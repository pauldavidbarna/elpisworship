import type { VercelRequest, VercelResponse } from '@vercel/node';

// The web app manifest for the page being saved to the home screen. Its start_url is that
// page, so a shortcut saved on /tickets or /admin?tab=tickets opens there instead of the
// home page. The admin and the door check-in get their own app identity, separate from
// the public site. Static copies in /public stay as the fallback.

const ICONS = [
  { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
  { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
  { src: '/icons/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
];

const APPS = [
  { prefix: '/admin/check-in', id: '/admin/check-in', scope: '/admin', name: 'Elpis Check-in', short: 'Check-in', description: 'Scan tickets at the door.' },
  { prefix: '/admin', id: '/admin', scope: '/admin', name: 'Elpis Admin', short: 'Elpis Admin', description: 'Edit the Elpis Worship website and manage tickets.' },
  { prefix: '/', id: '/', scope: '/', name: 'Elpis Worship', short: 'Elpis Worship', description: 'Everything for His glory!' },
];

/** A same-site path such as "/tickets?preview"; anything else falls back to the app's home. */
function safePath(raw: unknown): string | null {
  if (typeof raw !== 'string' || raw.length > 200) return null;
  if (!raw.startsWith('/') || raw.startsWith('//') || /[\\\s]/.test(raw)) return null;
  return raw;
}

export default function handler(req: VercelRequest, res: VercelResponse) {
  const path = safePath(req.query.path) ?? '/';
  const pathname = path.split(/[?#]/)[0];
  const app = APPS.find((a) => a.prefix === '/' || pathname === a.prefix || pathname.startsWith(`${a.prefix}/`))!;
  const startUrl = path.startsWith(app.scope) ? path : app.id;
  // iOS keeps the manifest of the first page opened in the tab, so after moving around the
  // site its start_url would point at that first page. Without a start_url, Safari saves the
  // page you're actually on, which is what we want. Chrome needs one to allow installing.
  const ua = String(req.headers['user-agent'] ?? '');
  const ios = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && /Mobile/.test(ua)); // iPadOS reports a Mac

  res.setHeader('Content-Type', 'application/manifest+json; charset=utf-8');
  res.setHeader('Cache-Control', 'public, max-age=3600');
  res.setHeader('Vary', 'User-Agent');
  return res.json({
    name: app.name,
    short_name: app.short,
    description: app.description,
    id: app.id,
    ...(ios ? {} : { start_url: startUrl }),
    scope: app.scope,
    display: 'standalone',
    orientation: 'portrait',
    background_color: '#000000',
    theme_color: '#f8f9fa',
    icons: ICONS,
  });
}
