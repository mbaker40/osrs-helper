import { beforeEach, describe, expect, it } from 'vitest';
import { getActiveProfile, resetState, setSkillTick } from '../../state/store';
import { builtTierId, crewTickId, setBuiltTier, withBuiltTier } from './ticks';

const HELM = ['skiff-helm-0', 'skiff-helm-1', 'skiff-helm-2', 'skiff-helm-3'];

describe('builtTierId', () => {
  it('is null when no tier is ticked', () => {
    expect(builtTierId(HELM, { 'skiff-keel-2': true })).toBeNull();
  });

  it('is the highest ticked tier, as old saves can hold several', () => {
    expect(builtTierId(HELM, { 'skiff-helm-0': true, 'skiff-helm-2': true })).toBe('skiff-helm-2');
  });
});

describe('withBuiltTier', () => {
  it('ticks the kept tier and unticks every other tier of the part', () => {
    const done = { 'skiff-helm-0': true, 'skiff-helm-1': true } as const;
    expect(withBuiltTier(done, HELM, 'skiff-helm-3')).toEqual({ 'skiff-helm-3': true });
  });

  it('writes the tick id exactly as given', () => {
    expect(Object.keys(withBuiltTier({}, HELM, 'skiff-helm-3'))).toEqual(['skiff-helm-3']);
  });

  it('unticks the part when nothing is built', () => {
    expect(withBuiltTier({ 'skiff-helm-2': true }, HELM, null)).toEqual({});
  });

  it('leaves other parts, other boats, facilities, crew and unrelated ids alone', () => {
    const others = {
      'skiff-keel-2': true,
      'sloopA-helm-1': true,
      'skiff2-helm-0': true,
      'skiff-keg': true,
      'crew-jobless': true,
      'q-pandemonium': true,
      'ch-13': true,
    } as const;
    expect(withBuiltTier({ ...others, 'skiff-helm-1': true }, HELM, 'skiff-helm-2')).toEqual({
      ...others,
      'skiff-helm-2': true,
    });
  });

  it('also unticks a tier above the ones listed', () => {
    // The server lists tiers up to the best for the current levels; a higher tick can be left
    // over from when a higher level was typed in.
    const done = { 'skiff-helm-5': true } as const;
    expect(withBuiltTier(done, HELM.slice(0, 2), 'skiff-helm-1')).toEqual({ 'skiff-helm-1': true });
    expect(withBuiltTier(done, HELM.slice(0, 2), null)).toEqual({});
  });

  it('does not change the object it was given', () => {
    const done = { 'skiff-helm-1': true } as const;
    withBuiltTier(done, HELM, 'skiff-helm-2');
    expect(done).toEqual({ 'skiff-helm-1': true });
  });
});

describe('setBuiltTier', () => {
  beforeEach(() => resetState());

  it('saves one tier per part in done.sailing and keeps other skills', () => {
    setSkillTick('sailing', 'skiff-helm-1', true);
    setSkillTick('sailing', 'crew-jobless', true);
    setSkillTick('mining', 'iron', true);
    setBuiltTier(HELM, 'skiff-helm-3');
    expect(getActiveProfile().done).toEqual({
      sailing: { 'crew-jobless': true, 'skiff-helm-3': true },
      mining: { iron: true },
    });
    setBuiltTier(HELM, null);
    expect(getActiveProfile().done.sailing).toEqual({ 'crew-jobless': true });
  });
});

describe('crewTickId', () => {
  it('keeps the crew- prefix the old planner saved', () => {
    expect(crewTickId('jobless')).toBe('crew-jobless');
  });
});
