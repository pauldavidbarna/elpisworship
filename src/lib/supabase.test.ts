import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import type { ResourcesData } from './resourcesData';

// Saves go through the admin API; stand in for it with a mock shaped like the old upsert,
// so the assertions below read the same.
const upsert = vi.fn();
vi.mock('@supabase/supabase-js', () => ({ createClient: () => ({}) }));
vi.mock('./adminApi', () => ({
  siteAdmin: async (_action: string, payload: { data: unknown }) => {
    const res = await upsert({ data: payload.data });
    if (res?.error) throw new Error(res.error.message);
    return { status: 'ok' };
  },
}));

const { scheduleSave } = await import('./supabase');

const data = (n: number) => ({ n } as unknown as ResourcesData);
const savedValues = () => upsert.mock.calls.map((c) => (c[0].data as unknown as { n: number }).n);

describe('scheduleSave', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    upsert.mockReset();
  });
  afterEach(() => vi.useRealTimers());

  it('sends one save with the latest data after a burst of edits', async () => {
    upsert.mockResolvedValue({ error: null });
    for (let i = 1; i <= 30; i++) scheduleSave(data(i));
    await vi.advanceTimersByTimeAsync(1000);
    expect(savedValues()).toEqual([30]);
  });

  it('never runs two saves at once; edits made meanwhile go in the next one', async () => {
    let finish!: (v: { error: null }) => void;
    upsert.mockImplementationOnce(() => new Promise((r) => { finish = r; }));
    upsert.mockResolvedValue({ error: null });

    scheduleSave(data(1));
    await vi.advanceTimersByTimeAsync(1000);
    scheduleSave(data(2));
    scheduleSave(data(3));
    await vi.advanceTimersByTimeAsync(5000);
    expect(savedValues()).toEqual([1]); // still waiting on the first save

    finish({ error: null });
    await vi.advanceTimersByTimeAsync(1000);
    expect(savedValues()).toEqual([1, 3]);
  });

  it('reports a failed save and does not retry on its own', async () => {
    upsert.mockResolvedValue({ error: { message: 'statement timeout' } });
    const onError = vi.fn();
    scheduleSave(data(1), onError);
    await vi.advanceTimersByTimeAsync(10000);
    expect(upsert).toHaveBeenCalledTimes(1);
    expect(onError).toHaveBeenCalledWith(expect.objectContaining({ message: 'statement timeout' }));
  });
});
