import { describe, expect, it, vi } from 'vitest';
import { onSaveError, safeStorage } from './storage';

function fake(items: Record<string, string>, full = false): Storage {
  return {
    getItem: (k: string) => items[k] ?? null,
    setItem: (k: string, v: string) => {
      if (full) throw new Error('QuotaExceededError');
      items[k] = v;
    },
    removeItem: () => undefined,
  } as unknown as Storage;
}

describe('safeStorage', () => {
  it('reports a write that fails instead of throwing', async () => {
    const failed = vi.fn();
    const stop = onSaveError(failed);
    safeStorage(fake({}, true)).setItem('kakuzu', '{}');
    await vi.waitFor(() => expect(failed).toHaveBeenCalledOnce());
    stop();
  });

  it('puts a text it cannot read aside', () => {
    const items: Record<string, string> = { kakuzu: '{"state":{"tran' };
    expect(safeStorage(fake(items)).getItem('kakuzu')).toBeNull();
    expect(items['kakuzu-unreadable']).toBe('{"state":{"tran');
  });
});
