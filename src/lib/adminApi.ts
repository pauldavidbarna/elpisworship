// The admin's way to change the site. The browser's Supabase key can only read; every
// write goes through /api/site-admin with the signed admin session from the shared
// login (the same one as tickets and check-in).

export const ADMIN_TOKEN_KEY = 'elpis_tickets_admin';
export const ADMIN_LOGOUT_EVENT = 'elpis-admin-logout';

export function readAdminToken(): string | null {
  try {
    return localStorage.getItem(ADMIN_TOKEN_KEY);
  } catch {
    return null;
  }
}

/** Signs out every admin view on the page (site admin, tickets, check-in). */
export function signOutAdmin(): void {
  try { localStorage.removeItem(ADMIN_TOKEN_KEY); } catch { /* ignore */ }
  window.dispatchEvent(new Event(ADMIN_LOGOUT_EVENT));
}

export async function siteAdmin<T>(action: string, payload: Record<string, unknown> = {}): Promise<T> {
  const res = await fetch('/api/site-admin', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${readAdminToken() ?? ''}` },
    body: JSON.stringify({ action, ...payload }),
  });
  if (res.status === 401) {
    signOutAdmin();
    throw new Error('Session expired, please sign in again');
  }
  if (!res.ok) throw new Error(`Request failed (${res.status})`);
  return res.json() as Promise<T>;
}

type StorageBucket = 'photos' | 'pdfs';

/** Uploads one file straight to Storage through a one-time signed URL from the server. */
export async function uploadAdminFile(bucket: StorageBucket, key: string, body: Blob, contentType: string): Promise<void> {
  const { status, path, token } = await siteAdmin<{ status: string; path?: string; token?: string }>('upload_url', { bucket, key });
  if (status !== 'ok' || !path || !token) throw new Error('Upload was refused');
  const { supabase } = await import('./supabase');
  const { error } = await supabase.storage.from(bucket).uploadToSignedUrl(path, token, body, { contentType, upsert: true });
  if (error) throw new Error(error.message);
}

export async function deleteAdminFiles(bucket: StorageBucket, keys: string[]): Promise<void> {
  if (keys.length) await siteAdmin('delete_files', { bucket, keys });
}
