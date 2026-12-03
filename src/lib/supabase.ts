import { createClient } from '@supabase/supabase-js';
import type { ResourcesData } from './resourcesData';

export const supabase = createClient(
  import.meta.env.VITE_SUPABASE_URL as string,
  import.meta.env.VITE_SUPABASE_ANON_KEY as string,
);

export async function loadFromSupabase(): Promise<ResourcesData | null> {
  const { data, error } = await supabase
    .from('site_data')
    .select('data')
    .eq('id', 1)
    .single();
  if (error || !data) return null;
  return data.data as ResourcesData;
}

export async function saveToSupabase(data: ResourcesData): Promise<void> {
  const { error } = await supabase.from('site_data').upsert({ id: 1, data, updated_at: new Date().toISOString() });
  if (error) throw new Error(error.message);
}

// The whole site lives in one row, so every save rewrites all of it. Saving on every
// keystroke or slider tick piled up dozens of upserts on that row at once, they blocked
// each other and timed out, and the database stopped answering. Saves now wait for a
// pause in editing, and only one runs at a time; edits made meanwhile go in the next one.
const SAVE_DELAY_MS = 1000;
let saveTimer: ReturnType<typeof setTimeout> | null = null;
let pending: ResourcesData | null = null;
let inFlight = false;

export function scheduleSave(data: ResourcesData, onError?: (err: Error) => void): void {
  pending = data;
  if (saveTimer) clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    saveTimer = null;
    void flushSave(onError);
  }, SAVE_DELAY_MS);
}

async function flushSave(onError?: (err: Error) => void): Promise<void> {
  if (inFlight || !pending) return;
  const data = pending;
  pending = null;
  inFlight = true;
  let failed = false;
  try {
    await saveToSupabase(data);
  } catch (err) {
    failed = true;
    console.error('saveToSupabase failed', err);
    // Keep the newest edit so the next edit sends it; no automatic retry loop.
    if (!pending) pending = data;
    onError?.(err instanceof Error ? err : new Error(String(err)));
  } finally {
    inFlight = false;
  }
  // Edits made while this save ran go out next.
  if (!failed && pending && !saveTimer) scheduleSave(pending, onError);
}

// ── Analytics ──────────────────────────────────────────────────────────────

export interface AnalyticsEvent {
  id: number;
  event_name: string;
  params: Record<string, unknown>;
  created_at: string;
}

export async function logAnalyticsEvent(
  eventName: string,
  params?: Record<string, unknown>,
): Promise<void> {
  await supabase.from('analytics_events').insert({ event_name: eventName, params: params ?? {} });
}

export async function getAnalyticsEvents(limit = 500): Promise<AnalyticsEvent[]> {
  const { data, error } = await supabase
    .from('analytics_events')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(limit);
  if (error) throw new Error(error.message);
  return (data ?? []) as AnalyticsEvent[];
}
