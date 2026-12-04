import { describe, expect, it } from 'vitest';
import handler from './manifest.js';

function manifestFor(path: unknown, ua = 'Mozilla/5.0 (Linux; Android 14) Chrome/130 Mobile') {
  let body: Record<string, string> = {};
  const res = { setHeader: () => res, json: (b: Record<string, string>) => { body = b; return res; } };
  handler({ query: { path }, headers: { 'user-agent': ua } } as never, res as never);
  return body;
}

describe('manifest', () => {
  it('opens the page it was saved on', () => {
    expect(manifestFor('/tickets')).toMatchObject({ name: 'Elpis Worship', id: '/', start_url: '/tickets' });
    expect(manifestFor('/tickets?preview')).toMatchObject({ start_url: '/tickets?preview' });
  });

  it('gives the admin and the door check-in their own app', () => {
    expect(manifestFor('/admin?tab=tickets')).toMatchObject({ name: 'Elpis Admin', id: '/admin', scope: '/admin', start_url: '/admin?tab=tickets' });
    expect(manifestFor('/admin/check-in')).toMatchObject({ name: 'Elpis Check-in', id: '/admin/check-in', start_url: '/admin/check-in' });
    expect(manifestFor('/administrator')).toMatchObject({ name: 'Elpis Worship' });
  });

  it('never points outside the site', () => {
    for (const bad of ['//evil.com/x', 'https://evil.com', 'javascript:alert(1)', '/a b', undefined, ['/x']]) {
      expect(manifestFor(bad).start_url).toBe('/');
    }
  });

  it('leaves the start page out for iPhone, so Safari saves the page you are on', () => {
    const m = manifestFor('/', 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148');
    expect(m.start_url).toBeUndefined();
    expect(m).toMatchObject({ name: 'Elpis Worship', id: '/' });
  });
});
