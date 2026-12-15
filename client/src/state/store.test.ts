import { describe, expect, it } from 'vitest';
import { DEFAULT_STATE, exportCode, importCode, migrate } from './store';

describe('backup codes', () => {
  it('round-trips state, including non-ASCII text', () => {
    const s = { ...DEFAULT_STATE, username: 'Zézé', done: { 'skiff-helm-1': true as const } };
    expect(importCode(exportCode(s))).toEqual(s);
  });
  it('rejects text that is not a code', () => {
    expect(() => importCode('hello')).toThrow(/not an osrs-helper backup code/);
  });
  it('fills in missing fields from older saves', () => {
    const s = migrate({ levels: { sailing: 50 }, account: { regicide: false } });
    expect(s.levels.construction).toBe(DEFAULT_STATE.levels.construction);
    expect(s.levels.sailing).toBe(50);
    expect(s.account.regicide).toBe(false);
    expect(s.lookahead).toBe(10);
  });
});
