/**
 * Firemaking unique tabs: the pure parsers behind `pnpm sync:firemaking` and the hub model.
 * Fixtures are trimmed copies of real OSRS Wiki pages (whole rows removed); no network.
 */
import { describe, expect, it } from 'vitest';
import {
  buildLogs,
  buildShades,
  parseCampfire,
  parseLogs,
  parseShades,
  parseThresholds,
  parseUniques,
  parseWintertodt,
  validateLogs,
  validateShades,
  validateWintertodt,
} from '../scripts/lib/firemaking.js';
import { buildItemIndex } from '../scripts/lib/normalize.js';
import { firemakingHub, pyreMaterialsCost } from '../src/skills/firemaking/index.js';
import {
  loadFiremakingLogs,
  loadFiremakingShades,
  loadFiremakingWintertodt,
  loadActions,
} from '../src/snapshots/load.js';
import { emptyLoaders } from './helpers.js';

// Wintertodt: the Firemaking requirement and the points and XP tables.
const WINTERTODT = `==Requirements==
*Level {{SCP|Firemaking|50}} is required to participate in the Wintertodt fight.
===Reward points===
{| class="wikitable"
!Activity
!Skills involved
!Points
|-
|Lighting a brazier
|{{SCP|Firemaking}}
|25
|-
|Adding Bruma roots to a brazier
|{{SCP|Woodcutting}}/{{SCP|Firemaking}}
|10
|-
|Adding Bruma kindling to a brazier
|{{SCP|Woodcutting}}/{{SCP|Fletching}}/{{SCP|Firemaking}}
|25
|-
|Repairing a destroyed brazier
|{{SCP|Construction}}
|25
|-
|Healing a pyromancer
|{{SCP|Herblore}}
|75
|}

===Reward experience===
{| class="wikitable"
!Activity
!Skill rewarded
!Level multiplier
|-
|Lighting a brazier
|{{SCP|Firemaking}}
|6x
|-
|Cutting a bruma root
|{{SCP|Woodcutting}}
|0.3x
|-
|Feeding a bruma root
|{{SCP|Firemaking}}
|3x
|-
|Fletching a bruma root
|{{SCP|Fletching}}
|0.6x
|-
|Feeding a bruma kindling
|{{SCP|Firemaking}}
|3.8x
|-
|Fixing a broken brazier
|{{SCP|Construction}}
|4x
|-
|Creating a rejuvenation potion
|{{SCP|Herblore}}
|0.1x
|-
|Subduing the Wintertodt with 500+ points
|{{SCP|Firemaking}}
|100x
|}

==Rewards==
`;

// Reward Cart: the points examples, the reward rolls and the unique items.
const CART = `==Drop mechanic==
Points earned between the 500-point milestones will provide players a chance to receive an additional reward equivalent to the progress towards the next milestone. For every 5 points past 500 points player gets 1% extra chance to get additional loot. For example:
* 500 points = 2 rolls.
* 505 points = 2 rolls + 1% chance of an extra roll.
* 750 points = 2 rolls + 50% chance of an extra roll.
* 1000 points = 3 rolls.
* 1005 points = 3 rolls + 1% chance of an extra roll.
* 1500 points = 4 rolls.<onlyinclude>

===Reward rolls===
{| class="wikitable"
!Roll
!Table
!Successful roll
!Effective Rate{{Refn|Chance of receiving this drop (counting failures of previous tables)|group=d}}
|-
!1
|[[Phoenix]]
|1/5,000
|1/5,000
|-
!2
|[[Dragon axe]]
|1/10,000
|1/10,002
|-
!3
|[[Tome of Fire]]
|1/1,000
|1/1,000.3
|-
!4
|[[Warm gloves]]{{Refn|If the player already has three pairs of warm gloves and it is successfully rolled, a [[magic seed]] is given.{{CiteTwitter|author=Mod Ash|url=https://twitter.com/JagexAsh/status/995775915039903744|date=14 May 2018|archiveurl=https://reldo.runescape.wiki/i/97522|archivedate=29 July 2019|quote=...{{nbsp}}if the game's thinking of giving you gloves, and you already have 3+ pairs, it'll give you a magic seed instead. Same for torches and the torstol seed.|name=Gloves and torch}}|group=d|name=Warm gloves}}
|1/150
|1/150.2
|-
!5
|[[Bruma torch]]{{Refn|If the player already has three bruma torches and it is successfully rolled, some [[torstol seed]]s are given.{{Refn|name=Gloves and torch}}|group=d|name=Bruma torch}}
|1/150
|1/151.2
|-
!6
|[[Pyromancer outfit]]{{Refn|The piece given is the piece the player has least of, ties are broken in this order: [[Pyromancer garb|Garb]], [[Pyromancer hood|hood]], [[Pyromancer robe|robe]], and [[Pyromancer boots|boots]]|group=d|name=Pyromancer outfit}}
|1/150
|1/152.2
|-
!7
|[[Burnt page]]
|1/45
|1/45.97
|}

==Rewards==
===Unique===
{{DropsTableHead}}
{{DropsLineReward|name=Burnt page|quantity=7-29|rarity=4/180|raritynotes={{NamedRef|Loot from 1,000 video}}}}
{{DropsLineReward|name=Warm gloves|quantity=1|rarity=1/150|raritynotes={{Refn|If the player already has three pairs of warm gloves and it is successfully rolled, a [[magic seed]] is given.{{Refn|name=Gloves and torch}}|group=d|name=Warm gloves}}{{NamedRef|Loot from 1,000 video}}|gemw=No}}
{{DropsLineReward|name=Bruma torch|quantity=1|rarity=1/150|raritynotes={{Refn|If the player already has three bruma torches and it is successfully rolled, some [[torstol seed]]s are given.{{Refn|name=Gloves and torch}}|group=d|name=Bruma torch}}{{NamedRef|Loot from 1,000 video}}|gemw=No}}
{{DropsLineReward|name=Pyromancer hood|quantity=1|rarity=1/150|raritynotes={{Refn|There is a 1/150 chance to receive a piece of the pyromancer's outfit players have the least of. At zero and any other tie, they are given in this order: [[Pyromancer garb|Garb]], [[Pyromancer hood|hood]], [[Pyromancer robe|robe]], and [[Pyromancer boots|boots]].|group=d|name=Pyromancer outfit}}{{NamedRef|Loot from 1,000 video}}|gemw=No}}
{{DropsLineReward|name=Pyromancer garb|quantity=1|rarity=1/150|raritynotes={{NamedRef|Pyromancer outfit|group=d}}{{NamedRef|Loot from 1,000 video}}|gemw=No}}
{{DropsLineReward|name=Pyromancer robe|quantity=1|rarity=1/150|raritynotes={{NamedRef|Pyromancer outfit|group=d}}{{NamedRef|Loot from 1,000 video}}|gemw=No}}
{{DropsLineReward|name=Pyromancer boots|quantity=1|rarity=1/150|raritynotes={{NamedRef|Pyromancer outfit|group=d}}{{NamedRef|Loot from 1,000 video}}|gemw=No}}
{{DropsLineReward|name=Tome of Fire (empty)|quantity=1|rarity=1/1000|raritynotes={{NamedRef|Loot from 1,000 video}}}}
{{DropsLineReward|name=Phoenix|quantity=1|rarity=1/5000|raritynotes={{NamedRef|Loot from 1,000 video}}|gemw=No}}
{{DropsLineReward|name=Dragon axe|quantity=1|rarity=1/10000|raritynotes={{NamedRef|Loot from 1,000 video}}}}
{{DropsTableBottom}}{{Reflist|group=d}}
`;

// Shades of Mort'ton (minigame): five pyre logs, every shade and every kind of key.
const SHADES = `== Requirements ==
* Completion of the [[Shades of Mort'ton]] quest.

===Creating pyre logs===
{| class="wikitable sortable align-center-1 align-right-3 align-right-4 align-right-5 align-center-6 align-center-7 align-right-9 align-right-10"
! rowspan="2" colspan="2" | Type of log
! colspan="3" | [[Firemaking]]
! rowspan="2" | Required doses<br />of sacred oil
! rowspan="2" colspan="2" | Highest tier remains<br />that can be cremated
! rowspan="2" | Cost of<br />pyre log
! rowspan="2" | Cost<br />per XP
|-
! Level
! [[Experience]]
! [[Experience]] ([[Morytania Elite Diary|Diary]])

|-
|{{plinkt|Pyre logs|txt=Regular}}
|5
|50
|75
|2
|{{plinkt|Phrin remains|txt=Phrin}}
|{{Coins|-{{GEP|Pyre logs}}}}
|{{Coins|-{{GEP|Pyre logs}}/50}}
|-
|{{plinkt|Willow pyre logs|txt=Willow}}
|35
|100
|150
|3
|{{plinkt|Riyl remains|txt=Riyl}}
|{{Coins|-{{GEP|Willow pyre logs}}}}
|{{Coins|-{{GEP|Willow pyre logs}}/100}}
|-
|{{plinkt|Yew pyre logs|txt=Yew}}
|65
|255
|377.5
|4
|{{plinkt|Asyn remains|txt=Asyn}}
|{{Coins|-{{GEP|Yew pyre logs}}}}
|{{Coins|-{{GEP|Yew pyre logs}}/255}}
|-
|{{plinkt|Magic pyre logs|txt=Magic}}
|80
|404.5
|606.7
|4
|{{plinkt|Fiyr remains|txt=Fiyr}}
|{{Coins|-{{GEP|Magic pyre logs}}}}
|{{Coins|-{{GEP|Magic pyre logs}}/404.5}}
|-
|{{plinkt|Redwood pyre logs|txt=Redwood}}
|95
|500
|750
|4
|{{plinkt|Urium remains|txt=Urium}}
|{{Coins|-{{GEP|Redwood pyre logs}}}}
|{{Coins|-{{GEP|Redwood pyre logs}}/500}}
|}

===Obtaining shade remains===
{| class="wikitable"
!Shade
!Combat level
!Key needed
|-
|[[Loar shade]]
|40
|{{NA}}
|-
|[[Phrin shade]]
|60
|[[Bronze key]]
|-
|[[Riyl shade]]
|80
|[[Steel key]]
|-
|[[Asyn shade]]
|100
|[[Black key]]
|-
|[[Fiyr shade]]
|120
|[[Silver key]]
|-
|[[Urium Shade|Urium shade]]
|140
|[[Gold key crimson|Gold key]]
|}

=== Cremating shade remains ===
{| class="wikitable"
! colspan="2" rowspan="3" | Type of log
! colspan="12" | Shade Type
|-
! colspan="2" | {{plinkp|Loar remains}} [[Loar remains|Loar]]
! colspan="2" | {{plinkp|Phrin remains}} [[Phrin remains|Phrin]]
! colspan="2" | {{plinkp|Riyl remains}} [[Riyl remains|Riyl]]
! colspan="2" | {{plinkp|Asyn remains}} [[Asyn remains|Asyn]]
! colspan="2" | {{plinkp|Fiyr remains}} [[Fiyr remains|Fiyr]]
! colspan="2" | {{plinkp|Urium remains}} [[Urium remains|Urium]]
|-
!Base
!Hard diary
!Base
!Hard diary
!Base
!Hard diary
!Base
!Hard diary
!Base
!Hard diary
!Base
!Hard diary
|-
|{{plinkt|Pyre logs|txt=Normal}}
|25
|37.5
|37.5
|56.2
|{{NA}}
|{{NA}}
|{{NA}}
|{{NA}}
|{{NA}}
|{{NA}}
|{{NA}}
|{{NA}}
|-
|{{plinkt|Willow pyre logs|txt=Willow}}
|33.5
|50.2
|46
|69
|61
|91.5
|{{NA}}
|{{NA}}
|{{NA}}
|{{NA}}
|{{NA}}
|{{NA}}
|-
|{{plinkt|Yew pyre logs|txt=Yew}}
|34.5
|51.7
|47
|70.5
|62
|93
|79.5
|119.2
|{{NA}}
|{{NA}}
|{{NA}}
|{{NA}}
|-
|{{plinkt|Magic pyre logs|txt=Magic}}
|35
|52.5
|47.5
|71.2
|62.5
|93.7
|80
|120
|100
|150
|{{NA}}
|{{NA}}
|-
|{{plinkt|Redwood pyre logs|txt=Redwood}}
|35.5
|53.2
|48
|72
|63
|94.5
|80.5
|120.7
|100.5
|150.7
|120.5
|180.7
|}

=== Obtaining keys ===
Each shade remains has a 21% chance of yielding coins, otherwise a key is obtained instead.
{| class="wikitable"
! colspan="2" | Shade remains
!Coins
!Low metal keys
!Chance (low metal)
!High metal keys
!Chance (high metal)
!Minimum log tier
|-
|{{plinkt|Loar remains|txt=Loar}}
|200-300
|{{NA}}
|{{NA}}
|{{plinkp|Bronze key red}}{{plinkp|Bronze key brown}}{{plinkp|Bronze key crimson}}
|79%
|Normal
|-
|{{plinkt|Phrin remains|txt=Phrin}}
|400-500
|{{plinkp|Bronze key black}}{{plinkp|Bronze key purple}}
|12.5%
|{{plinkp|Steel key red}}{{plinkp|Steel key brown}}{{plinkp|Steel key crimson}}
|66.5%
|Normal
|-
|{{plinkt|Riyl remains|txt=Riyl}}
|600-700
|{{plinkp|Steel key black}}{{plinkp|Steel key purple}}
|12.5%
|{{plinkp|Black key red}}{{plinkp|Black key brown}}{{plinkp|Black key crimson}}
|66.5%
|Willow
|-
|{{plinkt|Asyn remains|txt=Asyn}}
|800-900
|{{plinkp|Black key crimson}}{{plinkp|Black key black}}{{plinkp|Black key purple}}
|28.2%
|{{plinkp|Silver key red}}{{plinkp|Silver key brown}}
|50.8%
|Yew
|-
|{{plinkt|Fiyr remains|txt=Fiyr}}
|2000-4000
|{{plinkp|Silver key brown}}{{plinkp|Silver key crimson}}{{plinkp|Silver key black}}{{plinkp|Silver key purple}}
|63.4%
|{{plinkp|Gold key red}}
|15.6%
|Magic
|-
|{{plinkt|Urium remains|txt=Urium}}
|2000-7000
|{{plinkp|Gold key red}}{{plinkp|Gold key brown}}{{plinkp|Gold key crimson}}{{plinkp|Gold key black}}{{plinkp|Gold key purple}}
|79%
|{{NA}}
|{{NA}}
|Redwood
|}
`;

// Firemaking: three rows of the log list.
const LOGS = `==List of combustible logs==
{| class="wikitable sortable" style="text-align:center;"
|-
!{{SCP|Firemaking}} Level
! colspan="2" |Item
!Experience
!GP/XP<ref>Assuming all logs purchased from the [[Grand Exchange]]</ref>
|-
|1
|{{plinkt|Logs|txt=Normal}}
|40
|{{Coins|-{{GEP|Logs|1}}/40}}
|-
|40
|{{plinkt|Jatoba logs|txt=Jatoba}}
|120
|N/A<ref>Not available on GE</ref>
|-
|75
|{{plinkt|Magic logs|txt=Magic}}
|303.8
|{{Coins|-{{GEP|Magic logs|1}}/303.8}}
|}
`;

// Forester's Campfire: two rows of the XP table.
const CAMPFIRE = `===Experience===
{| class="wikitable sortable align-center-1 align-center-2 align-left-3" style="text-align: right;"
!Level
! colspan="2" |Logs
!XP
!GP/XP
!XP/h Low effort
!XP/h Immediate tending
!Burn Duration (ticks)
!Burn Time added (ticks)
|-
|1
|{{plinkt|Logs}}
|40||{{Coins|-{{GEP|Logs}}/40}}
|{{formatnum: {{#expr: 665 * 40}}}}
|{{formatnum: {{#expr: 975 * 40}}}}
|102
|3
|-
|75
|{{plinkt|Magic logs}}
|303.8||{{Coins|-{{GEP|Magic logs}}/303.8}}
|{{formatnum: {{#expr: 665 * 303.8}}}}
|{{formatnum: {{#expr: 975 * 303.8}}}}
|137
|38
|}
`;

const ITEMS = buildItemIndex([
  { id: 1511, name: 'Logs' },
  { id: 1513, name: 'Magic logs' },
  { id: 3438, name: 'Pyre logs' },
  { id: 3396, name: 'Loar remains' },
] as Parameters<typeof buildItemIndex>[0]);

describe('parseWintertodt', () => {
  it('joins the points and XP tables and reads the level', () => {
    const { level, actions } = parseWintertodt(WINTERTODT);
    expect(level).toBe(50);
    expect(actions).toHaveLength(9);
    const byId = new Map(actions.map((a) => [a.id, a]));
    expect(byId.get('feed-root')).toEqual({
      id: 'feed-root',
      name: 'Feeding a bruma root',
      skill: 'firemaking',
      multiplier: 3,
      points: 10,
    });
    expect(byId.get('cut-root')).toMatchObject({ skill: 'woodcutting', points: null });
    expect(byId.get('heal-pyromancer')).toMatchObject({
      skill: null,
      multiplier: null,
      points: 75,
    });
    expect(byId.get('win')).toMatchObject({ multiplier: 100, points: null });
  });

  it('fails on an activity it does not know, or one that is gone', () => {
    expect(() => parseWintertodt(WINTERTODT.replace('Feeding a bruma root', 'Juggling'))).toThrow(
      'no table row for "Feeding a bruma root"',
    );
    expect(() =>
      parseWintertodt(WINTERTODT.replace('|Healing a pyromancer', '|Hugging a pyromancer')),
    ).toThrow('Healing a pyromancer');
  });
});

describe('parseThresholds', () => {
  it('keeps the points that give certain rolls', () => {
    expect(parseThresholds(CART)).toEqual([
      { points: 500, rolls: 2 },
      { points: 1000, rolls: 3 },
      { points: 1500, rolls: 4 },
    ]);
  });

  it('fails when an example does not fit the others', () => {
    expect(() => parseThresholds(CART.replace('50% chance', '40% chance'))).toThrow('750 points');
  });
});

describe('parseUniques', () => {
  it('takes effective rates, and skips the burnt pages', () => {
    const rows = parseUniques(CART);
    expect(rows.map((r) => [r.id, r.oneIn])).toEqual([
      ['warm-gloves', 150.2],
      ['bruma-torch', 151.2],
      ['pyromancer-hood', 152.2],
      ['pyromancer-garb', 152.2],
      ['pyromancer-robe', 152.2],
      ['pyromancer-boots', 152.2],
      ['tome-of-fire', 1000.3],
      ['phoenix', 5000],
      ['dragon-axe', 10002],
    ]);
    expect(rows[2]?.sharedRoll).toBe('Pyromancer outfit');
    expect(rows[6]).toMatchObject({ name: 'Tome of Fire', sharedRoll: null });
  });

  it('fails on an item without a roll', () => {
    expect(() => parseUniques(CART.replace('name=Phoenix', 'name=Pheasant'))).toThrow('Pheasant');
  });
});

describe('parseShades', () => {
  const parsed = parseShades(SHADES);

  it('reads pyre logs with the figures the page gives', () => {
    expect(parsed.quest).toBe("Shades of Mort'ton");
    expect(parsed.logs).toHaveLength(5);
    expect(parsed.logs[2]).toEqual({
      id: 'yew-pyre-logs',
      name: 'Yew pyre logs',
      level: 65,
      xp: 255,
      xpWithDiary: 377.5,
      oilDoses: 4,
      highestRemains: 'Asyn remains',
      wikiPage: 'Yew pyre logs',
    });
  });

  it('reads shades, coins and keys', () => {
    expect(parsed.coinChance).toBe(21);
    expect(parsed.remains).toHaveLength(6);
    expect(parsed.remains[0]).toMatchObject({
      keyNeeded: null,
      combatLevel: 40,
      keys: [{ metal: 'Bronze', colours: ['Red', 'Brown', 'Crimson'], chance: 79 }],
    });
    expect(parsed.remains[3]).toMatchObject({
      id: 'asyn-remains',
      keyNeeded: 'Black key',
      coinsLow: 800,
      coinsHigh: 900,
      keys: [
        { metal: 'Black', colours: ['Crimson', 'Black', 'Purple'], chance: 28.2 },
        { metal: 'Silver', colours: ['Red', 'Brown'], chance: 50.8 },
      ],
    });
  });

  it('keeps only the pairs the page allows', () => {
    // 2 + 3 + 4 + 5 + 6: each log burns every tier up to its highest.
    expect(parsed.cremations).toHaveLength(20);
    expect(parsed.cremations.filter((c) => c.logId === 'pyre-logs')).toEqual([
      { logId: 'pyre-logs', remainsId: 'loar-remains', prayerXp: 25, prayerXpWithDiary: 37.5 },
      { logId: 'pyre-logs', remainsId: 'phrin-remains', prayerXp: 37.5, prayerXpWithDiary: 56.2 },
    ]);
  });

  it('fails when the tables disagree on what can burn', () => {
    expect(() =>
      parseShades(SHADES.replace('{{plinkt|Riyl remains|txt=Riyl}}', '{{plinkt|Loar remains}}')),
    ).toThrow('disagree');
  });

  it('takes the plain log and oil from the recipe, which must hold the same doses', () => {
    const actions = loadActions('firemaking')!.actions;
    const built = buildShades(parsed, actions, ITEMS);
    expect(built.logs[0]).toMatchObject({
      itemId: 3438,
      log: 'Logs',
      logItemId: 1511,
      oil: 'Sacred oil(2)',
      oilItemId: null,
    });
    expect(built.remains[0]?.itemId).toBe(3396);
    const wrong = { ...parsed, logs: parsed.logs.map((l) => ({ ...l, oilDoses: 1 })) };
    expect(() => buildShades(wrong, actions, ITEMS)).toThrow('is not 1 doses');
  });
});

describe('burnable logs', () => {
  it('works out campfire rates, and leaves them null without a campfire row', () => {
    expect(parseCampfire(CAMPFIRE)).toMatchObject({ logsPerHourLow: 665, logsPerHourHigh: 975 });
    expect(buildLogs(parseLogs(LOGS), parseCampfire(CAMPFIRE), ITEMS)).toEqual([
      {
        id: 'logs',
        name: 'Logs',
        level: 1,
        xp: 40,
        itemId: 1511,
        campfireXpPerHourLow: 26600,
        campfireXpPerHourHigh: 39000,
        wikiPage: 'Logs',
      },
      {
        id: 'jatoba-logs',
        name: 'Jatoba logs',
        level: 40,
        xp: 120,
        itemId: null,
        campfireXpPerHourLow: null,
        campfireXpPerHourHigh: null,
        wikiPage: 'Jatoba logs',
      },
      {
        id: 'magic-logs',
        name: 'Magic logs',
        level: 75,
        xp: 303.8,
        itemId: 1513,
        campfireXpPerHourLow: 202027,
        campfireXpPerHourHigh: 296205,
        wikiPage: 'Magic logs',
      },
    ]);
  });

  it('fails when the two pages disagree, or a traded log has no item', () => {
    const fire = parseCampfire(CAMPFIRE);
    const logs = parseLogs(LOGS);
    expect(() =>
      buildLogs(
        logs.map((l) => ({ ...l, level: l.level + 1 })),
        fire,
        ITEMS,
      ),
    ).toThrow('disagree on level or XP');
    expect(() => buildLogs(logs, fire, buildItemIndex([]))).toThrow('whether it is sold');
  });
});

describe('firemakingHub', () => {
  it('answers with empty lists before the sync has run', async () => {
    const none = { syncedAt: null, sources: [] };
    expect(await firemakingHub(emptyLoaders())).toEqual({
      wintertodt: { ...none, level: null, thresholds: [], actions: [], uniques: [] },
      shades: { ...none, quest: null, coinChance: null, logs: [], remains: [], cremations: [] },
      logs: { ...none, campfireLogsPerHourLow: null, campfireLogsPerHourHigh: null, logs: [] },
    });
  });

  it('serves the committed snapshots, which are valid, with wiki links', async () => {
    const [wintertodt, shades, logs] = [
      loadFiremakingWintertodt()!,
      loadFiremakingShades()!,
      loadFiremakingLogs()!,
    ];
    expect([
      ...validateWintertodt(wintertodt),
      ...validateShades(shades),
      ...validateLogs(logs),
    ]).toEqual([]);
    const hub = await firemakingHub(
      emptyLoaders({
        loadFiremakingWintertodt: () => wintertodt,
        loadFiremakingShades: () => shades,
        loadFiremakingLogs: () => logs,
      }),
    );
    expect(hub.wintertodt.uniques[0]?.wikiUrl).toBe(
      'https://oldschool.runescape.wiki/w/Warm_gloves',
    );
    expect(hub.shades.cremations).toHaveLength(49);
    expect(hub.logs.logs).toHaveLength(16);
  });
});

describe('pyreMaterialsCost', () => {
  type Book = Parameters<typeof pyreMaterialsCost>[1];
  const book = {
    byId: (id: number) => (id === 1 ? { high: 40 } : id === 2 ? { high: 900 } : null),
  } as unknown as Book;

  it('adds the log and the oil, and is null when either has no price', () => {
    expect(pyreMaterialsCost({ logItemId: 1, oilItemId: 2 }, book)).toBe(940);
    expect(pyreMaterialsCost({ logItemId: 1, oilItemId: 3 }, book)).toBeNull();
    expect(pyreMaterialsCost({ logItemId: null, oilItemId: 2 }, book)).toBeNull();
  });
});
