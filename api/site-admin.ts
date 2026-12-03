import type { VercelRequest, VercelResponse } from '@vercel/node';
import { db } from './_lib/tickets/db.js';
import { verifyAdminSession } from './_lib/tickets/token.js';

// Writes from the site admin. The browser only holds the public (anon) key, which can
// read the site but no longer change it; every change comes through here, after the
// signed admin session (the same login as tickets, from /api/tickets-admin) is checked.
//
//   save          { data }                 replace the site content row
//   upload_url    { bucket, key }          a one-time signed URL to upload one file
//   delete_files  { bucket, keys }         remove files from Storage
//   analytics     { limit }                recent analytics events

type Body = Record<string, unknown>;

const BUCKETS = new Set(['photos', 'pdfs']);
// Keys the admin generates: a UUID or slug, a dash/dot or two, and a known extension.
const KEY_RE = /^[A-Za-z0-9][A-Za-z0-9._-]{0,120}\.(jpg|jpeg|png|webp|pdf)$/;

function bucketOf(b: Body): string | null {
  return typeof b.bucket === 'string' && BUCKETS.has(b.bucket) ? b.bucket : null;
}

async function save(b: Body) {
  const data = b.data;
  if (!data || typeof data !== 'object' || Array.isArray(data)) return { status: 'invalid' };
  const { error } = await db()
    .from('site_data')
    .upsert({ id: 1, data, updated_at: new Date().toISOString() } as never);
  if (error) throw new Error(error.message);
  return { status: 'ok' };
}

async function uploadUrl(b: Body) {
  const bucket = bucketOf(b);
  const key = typeof b.key === 'string' ? b.key : '';
  if (!bucket || !KEY_RE.test(key)) return { status: 'invalid' };
  // The browser uploads straight to Storage with this token, so large PDFs never pass
  // through the function (whose request body is capped at 4.5 MB).
  const { data, error } = await db().storage.from(bucket).createSignedUploadUrl(key, { upsert: true });
  if (error) throw new Error(error.message);
  return { status: 'ok', path: data.path, token: data.token };
}

async function deleteFiles(b: Body) {
  const bucket = bucketOf(b);
  const keys = Array.isArray(b.keys) ? b.keys.filter((k): k is string => typeof k === 'string' && KEY_RE.test(k)) : [];
  if (!bucket || keys.length === 0) return { status: 'invalid' };
  const { error } = await db().storage.from(bucket).remove(keys.slice(0, 100));
  if (error) throw new Error(error.message);
  return { status: 'ok' };
}

async function analytics(b: Body) {
  const limit = Math.min(1000, Math.max(1, Number(b.limit) || 500));
  const { data, error } = await db()
    .from('analytics_events')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(limit);
  if (error) throw new Error(error.message);
  return { events: data ?? [] };
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });
  if (!verifyAdminSession(req.headers.authorization)) return res.status(401).json({ error: 'Unauthorized' });

  const b = (req.body ?? {}) as Body;
  const action = String(b.action ?? '');
  try {
    switch (action) {
      case 'save':         return res.json(await save(b));
      case 'upload_url':   return res.json(await uploadUrl(b));
      case 'delete_files': return res.json(await deleteFiles(b));
      case 'analytics':    return res.json(await analytics(b));
      default:             return res.status(404).json({ error: 'Unknown action' });
    }
  } catch (err) {
    console.error(`site-admin ${action} failed`, err instanceof Error ? err.message : err);
    return res.status(500).json({ error: 'Server error' });
  }
}
