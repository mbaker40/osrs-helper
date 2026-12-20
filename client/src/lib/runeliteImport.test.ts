import { describe, expect, it } from 'vitest';
import {
  applyImport,
  EXPORT_FORMAT,
  parseRuneliteExport,
  planImport,
  type RuneliteExport,
} from './runeliteImport';

const QUESTS = [
  "Cook's Assistant",
  'Recipe for Disaster/Freeing the Goblin generals',
  "Alfred Grimhand's Barcrawl",
  'The Fractured Archive (miniquest)',
  'Romeo & Juliet',
  'Dragon Slayer I',
];
const DIARIES = [
  { id: 'ardougne-easy', area: 'Ardougne', tier: 'Easy' },
  { id: 'kourend-kebos-elite', area: 'Kourend & Kebos', tier: 'Elite' },
];

const exportJson = (over: Record<string, unknown> = {}) =>
  JSON.stringify({
    format: EXPORT_FORMAT,
    version: 1,
    username: 'Zezima',
    exportedAt: '2026-12-20T10:00:00Z',
    quests: [{ name: "Cook's Assistant", state: 'FINISHED' }],
    diaries: [{ area: 'Ardougne', tier: 'Easy', complete: true }],
    ...over,
  });

describe('parseRuneliteExport', () => {
  it('reads a valid export', () => {
    const exp = parseRuneliteExport(exportJson());
    expect(exp.username).toBe('Zezima');
    expect(exp.quests).toEqual([{ name: "Cook's Assistant", state: 'FINISHED' }]);
  });

  it('rejects text that is not JSON', () => {
    expect(() => parseRuneliteExport('OSRSH2:abc')).toThrow(/not a RuneLite export/);
  });

  it('rejects other JSON', () => {
    expect(() => parseRuneliteExport('{"quests":[]}')).toThrow(/not a RuneLite export/);
  });

  it('rejects a newer version', () => {
    expect(() => parseRuneliteExport(exportJson({ version: 2 }))).toThrow(/version 2/);
  });

  it('rejects malformed rows rather than importing part of them', () => {
    expect(() =>
      parseRuneliteExport(exportJson({ quests: [{ name: 'X', state: 'DONE' }] })),
    ).toThrow(/damaged/);
  });
});

describe('planImport', () => {
  const exp: RuneliteExport = {
    username: 'Zezima',
    exportedAt: '',
    quests: [
      { name: "Cook's Assistant", state: 'FINISHED' },
      { name: 'Recipe for Disaster - Wartface & Bentnoze', state: 'FINISHED' },
      { name: "Alfred Grimhand's Barcrawl", state: 'IN_PROGRESS' },
      { name: 'The Fractured Archive', state: 'FINISHED' },
      { name: 'Romeo & Juliet', state: 'NOT_STARTED' },
      { name: 'A Quest From The Future', state: 'FINISHED' },
    ],
    diaries: [
      { area: 'Ardougne', tier: 'Easy', complete: true },
      { area: 'Kourend & Kebos', tier: 'Elite', complete: false },
      { area: 'Atlantis', tier: 'Easy', complete: true },
    ],
  };
  const plan = planImport(exp, QUESTS, DIARIES);

  it('matches names across RuneLite and Wiki spellings', () => {
    expect(plan.quests).toEqual({
      "Cook's Assistant": true,
      'Recipe for Disaster/Freeing the Goblin generals': true,
      "Alfred Grimhand's Barcrawl": false,
      'The Fractured Archive (miniquest)': true,
      'Romeo & Juliet': false,
    });
  });

  it('lists what it could not match', () => {
    expect(plan.unmatchedQuests).toEqual(['A Quest From The Future']);
    expect(plan.unmatchedDiaries).toEqual(['Easy Atlantis']);
  });

  it('maps diaries to tier ids', () => {
    expect(plan.diaries).toEqual({ 'ardougne-easy': true, 'kourend-kebos-elite': false });
  });
});

describe('applyImport', () => {
  it('ticks and unticks to match the game and keeps ticks the export does not cover', () => {
    const result = applyImport(
      {
        quests: { 'Romeo & Juliet': true, 'Dragon Slayer I': true },
        diaries: { 'kourend-kebos-elite': true },
      },
      {
        username: null,
        exportedAt: '',
        quests: { "Cook's Assistant": true, 'Romeo & Juliet': false },
        diaries: { 'ardougne-easy': true, 'kourend-kebos-elite': false },
        unmatchedQuests: [],
        unmatchedDiaries: [],
      },
    );
    expect(result.quests).toEqual({ "Cook's Assistant": true, 'Dragon Slayer I': true });
    expect(result.diaries).toEqual({ 'ardougne-easy': true });
    expect(result.questsTicked).toEqual(["Cook's Assistant"]);
    expect(result.questsUnticked).toEqual(['Romeo & Juliet']);
    expect(result.diariesTicked).toEqual(['ardougne-easy']);
    expect(result.diariesUnticked).toEqual(['kourend-kebos-elite']);
  });
});
